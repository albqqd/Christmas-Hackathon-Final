import { NextRequest, NextResponse } from "next/server";
import { transact } from "../../../lib/store.mjs";
import { lookup } from "../../../lib/market.mjs";
import { action, sessionSeconds } from "../../../lib/core.mjs";
import { flushMail, ensureTelegramWebhook } from "../../../lib/mail.mjs";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const authRate = new Map<string, { count: number; until: number }>();
export async function POST(req: NextRequest) {
  try {
    const origin = req.headers.get("origin");
    const host = req.headers.get("host");
    if (origin && new URL(origin).host !== host)
      return NextResponse.json({ error: "Запрос отклонён." }, { status: 403 });
    const raw = await req.text();
    if (raw.length > 64000)
      return NextResponse.json(
        { error: "Слишком большой запрос." },
        { status: 413 },
      );
    let body;
    try {
      body = JSON.parse(raw);
    } catch {}
    const { a, b } = body ?? {};
    if (
      typeof a !== "string" ||
      (b !== undefined && (!b || typeof b !== "object" || Array.isArray(b)))
    )
      return NextResponse.json({ error: "Неверный запрос." }, { status: 400 });
    if (["login", "register", "join", "lookup", "resetRequest", "resetConfirm", "verify", "resendCode"].includes(a)) {
      if (authRate.size >= 1000)
        for (const [k, v] of authRate)
          if (v.until < Date.now()) authRate.delete(k);
      const key =
        (req.headers.get("x-forwarded-for")?.split(",")[0] || "local") +
        ":" +
        a;
      let entry = authRate.get(key);
      if (!entry || entry.until < Date.now()) {
        entry = { count: 0, until: Date.now() + 60000 };
        authRate.set(key, entry);
      }
      if (++entry.count > 25)
        return NextResponse.json(
          { error: "Слишком много попыток. Повторите через минуту." },
          { status: 429 },
        );
    }
    const token = req.cookies.get("santa_session")?.value || "";
    // Remember whether this request queued any e-mail/Telegram notification.
    const { result: done, queued } = (await transact((s: any) => {
      const before = s.outbox.length;
      const result = action(s, a, b, token, req.headers.get("x-lang") || "");
      return { result, queued: s.outbox.length > before };
    })) as any;
    let result = done;
    if (a === "lookup") result = await lookup(b?.url);
    const renew = result.renew;
    delete result.renew;
    const response = NextResponse.json(result.token ? { ok: true } : result, {
      headers: { "Cache-Control": "no-store" },
    });
    if (result.token || renew)
      response.cookies.set("santa_session", result.token || token, {
        httpOnly: true,
        sameSite: "lax",
        secure: req.nextUrl.protocol === "https:" || !!process.env.VERCEL,
        path: "/",
        maxAge: sessionSeconds,
      });
    if (result.logout) response.cookies.delete("santa_session");
    if (queued) await flushMail().catch(() => {});
    await ensureTelegramWebhook().catch(() => {});
    return response;
  } catch (e: any) {
    if (!e.status) console.error("Request error:", e.message);
    return NextResponse.json(
      {
        error: e.status ? e.message : "Ошибка сервера. Проверьте конфигурацию.",
      },
      { status: e.status || 500 },
    );
  }
}
