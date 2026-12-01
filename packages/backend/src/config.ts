import 'dotenv/config';
import { z } from 'zod';

const optionalValue = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().optional(),
);

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    DATABASE_URL: z.string().min(1),
    JWT_SECRET: z.string().min(32),
    FRONTEND_URL: z
      .string()
      .url()
      .transform((value) => new URL(value).origin)
      .default('http://localhost:5173'),
    CHECK_INTERVAL_MS: z.coerce.number().int().min(10_000).default(60_000),
    CHECK_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .min(1_000)
      .max(30_000)
      .default(10_000),
    MAX_SERVICES_PER_USER: z.coerce.number().int().min(1).max(500).default(50),
    SMTP_HOST: optionalValue,
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
    SMTP_USER: optionalValue,
    SMTP_PASSWORD: optionalValue,
    SMTP_FROM: optionalValue,
    ALERT_EMAIL: optionalValue,
    DISCORD_WEBHOOK_URL: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().url().optional(),
    ),
    SLACK_WEBHOOK_URL: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().url().optional(),
    ),
  })
  .superRefine((config, context) => {
    const smtpValues = [
      config.SMTP_HOST,
      config.SMTP_USER,
      config.SMTP_PASSWORD,
      config.SMTP_FROM,
      config.ALERT_EMAIL,
    ];
    const configuredSmtpValues = smtpValues.filter(Boolean).length;

    if (
      configuredSmtpValues > 0 &&
      configuredSmtpValues !== smtpValues.length
    ) {
      context.addIssue({
        code: 'custom',
        message:
          'SMTP_HOST, SMTP_USER, SMTP_PASSWORD, SMTP_FROM and ALERT_EMAIL must be configured together.',
        path: ['SMTP_HOST'],
      });
    }

    const discordWebhook = config.DISCORD_WEBHOOK_URL
      ? new URL(config.DISCORD_WEBHOOK_URL)
      : null;
    if (
      discordWebhook &&
      (discordWebhook.protocol !== 'https:' ||
        !['discord.com', 'discordapp.com'].includes(discordWebhook.hostname) ||
        !discordWebhook.pathname.startsWith('/api/webhooks/'))
    ) {
      context.addIssue({
        code: 'custom',
        message: 'Discord webhook URL must use discord.com or discordapp.com.',
        path: ['DISCORD_WEBHOOK_URL'],
      });
    }

    const slackWebhook = config.SLACK_WEBHOOK_URL
      ? new URL(config.SLACK_WEBHOOK_URL)
      : null;
    if (
      slackWebhook &&
      (slackWebhook.protocol !== 'https:' ||
        slackWebhook.hostname !== 'hooks.slack.com' ||
        !slackWebhook.pathname.startsWith('/services/'))
    ) {
      context.addIssue({
        code: 'custom',
        message: 'Slack webhook URL must use hooks.slack.com.',
        path: ['SLACK_WEBHOOK_URL'],
      });
    }
  });

export const config = envSchema.parse(process.env);
