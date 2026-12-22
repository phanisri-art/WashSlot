import { Injectable, Logger } from '@nestjs/common';
import { App, cert, getApps, initializeApp } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Firebase Cloud Messaging sender. When FIREBASE_* variables are absent it falls
 * back to logging the push (development-friendly); in-app notifications are always
 * stored in PostgreSQL regardless.
 */
@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);
  private app: App | null = null;

  constructor(private prisma: PrismaService) {
    const projectId = process.env.FIREBASE_PROJECT_ID;
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');
    if (projectId && clientEmail && privateKey) {
      try {
        this.app = getApps()[0] ?? initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
        this.logger.log('Firebase Cloud Messaging enabled');
      } catch (e) {
        this.logger.error(`Firebase init failed: ${(e as Error).message}`);
      }
    } else {
      this.logger.warn('Firebase credentials not set: push notifications will be logged only');
    }
  }

  async sendToUser(userId: string, title: string, body: string, data: Record<string, string> = {}): Promise<void> {
    const tokens = await this.prisma.deviceToken.findMany({ where: { userId }, select: { token: true } });
    if (tokens.length === 0) return;
    if (!this.app) {
      this.logger.log(`[push:dev] user=${userId} "${title}" - ${body}`);
      return;
    }
    const res = await getMessaging(this.app).sendEachForMulticast({
      tokens: tokens.map((t) => t.token),
      notification: { title, body },
      data,
    });
    // Remove tokens FCM reports as permanently invalid
    const dead: string[] = [];
    res.responses.forEach((r, i) => {
      const code = r.error?.code;
      if (code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-registration-token') {
        dead.push(tokens[i].token);
      }
    });
    if (dead.length) await this.prisma.deviceToken.deleteMany({ where: { token: { in: dead } } });
  }
}
