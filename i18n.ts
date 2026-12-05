// Interface languages: Russian (source text), Kazakh and English.
// t("Русский текст", { n: 3 }) returns the text in the current language; {name} placeholders are filled in.
// A text missing from the dictionary falls back to Russian, so nothing ever shows up empty.
export type Lang = "ru" | "kk" | "en";
export const LANGS: { id: Lang; label: string; name: string }[] = [
  { id: "kk", label: "ҚАЗ", name: "Қазақша" },
  { id: "ru", label: "РУС", name: "Русский" },
  { id: "en", label: "ENG", name: "English" },
];
export const LOCALE: Record<Lang, string> = {
  ru: "ru-RU",
  kk: "kk-KZ",
  en: "en-GB",
};

// Some browsers ship without Kazakh locale data, so Kazakh dates are built by hand
// and numbers use the same "10 000" grouping as Russian.
const KK_MONTHS = ["қаң.", "ақп.", "нау.", "сәу.", "мам.", "мау.", "шіл.", "там.", "қыр.", "қаз.", "қар.", "жел."];
export function formatMoney(n: number) {
  return new Intl.NumberFormat(current === "en" ? "en-GB" : "ru-RU").format(n) + " ₸";
}
export function formatDate(ms: number) {
  if (current !== "kk")
    return new Intl.DateTimeFormat(LOCALE[current], { dateStyle: "medium", timeStyle: "short" }).format(ms);
  const d = new Date(ms);
  const hm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return `${d.getFullYear()} ж. ${d.getDate()} ${KK_MONTHS[d.getMonth()]}, ${hm}`;
}

let current: Lang = "ru";
export const getLang = () => current;
export function setLang(lang: Lang) {
  current = lang;
}
// Saved choice, otherwise the browser language.
export function initialLang(): Lang {
  try {
    const saved = localStorage.getItem("lang");
    if (saved === "ru" || saved === "kk" || saved === "en") return saved;
  } catch {}
  const nav = (typeof navigator !== "undefined" && navigator.language) || "";
  if (nav.startsWith("kk")) return "kk";
  if (nav.startsWith("en")) return "en";
  return "ru";
}

type Entry = { kk: string; en: string };
const fill = (s: string, vars?: Record<string, string | number>) =>
  vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s;

export function t(ru: string, vars?: Record<string, string | number>) {
  const e = current === "ru" ? undefined : DICT[ru];
  return fill(e ? e[current as "kk" | "en"] : ru, vars);
}

// Messages that come from the server in Russian. Exact texts go through the dictionary,
// texts with names or numbers inside are matched by pattern.
const PATTERNS: { re: RegExp; kk: string; en: string }[] = [
  {
    re: /^В группе максимум (\d+) участников\.$/,
    kk: "Топта ең көбі $1 қатысушы бола алады.",
    en: "A group can have at most $1 members.",
  },
  {
    re: /^(.+) — это больше бюджета группы \((.+)\)\. Замените на вариант подешевле или уберите из списка\.$/,
    kk: "$1 — бұл топ бюджетінен ($2) асады. Арзанырақ нұсқаға ауыстырыңыз немесе тізімнен алып тастаңыз.",
    en: "$1 — that is over the group budget ($2). Pick something cheaper or remove it from the list.",
  },
];
export function tServer(msg: string) {
  if (current === "ru" || !msg) return msg;
  if (DICT[msg]) return DICT[msg][current as "kk" | "en"];
  for (const p of PATTERNS)
    if (p.re.test(msg)) {
      let out = msg.replace(p.re, p[current as "kk" | "en"]);
      // Item names stay as typed; translate the "стоит ≈" part inside.
      out = out.replace(/«([^»]+)» стоит ≈ /g, current === "kk" ? "«$1» бағасы ≈ " : "“$1” costs ≈ ");
      return out;
    }
  return msg;
}

const DICT: Record<string, Entry> = {
  // Avatars
  Олень: { kk: "Бұғы", en: "Reindeer" },
  Эльф: { kk: "Эльф", en: "Elf" },
  Какао: { kk: "Какао", en: "Cocoa" },
  Санта: { kk: "Санта", en: "Santa" },
  Пряник: { kk: "Прянік", en: "Gingerbread" },
  Леденец: { kk: "Кәмпит таяқша", en: "Candy cane" },
  Гринч: { kk: "Гринч", en: "Grinch" },
  Венок: { kk: "Шырша гүлшоғы", en: "Wreath" },
  "Аватар {name}": { kk: "Аватар: {name}", en: "Avatar: {name}" },

  // Telegram
  "Подключите Telegram": { kk: "Telegram-ды қосыңыз", en: "Connect Telegram" },
  "Уведомления будут приходить @{user}. Откроется бот — нажмите в нём «Start», и всё готово.": {
    kk: "Хабарламалар @{user} аккаунтына келеді. Бот ашылады — онда «Start» батырмасын басыңыз, болды.",
    en: "Notifications will go to @{user}. The bot will open — press “Start” there and you are all set.",
  },
  "Подключить Telegram": { kk: "Telegram-ды қосу", en: "Connect Telegram" },

  // Network and general
  "Сервер не ответил. Попробуй ещё раз.": {
    kk: "Сервер жауап бермеді. Қайталап көріңіз.",
    en: "The server did not respond. Please try again.",
  },
  "Не удалось обновить данные. Проверь соединение.": {
    kk: "Деректерді жаңарту мүмкін болмады. Интернетті тексеріңіз.",
    en: "Could not refresh. Check your connection.",
  },
  "Проверь соединение и повтори запрос.": {
    kk: "Интернетті тексеріп, қайталап көріңіз.",
    en: "Check your connection and try again.",
  },
  "Скопировано!": { kk: "Көшірілді!", en: "Copied!" },
  "Скопируйте код вручную.": { kk: "Кодты қолмен көшіріңіз.", en: "Copy the code manually." },
  "Дом Санты — главная": { kk: "Санта үйі — басты бет", en: "Santa House — home" },
  Уведомления: { kk: "Хабарламалар", en: "Notifications" },
  Профиль: { kk: "Профиль", en: "Profile" },
  Загрузка: { kk: "Жүктелуде", en: "Loading" },
  "Загрузка…": { kk: "Жүктелуде…", en: "Loading…" },
  "← Назад": { kk: "← Артқа", en: "← Back" },
  Закрыть: { kk: "Жабу", en: "Close" },
  Сохранить: { kk: "Сақтау", en: "Save" },
  Язык: { kk: "Тіл", en: "Language" },

  // Sign up / sign in
  Регистрация: { kk: "Тіркелу", en: "Sign up" },
  Вход: { kk: "Кіру", en: "Sign in" },
  Имя: { kk: "Аты", en: "Name" },
  "Как тебя зовут?": { kk: "Атыңыз кім?", en: "What is your name?" },
  "Куда присылать уведомления?": { kk: "Хабарламаларды қайда жіберейік?", en: "Where should we send notifications?" },
  Почта: { kk: "Пошта", en: "Email" },
  "Электронная почта": { kk: "Электрондық пошта", en: "Email" },
  "Username в Telegram": { kk: "Telegram-дағы username", en: "Telegram username" },
  "5–32 символа: латиница, цифры и _": {
    kk: "5–32 таңба: латын әріптері, сандар және _",
    en: "5–32 characters: Latin letters, digits and _",
  },
  "После регистрации подключите бота — одна кнопка.": {
    kk: "Тіркелгеннен кейін ботты қосыңыз — бір ғана батырма.",
    en: "After signing up, connect the bot — just one button.",
  },
  "Почта или @username Telegram": { kk: "Пошта немесе Telegram @username", en: "Email or Telegram @username" },
  "name@example.com или @username": { kk: "name@example.com немесе @username", en: "name@example.com or @username" },
  Пароль: { kk: "Құпиясөз", en: "Password" },
  "От 8 символов": { kk: "Кемінде 8 таңба", en: "At least 8 characters" },
  Зарегистрироваться: { kk: "Тіркелу", en: "Sign up" },
  Войти: { kk: "Кіру", en: "Sign in" },
  "Уже есть аккаунт? Войти": { kk: "Аккаунтыңыз бар ма? Кіру", en: "Already have an account? Sign in" },
  "Нет аккаунта? Зарегистрироваться": { kk: "Аккаунтыңыз жоқ па? Тіркелу", en: "No account? Sign up" },

  // Groups
  "Мои группы": { kk: "Менің топтарым", en: "My groups" },
  "Создай группу или войди по коду.": {
    kk: "Топ құрыңыз немесе код арқылы қосылыңыз.",
    en: "Create a group or join with a code.",
  },
  "{n} участн.": { kk: "{n} қатысушы", en: "Members: {n}" },
  "+ Создать группу": { kk: "+ Топ құру", en: "+ Create a group" },
  "Ввести код": { kk: "Кодты енгізу", en: "Enter a code" },
  "← Все группы": { kk: "← Барлық топтар", en: "← All groups" },
  "Новая группа": { kk: "Жаңа топ", en: "New group" },
  "Санта тоже участвует в обмене.": {
    kk: "Санта да алмасуға қатысады.",
    en: "The Santa takes part in the exchange too.",
  },
  "Группа создана!": { kk: "Топ құрылды!", en: "Group created!" },
  Название: { kk: "Атауы", en: "Name" },
  "Например, 12 класс": { kk: "Мысалы, 12-сынып", en: "For example, Class 12" },
  "Бюджет подарка (₸)": { kk: "Сыйлық бюджеті (₸)", en: "Gift budget (₸)" },
  "Дата жеребьёвки": { kk: "Жеребе күні", en: "Draw date" },
  "Дата вручения": { kk: "Сыйлық тапсыру күні", en: "Gift exchange date" },
  "Создать группу": { kk: "Топ құру", en: "Create a group" },
  "Письмо от Санты": { kk: "Сантадан хат", en: "A letter from Santa" },
  "Введи код из приглашения.": { kk: "Шақырудағы кодты енгізіңіз.", en: "Enter the code from your invitation." },
  "Добро пожаловать!": { kk: "Қош келдіңіз!", en: "Welcome!" },
  "Код приглашения": { kk: "Шақыру коды", en: "Invitation code" },
  "Вступить в группу": { kk: "Топқа қосылу", en: "Join the group" },
  "← Мои группы": { kk: "← Менің топтарым", en: "← My groups" },
  "Жеребьёвка завершена": { kk: "Жеребе тартылды", en: "Draw completed" },
  "Сбор участников": { kk: "Қатысушылар жиналуда", en: "Gathering members" },
  "Разделы группы": { kk: "Топ бөлімдері", en: "Group sections" },
  Дом: { kk: "Үй", en: "Home" },
  Желания: { kk: "Тілектер", en: "Wishes" },
  Подарок: { kk: "Сыйлық", en: "Gift" },
  Чат: { kk: "Чат", en: "Chat" },
  Группа: { kk: "Топ", en: "Group" },
  Жеребьёвка: { kk: "Жеребе", en: "Draw" },
  Вручение: { kk: "Тапсыру", en: "Gift exchange" },
  "Участники ({n})": { kk: "Қатысушылар ({n})", en: "Members ({n})" },
  ты: { kk: "сіз", en: "you" },
  "Пригласить участников": { kk: "Қатысушыларды шақыру", en: "Invite members" },
  Копировать: { kk: "Көшіру", en: "Copy" },
  "Скопировать ссылку-приглашение": { kk: "Шақыру сілтемесін көшіру", en: "Copy invitation link" },
  "Приглашения отправлены.": { kk: "Шақырулар жіберілді.", en: "Invitations sent." },
  "Пригласить по почте": { kk: "Пошта арқылы шақыру", en: "Invite by email" },
  "anna@mail.kz, bolat@mail.kz — можно сразу весь список": {
    kk: "anna@mail.kz, bolat@mail.kz — бүкіл тізімді бірден енгізуге болады",
    en: "anna@mail.kz, bolat@mail.kz — you can paste the whole list",
  },
  "Отправить приглашения": { kk: "Шақыруларды жіберу", en: "Send invitations" },
  "Кто не дарит друг другу": { kk: "Бір-біріне сыйлық бермейтіндер", en: "Who should not draw each other" },
  "Отметьте пару или всю семью — внутри неё никто не вытянет своих.": {
    kk: "Жұпты немесе бүкіл отбасыны белгілеңіз — олар бір-бірін таңдап алмайды.",
    en: "Tick a couple or a whole family — nobody inside it will draw one of their own.",
  },
  "Исключение добавлено.": { kk: "Ерекшелік қосылды.", en: "Exclusion added." },
  "Не дарят друг другу": { kk: "Бір-біріне бермейді", en: "They do not draw each other" },
  "Удалить исключение": { kk: "Ерекшелікті жою", en: "Remove exclusion" },
  "Запустить жеребьёвку? После неё новые участники не смогут вступить.": {
    kk: "Жеребені бастау керек пе? Одан кейін жаңа қатысушылар қосыла алмайды.",
    en: "Start the draw? After it, new members cannot join.",
  },
  "Запустить жеребьёвку": { kk: "Жеребені бастау", en: "Start the draw" },
  "Нужно минимум 3 участника.": { kk: "Кемінде 3 қатысушы қажет.", en: "At least 3 members are needed." },
  "Общий прогресс": { kk: "Жалпы барыс", en: "Overall progress" },
  "Подарки куплены": { kk: "Сыйлықтар алынды", en: "Gifts bought" },
  "Подарки получены": { kk: "Сыйлықтар табысталды", en: "Gifts received" },
  "Узнать своего получателя": { kk: "Алушымды білу", en: "See my recipient" },
  "Кто кому дарил": { kk: "Кім кімге сыйлады", en: "Who gave to whom" },
  дарит: { kk: "сыйлайды", en: "gives to" },
  "Пары видны только вам самим. Когда подарки вручены, раскройте тайну для всей группы.": {
    kk: "Жұптарды әркім тек өзінікін көреді. Сыйлықтар табысталған соң, құпияны бүкіл топқа ашыңыз.",
    en: "Everyone sees only their own pair. Once gifts are handed out, reveal the secret to the whole group.",
  },
  "До вручения ещё есть время. Раскрыть пары для всех досрочно? Отменить будет нельзя.": {
    kk: "Сыйлық тапсыруға әлі уақыт бар. Жұптарды мерзімінен бұрын ашу керек пе? Мұны қайтару мүмкін емес.",
    en: "The exchange has not happened yet. Reveal the pairs to everyone early? This cannot be undone.",
  },
  "Раскрыть для всей группы, кто кому дарил? Отменить будет нельзя.": {
    kk: "Кім кімге сыйлағанын бүкіл топқа ашу керек пе? Мұны қайтару мүмкін емес.",
    en: "Reveal to the whole group who gave to whom? This cannot be undone.",
  },
  "Тайна раскрыта!": { kk: "Құпия ашылды!", en: "The secret is out!" },
  "Раскрыть тайну": { kk: "Құпияны ашу", en: "Reveal the secret" },
  "Это секрет до дня вручения — организатор раскроет пары, когда все получат подарки.": {
    kk: "Бұл сыйлық тапсыру күніне дейін құпия — барлығы сыйлығын алған соң ұйымдастырушы жұптарды ашады.",
    en: "It stays secret until the exchange — the organiser reveals the pairs once everyone has their gift.",
  },

  // Gift tab
  "Письмо сохранено!": { kk: "Тізім сақталды!", en: "Saved!" },
  "Твой секретный подарок": { kk: "Сіздің құпия сыйлығыңыз", en: "Your secret gift" },
  "Получатель появится после жеребьёвки.": {
    kk: "Алушы жеребеден кейін пайда болады.",
    en: "Your recipient appears after the draw.",
  },
  "Новогодний снежный шар": { kk: "Жаңажылдық қар шары", en: "New Year snow globe" },
  "Узнать получателя": { kk: "Алушыны білу", en: "Reveal my recipient" },
  "Твой получатель": { kk: "Сіздің алушыңыз", en: "Your recipient" },
  "Бюджет {sum}": { kk: "Бюджет: {sum}", en: "Budget: {sum}" },
  "Желания года": { kk: "Жылдың тілектері", en: "Wishes this year" },
  "Посмотреть товар ↗": { kk: "Тауарды көру ↗", en: "View item ↗" },
  "Получатель ещё не написал пожелания.": {
    kk: "Алушы әлі тілектерін жазбады.",
    en: "Your recipient has not written any wishes yet.",
  },
  "Уголь — не дарить": { kk: "Сыйламау керек", en: "Please do not give" },
  "Не указано": { kk: "Көрсетілмеген", en: "Not specified" },
  Размеры: { kk: "Өлшемдер", en: "Sizes" },
  Готовность: { kk: "Дайындық", en: "Status" },
  "Подарок получен": { kk: "Сыйлық алынды", en: "Gift received" },

  // Notifications screen
  "Зимняя почта": { kk: "Қысқы пошта", en: "Winter mail" },
  "Жеребьёвка, новые сообщения и напоминания о вручении.": {
    kk: "Жеребе, жаңа хабарлар және сыйлық тапсыру туралы еске салғыштар.",
    en: "The draw, new messages and gift exchange reminders.",
  },
  "Браузер не поддерживает уведомления.": {
    kk: "Браузер хабарламаларды қолдамайды.",
    en: "This browser does not support notifications.",
  },
  "Уведомления открытой вкладки включены.": {
    kk: "Ашық беттің хабарламалары қосылды.",
    en: "Notifications for this tab are on.",
  },
  "Разрешение не предоставлено.": { kk: "Рұқсат берілмеді.", en: "Permission was not granted." },
  "Нужен HTTPS или localhost.": { kk: "HTTPS немесе localhost қажет.", en: "HTTPS or localhost is required." },
  "Включить уведомления браузера": { kk: "Браузер хабарламаларын қосу", en: "Turn on browser notifications" },
  "Отметить всё прочитанным": { kk: "Барлығын оқылды деп белгілеу", en: "Mark all as read" },
  "Новых писем пока нет.": { kk: "Әзірге жаңа хат жоқ.", en: "No new mail yet." },
  Снег: { kk: "Қар", en: "Snow" },
  "Выключить снег": { kk: "Қарды өшіру", en: "Turn snow off" },
  "Включить снег": { kk: "Қарды қосу", en: "Turn snow on" },
  "Санта распределяет подарки": { kk: "Санта сыйлықтарды бөлуде", en: "Santa is handing out gifts" },
  "Санта в пути": { kk: "Санта жолда", en: "Santa is on the way" },
  Пропустить: { kk: "Өткізіп жіберу", en: "Skip" },

  // Countdown
  дней: { kk: "күн", en: "days" },
  часов: { kk: "сағат", en: "hours" },
  минут: { kk: "минут", en: "minutes" },
  секунд: { kk: "секунд", en: "seconds" },
  "До вручения": { kk: "Тапсыруға дейін", en: "Until the exchange" },
  "День подарков наступил!": { kk: "Сыйлық күні келді!", en: "Gift day is here!" },

  // Wishlist
  "Мой вишлист": { kk: "Менің тілектер тізімім", en: "My wishlist" },
  "Его увидит только твой Тайный Санта.": {
    kk: "Оны тек сіздің Құпия Сантаңыз көреді.",
    en: "Only your Secret Santa will see it.",
  },
  "Бюджет подарка": { kk: "Сыйлық бюджеті", en: "Gift budget" },
  "Каждое желание должно стоить не больше этой суммы.": {
    kk: "Әр тілектің бағасы осы сомадан аспауы керек.",
    en: "Each wish must cost no more than this.",
  },
  "✓ в бюджете: {n}": { kk: "✓ бюджетте: {n}", en: "✓ within budget: {n}" },
  "✕ дороже: {n}": { kk: "✕ қымбатырақ: {n}", en: "✕ over budget: {n}" },
  "? без цены: {n}": { kk: "? бағасыз: {n}", en: "? no price: {n}" },
  "+ Своё желание": { kk: "+ Өз тілегім", en: "+ My own wish" },
  "Из магазина": { kk: "Дүкеннен", en: "From a shop" },
  "Пока пусто. Добавьте своё желание или выберите товар в магазине.": {
    kk: "Әзірге бос. Өз тілегіңізді қосыңыз немесе дүкеннен тауар таңдаңыз.",
    en: "Nothing here yet. Add your own wish or pick an item from a shop.",
  },
  "Желание {n}": { kk: "{n}-тілек", en: "Wish {n}" },
  "Что подарить? Например, книга": { kk: "Не сыйлау керек? Мысалы, кітап", en: "What would you like? For example, a book" },
  "Удалить желание {n}": { kk: "{n}-тілекті жою", en: "Remove wish {n}" },
  Цена: { kk: "Бағасы", en: "Price" },
  "Цена, ₸": { kk: "Бағасы, ₸", en: "Price, ₸" },
  "✓ в бюджете": { kk: "✓ бюджетте", en: "✓ within budget" },
  "✕ дороже на {sum}": { kk: "✕ {sum} қымбат", en: "✕ {sum} over" },
  "укажите цену": { kk: "бағасын жазыңыз", en: "add a price" },
  "Найдите похожее до {sum} или удалите это желание.": {
    kk: "{sum} дейінгі ұқсас нұсқа табыңыз немесе бұл тілекті жойыңыз.",
    en: "Find something similar up to {sum} or remove this wish.",
  },
  "Ссылка и комментарий": { kk: "Сілтеме және түсініктеме", en: "Link and comment" },
  "+ ссылка, комментарий": { kk: "+ сілтеме, түсініктеме", en: "+ link, comment" },
  "Ссылка на товар": { kk: "Тауарға сілтеме", en: "Link to the item" },
  "Комментарий для Санты": { kk: "Сантаға түсініктеме", en: "A note for Santa" },
  "Цвет, модель, размер": { kk: "Түсі, моделі, өлшемі", en: "Colour, model, size" },
  "Что точно не дарить": { kk: "Нені сыйламау керек", en: "What not to give" },
  "Например, сладкое, свечи, алкоголь": {
    kk: "Мысалы, тәтті, шам, алкоголь",
    en: "For example, sweets, candles, alcohol",
  },
  "Размеры и особенности": { kk: "Өлшемдер мен ерекшеліктер", en: "Sizes and details" },
  "Размер одежды M, обувь 38, аллергия на шерсть": {
    kk: "Киім өлшемі M, аяқ киім 38, жүнге аллергия",
    en: "Clothes size M, shoes 38, allergic to wool",
  },
  "Одно желание дороже бюджета — ": { kk: "Бір тілек бюджеттен қымбат — ", en: "One wish is over budget — " },
  "Желаний дороже бюджета: {n} — ": { kk: "Бюджеттен қымбат тілектер: {n} — ", en: "Wishes over budget: {n} — " },
  "замените или удалите, и список сохранится.": {
    kk: "ауыстырыңыз немесе жойыңыз, сонда тізім сақталады.",
    en: "replace or remove them and the list will save.",
  },
  "Сохранить вишлист": { kk: "Тізімді сақтау", en: "Save wishlist" },
  "≈ {price} — дороже бюджета на {over}. Найдите вариант до {budget}.": {
    kk: "≈ {price} — бюджеттен {over} қымбат. {budget} дейінгі нұсқа табыңыз.",
    en: "≈ {price} — {over} over budget. Find something up to {budget}.",
  },
  "≈ {price} — в бюджете ✓": { kk: "≈ {price} — бюджетте ✓", en: "≈ {price} — within budget ✓" },

  // Chat
  "Пещера Гринча": { kk: "Гринч үңгірі", en: "The Grinch's cave" },
  "Чат откроется после жеребьёвки.": { kk: "Чат жеребеден кейін ашылады.", en: "The chat opens after the draw." },
  Получатель: { kk: "Алушы", en: "Recipient" },
  "Мой Санта": { kk: "Менің Сантам", en: "My Santa" },
  "Пока тихо. Напиши первое сообщение.": {
    kk: "Әзірге тыныш. Алғашқы хабарды жазыңыз.",
    en: "All quiet so far. Write the first message.",
  },
  Ты: { kk: "Сіз", en: "You" },
  "Тайный Санта": { kk: "Құпия Санта", en: "Secret Santa" },
  Сообщение: { kk: "Хабар", en: "Message" },
  "Тайное сообщение…": { kk: "Құпия хабар…", en: "Secret message…" },
  Отправить: { kk: "Жіберу", en: "Send" },
  "Не отправляй личные данные, если хочешь сохранить анонимность.": {
    kk: "Құпиялықты сақтағыңыз келсе, жеке деректеріңізді жібермеңіз.",
    en: "Do not share personal details if you want to stay anonymous.",
  },

  // Profile
  "Способ уведомлений сохранён.": { kk: "Хабарлама тәсілі сақталды.", en: "Notification settings saved." },
  "✓ Telegram подключён — уведомления приходят туда.": {
    kk: "✓ Telegram қосылды — хабарламалар сонда келеді.",
    en: "✓ Telegram is connected — notifications go there.",
  },
  "Telegram ещё не подключён.": { kk: "Telegram әлі қосылмаған.", en: "Telegram is not connected yet." },
  "Мой профиль": { kk: "Менің профилім", en: "My profile" },
  "Профиль сохранён.": { kk: "Профиль сақталды.", en: "Profile saved." },
  Выйти: { kk: "Шығу", en: "Sign out" },
  "Удалить аккаунт": { kk: "Аккаунтты жою", en: "Delete account" },
  "Удалить аккаунт навсегда?": { kk: "Аккаунтты біржола жою керек пе?", en: "Delete your account for good?" },
  "Аккаунт и связанные данные будут удалены. Созданные тобой группы и группы, где уже прошла жеребьёвка, будут закрыты для всех участников.": {
    kk: "Аккаунт пен оған қатысты деректер жойылады. Сіз құрған топтар және жеребе өтіп кеткен топтар барлық қатысушылар үшін жабылады.",
    en: "Your account and its data will be deleted. Groups you created and groups that have already had the draw will close for all members.",
  },
  "Подтверди пароль": { kk: "Құпиясөзді растаңыз", en: "Confirm your password" },
  "Удалить навсегда": { kk: "Біржола жою", en: "Delete for good" },

  // Landing
  "Открыть дверь домика": { kk: "Үйдің есігін ашу", en: "Open the cabin door" },
  Тайный: { kk: "Құпия", en: "Secret" },
  "Анонимный обмен подарками: жеребьёвка, вишлисты и тайный чат": {
    kk: "Жасырын сыйлық алмасу: жеребе, тілектер тізімі және құпия чат",
    en: "Anonymous gift exchange: the draw, wishlists and a secret chat",
  },
  "Открыть дверь": { kk: "Есікті ашу", en: "Open the door" },
  "← В лес": { kk: "← Орманға", en: "← To the forest" },
  "Кто вы в этом году?": { kk: "Биыл сіз кімсіз?", en: "Who are you this year?" },
  "Создать группу и позвать друзей": { kk: "Топ құрып, достарды шақыру", en: "Create a group and invite friends" },
  Гость: { kk: "Қонақ", en: "Guest" },
  "Меня пригласили — ввести код": { kk: "Мені шақырды — кодты енгізу", en: "I was invited — enter a code" },

  // Shop dialog
  "Фото товара": { kk: "Тауар суреті", en: "Item photo" },
  "Проверь данные и цену перед добавлением.": {
    kk: "Қоспас бұрын деректер мен бағаны тексеріңіз.",
    en: "Check the details and price before adding.",
  },
  "Магазин не отдал данные о товаре (Ozon и Temu часто так защищаются). Впишите название и цену сами — это 10 секунд.": {
    kk: "Дүкен тауар деректерін бермеді (Ozon мен Temu жиі осылай қорғалады). Атауы мен бағасын өзіңіз жазыңыз — 10 секунд.",
    en: "The shop did not share the item details (Ozon and Temu often block this). Type the name and price yourself — it takes 10 seconds.",
  },
  "Не удалось проверить ссылку. Попробуй ещё раз.": {
    kk: "Сілтемені тексеру мүмкін болмады. Қайталап көріңіз.",
    en: "Could not check the link. Please try again.",
  },
  "Подарок из магазина": { kk: "Дүкеннен сыйлық", en: "A gift from a shop" },
  "Поиск в новой вкладке": { kk: "Жаңа бетте іздеу", en: "Search in a new tab" },
  "Загружаем…": { kk: "Жүктеп жатырмыз…", en: "Loading…" },
  "Загрузить товар": { kk: "Тауарды жүктеу", en: "Load item" },
  "Название товара": { kk: "Тауар атауы", en: "Item name" },
  "Например, 8 000 ₸ или 1500 RUB": { kk: "Мысалы, 8 000 ₸ немесе 1500 RUB", en: "For example, 8 000 ₸ or 1500 RUB" },
  "≈ {price} — дороже бюджета группы ({budget}). Поищите вариант подешевле.": {
    kk: "≈ {price} — топ бюджетінен ({budget}) қымбат. Арзанырақ нұсқа іздеңіз.",
    en: "≈ {price} — over the group budget ({budget}). Look for something cheaper.",
  },
  "Цена не найдена — впишите её сами, чтобы проверить бюджет.": {
    kk: "Баға табылмады — бюджетті тексеру үшін оны өзіңіз жазыңыз.",
    en: "No price found — type it in to check the budget.",
  },
  "Добавить в желания": { kk: "Тілектерге қосу", en: "Add to wishes" },
  "После добавления нажмите «Сохранить вишлист».": {
    kk: "Қосқаннан кейін «Тізімді сақтау» батырмасын басыңыз.",
    en: "After adding, press “Save wishlist”.",
  },

  // Gift tree
  "Подарки под ёлкой": { kk: "Шырша астындағы сыйлықтар", en: "Gifts under the tree" },
  "Под ёлкой {n} из {total} подарков": {
    kk: "Шырша астында {total} сыйлықтың {n} дайын",
    en: "{n} of {total} gifts under the tree",
  },
  "+{n} подарков": { kk: "+{n} сыйлық", en: "+{n} gifts" },
  "Пока под ёлкой пусто.": { kk: "Әзірге шырша асты бос.", en: "Nothing under the tree yet." },
  "Все подарки готовы!": { kk: "Барлық сыйлық дайын!", en: "All gifts are ready!" },
  "С каждым готовым подарком ёлка становится праздничнее.": {
    kk: "Әр дайын сыйлықпен шырша мерекелік бола түседі.",
    en: "Each ready gift makes the tree more festive.",
  },
  "Имена дарителей не раскрываются.": { kk: "Сыйлаушылардың аты ашылмайды.", en: "Givers' names stay hidden." },
  "Подарок под ёлкой · отменить": { kk: "Сыйлық шырша астында · болдырмау", en: "Gift is under the tree · undo" },
  "Готов — положить подарок": { kk: "Дайын — сыйлықты қою", en: "Ready — put the gift down" },

  "Упряжка готова — подарки летят!": { kk: "Бұғылар дайын — сыйлықтар ұшып келеді!", en: "The team is ready — the gifts are flying!" },
  "Олени ждут, пока все подарки будут готовы.": {
    kk: "Бұғылар барлық сыйлық дайын болғанын күтіп тұр.",
    en: "The reindeer are waiting for every gift to be ready.",
  },

  // Account confirmation and password reset
  "Подтвердите Telegram": { kk: "Telegram-ды растаңыз", en: "Confirm your Telegram" },
  "Нажмите кнопку — откроется бот @{bot}. Нажмите в нём «Start», и аккаунт заработает.": {
    kk: "Батырманы басыңыз — @{bot} боты ашылады. Онда «Start» басыңыз, сонда аккаунт іске қосылады.",
    en: "Press the button — the @{bot} bot will open. Press “Start” there and your account will work.",
  },
  "Это защита: никто не сможет зарегистрироваться на ваш @{user}.": {
    kk: "Бұл қорғаныс: сіздің @{user} атыңызбен ешкім тіркеле алмайды.",
    en: "This is protection: nobody else can sign up with your @{user}.",
  },
  "Открыть бота": { kk: "Ботты ашу", en: "Open the bot" },
  "Ждём подтверждения… Страница обновится сама.": {
    kk: "Растауды күтудеміз… Бет өзі жаңарады.",
    en: "Waiting for confirmation… The page will update by itself.",
  },
  "Другой аккаунт — начать заново": { kk: "Басқа аккаунт — қайта бастау", en: "Another account — start over" },
  "Подтвердите почту": { kk: "Поштаңызды растаңыз", en: "Confirm your email" },
  "Мы отправили 6-значный код на {email}. Он действует 10 минут.": {
    kk: "{email} поштасына 6 таңбалы код жібердік. Ол 10 минут жарамды.",
    en: "We sent a 6-digit code to {email}. It is valid for 10 minutes.",
  },
  "Почта подтверждена!": { kk: "Пошта расталды!", en: "Email confirmed!" },
  "Код из письма": { kk: "Хаттағы код", en: "Code from the email" },
  Подтвердить: { kk: "Растау", en: "Confirm" },
  "Новый код отправлен.": { kk: "Жаңа код жіберілді.", en: "A new code has been sent." },
  "Отправить код ещё раз через {s} с": { kk: "Кодты {s} с кейін қайта жіберу", en: "Resend the code in {s} s" },
  "Отправить код ещё раз": { kk: "Кодты қайта жіберу", en: "Resend the code" },
  "Письма нет? Загляните в папку «Спам».": { kk: "Хат жоқ па? «Спам» қалтасын қараңыз.", en: "No email? Check your Spam folder." },
  "Другая почта — начать заново": { kk: "Басқа пошта — қайта бастау", en: "Different email — start over" },
  "← Назад ко входу": { kk: "← Кіруге оралу", en: "← Back to sign in" },
  "Новый пароль": { kk: "Жаңа құпиясөз", en: "New password" },
  "Прислать код": { kk: "Код жіберу", en: "Send a code" },
  "Если такой аккаунт есть, код уже пришёл на почту или в Telegram. Он действует 10 минут.": {
    kk: "Мұндай аккаунт болса, код поштаға немесе Telegram-ға келді. Ол 10 минут жарамды.",
    en: "If this account exists, the code is already in your email or Telegram. It is valid for 10 minutes.",
  },
  Код: { kk: "Код", en: "Code" },
  "Сменить пароль и войти": { kk: "Құпиясөзді өзгертіп, кіру", en: "Change password and sign in" },
  "Забыли пароль?": { kk: "Құпиясөзді ұмыттыңыз ба?", en: "Forgot your password?" },
  "Подтвердите новую почту: мы отправили код на {email}. Пока она не подтверждена, письма туда не приходят.": {
    kk: "Жаңа поштаны растаңыз: {email} поштасына код жібердік. Расталмайынша, хаттар ол жаққа келмейді.",
    en: "Confirm your new email: we sent a code to {email}. Until it is confirmed, no emails go there.",
  },
  "Сначала подтвердите аккаунт.": { kk: "Алдымен аккаунтты растаңыз.", en: "Please confirm your account first." },
  "Новый код можно отправить через минуту.": { kk: "Жаңа кодты бір минуттан кейін жіберуге болады.", en: "You can request a new code in a minute." },
  "Код устарел. Отправьте новый.": { kk: "Кодтың мерзімі өтті. Жаңасын жіберіңіз.", en: "The code has expired. Request a new one." },
  "Слишком много неверных попыток. Отправьте новый код.": {
    kk: "Қате әрекет тым көп. Жаңа код жіберіңіз.",
    en: "Too many wrong attempts. Request a new code.",
  },
  "Неверный код.": { kk: "Код қате.", en: "Wrong code." },
  "Пароль от 8 до 128 символов.": { kk: "Құпиясөз 8–128 таңба болуы керек.", en: "The password must be 8–128 characters." },

  // Server messages
  "Войдите в аккаунт.": { kk: "Аккаунтқа кіріңіз.", en: "Please sign in." },
  "Группа не найдена.": { kk: "Топ табылмады.", en: "Group not found." },
  "Только Санта может это сделать.": { kk: "Мұны тек Санта жасай алады.", en: "Only the Santa can do this." },
  "Укажите корректную ссылку http/https.": { kk: "Дұрыс http/https сілтемесін көрсетіңіз.", en: "Enter a valid http/https link." },
  "Имя и пароль от 8 до 128 символов обязательны.": {
    kk: "Аты және 8–128 таңбалы құпиясөз міндетті.",
    en: "A name and a password of 8–128 characters are required.",
  },
  "Введите действующую почту.": { kk: "Жарамды пошта енгізіңіз.", en: "Enter a valid email." },
  "Введите username Telegram: 5–32 символа, латиница, цифры и _.": {
    kk: "Telegram username енгізіңіз: 5–32 таңба, латын әріптері, сандар және _.",
    en: "Enter a Telegram username: 5–32 characters, Latin letters, digits and _.",
  },
  "Аккаунт с этой почтой уже существует.": { kk: "Бұл поштамен аккаунт бар.", en: "An account with this email already exists." },
  "Аккаунт с этим Telegram уже существует.": { kk: "Бұл Telegram-мен аккаунт бар.", en: "An account with this Telegram already exists." },
  "Неверный логин или пароль.": { kk: "Логин немесе құпиясөз қате.", en: "Wrong login or password." },
  "Введите имя и выберите аватар.": { kk: "Атыңызды енгізіп, аватар таңдаңыз.", en: "Enter a name and choose an avatar." },
  "Telegram-бот ещё не настроен на сервере.": { kk: "Telegram-бот серверде әлі бапталмаған.", en: "The Telegram bot is not set up on the server yet." },
  "Эта почта уже занята.": { kk: "Бұл пошта бос емес.", en: "This email is already taken." },
  "Этот Telegram уже занят.": { kk: "Бұл Telegram бос емес.", en: "This Telegram is already taken." },
  "Подтвердите пароль.": { kk: "Құпиясөзді растаңыз.", en: "Confirm your password." },
  "Такого кода нет.": { kk: "Мұндай код жоқ.", en: "There is no such code." },
  "Жеребьёвка уже прошла.": { kk: "Жеребе тартылып қойған.", en: "The draw has already happened." },
  "Проверьте адреса: одна почта или список через запятую.": {
    kk: "Мекенжайларды тексеріңіз: бір пошта немесе үтірмен бөлінген тізім.",
    en: "Check the addresses: one email or a comma-separated list.",
  },
  "За раз можно пригласить до 200 человек.": { kk: "Бір рет 200 адамға дейін шақыруға болады.", en: "You can invite up to 200 people at once." },
  "Лимит приглашений на час.": { kk: "Бір сағаттық шақыру шегі.", en: "Hourly invitation limit reached." },
  "Максимум 30 желаний.": { kk: "Ең көбі 30 тілек.", en: "Up to 30 wishes." },
  "Проверьте название и ссылку товара.": { kk: "Тауар атауы мен сілтемесін тексеріңіз.", en: "Check the item name and link." },
  "Выберите разных участников.": { kk: "Әртүрлі қатысушыларды таңдаңыз.", en: "Choose different members." },
  "Отметьте от 2 до 20 участников.": { kk: "2-ден 20-ға дейін қатысушыны белгілеңіз.", en: "Tick 2 to 20 members." },
  "Сначала жеребьёвка.": { kk: "Алдымен жеребе тартылуы керек.", en: "The draw comes first." },
  "Введите сообщение.": { kk: "Хабар жазыңыз.", en: "Type a message." },
  "Неизвестный статус.": { kk: "Белгісіз мәртебе.", en: "Unknown status." },
  "Неизвестное действие.": { kk: "Белгісіз әрекет.", en: "Unknown action." },
  "Нужна HTTPS-ссылка Ozon, Wildberries или Temu.": {
    kk: "Ozon, Wildberries немесе Temu HTTPS-сілтемесі қажет.",
    en: "An HTTPS link to Ozon, Wildberries or Temu is required.",
  },
  "Запрос отклонён.": { kk: "Сұрау қабылданбады.", en: "Request rejected." },
  "Слишком большой запрос.": { kk: "Сұрау тым үлкен.", en: "Request too large." },
  "Неверный запрос.": { kk: "Сұрау қате.", en: "Invalid request." },
  "Слишком много попыток. Повторите через минуту.": {
    kk: "Тым көп әрекет. Бір минуттан кейін қайталаңыз.",
    en: "Too many attempts. Try again in a minute.",
  },
  "Ошибка сервера. Проверьте конфигурацию.": { kk: "Сервер қатесі. Баптауларды тексеріңіз.", en: "Server error. Check the configuration." },
  "Проверьте название, бюджет и даты. Вручение должно быть после жеребьёвки.": {
    kk: "Атауын, бюджетін және күндерін тексеріңіз. Сыйлық тапсыру жеребеден кейін болуы керек.",
    en: "Check the name, budget and dates. The exchange must come after the draw.",
  },
  "С этими исключениями жеребьёвка невозможна. Уберите одно из ограничений.": {
    kk: "Осы ерекшеліктермен жеребе мүмкін емес. Шектеулердің бірін алып тастаңыз.",
    en: "The draw is impossible with these exclusions. Remove one of them.",
  },
  "Для жеребьёвки нужны минимум 3 разных участника.": {
    kk: "Жеребе үшін кемінде 3 түрлі қатысушы керек.",
    en: "The draw needs at least 3 different members.",
  },
};
