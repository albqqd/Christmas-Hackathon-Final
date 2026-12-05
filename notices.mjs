// Notification texts (in the app, Telegram and e-mail) in the recipient's language.
export const LANGS = ["ru", "kk", "en"];
const LOCALE = { ru: "ru-RU", kk: "kk-KZ", en: "en-GB" };
const TZ = () => process.env.APP_TZ || "Asia/Almaty";

// "28 декабря в 15:00" / "28 желтоқсан, 15:00" / "28 December at 15:00"
export function when(ms, lang = "ru") {
  const loc = LOCALE[lang] || LOCALE.ru;
  const d = new Intl.DateTimeFormat(loc, { day: "numeric", month: "long", timeZone: TZ() }).format(ms);
  const t = new Intl.DateTimeFormat(loc, { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: TZ() }).format(ms);
  return lang === "en" ? `${d} at ${t}` : lang === "kk" ? `${d}, ${t}` : `${d} в ${t}`;
}
export const money = (n, lang = "ru") => new Intl.NumberFormat(LOCALE[lang] || LOCALE.ru).format(n) + " ₸";

const T = {
  draw: {
    ru: ["Санта распределил подарки!", "Откройте группу «{group}», чтобы узнать своего получателя."],
    kk: ["Санта сыйлықтарды бөлді!", "Алушыңызды білу үшін «{group}» тобын ашыңыз."],
    en: ["Santa has drawn the pairs!", "Open the group “{group}” to see your recipient."],
  },
  remind1: {
    ru: ["Скоро вручение!", "Группа «{group}»: вручение {date} — осталось меньше суток."],
    kk: ["Сыйлық тапсыру жақында!", "«{group}» тобы: сыйлық тапсыру — {date}, бір тәулікке жетпейді."],
    en: ["The gift exchange is soon!", "Group “{group}”: the exchange is on {date} — less than a day to go."],
  },
  remind3: {
    ru: ["Через 3 дня вручение", "Группа «{group}»: вручение {date}."],
    kk: ["3 күннен кейін сыйлық тапсыру", "«{group}» тобы: сыйлық тапсыру — {date}."],
    en: ["Gift exchange in 3 days", "Group “{group}”: the exchange is on {date}."],
  },
  nudge1: {
    ru: ["Не забудьте подарок! 🎁", "Группа «{group}»: подарок для вашего получателя ещё не отмечен как купленный, а вручение уже {date}. Загляните в его вишлист — бюджет {budget}."],
    kk: ["Сыйлықты ұмытпаңыз! 🎁", "«{group}» тобы: алушыңызға сыйлық әлі алынды деп белгіленбеген, ал сыйлық тапсыру — {date}. Оның тілектер тізімін қараңыз, бюджет — {budget}."],
    en: ["Don't forget the gift! 🎁", "Group “{group}”: your recipient's gift is not marked as bought yet, and the exchange is on {date}. Check their wishlist — budget {budget}."],
  },
  nudge3: {
    ru: ["Пора выбрать подарок", "Группа «{group}»: до вручения 3 дня ({date}). Подарок ещё не отмечен как купленный — посмотрите вишлист получателя, бюджет {budget}."],
    kk: ["Сыйлық таңдайтын уақыт келді", "«{group}» тобы: сыйлық тапсыруға 3 күн қалды ({date}). Сыйлық әлі алынды деп белгіленбеген — алушының тілектер тізімін қараңыз, бюджет — {budget}."],
    en: ["Time to pick a gift", "Group “{group}”: 3 days to the exchange ({date}). The gift is not marked as bought yet — check your recipient's wishlist, budget {budget}."],
  },
  autodrawFew: {
    ru: ["Автожеребьёвка не прошла", "Группа «{group}»: для жеребьёвки нужны минимум 3 участника."],
    kk: ["Автожеребе өтпеді", "«{group}» тобы: жеребе үшін кемінде 3 қатысушы керек."],
    en: ["The automatic draw failed", "Group “{group}”: the draw needs at least 3 members."],
  },
  autodrawImpossible: {
    ru: ["Автожеребьёвка не прошла", "Группа «{group}»: с этими исключениями жеребьёвка невозможна. Уберите одно из ограничений."],
    kk: ["Автожеребе өтпеді", "«{group}» тобы: осы ерекшеліктермен жеребе мүмкін емес. Шектеулердің бірін алып тастаңыз."],
    en: ["The automatic draw failed", "Group “{group}”: the draw is impossible with these exclusions. Remove one of them."],
  },
  reveal: {
    ru: ["Тайное стало явным!", "Группа «{group}»: смотрите, кто кому дарил подарки."],
    kk: ["Құпия ашылды!", "«{group}» тобы: кім кімге сыйлық бергенін қараңыз."],
    en: ["The secret is out!", "Group “{group}”: see who gave gifts to whom."],
  },
  message: {
    ru: ["Новое тайное сообщение", "В группе «{group}» вас ждёт сообщение."],
    kk: ["Жаңа құпия хабар", "«{group}» тобында сізді хабар күтіп тұр."],
    en: ["New secret message", "A message is waiting for you in “{group}”."],
  },
  code: {
    ru: ["Код подтверждения: {code}", "Ваш код для Santa House: {code}. Он действует 10 минут. Если вы не регистрировались, просто проигнорируйте это письмо."],
    kk: ["Растау коды: {code}", "Santa House үшін кодыңыз: {code}. Ол 10 минут жарамды. Егер сіз тіркелмеген болсаңыз, бұл хатты елемеңіз."],
    en: ["Confirmation code: {code}", "Your Santa House code: {code}. It is valid for 10 minutes. If you did not sign up, just ignore this email."],
  },
  reset: {
    ru: ["Сброс пароля: {code}", "Код для нового пароля в Santa House: {code}. Он действует 10 минут. Если это были не вы, ничего не делайте — пароль останется прежним."],
    kk: ["Құпиясөзді қалпына келтіру: {code}", "Santa House-тағы жаңа құпиясөз коды: {code}. Ол 10 минут жарамды. Егер бұл сіз болмасаңыз, ештеңе істемеңіз — құпиясөз өзгермейді."],
    en: ["Password reset: {code}", "Your code for a new Santa House password: {code}. It is valid for 10 minutes. If this was not you, do nothing — your password stays the same."],
  },
  invite: {
    ru: ["Письмо от Санты", "Вас приглашают в «{group}». Код: {code}. {link}"],
    kk: ["Сантадан хат", "Сізді «{group}» тобына шақырады. Код: {code}. {link}"],
    en: ["A letter from Santa", "You are invited to “{group}”. Code: {code}. {link}"],
  },
};
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
export function notice(id, lang, vars = {}) {
  const l = LANGS.includes(lang) ? lang : "ru";
  const [title, body] = T[id][l];
  const v = { ...vars };
  if (typeof v.at === "number") v.date = when(v.at, l);
  if (typeof v.sum === "number") v.budget = money(v.sum, l);
  return { title: fill(title, v), body: fill(body, v) };
}

// Telegram bot replies.
const BOT = {
  help: {
    ru: "Я присылаю уведомления Тайного Санты. Чтобы подключиться, нажмите «Подключить Telegram» в приложении.",
    kk: "Мен Құпия Санта хабарламаларын жіберемін. Қосылу үшін қосымшада «Telegram-ды қосу» батырмасын басыңыз.",
    en: "I send Secret Santa notifications. To connect, press “Connect Telegram” in the app.",
  },
  hello: {
    ru: "Привет! Откройте приложение Тайный Санта и нажмите «Подключить Telegram» — я пришлю уведомления сюда.",
    kk: "Сәлем! Құпия Санта қосымшасын ашып, «Telegram-ды қосу» батырмасын басыңыз — хабарламаларды осында жіберемін.",
    en: "Hi! Open the Secret Santa app and press “Connect Telegram” — I will send notifications here.",
  },
  expired: {
    ru: "Ссылка устарела. Нажмите «Подключить Telegram» в приложении ещё раз.",
    kk: "Сілтеменің мерзімі өтті. Қосымшада «Telegram-ды қосу» батырмасын қайта басыңыз.",
    en: "This link has expired. Press “Connect Telegram” in the app again.",
  },
  mismatch: {
    ru: "Этот Telegram (@{from}) не совпадает с указанным в профиле (@{expected}). Откройте ссылку из нужного аккаунта или поменяйте username в профиле.",
    kk: "Бұл Telegram (@{from}) профильдегі аккаунтқа (@{expected}) сәйкес келмейді. Сілтемені дұрыс аккаунттан ашыңыз немесе профильдегі username-ді өзгертіңіз.",
    en: "This Telegram (@{from}) does not match the one in your profile (@{expected}). Open the link from that account or change the username in your profile.",
  },
  linked: {
    ru: "Готово, {name}! Уведомления Тайного Санты будут приходить сюда.",
    kk: "Дайын, {name}! Құпия Санта хабарламалары осында келеді.",
    en: "Done, {name}! Secret Santa notifications will come here.",
  },
};
export function bot(id, lang, vars = {}) {
  const l = LANGS.includes(lang) ? lang : "ru";
  return fill(BOT[id][l], vars);
}
// Language of a Telegram user from their app settings.
export const tgLang = (code) => (code?.startsWith("kk") ? "kk" : code?.startsWith("en") ? "en" : "ru");

// Wishlist save refused: some wishes cost more than the group budget.
export function overBudget(items, budget, lang = "ru") {
  const l = LANGS.includes(lang) ? lang : "ru";
  const cost = { ru: "«{name}» стоит ≈ {price}", kk: "«{name}» бағасы ≈ {price}", en: "“{name}” costs ≈ {price}" }[l];
  const tail = {
    ru: " — это больше бюджета группы ({budget}). Замените на вариант подешевле или уберите из списка.",
    kk: " — бұл топ бюджетінен ({budget}) асады. Арзанырақ нұсқаға ауыстырыңыз немесе тізімнен алып тастаңыз.",
    en: " — that is over the group budget ({budget}). Pick something cheaper or remove it from the list.",
  }[l];
  return items.map((w) => fill(cost, { name: w.name, price: money(w.priceKzt, l) })).join(", ") + fill(tail, { budget: money(budget, l) });
}
