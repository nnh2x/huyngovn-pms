import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';
import type { AppConfiguration } from '../../../config/configuration';

export type SendMailInput = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(private readonly config: ConfigService<AppConfiguration, true>) {}

  async send(input: SendMailInput): Promise<void> {
    const mail = this.config.get('pmsDemo.mail', { infer: true });
    const from = mail.from || 'PMS Demo <noreply@localhost>';

    switch (mail.provider) {
      case 'console':
        this.sendConsole(from, input);
        return;
      case 'resend':
        await this.sendResend(from, mail.resendApiKey, input);
        return;
      case 'smtp':
        await this.sendSmtp(from, mail.smtp, input);
        return;
      default:
        this.sendConsole(from, input);
    }
  }

  private sendConsole(from: string, input: SendMailInput): void {
    // Dev/test sink — includes credentials by design for local QA.
    this.logger.log(
      [
        `[mail:console] from=${from}`,
        `to=${input.to}`,
        `subject=${input.subject}`,
        '--- body ---',
        input.text,
        '--- end ---',
      ].join('\n'),
    );
  }

  private async sendResend(
    from: string,
    apiKey: string,
    input: SendMailInput,
  ): Promise<void> {
    if (!apiKey) {
      throw new Error('RESEND_API_KEY is required when MAIL_PROVIDER=resend');
    }
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: input.subject,
        text: input.text,
        html: input.html ?? undefined,
      }),
    });
    if (!response.ok) {
      const body = await response.text().catch(() => '');
      throw new Error(
        `Resend failed (${response.status}): ${body.slice(0, 200)}`,
      );
    }
  }

  private async sendSmtp(
    from: string,
    smtp: AppConfiguration['pmsDemo']['mail']['smtp'],
    input: SendMailInput,
  ): Promise<void> {
    if (!smtp.host) {
      throw new Error('MAIL_SMTP_HOST is required when MAIL_PROVIDER=smtp');
    }
    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth:
        smtp.user && smtp.pass
          ? { user: smtp.user, pass: smtp.pass }
          : undefined,
    });
    await transporter.sendMail({
      from,
      to: input.to,
      subject: input.subject,
      text: input.text,
      html: input.html,
    });
  }
}
