// Telegram bot setup.
//   node scripts/telegram.mjs webhook   — production: point the bot at APP_URL/api/telegram
//   node scripts/telegram.mjs poll      — local dev: fetch updates and forward them to localhost
const token = process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
const app = (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');
if (!token || !secret) {
  console.error('Нужны TELEGRAM_BOT_TOKEN и TELEGRAM_WEBHOOK_SECRET (в .env.local или в окружении).');
  process.exit(1);
}
const api = async (method, body = {}) => {
  const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return r.json();
};
const mode = process.argv[2];
if (mode === 'webhook') {
  const res = await api('setWebhook', { url: `${app}/api/telegram`, secret_token: secret, allowed_updates: ['message'] });
  console.log(res.ok ? `Webhook установлен: ${app}/api/telegram` : res);
} else if (mode === 'poll') {
  const local = process.env.LOCAL_URL || 'http://localhost:3000';
  await api('deleteWebhook');
  console.log(`Слушаю бота и пересылаю сообщения на ${local}. Остановить: Ctrl+C`);
  let offset = 0;
  for (;;) {
    const res = await api('getUpdates', { offset, timeout: 25, allowed_updates: ['message'] }).catch(() => ({ ok: false }));
    if (!res.ok) { await new Promise((r) => setTimeout(r, 3000)); continue; }
    for (const u of res.result) {
      offset = u.update_id + 1;
      await fetch(`${local}/api/telegram`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-telegram-bot-api-secret-token': secret }, body: JSON.stringify(u) }).catch((e) => console.error('Сайт не отвечает:', e.message));
    }
  }
} else {
  console.log('Использование: node scripts/telegram.mjs webhook | poll');
}
