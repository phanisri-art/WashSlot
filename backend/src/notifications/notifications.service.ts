import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { NotificationType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PushService } from './push.service';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(private prisma: PrismaService, private push: PushService) {}

  /** Stores an in-app notification and attempts a push. Never throws: notifications must not break booking flows. */
  async notify(userId: string, type: NotificationType, title: string, body: string): Promise<void> {
    try {
      const n = await this.prisma.notification.create({ data: { userId, type, title, body } });
      await this.push.sendToUser(userId, title, body, { type, notificationId: n.id });
    } catch (e) {
      this.logger.warn(`Failed to notify ${userId}: ${(e as Error).message}`);
    }
  }

  list(userId: string, unreadOnly = false) {
    return this.prisma.notification.findMany({
      where: { userId, ...(unreadOnly ? { readAt: null } : {}) },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async unreadCount(userId: string) {
    return { count: await this.prisma.notification.count({ where: { userId, readAt: null } }) };
  }

  async markRead(userId: string, id: string) {
    const res = await this.prisma.notification.updateMany({ where: { id, userId, readAt: null }, data: { readAt: new Date() } });
    const n = await this.prisma.notification.findFirst({ where: { id, userId } });
    if (!n && res.count === 0) throw new NotFoundException('Notification not found');
    return n;
  }

  async markAllRead(userId: string) {
    const res = await this.prisma.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
    return { updated: res.count };
  }

  async registerDevice(userId: string, token: string) {
    // A physical device token belongs to whoever logged in last.
    await this.prisma.deviceToken.upsert({
      where: { token },
      update: { userId },
      create: { userId, token },
    });
    return { registered: true };
  }

  async unregisterDevice(userId: string, token: string) {
    await this.prisma.deviceToken.deleteMany({ where: { userId, token } });
    return { removed: true };
  }
}
