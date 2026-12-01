import nodemailer from 'nodemailer';
import { config } from '../config.js';

type AlertMessage = {
  subject: string;
  text: string;
};

async function sendWebhook(
  url: string,
  text: string,
  provider: 'discord' | 'slack',
) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(provider === 'discord' ? { content: text } : { text }),
    signal: AbortSignal.timeout(5_000),
  });

  if (!response.ok) {
    throw new Error(`Alert webhook returned HTTP ${response.status}.`);
  }
}

async function sendEmail({ subject, text }: AlertMessage) {
  if (
    !config.SMTP_HOST ||
    !config.SMTP_USER ||
    !config.SMTP_PASSWORD ||
    !config.SMTP_FROM ||
    !config.ALERT_EMAIL
  ) {
    return;
  }

  const transporter = nodemailer.createTransport({
    host: config.SMTP_HOST,
    port: config.SMTP_PORT,
    secure: config.SMTP_PORT === 465,
    auth: {
      user: config.SMTP_USER,
      pass: config.SMTP_PASSWORD,
    },
  });

  await transporter.sendMail({
    from: config.SMTP_FROM,
    to: config.ALERT_EMAIL,
    subject,
    text,
  });
}

export async function sendIncidentAlert(message: AlertMessage) {
  const tasks: Promise<void>[] = [];
  if (config.DISCORD_WEBHOOK_URL) {
    tasks.push(
      sendWebhook(config.DISCORD_WEBHOOK_URL, message.text, 'discord'),
    );
  }
  if (config.SLACK_WEBHOOK_URL) {
    tasks.push(sendWebhook(config.SLACK_WEBHOOK_URL, message.text, 'slack'));
  }
  if (config.SMTP_HOST) {
    tasks.push(sendEmail(message));
  }

  const outcomes = await Promise.allSettled(tasks);
  for (const outcome of outcomes) {
    if (outcome.status === 'rejected') {
      console.error('Unable to deliver monitoring alert:', outcome.reason);
    }
  }
}
