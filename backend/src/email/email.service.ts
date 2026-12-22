
import { Injectable, InternalServerErrorException } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { randomInt } from 'crypto';

@Injectable()
export class EmailService {
  private transporter = nodemailer.createTransport({
    host: process.env.MAIL_HOST || 'smtp.gmail.com',
    port: Number(process.env.MAIL_PORT) || 587,
    secure: false,
    auth: {
      user: process.env.MAIL_USER,
      pass: process.env.MAIL_APP_PASSWORD,
    },
  });

  generateOtp(): string {
    return randomInt(100000, 1000000).toString();
  }

  async sendOtp(email: string, otp: string): Promise<void> {
    try {
      await this.transporter.sendMail({
        from: `"WashSlot" <${process.env.MAIL_USER}>`,
        to: email,
        subject: 'WashSlot Email Verification OTP',
        text: `Your WashSlot verification OTP is ${otp}. It expires in 5 minutes. Do not share this code with anyone.`,
        html: `
          <div style="font-family: Arial, sans-serif; padding: 20px;">
            <h2>Welcome to WashSlot!</h2>
            <p>Use the following OTP to verify your email address:</p>
            <h1 style="letter-spacing: 6px;">${otp}</h1>
            <p>This OTP expires in 5 minutes.</p>
            <p>Please do not share this code with anyone.</p>
          </div>
        `,
      });
    } catch (error) {
      console.error('Email sending failed:', error);
      throw new InternalServerErrorException(
        'Unable to send verification email. Please try again.',
      );
    }
  }
}
