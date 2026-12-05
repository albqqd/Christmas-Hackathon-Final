"use client";
import { useEffect, useState, useRef, FormEvent } from "react";
import { Market, ProductPreview } from "@/components/ui/market";
import { Cabin } from "@/components/ui/cabin";
import { GiftTree } from "@/components/ui/gift-tree";

import { ShinyButton } from "@/components/ui/shiny-button";
import { budgetCheck } from "@/lib/price.mjs";
import {
  t,
  tServer,
  setLang,
  getLang,
  initialLang,
  LANGS,
  formatMoney,
  formatDate,
  type Lang,
} from "@/lib/i18n";
// RU / KZ / EN buttons.
function LangSwitch({
  lang,
  change,
}: {
  lang: Lang;
  change: (l: Lang) => void;
}) {
  return (
    <div className="lang-switch" role="group" aria-label={t("Язык")}>
      {LANGS.map((l) => (
        <button
          key={l.id}
          type="button"
          lang={l.id}
          title={l.name}
          aria-pressed={lang === l.id}
          onClick={() => change(l.id)}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}
const sprites: Record<string, string> = {
  "🦌": "deer",
  "🧝": "elf",
  "⛄": "cocoa",
  "🎅": "santa",
  "🦊": "cookie",
  "🐻": "cane",
  "🐧": "grinch",
  "🎄": "wreath",
};
const labels: Record<string, string> = {
  deer: "Олень",
  elf: "Эльф",
  cocoa: "Какао",
  santa: "Санта",
  cookie: "Пряник",
  cane: "Леденец",
  grinch: "Гринч",
  wreath: "Венок",
};
function Pixel({ id }: { id: string }) {
  return (
    <img
      className="pixel"
      draggable="false"
      src={"/pixels/" + (sprites[id] || id) + ".svg"}
      alt=""
    />
  );
}
type Wish = {
  name: string;
  comment: string;
  url: string;
  price?: string;
  image?: string;
  priceKzt?: number | null;
};
type User = {
  id: string;
  name: string;
  avatar: string;
  email?: string;
  telegram?: string;
  notify?: "email" | "telegram";
  tgLinked?: boolean;
  tgBot?: string;
  pending?: boolean;
  emailOk?: boolean;
  codeSentAt?: number;
};
type Run = (a: string, b?: Record<string, unknown>, msg?: string) => Promise<any>;
// Seconds left before a new code may be sent (one per minute).
function useResendLeft(sentAt = 0) {
  const calc = () => Math.max(0, Math.ceil((sentAt + 60000 - Date.now()) / 1000));
  const [left, setLeft] = useState(calc);
  useEffect(() => {
    setLeft(calc());
    const timer = setInterval(() => setLeft(calc()), 1000);
    return () => clearInterval(timer);
  }, [sentAt]);
  return left;
}
function CodeInput() {
  return (
    <input
      name="code"
      required
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern="\d{6}"
      maxLength={6}
      placeholder="000000"
      className="code-input"
    />
  );
}
// New account: proves the e-mail (code) or the Telegram (Start in the bot) is really yours.
function VerifyAccount({ user, busy, run }: { user: User; busy: boolean; run: Run }) {
  const left = useResendLeft(user.codeSentAt);
  if (user.notify === "telegram")
    return (
      <section className="paper verify">
        <h2>
          <Pixel id="mail" />
          {t("Подтвердите Telegram")}
        </h2>
        <p>
          {t("Нажмите кнопку — откроется бот @{bot}. Нажмите в нём «Start», и аккаунт заработает.", {
            bot: user.tgBot || "",
          })}
        </p>
        <p className="muted">
          {t("Это защита: никто не сможет зарегистрироваться на ваш @{user}.", { user: user.telegram || "" })}
        </p>
        <button className="primary" disabled={busy} onClick={() => void connectTelegram(run)}>
          {t("Открыть бота")}
        </button>
        <p className="muted">{t("Ждём подтверждения… Страница обновится сама.")}</p>
        <button className="link" onClick={() => void run("logout")}>
          {t("Другой аккаунт — начать заново")}
        </button>
      </section>
    );
  return (
    <section className="paper verify">
      <h2>
        <Pixel id="mail" />
        {t("Подтвердите почту")}
      </h2>
      <p>{t("Мы отправили 6-значный код на {email}. Он действует 10 минут.", { email: user.email || "" })}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run("verify", formData(e), t("Почта подтверждена!"));
        }}
      >
        <label>
          {t("Код из письма")}
          <CodeInput />
        </label>
        <button className="primary" disabled={busy}>
          {t("Подтвердить")}
        </button>
      </form>
      <button
        className="link"
        disabled={busy || left > 0}
        onClick={() => void run("resendCode", {}, t("Новый код отправлен."))}
      >
        {left > 0 ? t("Отправить код ещё раз через {s} с", { s: left }) : t("Отправить код ещё раз")}
      </button>
      <p className="muted">{t("Письма нет? Загляните в папку «Спам».")}</p>
      <button className="link" onClick={() => void run("logout")}>
        {t("Другая почта — начать заново")}
      </button>
    </section>
  );
}
// Forgot password: code to the confirmed e-mail or Telegram, then a new password.
function ResetPassword({ busy, run, back }: { busy: boolean; run: Run; back: () => void }) {
  const [login, setLogin] = useState("");
  const [step, setStep] = useState<"ask" | "code">("ask");
  return (
    <>
      <button className="link" onClick={back}>
        {t("← Назад ко входу")}
      </button>
      <h2>
        <Pixel id="mail" />
        {t("Новый пароль")}
      </h2>
      {step === "ask" ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const value = String(formData(e).login || "");
            if (await run("resetRequest", { login: value })) {
              setLogin(value);
              setStep("code");
            }
          }}
        >
          <label>
            {t("Почта или @username Telegram")}
            <input name="login" required autoComplete="username" defaultValue={login} placeholder={t("name@example.com или @username")} />
          </label>
          <button className="primary" disabled={busy}>
            {t("Прислать код")}
          </button>
        </form>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run("resetConfirm", { login, ...formData(e) });
          }}
        >
          <p className="muted">
            {t("Если такой аккаунт есть, код уже пришёл на почту или в Telegram. Он действует 10 минут.")}
          </p>
          <label>
            {t("Код")}
            <CodeInput />
          </label>
          <label>
            {t("Новый пароль")}
            <input name="password" type="password" required minLength={8} autoComplete="new-password" placeholder={t("От 8 символов")} />
          </label>
          <button className="primary" disabled={busy}>
            {t("Сменить пароль и войти")}
          </button>
          <button type="button" className="link" onClick={() => setStep("ask")}>
            {t("Отправить код ещё раз")}
          </button>
        </form>
      )}
    </>
  );
}
// Opens the bot with a one-time link; after "Start" notifications go to Telegram.
async function connectTelegram(
  run: (a: string, b?: Record<string, unknown>, msg?: string) => Promise<any>,
) {
  const tab = window.open("", "_blank");
  const r = await run("telegramLink");
  if (r?.url) {
    if (tab) tab.location.href = r.url;
    else location.href = r.url;
  } else tab?.close();
}
function TelegramCallout({
  user,
  busy,
  run,
}: {
  user: User;
  busy: boolean;
  run: (a: string, b?: Record<string, unknown>, msg?: string) => Promise<any>;
}) {
  if (user.notify !== "telegram" || user.tgLinked) return null;
  return (
    <section className="paper tg-callout">
      <h3>{t("Подключите Telegram")}</h3>
      <p className="muted">
        {t("Уведомления будут приходить @{user}. Откроется бот — нажмите в нём «Start», и всё готово.", { user: user.telegram || "" })}
      </p>
      <button
        className="primary"
        disabled={busy}
        onClick={() => void connectTelegram(run)}
      >
        {t("Подключить Telegram")}
      </button>
    </section>
  );
}
type Message = { id: string; text: string; at: number; mine: boolean };
type Group = {
  id: string;
  name: string;
  budget: number;
  drawAt: number;
  giftAt: number;
  host: boolean;
  code: string;
  drawn: boolean;
  members: User[];
  me: {
    wish: Wish[];
    coal: string;
    size: string;
    bought: boolean;
    received: boolean;
  };
  exclusions: string[][];
  target: (User & { wish: Wish[]; coal: string; size: string }) | null;
  chats: { in: Message[]; out: Message[] } | null;
  progress: { total: number; bought: number; received: number };
  revealed: boolean;
  reveal: { giver: User; receiver: User }[] | null;
};
type State = {
  user: User;
  groups: Group[];
  notifications: {
    id: string;
    title: string;
    body: string;
    at: number;
    read: boolean;
  }[];
};
async function api(a: string, b: Record<string, unknown> = {}) {
  const r = await fetch("/api/action", {
    method: "POST",
    signal: a === "state" ? AbortSignal.timeout(15000) : undefined,
    headers: { "Content-Type": "application/json", "X-Lang": getLang() },
    body: JSON.stringify({ a, b }),
  });
  const d = await r.json().catch(() => {
    throw new Error(t("Сервер не ответил. Попробуй ещё раз."));
  });
  if (!r.ok) throw Object.assign(new Error(d.error), { status: r.status });
  return d;
}
const money = (n: number) => formatMoney(n);
const date = (n: number) => formatDate(n);
const blank = () => ({ name: "", comment: "", url: "" });
const formData = (e: FormEvent<HTMLFormElement>) =>
  Object.fromEntries(new FormData(e.currentTarget));
const localDate = (offset: number) => {
  const d = new Date(Date.now() + offset * 86400000);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};
export default function Home() {
  const [lang, setLangState] = useState<Lang>("ru");
  setLang(lang);
  useEffect(() => {
    setLangState(initialLang());
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const changeLang = (l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem("lang", l);
    } catch {}
  };
  const [inside, setInside] = useState(false);
  const [channel, setChannel] = useState<"email" | "telegram">("email");
  const [data, setData] = useState<State | null>(null),
    [loading, setLoading] = useState(true),
    [role, setRole] = useState<"host" | "elf" | null>(null),
    [reg, setReg] = useState(true),
    [forgot, setForgot] = useState(false),
    [panel, setPanel] = useState("home"),
    [gid, setGid] = useState(""),
    [tab, setTab] = useState("room"),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [inviteCode, setInviteCode] = useState(""),
    [animate, setAnimate] = useState(false),
    [shown, setShown] = useState<string[]>([]);
  const seen = useRef(new Set<string>());
  const first = useRef(true);
  const request = useRef(0),
    active = useRef(false),
    polling = useRef(false),
    restored = useRef(false),
    timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [snow, setSnow] = useState(true);
  useEffect(() => {
    try {
      setSnow(localStorage.snow !== "off");
    } catch {}
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
    setError("");
  }, [panel, tab, role, reg]);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(id);
  }, [notice]);
  useEffect(() => {
    if (!data) return;
    try {
      sessionStorage.setItem(
        "room:" + data.user.id,
        JSON.stringify({ panel, tab, gid, shown }),
      );
    } catch {}
  }, [data?.user.id, panel, tab, gid, shown]);
  useEffect(() => {
    if (data && panel === "group" && !data.groups.some((g) => g.id === gid))
      setPanel("home");
  }, [data, panel, gid]);
  async function refresh() {
    const seq = ++request.current;
    polling.current = true;
    try {
      const s: State = await api("state");
      if (seq !== request.current) return;
      if (!restored.current) {
        restored.current = true;
        try {
          const prev = JSON.parse(
            sessionStorage.getItem("room:" + s.user.id) || "null",
          );
          if (
            prev &&
            !location.search &&
            prev.panel === "group" &&
            s.groups.some((g) => g.id === prev.gid)
          ) {
            setPanel("group");
            setGid(prev.gid);
            setTab(prev.tab);
            setShown(prev.shown || []);
          }
        } catch {}
      }
      setError((old) =>
        old === t("Не удалось обновить данные. Проверь соединение.") ? "" : old,
      );
      setData(s);
      for (const n of s.notifications) {
        if (
          !first.current &&
          !seen.current.has(n.id) &&
          typeof Notification !== "undefined" &&
          Notification.permission === "granted"
        )
          try {
            new Notification(n.title, { body: n.body });
          } catch {}
        seen.current.add(n.id);
      }
      first.current = false;
    } catch (e: any) {
      if (seq !== request.current) return;
      if (e.status === 401) {
        setData(null);
        restored.current = true;
      } else setError(t("Не удалось обновить данные. Проверь соединение."));
    } finally {
      if (seq === request.current) {
        polling.current = false;
        setLoading(false);
      }
    }
  }
  useEffect(() => {
    const code = new URLSearchParams(location.search).get("code");
    if (code) {
      setInviteCode(code);
      setRole("elf");
      setPanel("join");
    }
    void refresh();
    const timer = setInterval(() => {
      if (!document.hidden && !active.current && !polling.current)
        void refresh();
    }, 5000);
    return () => clearInterval(timer);
  }, []);
  const g = data?.groups.find((x) => x.id === gid);
  function choose(r: "host" | "elf") {
    setReg(true);
    setRole(r);
    setPanel(r === "host" ? "create" : "join");
    setError("");
  }
  function openGroup(id: string) {
    setGid(id);
    setPanel("group");
    setTab("room");
  }
  async function run(a: string, b: Record<string, unknown> = {}, msg = "") {
    if (active.current) return null;
    active.current = true;
    request.current++;
    polling.current = false;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await api(a, b);
      if (res.logout) {
        try {
          sessionStorage.removeItem("room:" + data?.user.id);
        } catch {}
        setData(null);
        setRole(null);
        setInside(false);
        setPanel("home");
        setGid("");
        setShown([]);
        setAnimate(false);
        seen.current.clear();
        first.current = true;
      } else await refresh();
      if (res.groupId) {
        history.replaceState(null, "", location.pathname);
        setInviteCode("");
        openGroup(res.groupId);
      }
      if (msg) setNotice(msg);
      return res;
    } catch (e: any) {
      setError(
        e instanceof TypeError
          ? t("Проверь соединение и повтори запрос.")
          : tServer(e.message),
      );
      return null;
    } finally {
      active.current = false;
      setBusy(false);
    }
  }
  async function auth(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const b = formData(e);
    await run(reg ? "register" : "login", b);
  }
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setNotice(t("Скопировано!"));
    } catch {
      setNotice(t("Скопируйте код вручную."));
    }
  }
  function startAnimation() {
    setAnimate(true);
    timerRef.current = setTimeout(
      () => {
        setAnimate(false);
        if (g) setShown((old) => [...old, g.id]);
        setTab("gift");
      },
      matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 3500,
    );
  }
  const unread = data?.notifications.filter((x) => !x.read).length || 0;
  function login() {
    setRole("elf");
    setReg(false);
    setPanel(inviteCode ? "join" : "home");
  }
  const landing = !data && !role;
  const header = (
    <header className="topbar">
      <button
        className="brand"
        aria-label={t("Дом Санты — главная")}
        onClick={() => {
          setPanel("home");
          setRole(null);
          setInside(false);
        }}
      >
        <Pixel id="gift" />
        Santa House
      </button>
      <div className="header-actions">
        <LangSwitch lang={lang} change={changeLang} />
        {data ? (
          <>
            <button
              aria-label={t("Уведомления")}
              className="icon-btn"
              onClick={() => setPanel("notifications")}
            >
              <Pixel id="mail" />
              {unread > 0 && <sup>{unread}</sup>}
            </button>
            <button
              aria-label={t("Профиль")}
              className="icon-btn"
              onClick={() => setPanel("profile")}
            >
              <Pixel id={data.user.avatar} />
            </button>
          </>
        ) : null}
      </div>
    </header>
  );
  const flakes = snow ? (
    <div className="snowfall">
      {Array.from({ length: 42 }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 37.23) % 100) + "%",
            animationDelay: -(i * 4.28) + "s",
            animationDuration: 9 + (i % 9) + "s",
          }}
        />
      ))}
    </div>
  ) : null;
  if (landing && loading)
    return (
      <main className="cabin-stage" aria-busy="true" aria-label={t("Загрузка")} />
    );
  if (landing && !loading)
    return (
      <Cabin
        langSwitch={<LangSwitch lang={lang} change={changeLang} />}
        snow={flakes}
        login={login}
        inside={inside}
        setInside={setInside}
        choose={choose}
      />
    );
  return (
    <div className={"shell " + (data ? "inside" : role ? "auth" : "landing")}>
      <div className="landscape" aria-hidden="true">
        <div className="chalet" />
        {!data && role && (
          // Santa sits in the armchair of the room picture, an elf walks back and forth on the rug.
          // The layer is sized like the cover background, so they stay in place on any screen.
          <div className="room-map" aria-hidden="true">
            {role === "host" ? (
              <span className="actor santa">
                <img src="/holiday/santa-px.png" alt="" />
              </span>
            ) : (
              <span className="actor elf">
                <i className="elf-walk" />
              </span>
            )}
          </div>
        )}
        {data && flakes}
      </div>
      {header}
      <main key={data?.user.id || "guest"}>
        {loading ? (
          <div role="status">{t("Загрузка…")}</div>
        ) : !data ? (
          <>
            {!role ? null : (
              <section className="paper">
                <button className="link" onClick={() => setRole(null)}>
                  {t("← Назад")}
                </button>
                {forgot && !reg ? (
                  <ResetPassword busy={busy} run={run} back={() => setForgot(false)} />
                ) : (
                <>
                <h2>
                  <Pixel
                    id={
                      panel === "home"
                        ? "wreath"
                        : role === "host"
                          ? "santa"
                          : "elf"
                    }
                  />
                  {reg ? t("Регистрация") : t("Вход")}
                </h2>
                <form onSubmit={auth}>
                  {reg && (
                    <label>
                      {t("Имя")}
                      <input
                        name="name"
                        required
                        maxLength={50}
                        autoComplete="nickname"
                        placeholder={t("Как тебя зовут?")}
                      />
                    </label>
                  )}
                  {reg ? (
                    <>
                      <fieldset className="channel">
                        <legend>{t("Куда присылать уведомления?")}</legend>
                        <div className="channel-options">
                          <label className={channel === "email" ? "on" : ""}>
                            <input
                              type="radio"
                              name="channel"
                              value="email"
                              checked={channel === "email"}
                              onChange={() => setChannel("email")}
                            />
                            {t("Почта")}
                          </label>
                          <label
                            className={channel === "telegram" ? "on" : ""}
                          >
                            <input
                              type="radio"
                              name="channel"
                              value="telegram"
                              checked={channel === "telegram"}
                              onChange={() => setChannel("telegram")}
                            />
                            Telegram
                          </label>
                        </div>
                      </fieldset>
                      {channel === "email" ? (
                        <label key="email">
                          {t("Электронная почта")}
                          <input
                            name="email"
                            type="email"
                            required
                            autoComplete="email"
                            placeholder="name@example.com"
                          />
                        </label>
                      ) : (
                        <label key="telegram">
                          {t("Username в Telegram")}
                          <input
                            name="telegram"
                            required
                            autoComplete="off"
                            autoCapitalize="none"
                            pattern="@?[A-Za-z][A-Za-z0-9_]{4,31}"
                            title={t("5–32 символа: латиница, цифры и _")}
                            placeholder="@username"
                          />
                          <small className="muted">
                            {t("После регистрации подключите бота — одна кнопка.")}
                          </small>
                        </label>
                      )}
                    </>
                  ) : (
                    <label>
                      {t("Почта или @username Telegram")}
                      <input
                        name="login"
                        required
                        autoComplete="username"
                        autoCapitalize="none"
                        placeholder={t("name@example.com или @username")}
                      />
                    </label>
                  )}
                  <label>
                    {t("Пароль")}
                    <input
                      name="password"
                      type="password"
                      required
                      minLength={8}
                      autoComplete={reg ? "new-password" : "current-password"}
                      placeholder={t("От 8 символов")}
                    />
                  </label>
                  <button className="primary" disabled={busy}>
                    {reg ? t("Зарегистрироваться") : t("Войти")}
                  </button>
                </form>
                {!reg && (
                  <button className="link" onClick={() => setForgot(true)}>
                    {t("Забыли пароль?")}
                  </button>
                )}
                <button className="link" onClick={() => setReg(!reg)}>
                  {reg
                    ? t("Уже есть аккаунт? Войти")
                    : t("Нет аккаунта? Зарегистрироваться")}
                </button>
                </>
                )}
              </section>
            )}
            {role && (
              // On phones the room is hidden behind the form, so the character stands under it.
              <div className="auth-friend-small" aria-hidden="true">
                <img
                  src={role === "host" ? "/holiday/santa-px.png" : "/holiday/elf-px.png"}
                  alt=""
                />
              </div>
            )}
          </>
        ) : data.user.pending ? (
          <VerifyAccount user={data.user} busy={busy} run={run} />
        ) : (
          <>
            <TelegramCallout user={data.user} busy={busy} run={run} />
            {panel === "home" && (
              <>
                <section className="paper">
                  <h2>
                    <Pixel id="cocoa" />
                    {t("Мои группы")}
                  </h2>
                  {data.groups.length === 0 && (
                    <p className="muted">{t("Создай группу или войди по коду.")}</p>
                  )}
                  {data.groups.map((x) => (
                    <button
                      className="group-card"
                      key={x.id}
                      onClick={() => openGroup(x.id)}
                    >
                      <span className="stamp">
                        <Pixel id={x.host ? "santa" : "elf"} />
                      </span>
                      <span>
                        <b>{x.name}</b>
                        <small>
                          {t("{n} участн.", { n: x.members.length })} · {money(x.budget)}
                        </small>
                      </span>
                      <span>→</span>
                    </button>
                  ))}
                  <div className="actions">
                    <button className="primary" onClick={() => choose("host")}>
                      {t("+ Создать группу")}
                    </button>
                    <button className="secondary" onClick={() => choose("elf")}>
                      {t("Ввести код")}
                    </button>
                  </div>
                </section>
              </>
            )}
            {panel === "create" && (
              <section className="paper">
                <button className="link" onClick={() => setPanel("home")}>
                  {t("← Все группы")}
                </button>
                <h2>{t("Новая группа")}</h2>
                <p className="muted">{t("Санта тоже участвует в обмене.")}</p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const b = formData(e);
                    void run(
                      "create",
                      {
                        ...b,
                        drawAt: new Date(String(b.drawAt)).toISOString(),
                        giftAt: new Date(String(b.giftAt)).toISOString(),
                      },
                      t("Группа создана!"),
                    );
                  }}
                >
                  <label>
                    {t("Название")}
                    <input
                      name="name"
                      required
                      maxLength={80}
                      placeholder={t("Например, 12 класс")}
                    />
                  </label>
                  <label>
                    {t("Бюджет подарка (₸)")}
                    <input
                      name="budget"
                      required
                      type="number"
                      min="1"
                      max="100000000"
                      placeholder="10000"
                    />
                  </label>
                  <label>
                    {t("Дата жеребьёвки")}
                    <input
                      name="drawAt"
                      type="datetime-local"
                      required
                      defaultValue={localDate(1)}
                    />
                  </label>
                  <label>
                    {t("Дата вручения")}
                    <input
                      name="giftAt"
                      type="datetime-local"
                      required
                      defaultValue={localDate(14)}
                    />
                  </label>
                  <button className="primary" disabled={busy}>
                    {t("Создать группу")}
                  </button>
                </form>
              </section>
            )}
            {panel === "join" && (
              <section className="paper">
                <button className="link" onClick={() => setPanel("home")}>
                  {t("← Все группы")}
                </button>
                <div className="envelope">
                  <Pixel id="mail" />
                </div>
                <h2>{t("Письмо от Санты")}</h2>
                <p>{t("Введи код из приглашения.")}</p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void run("join", { code: inviteCode }, t("Добро пожаловать!"));
                  }}
                >
                  <label>
                    {t("Код приглашения")}
                    <input
                      value={inviteCode}
                      onChange={(e) =>
                        setInviteCode(e.target.value.toUpperCase())
                      }
                      required
                      maxLength={40}
                      placeholder="A1B2C3D4E5F6"
                      className="invite-input"
                    />
                  </label>
                  <button className="primary" disabled={busy}>
                    {t("Вступить в группу")}
                  </button>
                </form>
              </section>
            )}
            {panel === "group" && g && (
              <>
                <section className="room-head">
                  <button
                    className="link light"
                    onClick={() => setPanel("home")}
                  >
                    {t("← Мои группы")}
                  </button>
                  <h1>{g.name}</h1>
                  <div className="room-meta">
                    <span>{money(g.budget)}</span>
                    <span>{t("{n} участн.", { n: g.members.length })}</span>
                    <span>
                      {g.drawn ? t("Жеребьёвка завершена") : t("Сбор участников")}
                    </span>
                  </div>
                </section>
                <nav className="tabs" aria-label={t("Разделы группы")}>
                  {[
                    ["room", t("Дом")],
                    ["wish", t("Желания")],
                    ["gift", t("Подарок")],
                    ["chat", t("Чат")],
                  ].map(([v, l]) => (
                    <button
                      className={tab === v ? "active" : ""}
                      aria-current={tab === v ? "page" : undefined}
                      key={v}
                      onClick={() => setTab(v)}
                    >
                      {l}
                    </button>
                  ))}
                </nav>
                {tab === "room" && (
                  <section className="paper workshop">
                    <h2>{t("Группа")}</h2>
                    <div className="dates">
                      <div>
                        <small>{t("Жеребьёвка")}</small>
                        <b>{date(g.drawAt)}</b>
                      </div>
                      <div>
                        <small>{t("Вручение")}</small>
                        <b>{date(g.giftAt)}</b>
                      </div>
                    </div>
                    <Countdown at={g.giftAt} />
                    <aside className="workshop-side">
                    <GiftTree
                      key={g.id}
                      bought={g.progress.bought}
                      total={g.progress.total}
                      ready={g.me.bought}
                      busy={busy}
                      onToggle={
                        g.drawn
                          ? (value) =>
                              void run("status", {
                                groupId: g.id,
                                kind: "bought",
                                value,
                              })
                          : undefined
                      }
                    />
                      <div className="reindeer-team" aria-hidden="true">
                        <div className="team">
                          <img src="/pixels/reindeer.svg" alt="" />
                          <img src="/pixels/reindeer.svg" alt="" />
                          <img src="/pixels/reindeer.svg" alt="" />
                          <span className="team-sleigh">
                            <img src="/pixels/gift.svg" alt="" />
                            <img src="/pixels/sleigh.svg" alt="" />
                          </span>
                        </div>
                        <p>
                          {g.progress.total > 0 &&
                          g.progress.bought === g.progress.total
                            ? t("Упряжка готова — подарки летят!")
                            : t("Олени ждут, пока все подарки будут готовы.")}
                        </p>
                      </div>
                    </aside>
                    <h3>{t("Участники ({n})", { n: g.members.length })}</h3>
                    <div className="member-list">
                      {g.members.map((u) => (
                        <div key={u.id}>
                          <span>
                            <Pixel id={u.avatar} />
                          </span>
                          {u.name}
                          {u.id === data.user.id && <small>{t("ты")}</small>}
                        </div>
                      ))}
                    </div>
                    {g.host && !g.drawn && (
                      <>
                        <h3>{t("Пригласить участников")}</h3>
                        <div className="code-strip">
                          <code>{g.code}</code>
                          <button
                            className="secondary"
                            onClick={() => copy(g.code)}
                          >
                            {t("Копировать")}
                          </button>
                        </div>
                        <button
                          className="link"
                          onClick={() =>
                            copy(location.origin + "/?code=" + g.code)
                          }
                        >
                          {t("Скопировать ссылку-приглашение")}
                        </button>
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void run(
                              "invite",
                              { groupId: g.id, ...formData(e) },
                              t("Приглашения отправлены."),
                            );
                          }}
                        >
                          <label>
                            {t("Пригласить по почте")}
                            <textarea
                              name="emails"
                              required
                              rows={3}
                              placeholder={t("anna@mail.kz, bolat@mail.kz — можно сразу весь список")}
                            />
                          </label>
                          <button disabled={busy} className="secondary">
                            {t("Отправить приглашения")}
                          </button>
                        </form>
                        <h3>{t("Кто не дарит друг другу")}</h3>
                        <p className="muted">
                          {t("Отметьте пару или всю семью — внутри неё никто не вытянет своих.")}
                        </p>
                        <form
                          className="family"
                          onSubmit={(e) => {
                            e.preventDefault();
                            const ids = new FormData(e.currentTarget)
                              .getAll("ids")
                              .map(String);
                            const form = e.currentTarget;
                            void run(
                              "excludeGroup",
                              { groupId: g.id, ids },
                              t("Исключение добавлено."),
                            ).then((r) => {
                              if (r) form.reset();
                            });
                          }}
                        >
                          <div className="family-list">
                            {g.members.map((u) => (
                              <label key={u.id} className="check">
                                <input type="checkbox" name="ids" value={u.id} />
                                {u.name}
                              </label>
                            ))}
                          </div>
                          <button className="secondary" disabled={busy}>
                            {t("Не дарят друг другу")}
                          </button>
                        </form>
                        {g.exclusions.map(([a, b]) => (
                          <div className="exclusion" key={a + b}>
                            {g.members.find((x) => x.id === a)?.name} ×{" "}
                            {g.members.find((x) => x.id === b)?.name}
                            <button
                              onClick={() =>
                                void run("exclude", {
                                  groupId: g.id,
                                  first: a,
                                  second: b,
                                })
                              }
                              aria-label={t("Удалить исключение")}
                            >
                              ×
                            </button>
                          </div>
                        ))}
                        <button
                          className="primary red"
                          disabled={busy || g.members.length < 3}
                          onClick={async () => {
                            if (
                              !confirm(
                                t("Запустить жеребьёвку? После неё новые участники не смогут вступить."),
                              )
                            )
                              return;
                            const r = await run("draw", { groupId: g.id });
                            if (r) startAnimation();
                          }}
                        >
                          {t("Запустить жеребьёвку")}
                        </button>
                        {g.members.length < 3 && (
                          <small className="muted">
                            {t("Нужно минимум 3 участника.")}
                          </small>
                        )}
                      </>
                    )}
                    {g.drawn && (
                      <>
                        <h3>{t("Общий прогресс")}</h3>
                        <Progress
                          label={t("Подарки куплены")}
                          n={g.progress.bought}
                          total={g.progress.total}
                        />
                        <Progress
                          label={t("Подарки получены")}
                          n={g.progress.received}
                          total={g.progress.total}
                        />
                        <button
                          className="primary"
                          onClick={() => {
                            if (shown.includes(g.id)) setTab("gift");
                            else startAnimation();
                          }}
                        >
                          {t("Узнать своего получателя")}
                        </button>
                        <h3>{t("Кто кому дарил")}</h3>
                        {g.revealed && g.reveal ? (
                          <ol className="reveal">
                            {g.reveal.map((p, i) => (
                              <li
                                key={p.giver.id}
                                style={{ animationDelay: i * 0.35 + "s" }}
                              >
                                <span>
                                  <Pixel id={p.giver.avatar} />
                                  {p.giver.name}
                                </span>
                                <b aria-label={t("дарит")}>→</b>
                                <span>
                                  <Pixel id={p.receiver.avatar} />
                                  {p.receiver.name}
                                </span>
                              </li>
                            ))}
                          </ol>
                        ) : g.host ? (
                          <>
                            <p className="muted">
                              {t("Пары видны только вам самим. Когда подарки вручены, раскройте тайну для всей группы.")}
                            </p>
                            <button
                              className="primary red"
                              disabled={busy}
                              onClick={() => {
                                const early = Date.now() < g.giftAt;
                                if (
                                  !confirm(
                                    early
                                      ? t("До вручения ещё есть время. Раскрыть пары для всех досрочно? Отменить будет нельзя.")
                                      : t("Раскрыть для всей группы, кто кому дарил? Отменить будет нельзя."),
                                  )
                                )
                                  return;
                                void run(
                                  "reveal",
                                  { groupId: g.id },
                                  t("Тайна раскрыта!"),
                                );
                              }}
                            >
                              {t("Раскрыть тайну")}
                            </button>
                          </>
                        ) : (
                          <p className="muted">
                            {t("Это секрет до дня вручения — организатор раскроет пары, когда все получат подарки.")}
                          </p>
                        )}
                      </>
                    )}
                  </section>
                )}
                {tab === "wish" && (
                  <Wishlist
                    key={g.id}
                    g={g}
                    busy={busy}
                    save={(b) =>
                      run("wish", { groupId: g.id, ...b }, t("Письмо сохранено!"))
                    }
                  />
                )}
                {tab === "gift" && (
                  <section className="paper">
                    <h2>{t("Твой секретный подарок")}</h2>
                    {!g.target ? (
                      <p>{t("Получатель появится после жеребьёвки.")}</p>
                    ) : !shown.includes(g.id) ? (
                      <>
                        <div className="gift-big">
                          <img
                            className="snow-globe"
                            src="/holiday/globe.webp"
                            alt={t("Новогодний снежный шар")}
                          />
                        </div>
                        <ShinyButton onClick={startAnimation}>
                          {t("Узнать получателя")}
                        </ShinyButton>
                      </>
                    ) : (
                      <>
                        <div className="recipient">
                          <span>
                            <Pixel id={g.target.avatar} />
                          </span>
                          <small>{t("Твой получатель")}</small>
                          <h2>{g.target.name}</h2>
                          <b>{t("Бюджет {sum}", { sum: money(g.budget) })}</b>
                        </div>
                        <h3>{t("Желания года")}</h3>
                        {g.target.wish.length ? (
                          g.target.wish.map((w, i) => (
                            <div className="wish-card" key={i}>
                              <ProductPreview item={w} />
                              <b>{w.name}</b>
                              {w.price && (
                                <BudgetBadge
                                  check={budgetCheck(w.price, g.budget)}
                                  budget={g.budget}
                                />
                              )}
                              <p>{w.comment}</p>
                              {w.url && (
                                <a
                                  href={w.url}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  {t("Посмотреть товар ↗")}
                                </a>
                              )}
                            </div>
                          ))
                        ) : (
                          <p className="muted">
                            {t("Получатель ещё не написал пожелания.")}
                          </p>
                        )}
                        <h3>{t("Уголь — не дарить")}</h3>
                        <p>{g.target.coal || t("Не указано")}</p>
                        <h3>{t("Размеры")}</h3>
                        <p>{g.target.size || t("Не указано")}</p>
                      </>
                    )}
                    {g.drawn && (
                      <>
                        <h3>{t("Готовность")}</h3>
                        <GiftTree
                          key={g.id}
                          bought={g.progress.bought}
                          total={g.progress.total}
                          ready={g.me.bought}
                          busy={busy}
                          onToggle={(value) =>
                            void run("status", {
                              groupId: g.id,
                              kind: "bought",
                              value,
                            })
                          }
                        />
                        <label className="check">
                          <input
                            type="checkbox"
                            checked={g.me.received}
                            disabled={busy}
                            onChange={(e) =>
                              void run("status", {
                                groupId: g.id,
                                kind: "received",
                                value: e.target.checked,
                              })
                            }
                          />{" "}
                          {t("Подарок получен")}
                        </label>
                      </>
                    )}
                  </section>
                )}
                {tab === "chat" && (
                  <Chat
                    key={g.id}
                    g={g}
                    busy={busy}
                    send={(b) => run("message", { groupId: g.id, ...b })}
                  />
                )}
              </>
            )}
            {panel === "notifications" && (
              <section className="paper">
                <h2>{t("Зимняя почта")}</h2>
                <p className="muted">
                  {t("Жеребьёвка, новые сообщения и напоминания о вручении.")}
                </p>
                <button
                  className="secondary"
                  onClick={async () => {
                    if (typeof Notification === "undefined") {
                      setNotice(t("Браузер не поддерживает уведомления."));
                      return;
                    }
                    try {
                      const p = await Notification.requestPermission();
                      setNotice(
                        p === "granted"
                          ? t("Уведомления открытой вкладки включены.")
                          : t("Разрешение не предоставлено."),
                      );
                    } catch {
                      setNotice(t("Нужен HTTPS или localhost."));
                    }
                  }}
                >
                  {t("Включить уведомления браузера")}
                </button>
                <button
                  className="link"
                  onClick={() => void run("readNotifications")}
                >
                  {t("Отметить всё прочитанным")}
                </button>
                {data.notifications.length === 0 && (
                  <p>{t("Новых писем пока нет.")}</p>
                )}
                {data.notifications.map((n) => (
                  <div
                    className={"mail " + (!n.read ? "unread" : "")}
                    key={n.id}
                  >
                    <b>{n.title}</b>
                    <p>{n.body}</p>
                    <small>{date(n.at)}</small>
                  </div>
                ))}
              </section>
            )}
            {panel === "profile" && (
              <Profile
                user={data.user}
                busy={busy}
                run={run}
                weather={
                  <button
                    className="secondary weather"
                    aria-label={t("Снег")}
                    title={snow ? t("Выключить снег") : t("Включить снег")}
                    aria-pressed={snow}
                    onClick={() => {
                      try {
                        localStorage.snow = snow ? "off" : "on";
                      } catch {}
                      setSnow(!snow);
                    }}
                  >
                    <Pixel id="snow" />{" "}
                    {snow ? t("Выключить снег") : t("Включить снег")}
                  </button>
                }
              />
            )}
          </>
        )}
        {error && (
          <div role="alert" className="toast error">
            {error}
            <button onClick={() => setError("")}>×</button>
          </div>
        )}
        {notice && (
          <div role="status" className="toast">
            {notice}
            <button onClick={() => setNotice("")}>×</button>
          </div>
        )}
      </main>
      {data && (
        <nav className="bottom-nav">
          <button
            className={panel === "home" ? "selected" : ""}
            onClick={() => setPanel("home")}
          >
            <Pixel id="wreath" />
            {t("Дом")}
          </button>
          <button
            className={panel === "notifications" ? "selected" : ""}
            onClick={() => setPanel("notifications")}
          >
            <Pixel id="mail" />
            {t("Уведомления")}{unread > 0 ? ` (${unread})` : ""}
          </button>
          <button
            className={panel === "profile" ? "selected" : ""}
            onClick={() => setPanel("profile")}
          >
            <Pixel id="cookie" />
            {t("Профиль")}
          </button>
        </nav>
      )}
      {animate && (
        <div
          className="animation"
          role="dialog"
          aria-modal="true"
          aria-label={t("Санта распределяет подарки")}
        >
          <div className="flight-scene">
            <div className="flight-moon" />
            <div className="sleigh">
              <Pixel id="deer" />
              <Pixel id="deer" />
              <span>
                <Pixel id="santa" />
                <Pixel id="sleigh" />
              </span>
            </div>
            <div className="drops">
              <Pixel id="gift" />
              <Pixel id="gift" />
              <Pixel id="gift" />
            </div>
          </div>
          <h2>{t("Санта в пути")}</h2>
          <button
            className="secondary"
            onClick={() => {
              if (timerRef.current) clearTimeout(timerRef.current);
              setAnimate(false);
              if (g) setShown((old) => [...old, g.id]);
              setTab("gift");
            }}
          >
            {t("Пропустить")}
          </button>
        </div>
      )}
    </div>
  );
}
function Countdown({ at }: { at: number }) {
  const [time, setTime] = useState(0);
  useEffect(() => {
    const tick = () => setTime(Date.now());
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);
  const seconds = Math.max(0, Math.floor((at - (time || at)) / 1000));
  const units = [
    [Math.floor(seconds / 86400), t("дней")],
    [Math.floor(seconds / 3600) % 24, t("часов")],
    [Math.floor(seconds / 60) % 60, t("минут")],
    [seconds % 60, t("секунд")],
  ] as const;
  return (
    <div className="countdown">
      <small>{t("До вручения")}</small>
      <div>
        {units.map(([n, l]) => (
          <span key={l}>
            <b>{String(n).padStart(2, "0")}</b>
            <small>{l}</small>
          </span>
        ))}
      </div>
      {time >= at && <p>{t("День подарков наступил!")}</p>}
    </div>
  );
}
function Progress({
  label,
  n,
  total,
}: {
  label: string;
  n: number;
  total: number;
}) {
  return (
    <div className="progress">
      <div>
        <span>{label}</span>
        <b>
          {n} / {total}
        </b>
      </div>
      <progress value={n} max={total || 1} />
    </div>
  );
}
function Wishlist({
  g,
  busy,
  save,
}: {
  g: Group;
  busy: boolean;
  save: (b: Record<string, unknown>) => Promise<any>;
}) {
  const [wish, setWish] = useState<Wish[]>(
      g.me.wish.length ? g.me.wish : [blank()],
    ),
    [coal, setCoal] = useState(g.me.coal),
    [size, setSize] = useState(g.me.size),
    [market, setMarket] = useState(false);
  const checks = wish.map((w) => budgetCheck(w.price || "", g.budget));
  const count = (st: string) =>
    checks.filter((c, i) => c.status === st && wish[i].name.trim()).length;
  const over = count("over"),
    ok = count("ok"),
    unknown = count("unknown");
  const update = (i: number, k: keyof Wish, v: string) =>
    setWish((old) =>
      old.map((w, j) =>
        i === j ? { ...w, ...(k === "url" ? { image: "" } : {}), [k]: v } : w,
      ),
    );
  const full = wish.length >= 30;
  return (
    <section className="paper wishlist">
      <h2>
        <Pixel id="cane" />
        {t("Мой вишлист")}
      </h2>
      <p className="muted">{t("Его увидит только твой Тайный Санта.")}</p>
      <div className="budget-card">
        <div>
          <small>{t("Бюджет подарка")}</small>
          <b>{money(g.budget)}</b>
        </div>
        <p>{t("Каждое желание должно стоить не больше этой суммы.")}</p>
        <div className="budget-stats">
          <span className="ok">{t("✓ в бюджете: {n}", { n: ok })}</span>
          {over > 0 && <span className="over">{t("✕ дороже: {n}", { n: over })}</span>}
          {unknown > 0 && <span>{t("? без цены: {n}", { n: unknown })}</span>}
        </div>
      </div>
      <div className="wish-actions">
        <button
          type="button"
          className="secondary"
          disabled={full}
          onClick={() => setWish((old) => [...old, blank()])}
        >
          {t("+ Своё желание")}
        </button>
        <button
          type="button"
          className="secondary"
          disabled={full}
          onClick={() => setMarket(true)}
        >
          {t("Из магазина")}
        </button>
      </div>
      {market && (
        <Market
          budget={g.budget}
          close={() => setMarket(false)}
          add={(item) => {
            setWish((old) => [
              ...old.filter((x) => x.name || x.url || x.comment),
              item,
            ]);
            setMarket(false);
          }}
        />
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save({ wish, coal, size }).then((r) => {
            if (r) setWish((old) => old.filter((w) => w.name.trim()));
          });
        }}
      >
        {wish.length === 0 && (
          <p className="muted">
            {t("Пока пусто. Добавьте своё желание или выберите товар в магазине.")}
          </p>
        )}
        {wish.map((w, i) => {
          const c = checks[i];
          return (
            <div className={"wish-item " + c.status} key={i}>
              <div className="wish-row">
                <span className="wish-num" aria-hidden="true">
                  {i + 1}
                </span>
                <input
                  aria-label={t("Желание {n}", { n: i + 1 })}
                  required={!!(w.url || w.comment || w.price)}
                  value={w.name}
                  maxLength={100}
                  onChange={(e) => update(i, "name", e.target.value)}
                  placeholder={t("Что подарить? Например, книга")}
                />
                <button
                  type="button"
                  className="wish-remove"
                  aria-label={t("Удалить желание {n}", { n: i + 1 })}
                  onClick={() =>
                    setWish((old) => old.filter((_, j) => j !== i))
                  }
                >
                  ×
                </button>
              </div>
              {w.image && <ProductPreview item={{ image: w.image }} />}
              <div className="wish-price">
                <input
                  aria-label={t("Цена")}
                  value={w.price || ""}
                  maxLength={40}
                  onChange={(e) => update(i, "price", e.target.value)}
                  placeholder={t("Цена, ₸")}
                  inputMode="text"
                />
                <span className={"price-status " + c.status}>
                  {c.status === "ok"
                    ? t("✓ в бюджете")
                    : c.status === "over"
                      ? t("✕ дороже на {sum}", { sum: money(c.over) })
                      : t("укажите цену")}
                </span>
              </div>
              {c.status === "over" && (
                <p className="wish-hint">
                  {t("Найдите похожее до {sum} или удалите это желание.", { sum: money(g.budget) })}
                </p>
              )}
              <details open={!!(w.url || w.comment) && !w.image}>
                <summary>
                  {w.url || w.comment
                    ? t("Ссылка и комментарий")
                    : t("+ ссылка, комментарий")}
                </summary>
                <label>
                  {t("Ссылка на товар")}
                  <input
                    value={w.url}
                    onChange={(e) => update(i, "url", e.target.value)}
                    placeholder="https://…"
                    type="url"
                  />
                </label>
                <label>
                  {t("Комментарий для Санты")}
                  <textarea
                    value={w.comment}
                    maxLength={300}
                    onChange={(e) => update(i, "comment", e.target.value)}
                    placeholder={t("Цвет, модель, размер")}
                  />
                </label>
              </details>
            </div>
          );
        })}
        <h3>{t("Что точно не дарить")}</h3>
        <textarea
          aria-label={t("Что точно не дарить")}
          value={coal}
          maxLength={500}
          onChange={(e) => setCoal(e.target.value)}
          placeholder={t("Например, сладкое, свечи, алкоголь")}
        />
        <h3>{t("Размеры и особенности")}</h3>
        <input
          aria-label={t("Размеры и особенности")}
          value={size}
          maxLength={200}
          onChange={(e) => setSize(e.target.value)}
          placeholder={t("Размер одежды M, обувь 38, аллергия на шерсть")}
        />
        {over > 0 && (
          <p className="budget-over" role="alert">
            {over === 1
              ? t("Одно желание дороже бюджета — ")
              : t("Желаний дороже бюджета: {n} — ", { n: over })}
            {t("замените или удалите, и список сохранится.")}
          </p>
        )}
        <button className="primary" disabled={busy || over > 0}>
          {t("Сохранить вишлист")}
        </button>
      </form>
    </section>
  );
}
function BudgetBadge({
  check,
  budget,
}: {
  check: ReturnType<typeof budgetCheck>;
  budget: number;
}) {
  if (check.status === "unknown") return null;
  return check.status === "over" ? (
    <p className="budget-badge over">
      {t("≈ {price} — дороже бюджета на {over}. Найдите вариант до {budget}.", { price: money(check.kzt!), over: money(check.over), budget: money(budget) })}
    </p>
  ) : (
    <p className="budget-badge ok">{t("≈ {price} — в бюджете ✓", { price: money(check.kzt!) })}</p>
  );
}
function Chat({
  g,
  busy,
  send,
}: {
  g: Group;
  busy: boolean;
  send: (b: Record<string, unknown>) => Promise<any>;
}) {
  const [direction, setDirection] = useState<"in" | "out">("out"),
    [message, setMessage] = useState("");
  const messages = g.chats?.[direction] || [];
  return (
    <section className="cave">
      <div className="cave-top">
        <div className="fire" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <Pixel id="grinch" />
        <h2>{t("Пещера Гринча")}</h2>
      </div>
      {!g.drawn ? (
        <p className="cave-empty">{t("Чат откроется после жеребьёвки.")}</p>
      ) : (
        <>
          <div className="chat-tabs">
            <button
              className={direction === "out" ? "active" : ""}
              onClick={() => {
                setMessage("");
                setDirection("out");
              }}
            >
              {t("Получатель")}
            </button>
            <button
              className={direction === "in" ? "active" : ""}
              onClick={() => {
                setMessage("");
                setDirection("in");
              }}
            >
              {t("Мой Санта")}
            </button>
          </div>
          <div className="chat-messages" aria-live="polite">
            {messages.length === 0 && (
              <p className="muted">{t("Пока тихо. Напиши первое сообщение.")}</p>
            )}
            {messages.map((m) => (
              <div className={"bubble " + (m.mine ? "mine" : "")} key={m.id}>
                <small>
                  {m.mine
                    ? t("Ты")
                    : direction === "in"
                      ? t("Тайный Санта")
                      : t("Получатель")}
                </small>
                <p>{m.text}</p>
              </div>
            ))}
          </div>
          <form
            className="chat-compose"
            onSubmit={async (e) => {
              e.preventDefault();
              const r = await send({ direction, text: message });
              if (r) setMessage("");
            }}
          >
            <input
              aria-label={t("Сообщение")}
              value={message}
              maxLength={1000}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t("Тайное сообщение…")}
              required
            />
            <button
              className="primary"
              disabled={busy || !message.trim()}
              aria-label={t("Отправить")}
            >
              ➤
            </button>
          </form>
          <small className="chat-hint">
            {t("Не отправляй личные данные, если хочешь сохранить анонимность.")}
          </small>
        </>
      )}
    </section>
  );
}
function NotifySettings({
  user,
  busy,
  run,
}: {
  user: User;
  busy: boolean;
  run: (a: string, b?: Record<string, unknown>, msg?: string) => Promise<any>;
}) {
  const [ch, setCh] = useState<"email" | "telegram">(user.notify || "email");
  return (
    <>
    <form
      className="notify-settings"
      onSubmit={(e) => {
        e.preventDefault();
        void run(
          "notifyChannel",
          { channel: ch, ...formData(e) },
          t("Способ уведомлений сохранён."),
        );
      }}
    >
      <h3>{t("Уведомления")}</h3>
      <div className="channel-options">
        {(["email", "telegram"] as const).map((v) => (
          <label key={v} className={ch === v ? "on" : ""}>
            <input
              type="radio"
              name="ch"
              checked={ch === v}
              onChange={() => setCh(v)}
            />
            {v === "email" ? t("Почта") : "Telegram"}
          </label>
        ))}
      </div>
      {ch === "email" ? (
        <label key="e">
          {t("Почта")}
          <input
            name="email"
            type="email"
            required
            defaultValue={user.email || ""}
          />
        </label>
      ) : (
        <label key="t">
          {t("Username в Telegram")}
          <input
            name="telegram"
            required
            autoCapitalize="none"
            pattern="@?[A-Za-z][A-Za-z0-9_]{4,31}"
            defaultValue={user.telegram ? "@" + user.telegram : ""}
            placeholder="@username"
          />
        </label>
      )}
      {user.notify === "telegram" && ch === "telegram" && (
        <p className="muted">
          {user.tgLinked
            ? t("✓ Telegram подключён — уведомления приходят туда.")
            : t("Telegram ещё не подключён.")}
        </p>
      )}
      <div className="row-buttons">
        <button className="secondary" disabled={busy}>
          {t("Сохранить")}
        </button>
        {user.notify === "telegram" && ch === "telegram" && !user.tgLinked && (
          <button
            type="button"
            className="primary"
            disabled={busy}
            onClick={() => void connectTelegram(run)}
          >
            {t("Подключить Telegram")}
          </button>
        )}
      </div>
    </form>
    {user.notify === "email" && user.emailOk === false && (
      <EmailConfirm user={user} busy={busy} run={run} />
    )}
    </>
  );
}
// Profile: a new e-mail address starts working after its code is entered.
function EmailConfirm({ user, busy, run }: { user: User; busy: boolean; run: Run }) {
  const left = useResendLeft(user.codeSentAt);
  return (
    <form
      className="notify-settings verify-box"
      onSubmit={(e) => {
        e.preventDefault();
        void run("verify", formData(e), t("Почта подтверждена!"));
      }}
    >
      <p>{t("Подтвердите новую почту: мы отправили код на {email}. Пока она не подтверждена, письма туда не приходят.", { email: user.email || "" })}</p>
      <label>
        {t("Код из письма")}
        <CodeInput />
      </label>
      <div className="row-buttons">
        <button className="primary" disabled={busy}>
          {t("Подтвердить")}
        </button>
        <button
          type="button"
          className="secondary"
          disabled={busy || left > 0}
          onClick={() => void run("resendCode", {}, t("Новый код отправлен."))}
        >
          {left > 0 ? t("Отправить код ещё раз через {s} с", { s: left }) : t("Отправить код ещё раз")}
        </button>
      </div>
    </form>
  );
}
function Profile({
  weather,
  user,
  busy,
  run,
}: {
  user: User;
  weather: React.ReactNode;
  busy: boolean;
  run: (a: string, b?: Record<string, unknown>, msg?: string) => Promise<any>;
}) {
  const [name, setName] = useState(user.name),
    [avatar, setAvatar] = useState(user.avatar),
    [del, setDel] = useState(false);
  return (
    <section className="paper">
      <h2>
        <Pixel id="cookie" />
        {t("Мой профиль")}
      </h2>
      <div className="profile-avatar">
        <Pixel id={avatar} />
      </div>
      <div className="avatars">
        {["🦌", "🧝", "⛄", "🎅", "🦊", "🐻", "🐧", "🎄"].map((a) => (
          <button
            aria-label={t("Аватар {name}", { name: t(labels[sprites[a]]) })}
            aria-pressed={a === avatar}
            className={a === avatar ? "chosen" : ""}
            key={a}
            onClick={() => setAvatar(a)}
          >
            <Pixel id={a} />
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run("profile", { name, avatar }, t("Профиль сохранён."));
        }}
      >
        <label>
          {t("Имя")}
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={50}
          />
        </label>
        <button className="primary" disabled={busy}>
          {t("Сохранить")}
        </button>
      </form>
      <NotifySettings user={user} busy={busy} run={run} />
      {weather}
      <button className="secondary" onClick={() => void run("logout")}>
        {t("Выйти")}
      </button>
      <button className="link danger" onClick={() => setDel(!del)}>
        {t("Удалить аккаунт")}
      </button>
      {del && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (confirm(t("Удалить аккаунт навсегда?")))
              void run("deleteAccount", formData(e));
          }}
        >
          <p className="danger">
            {t("Аккаунт и связанные данные будут удалены. Созданные тобой группы и группы, где уже прошла жеребьёвка, будут закрыты для всех участников.")}
          </p>
          <label>
            {t("Подтверди пароль")}
            <input name="password" required type="password" />
          </label>
          <button className="primary red" disabled={busy}>
            {t("Удалить навсегда")}
          </button>
        </form>
      )}
    </section>
  );
}
