import { transact } from './store.mjs';
import nodemailer from 'nodemailer';

// E-mail goes through Gmail (or any SMTP) when SMTP_USER and SMTP_PASS are set,
// otherwise through Resend when RESEND_API_KEY and MAIL_FROM are set.
const smtpOn = () => !!(process.env.SMTP_USER && process.env.SMTP_PASS);
const resendOn = () => !!(process.env.RESEND_API_KEY && process.env.MAIL_FROM);
let transport;
function smtp() {
  transport ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT || 465),
    secure: Number(process.env.SMTP_PORT || 465) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    pool: true,
    maxConnections: 3,
    connectionTimeout: 5000,
    socketTimeout: 8000,
  });
  return transport;
}

// Sends a message from the Telegram bot. Used for notifications and for replies to /start.
export async function sendTelegram(chat, text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return false;
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chat, text, disable_web_page_preview: true }),
      signal: AbortSignal.timeout(5000),
    });
    return r.ok;
  } catch {
    return false;
  }
}

async function sendEmail(job) {
  const text = job.body + '\n\n' + (process.env.APP_URL || '');
  if (smtpOn()) {
    try {
      await smtp().sendMail({
        from: `"Santa House" <${process.env.SMTP_USER}>`,
        to: job.to,
        subject: job.title,
        text,
        messageId: `<${job.id}@santa-house>`,
      });
      return true;
    } catch {
      return false;
    }
  }
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': job.id },
      body: JSON.stringify({ from: process.env.MAIL_FROM, to: [job.to], subject: job.title, text: job.body + '\n\n' + (process.env.APP_URL || '') }),
      signal: AbortSignal.timeout(5000),
    });
    return r.ok;
  } catch {
    return false;
  }
}

// Points the bot at this deployment once per server instance, so Telegram works right after deploy.
export async function ensureTelegramWebhook() {
  const token = process.env.TELEGRAM_BOT_TOKEN, secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const app = (process.env.APP_URL || '').replace(/\/$/, '');
  if (!process.env.VERCEL || !token || !secret || !app.startsWith('https://') || globalThis.__tgHook === app) return;
  globalThis.__tgHook = app;
  const url = `${app}/api/telegram`;
  try {
    const api = (m, body) => fetch(`https://api.telegram.org/bot${token}/${m}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}), signal: AbortSignal.timeout(4000) }).then((r) => r.json());
    const info = await api('getWebhookInfo');
    if (info?.result?.url !== url) await api('setWebhook', { url, secret_token: secret, allowed_updates: ['message'] });
  } catch {
    globalThis.__tgHook = undefined;
  }
}

// Delivers queued notifications: e-mail through Gmail SMTP or Resend, Telegram through the bot.
// Keeps going in batches (big groups after a draw) but stops after a few seconds.
export async function flushMail(budgetMs = 8000) {
  const email = smtpOn() || resendOn();
  const telegram = !!process.env.TELEGRAM_BOT_TOKEN;
  if (!email && !telegram) return { configured: false, sent: 0 };
  const started = Date.now();
  let sent = 0;
  for (;;) {
    const jobs = await transact((s) => {
      const jobs = s.outbox
        .filter((j) => !j.sent && (!j.claim || Date.now() - j.claim > 120000))
        .filter((j) => (j.channel === 'telegram' ? telegram : email))
        .slice(0, 20);
      for (const j of jobs) j.claim = Date.now();
      return jobs.map((j) => ({ ...j }));
    });
    if (!jobs.length) break;
    const results = await Promise.all(jobs.map((job) =>
      job.channel === 'telegram'
        ? sendTelegram(job.chat, `${job.title}\n\n${job.body}\n${process.env.APP_URL || ''}`)
        : sendEmail(job)));
    await transact((s) => {
      jobs.forEach((job, i) => {
        const j = s.outbox.find((x) => x.id === job.id);
        if (j) { j.sent = results[i]; j.claim = results[i] ? 0 : Date.now(); }
      });
      // Keep the queue small: drop delivered messages older than a week.
      s.outbox = s.outbox.filter((j) => !j.sent || Date.now() - j.at < 7 * 86400000);
    });
    sent += results.filter(Boolean).length;
    if (results.every((x) => !x) || Date.now() - started > budgetMs) break;
  }
  return { configured: true, sent };
}
