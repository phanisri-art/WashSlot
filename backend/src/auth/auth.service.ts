
import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { User } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { createHash, randomUUID } from 'crypto';
import { accessSecret, refreshSecret } from '../config/settings';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import {
  LoginDto,
  RegisterDto,
  UpdateProfileDto,
} from './dto/auth.dto';

const sha256 = (v: string) =>
  createHash('sha256').update(v).digest('hex');

export const publicUser = (u: User) => ({
  id: u.id,
  email: u.email,
  name: u.name,
  roomNumber: u.roomNumber,
  role: u.role,
  createdAt: u.createdAt,
});

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private emailService: EmailService,
  ) {}

  private rounds(): number {
    return Number(process.env.BCRYPT_ROUNDS) || 12;
  }

  // Register a student directly without email OTP verification.
  async register(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();

    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new ConflictException('Email is already registered');
    }

    const passwordHash = await bcrypt.hash(
      dto.password,
      this.rounds(),
    );

    const user = await this.prisma.user.create({
      data: {
        email,
        name: dto.name.trim(),
        roomNumber: dto.roomNumber?.trim() || null,
        passwordHash,
        role: 'STUDENT',
        emailVerified: true,
        otpHash: null,
        otpExpiresAt: null,
      },
    });

    // Return tokens immediately so the student can enter the app.
    return this.issueTokens(user);
  }

  // Retained for compatibility, but OTP verification is no longer required.
  async verifyOtp(emailInput: string, otp: string) {
    const email = emailInput.trim().toLowerCase();

    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const verifiedUser = await this.prisma.user.update({
      where: { email },
      data: {
        emailVerified: true,
        otpHash: null,
        otpExpiresAt: null,
      },
    });

    return this.issueTokens(verifiedUser);
  }

  // Login students and admins without email verification checks.
  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.trim().toLowerCase() },
    });

    const ok = user
      ? await bcrypt.compare(dto.password, user.passwordHash)
      : false;

    if (!user || !ok) {
      throw new UnauthorizedException('Invalid email or password');
    }

    // Automatically mark older unverified accounts as verified.
    const verifiedUser = !user.emailVerified
      ? await this.prisma.user.update({
          where: { id: user.id },
          data: {
            emailVerified: true,
            otpHash: null,
            otpExpiresAt: null,
          },
        })
      : user;

    return this.issueTokens(verifiedUser);
  }

  async refresh(refreshToken: string) {
    let payload: { sub: string };

    try {
      payload = await this.jwt.verifyAsync(refreshToken, {
        secret: refreshSecret(),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
    });

    if (
      !user ||
      !user.refreshHash ||
      user.refreshHash !== sha256(refreshToken)
    ) {
      throw new UnauthorizedException(
        'Refresh token is no longer valid',
      );
    }

    return this.issueTokens(user);
  }

  async logout(userId: string) {
    await this.prisma.user.update({
      where: { id: userId },
      data: { refreshHash: null },
    });

    return { loggedOut: true };
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });

    return publicUser(user);
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        name: dto.name?.trim(),
        roomNumber: dto.roomNumber?.trim(),
      },
    });

    return publicUser(user);
  }

  private async issueTokens(user: User) {
    const accessToken = await this.jwt.signAsync(
      {
        sub: user.id,
        email: user.email,
        role: user.role,
      },
      {
        secret: accessSecret(),
        expiresIn: process.env.JWT_ACCESS_TTL || '15m',
      },
    );

    const refreshToken = await this.jwt.signAsync(
      {
        sub: user.id,
        jti: randomUUID(),
      },
      {
        secret: refreshSecret(),
        expiresIn: process.env.JWT_REFRESH_TTL || '7d',
      },
    );

    await this.prisma.user.update({
      where: { id: user.id },
      data: { refreshHash: sha256(refreshToken) },
    });

    return {
      accessToken,
      refreshToken,
      user: publicUser(user),
    };
  }
}
