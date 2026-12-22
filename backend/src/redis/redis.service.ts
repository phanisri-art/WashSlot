import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import { randomUUID } from 'crypto';

const RELEASE_LUA = `if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end`;

/**
 * Redis is used for short-lived distributed locks (booking a slot, running the
 * scheduled sweep on one instance only). PostgreSQL stays the source of truth:
 * if Redis is unavailable the locks "fail open" and the DB row lock + exclusion
 * constraints still guarantee that a slot can never be double-booked.
 */
@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: Redis | null = null;
  private warned = false;

  constructor() {
    const url = process.env.REDIS_URL;
    if (url) {
      this.client = new Redis(url, {
        maxRetriesPerRequest: 1,
        enableOfflineQueue: false,
        retryStrategy: (times) => Math.min(times * 250, 3000),
      });
      this.client.on('error', (e) => {
        if (!this.warned) {
          this.warned = true;
          this.logger.warn(`Redis unavailable (${e.message}); locks fail open, DB constraints still protect data`);
        }
      });
      this.client.on('ready', () => {
        this.warned = false;
        this.logger.log('Redis connected');
      });
    } else {
      this.logger.warn('REDIS_URL not set: running without Redis locks');
    }
  }

  get enabled(): boolean {
    return this.client !== null;
  }

  /** Returns a lock token, 'no-redis' when Redis is off/unreachable (fail open), or null when someone else holds the lock. */
  async acquire(key: string, ttlMs: number): Promise<string | null> {
    if (!this.client) return 'no-redis';
    const token = randomUUID();
    try {
      const ok = await this.client.set(key, token, 'PX', ttlMs, 'NX');
      return ok === 'OK' ? token : null;
    } catch {
      return 'no-redis';
    }
  }

  async release(key: string, token: string): Promise<void> {
    if (!this.client || token === 'no-redis') return;
    try {
      await this.client.eval(RELEASE_LUA, 1, key, token);
    } catch {
      /* lock expires by TTL anyway */
    }
  }

  async ping(): Promise<boolean> {
    if (!this.client) return false;
    try {
      return (await this.client.ping()) === 'PONG';
    } catch {
      return false;
    }
  }

  async onModuleDestroy() {
    if (this.client) {
      this.client.disconnect();
    }
  }
}
