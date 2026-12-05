import { productImage } from "./market.mjs";
export const sessionSeconds = 30 * 86400;
export const MAX_MEMBERS = 200;
import {
  randomInt,
  randomBytes,
  randomUUID,
  createHash,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { draw } from "./draw.mjs";
import { budgetCheck } from "./price.mjs";
import { notice, bot, tgLang, overBudget, LANGS } from "./notices.mjs";
const id = () => randomUUID();
const now = () => Date.now();
const fail = (message, status = 400) => {
  throw Object.assign(new Error(message), { status });
};
const text = (x, max = 200) =>
  typeof x === "string" ? x.trim().slice(0, max) : "";
const emailOf = (x) => text(x, 254).toLowerCase();
const validEmail = (x) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x);
// Telegram usernames: 5–32 chars, letters, digits, underscore, starting with a letter.
const tgOf = (x) => text(x, 40).replace(/^@/, "").toLowerCase();
const validTg = (x) => /^[a-z][a-z0-9_]{4,31}$/.test(x);
const hash = (x) => createHash("sha256").update(x).digest("hex");
const publicUser = (u) => ({ id: u.id, name: u.name, avatar: u.avatar });
const avatars = ["🦌", "🧝", "⛄", "🎅", "🦊", "🐻", "🐧", "🎄"];
function passHash(p, salt = randomBytes(16).toString("hex")) {
  return salt + ":" + scryptSync(p, salt, 64).toString("hex");
}
function passOk(p, stored) {
  const [salt, digest] = stored.split(":");
  return timingSafeEqual(
    Buffer.from(digest, "hex"),
    Buffer.from(passHash(p, salt).split(":")[1], "hex"),
  );
}
function session(s, u) {
  for (const [k, v] of Object.entries(s.sessions))
    if (v.expires <= now()) delete s.sessions[k];
  const token = randomBytes(32).toString("hex");
  s.sessions[hash(token)] = {
    user: u.id,
    expires: now() + sessionSeconds * 1000,
  };
  return { token };
}
function auth(s, token) {
  const sess = token && s.sessions[hash(token)];
  if (!sess || sess.expires <= now() || !s.users[sess.user])
    fail("Войдите в аккаунт.", 401);
  return s.users[sess.user];
}
function group(s, u, gid) {
  const g = Object.hasOwn(s.groups, gid) ? s.groups[gid] : null;
  if (!g || !Object.hasOwn(g.members, u.id)) fail("Группа не найдена.", 404);
  return g;
}
// --- Account confirmation -------------------------------------------------
// A new account stays "pending" until the person proves the address is theirs:
// a 6-digit code from the e-mail, or "Start" in the Telegram bot. Pending accounts
// disappear after 30 minutes, so nobody can hold someone else's address.
const PENDING_MS = 30 * 60000, CODE_MS = 10 * 60000, RESEND_MS = 60000, TRIES = 5;
const codeHash = (u, code) => hash(u.id + ":" + code);
const ownsEmail = (x) => x.email && x.emailOk !== false && !x.pending;
const ownsTg = (x) => x.telegram && x.tgChat && !x.pending;
function dropUser(s, uid) {
  delete s.users[uid];
  for (const [k, v] of Object.entries(s.sessions)) if (v.user === uid) delete s.sessions[k];
  for (const [k, v] of Object.entries(s.tgLinks || {})) if (v.user === uid) delete s.tgLinks[k];
  s.outbox = s.outbox.filter((j) => j.user !== uid || j.sent);
}
function dropExpiredPending(s) {
  for (const u of Object.values(s.users))
    if (u.pending && !(u.pendingUntil > now())) dropUser(s, u.id);
}
function mailCode(s, u, to, kind) {
  const code = String(randomInt(0, 1000000)).padStart(6, "0");
  const { title, body } = notice(kind, u.lang, { code });
  s.outbox.push({ id: id(), channel: "email", to, user: u.id, title, body, at: now(), sent: false });
  return code;
}
// Sends (or re-sends) the confirmation code for u.email.
function sendVerifyCode(s, u) {
  if (u.verify && now() - u.verify.sentAt < RESEND_MS)
    fail("Новый код можно отправить через минуту.", 429);
  const code = mailCode(s, u, u.email, "code");
  u.verify = { hash: codeHash(u, code), target: u.email, expires: now() + CODE_MS, tries: 0, sentAt: now() };
}
function checkCode(u, field, code) {
  const v = u[field];
  if (!v || v.expires <= now()) fail("Код устарел. Отправьте новый.");
  if (v.tries >= TRIES) fail("Слишком много неверных попыток. Отправьте новый код.", 429);
  const c = text(String(code ?? ""), 12).replace(/\s/g, "");
  if (!/^\d{6}$/.test(c) || codeHash(u, c) !== v.hash) {
    v.tries++;
    fail("Неверный код.");
  }
  return v;
}
// Person typed an e-mail or a Telegram username to sign in or reset the password.
function findByLogin(s, login) {
  const byEmail = /^[^@\s]+@/.test(login);
  const key = byEmail ? emailOf(login) : tgOf(login);
  if (!key) return null;
  const all = Object.values(s.users).filter((u) => (byEmail ? u.email === key : u.telegram === key));
  // Prefer the confirmed owner; an unconfirmed claim only matters to its own author.
  return all.find((u) => (byEmail ? ownsEmail(u) : ownsTg(u))) || all.find((u) => u.pending) || all[0] || null;
}
function host(g, u) {
  if (g.host !== u.id) fail("Только Санта может это сделать.", 403);
}
// Sends a notification in the recipient's language: in the app, and by Telegram or e-mail.
function notify(s, uid, kind, vars, key) {
  if (
    !s.users[uid] ||
    (key && s.notifications.some((n) => n.key === key && n.user === uid))
  )
    return;
  const { title, body } = notice(kind, s.users[uid].lang, vars);
  s.notifications.push({
    id: id(),
    user: uid,
    title,
    body,
    key,
    at: now(),
    read: false,
  });
  const u = s.users[uid];
  // Delivery goes to the channel the person chose; in-app notification is always kept.
  if (u.notify === "telegram") {
    if (u.tgChat)
      s.outbox.push({ id: id(), channel: "telegram", chat: u.tgChat, user: uid, title, body, at: now(), sent: false });
  } else if (u.email && u.emailOk !== false && !u.pending)
    s.outbox.push({ id: id(), channel: "email", to: u.email, user: uid, title, body, at: now(), sent: false });
}
// Telegram /start <token>: links the chat to the account that asked for the link.
export function telegramUpdate(s, update) {
  const msg = update && update.message;
  if (!msg || !msg.chat || msg.chat.type !== "private" || typeof msg.text !== "string") return null;
  const chat = msg.chat.id;
  const m = /^\/start(?:\s+([A-Za-z0-9_-]{16,64}))?\s*$/.exec(msg.text.trim());
  const lang = tgLang(msg.from && msg.from.language_code);
  if (!m) return { chat, text: bot("help", lang) };
  if (!m[1]) return { chat, text: bot("hello", lang) };
  s.tgLinks ??= {};
  const key = hash(m[1]);
  const link = s.tgLinks[key];
  for (const [k, v] of Object.entries(s.tgLinks)) if (v.expires <= now()) delete s.tgLinks[k];
  if (!link || link.expires <= now() || !s.users[link.user])
    return { chat, text: bot("expired", lang) };
  const u = s.users[link.user];
  const from = tgOf(msg.from && msg.from.username);
  if (u.telegram && from !== u.telegram)
    return { chat, text: bot("mismatch", u.lang || lang, { from: from || "—", expected: u.telegram }) };
  delete s.tgLinks[key];
  for (const other of Object.values(s.users)) if (other.tgChat === chat && other.id !== u.id) other.tgChat = null;
  u.tgChat = chat;
  if (u.pending && u.notify === "telegram") {
    u.pending = false;
    delete u.pendingUntil;
  }
  // The real owner of this username has confirmed it; unconfirmed claims by others are dropped.
  for (const x of Object.values(s.users))
    if (x.id !== u.id && x.telegram === u.telegram && !x.tgChat) {
      if (x.pending) dropUser(s, x.id);
      else x.telegram = "";
    }
  return { chat, text: bot("linked", u.lang || lang, { name: u.name }) };
}
const DAY = 86400000;
// Reminders before the gift exchange. Each one is sent once (keyed), whoever opens the site
// first or the daily cron triggers it. People who have not bought a gift yet get a nudge.
export function reminders(s, time = now()) {
  for (const g of Object.values(s.groups)) {
    const delta = g.giftAt - time;
    if (delta <= 0) continue;
    const vars = { group: g.name, at: g.giftAt, sum: g.budget };
    const ids = Object.keys(g.members);
    if (delta <= DAY)
      for (const uid of ids) notify(s, uid, "remind1", vars, g.id + ":reminder");
    else if (delta <= 3 * DAY)
      for (const uid of ids) notify(s, uid, "remind3", vars, g.id + ":remind3");
    if (!g.pairs) continue;
    for (const uid of ids) {
      if (g.members[uid].bought) continue;
      if (delta <= DAY) notify(s, uid, "nudge1", vars, g.id + ":nudge1");
      else if (delta <= 3 * DAY) notify(s, uid, "nudge3", vars, g.id + ":nudge3");
    }
  }
}
function runDraw(s, g) {
  g.pairs = draw(Object.keys(g.members), g.exclusions);
  for (const uid of Object.keys(g.members))
    notify(s, uid, "draw", { group: g.name }, g.id + ":draw");
}
// Automatic draw on the scheduled date (runs on any request and from cron).
// If the draw is impossible, the host is told once and can fix it and draw by hand.
export function autoDraw(s, time = now()) {
  for (const g of Object.values(s.groups)) {
    if (g.pairs || g.drawAt > time) continue;
    try {
      runDraw(s, g);
    } catch (e) {
      notify(
        s,
        g.host,
        /3/.test(e.message) ? "autodrawFew" : "autodrawImpossible",
        { group: g.name },
        g.id + ":autodraw-failed",
      );
    }
  }
}
function view(s, u, g) {
  const m = g.members[u.id];
  const target = g.pairs?.[u.id];
  const incoming =
    g.pairs && Object.keys(g.pairs).find((k) => g.pairs[k] === u.id);
  const messages = (giver, direction) =>
    (g.messages[giver] || []).map((x) => ({
      id: x.id,
      text: x.text,
      at: x.at,
      mine: direction === "out" ? x.role === "giver" : x.role === "receiver",
    }));
  return {
    id: g.id,
    name: g.name,
    budget: g.budget,
    drawAt: g.drawAt,
    giftAt: g.giftAt,
    host: g.host === u.id,
    code: g.code,
    drawn: !!g.pairs,
    members: Object.keys(g.members).map((k) => publicUser(s.users[k])),
    me: m,
    exclusions: g.host === u.id ? g.exclusions : [],
    target: target
      ? {
          ...publicUser(s.users[target]),
          wish: g.members[target].wish,
          coal: g.members[target].coal,
          size: g.members[target].size,
        }
      : null,
    chats: target
      ? { out: messages(u.id, "out"), in: messages(incoming, "in") }
      : null,
    revealed: !!g.revealed,
    reveal: g.revealed && g.pairs
      ? Object.entries(g.pairs)
          .filter(([a, b]) => s.users[a] && s.users[b])
          .map(([a, b]) => ({ giver: publicUser(s.users[a]), receiver: publicUser(s.users[b]) }))
      : null,
    progress: {
      total: Object.keys(g.members).length,
      bought: Object.values(g.members).filter((m) => m.bought).length,
      received: Object.values(g.members).filter((m) => m.received).length,
    },
  };
}
const emptyMember = () => ({
  wish: [],
  coal: "",
  size: "",
  bought: false,
  received: false,
});
const safeUrl = (x) => {
  if (!x) return "";
  try {
    const u = new URL(x);
    if (!u.username && !u.password && ["https:", "http:"].includes(u.protocol))
      return u.href;
  } catch {}
  fail("Укажите корректную ссылку http/https.");
};
export function action(s, a, b = {}, token = "", lang = "") {
  const L = LANGS.includes(lang) ? lang : "";
  dropExpiredPending(s);
  if (a === "register") {
    const name = text(b.name, 50),
      channel = b.channel === "telegram" ? "telegram" : "email",
      email = channel === "email" ? emailOf(b.email) : "",
      telegram = channel === "telegram" ? tgOf(b.telegram) : "",
      p = b.password;
    if (!name || typeof p !== "string" || p.length < 8 || p.length > 128)
      fail("Имя и пароль от 8 до 128 символов обязательны.");
    if (channel === "email" && !validEmail(email)) fail("Введите действующую почту.");
    if (channel === "telegram" && !validTg(telegram))
      fail("Введите username Telegram: 5–32 символа, латиница, цифры и _.");
    if (email && Object.values(s.users).some((u) => u.email === email && ownsEmail(u)))
      fail("Аккаунт с этой почтой уже существует.", 409);
    if (telegram && Object.values(s.users).some((u) => u.telegram === telegram && ownsTg(u)))
      fail("Аккаунт с этим Telegram уже существует.", 409);
    // An unconfirmed sign-up with the same address is replaced: only the owner can finish it.
    for (const x of Object.values(s.users))
      if (x.pending && ((email && x.email === email) || (telegram && x.telegram === telegram))) dropUser(s, x.id);
    const u = {
      id: id(), name, email, telegram, notify: channel, tgChat: null, password: passHash(p), avatar: "🦌",
      lang: L || "ru", pending: true, pendingUntil: now() + PENDING_MS, emailOk: channel === "email" ? false : undefined,
    };
    s.users[u.id] = u;
    if (channel === "email") sendVerifyCode(s, u);
    return session(s, u);
  }
  if (a === "login") {
    const u = findByLogin(s, text(b.login ?? b.email, 254));
    if (
      !u ||
      typeof b.password !== "string" ||
      b.password.length > 128 ||
      !passOk(b.password, u.password)
    )
      fail("Неверный логин или пароль.", 401);
    if (L) u.lang = L;
    return session(s, u);
  }
  // Forgot password: a code goes to the confirmed e-mail or Telegram of the account.
  // The answer is the same whether or not the account exists.
  if (a === "resetRequest") {
    const u = findByLogin(s, text(b.login, 254));
    if (u && !u.pending && (!u.reset || now() - u.reset.sentAt >= RESEND_MS)) {
      let code = "";
      if (ownsEmail(u) && /@/.test(String(b.login))) code = mailCode(s, u, u.email, "reset");
      else if (ownsTg(u) && !/@.+\./.test(String(b.login))) {
        code = String(randomInt(0, 1000000)).padStart(6, "0");
        const { title, body } = notice("reset", u.lang, { code });
        s.outbox.push({ id: id(), channel: "telegram", chat: u.tgChat, user: u.id, title, body, at: now(), sent: false });
      }
      if (code) u.reset = { hash: codeHash(u, code), expires: now() + CODE_MS, tries: 0, sentAt: now() };
    }
    return { sent: true };
  }
  if (a === "resetConfirm") {
    const u = findByLogin(s, text(b.login, 254));
    if (!u || u.pending || !u.reset) fail("Код устарел. Отправьте новый.");
    const p = b.password;
    if (typeof p !== "string" || p.length < 8 || p.length > 128)
      fail("Пароль от 8 до 128 символов.");
    checkCode(u, "reset", b.code);
    delete u.reset;
    u.password = passHash(p);
    for (const [k, v] of Object.entries(s.sessions)) if (v.user === u.id) delete s.sessions[k];
    if (L) u.lang = L;
    return session(s, u);
  }
  if (a === "logout") {
    if (token) delete s.sessions[hash(token)];
    return { logout: true };
  }
  const u = auth(s, token);
  if (u.pending && !["state", "verify", "resendCode", "telegramLink", "deleteAccount"].includes(a))
    fail("Сначала подтвердите аккаунт.", 403);
  // Notifications are written in the language the person last used on the site.
  if (L && u.lang !== L) u.lang = L;
  autoDraw(s);
  reminders(s);
  if (a === "lookup") return {};
  if (a === "state")
    return {
      renew: renew(s, token),
      user: {
        ...publicUser(u),
        email: u.email || "",
        telegram: u.telegram || "",
        notify: u.notify === "telegram" ? "telegram" : "email",
        tgLinked: !!u.tgChat,
        pending: !!u.pending,
        emailOk: u.emailOk !== false,
        codeSentAt: u.verify?.sentAt || 0,
        tgBot: process.env.TELEGRAM_BOT_USERNAME || "",
      },
      groups: Object.values(s.groups)
        .filter((g) => Object.hasOwn(g.members, u.id))
        .map((g) => view(s, u, g)),
      notifications: s.notifications
        .filter((n) => n.user === u.id)
        .map(({ id, title, body, at, read }) => ({ id, title, body, at, read }))
        .reverse(),
    };
  if (a === "readNotifications") {
    s.notifications.forEach((n) => {
      if (n.user === u.id) n.read = true;
    });
    return {};
  }
  if (a === "verify") {
    const v = checkCode(u, "verify", b.code);
    // The address is confirmed: other unconfirmed claims to it are removed.
    for (const x of Object.values(s.users))
      if (x.id !== u.id && x.email === v.target && !ownsEmail(x)) {
        if (x.pending) dropUser(s, x.id);
        else x.email = "";
      }
    u.email = v.target;
    u.emailOk = true;
    delete u.verify;
    if (u.pending) {
      u.pending = false;
      delete u.pendingUntil;
    }
    return {};
  }
  if (a === "resendCode") {
    if (!u.email || (u.emailOk !== false && !u.pending)) return {};
    sendVerifyCode(s, u);
    return {};
  }
  if (a === "profile") {
    const name = text(b.name, 50);
    if (!name || !avatars.includes(b.avatar))
      fail("Введите имя и выберите аватар.");
    u.name = name;
    u.avatar = b.avatar;
    return {};
  }
  if (a === "telegramLink") {
    const bot = process.env.TELEGRAM_BOT_USERNAME;
    if (!bot) fail("Telegram-бот ещё не настроен на сервере.", 503);
    s.tgLinks ??= {};
    for (const [k, v] of Object.entries(s.tgLinks))
      if (v.expires <= now() || v.user === u.id) delete s.tgLinks[k];
    const token = randomBytes(16).toString("hex");
    s.tgLinks[hash(token)] = { user: u.id, expires: now() + 3600000 };
    return { url: `https://t.me/${bot}?start=${token}` };
  }
  if (a === "notifyChannel") {
    const channel = b.channel === "telegram" ? "telegram" : "email";
    if (channel === "email") {
      const email = emailOf(b.email ?? u.email);
      if (!validEmail(email)) fail("Введите действующую почту.");
      if (Object.values(s.users).some((x) => x.id !== u.id && x.email === email && ownsEmail(x)))
        fail("Эта почта уже занята.", 409);
      if (email !== u.email || u.emailOk === false) {
        // A new address works only after the code from it is entered.
        u.email = email;
        u.emailOk = false;
        delete u.verify;
        sendVerifyCode(s, u);
        u.notify = "email";
        return { verify: true };
      }
    } else {
      const tg = tgOf(b.telegram ?? u.telegram);
      if (!validTg(tg)) fail("Введите username Telegram: 5–32 символа, латиница, цифры и _.");
      if (Object.values(s.users).some((x) => x.id !== u.id && x.telegram === tg && ownsTg(x)))
        fail("Этот Telegram уже занят.", 409);
      if (tg !== u.telegram) u.tgChat = null;
      u.telegram = tg;
    }
    u.notify = channel;
    return {};
  }
  if (a === "deleteAccount") {
    if (
      typeof b.password !== "string" ||
      b.password.length > 128 ||
      !passOk(b.password, u.password)
    )
      fail("Подтвердите пароль.", 403);
    for (const g of Object.values(s.groups)) {
      if (!g.members[u.id]) continue;
      if (g.host === u.id || g.pairs) {
        delete s.groups[g.id];
      } else {
        delete g.members[u.id];
        g.exclusions = g.exclusions.filter((x) => !x.includes(u.id));
      }
    }
    delete s.users[u.id];
    for (const [k, v] of Object.entries(s.sessions))
      if (v.user === u.id) delete s.sessions[k];
    s.notifications = s.notifications.filter((n) => n.user !== u.id);
    s.outbox = s.outbox.filter((n) => n.user !== u.id && (!u.email || n.to !== u.email));
    for (const [k, v] of Object.entries(s.tgLinks || {})) if (v.user === u.id) delete s.tgLinks[k];
    return { logout: true };
  }
  if (a === "create") {
    const name = text(b.name, 80),
      budget = Number(b.budget),
      drawAt = Date.parse(b.drawAt),
      giftAt = Date.parse(b.giftAt);
    if (
      !name ||
      !Number.isFinite(budget) ||
      budget <= 0 ||
      budget > 100000000 ||
      !Number.isFinite(drawAt) ||
      !Number.isFinite(giftAt) ||
      giftAt < drawAt ||
      giftAt < now()
    )
      fail(
        "Проверьте название, бюджет и даты. Вручение должно быть после жеребьёвки.",
      );
    const g = {
      id: id(),
      name,
      budget,
      drawAt,
      giftAt,
      host: u.id,
      code: randomBytes(6).toString("hex").toUpperCase(),
      members: { [u.id]: emptyMember() },
      exclusions: [],
      pairs: null,
      messages: {},
    };
    s.groups[g.id] = g;
    return { groupId: g.id };
  }
  if (a === "join") {
    const code = text(b.code, 40).toUpperCase();
    const g = Object.values(s.groups).find((g) => g.code === code);
    if (!g) fail("Такого кода нет.", 404);
    if (g.members[u.id]) return { groupId: g.id };
    if (g.pairs) fail("Жеребьёвка уже прошла.");
    if (Object.keys(g.members).length >= MAX_MEMBERS)
      fail(`В группе максимум ${MAX_MEMBERS} участников.`);
    g.members[u.id] = emptyMember();
    return { groupId: g.id };
  }
  const g = group(s, u, b.groupId);
  const m = g.members[u.id];
  if (a === "invite") {
    host(g, u);
    if (g.pairs) fail("Жеребьёвка уже прошла.");
    // One address or a pasted list (commas, spaces, new lines): bulk import for big groups.
    const raw = typeof b.emails === "string" ? b.emails : b.email;
    const emails = [
      ...new Set(
        (typeof raw === "string" ? raw.slice(0, 20000) : "")
          .split(/[\s,;]+/)
          .map(emailOf)
          .filter(Boolean),
      ),
    ];
    if (!emails.length || emails.some((e) => !validEmail(e)))
      fail("Проверьте адреса: одна почта или список через запятую.");
    if (emails.length > 200) fail("За раз можно пригласить до 200 человек.");
    const sentLastHour = s.outbox.filter(
      (x) => x.inviteBy === u.id && now() - x.at < 3600000,
    ).length;
    if (sentLastHour + emails.length > 250) fail("Лимит приглашений на час.");
    const url = process.env.APP_URL || "http://localhost:3000";
    const letter = notice("invite", u.lang, { group: g.name, code: g.code, link: `${url}/?code=${g.code}` });
    for (const email of emails)
      s.outbox.push({
        id: id(),
        channel: "email",
        to: email,
        title: letter.title,
        body: letter.body,
        at: now(),
        sent: false,
        inviteBy: u.id,
      });
    return { invited: emails.length };
  }
  if (a === "wish") {
    if (!Array.isArray(b.wish) || b.wish.length > 30)
      fail("Максимум 30 желаний.");
    if (
      b.wish.some(
        (w) =>
          !w ||
          typeof w.name !== "string" ||
          (w.url && (!w.name.trim() || w.url.length > 1000)),
      )
    )
      fail("Проверьте название и ссылку товара.");
    const before = m.wish;
    m.wish = b.wish
      .map((w) => ({
        name: text(w.name, 100),
        comment: text(w.comment, 300),
        url: safeUrl(text(w.url, 1000)),
        price: text(w.price, 40),
        image: productImage(w.image),
      }))
      .filter((w) => w.name);
    // Every wish must fit the group budget: the giver buys one of them.
    const tooExpensive = [];
    for (const w of m.wish) {
      const c = budgetCheck(w.price, g.budget);
      w.priceKzt = c.kzt;
      if (c.status === "over") tooExpensive.push(w);
    }
    if (tooExpensive.length) {
      m.wish = before;
      fail(overBudget(tooExpensive, g.budget, u.lang));
    }
    m.coal = text(b.coal, 500);
    m.size = text(b.size, 200);
    return {};
  }
  if (a === "exclude") {
    host(g, u);
    if (g.pairs) fail("Жеребьёвка уже прошла.");
    const { first, second } = b;
    if (
      first === second ||
      !Object.hasOwn(g.members, first) ||
      !Object.hasOwn(g.members, second)
    )
      fail("Выберите разных участников.");
    const i = g.exclusions.findIndex(
      (x) => x.includes(first) && x.includes(second),
    );
    if (i >= 0) g.exclusions.splice(i, 1);
    else g.exclusions.push([first, second]);
    return {};
  }
  if (a === "excludeGroup") {
    // A family or couple: nobody inside the set gives to anyone else inside it.
    host(g, u);
    if (g.pairs) fail("Жеребьёвка уже прошла.");
    const ids = Array.isArray(b.ids) ? [...new Set(b.ids)] : [];
    if (
      ids.length < 2 ||
      ids.length > 20 ||
      ids.some((x) => typeof x !== "string" || !Object.hasOwn(g.members, x))
    )
      fail("Отметьте от 2 до 20 участников.");
    for (let i = 0; i < ids.length; i++)
      for (let j = i + 1; j < ids.length; j++)
        if (!g.exclusions.some((x) => x.includes(ids[i]) && x.includes(ids[j])))
          g.exclusions.push([ids[i], ids[j]]);
    return {};
  }
  if (a === "reveal") {
    host(g, u);
    if (!g.pairs) fail("Сначала жеребьёвка.");
    if (g.revealed) return {};
    g.revealed = true;
    for (const uid of Object.keys(g.members))
      notify(s, uid, "reveal", { group: g.name }, g.id + ":reveal");
    return {};
  }
  if (a === "draw") {
    host(g, u);
    if (g.pairs) fail("Жеребьёвка уже прошла.");
    try {
      runDraw(s, g);
    } catch (e) {
      fail(e.message);
    }
    return {};
  }
  if (a === "message") {
    if (!g.pairs) fail("Сначала жеребьёвка.");
    const body = text(b.text, 1000);
    if (!body || !["in", "out"].includes(b.direction))
      fail("Введите сообщение.");
    const giver =
      b.direction === "out"
        ? u.id
        : Object.keys(g.pairs).find((k) => g.pairs[k] === u.id);
    const role = b.direction === "out" ? "giver" : "receiver";
    const dest = role === "giver" ? g.pairs[giver] : giver;
    (g.messages[giver] ??= []).push({ id: id(), role, text: body, at: now() });
    notify(s, dest, "message", { group: g.name });
    return {};
  }
  if (a === "status") {
    if (!g.pairs) fail("Сначала жеребьёвка.");
    if (b.kind === "bought") m.bought = !!b.value;
    else if (b.kind === "received") m.received = !!b.value;
    else fail("Неизвестный статус.");
    return {};
  }
  fail("Неизвестное действие.", 404);
}

function renew(s, token) {
  const session = s.sessions[hash(token)];
  if (session.expires - now() > (sessionSeconds - 86400) * 1000) return false;
  session.expires = now() + sessionSeconds * 1000;
  return true;
}
