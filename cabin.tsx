"use client";
import {
  useLayoutEffect,
  useRef,
  useState,
  useEffect,
  type ReactNode,
} from "react";

import "./cabin.css";
import { t } from "@/lib/i18n";

type Props = {
  inside: boolean;
  setInside: (inside: boolean) => void;

  snow: ReactNode;
  langSwitch?: ReactNode;
  choose: (role: "host" | "elf") => void;
  login: () => void;
};

export function Cabin({
  inside,
  setInside,
  langSwitch,

  snow,
  choose,
  login,
}: Props) {
  const stage = useRef<HTMLElement>(null),
    door = useRef<HTMLButtonElement>(null);
  const isTransitioning = useRef(false);
  const [moving, move] = useState(false);
  useLayoutEffect(() => {
    const el = stage.current!;
    const title = el.querySelector<HTMLElement>(".forest-title")!;
    const art = el.querySelector<HTMLElement>(".artwork")!;
    let last = "";
    function layout() {
      const w = el.clientWidth,
        h = el.clientHeight;
      const portrait = w / h <= 1.25;
      // Keep a strip of night sky for the title. The remaining plane uses cover.
      const sky = portrait
        ? Math.min(h * 0.28, title.offsetTop + title.offsetHeight + 4)
        : 0;
      const scale = Math.max((portrait ? w : w * 1.18) / 1672, (h - sky) / 941);
      const width = 1672 * scale,
        height = 941 * scale;
      const left = portrait
        ? Math.min(0, Math.max(w - width, w / 2 - 1194.5 * scale))
        : Math.min(0, Math.max(w - width, w * 0.66 - 1194.5 * scale));
      const top = portrait
        ? sky + (h - sky - height) * 0.64
        : Math.min(0, (h - height) * 0.2, h * 0.715 - 581.5 * scale);
      const bounds = [width, height, left, top].join(",");
      if (last === bounds) return;
      last = bounds;
      finish();
      Object.assign(art.style, {
        width: width + "px",
        height: height + "px",
        left: left + "px",
        top: top + "px",
      });
    }
    layout();
    const observer = new ResizeObserver(layout);
    observer.observe(el);
    observer.observe(title);
    window.addEventListener("load", layout);
    window.addEventListener("resize", layout);
    const viewport = window.visualViewport;
    viewport?.addEventListener("resize", layout);
    return () => {
      observer.disconnect();
      window.removeEventListener("load", layout);
      window.removeEventListener("resize", layout);
      viewport?.removeEventListener("resize", layout);
    };
  }, []);
  function travel() {
    if (isTransitioning.current) return;
    isTransitioning.current = true;
    const el = stage.current!;
    // At rest both scenes are unscaled, even after rotation or a return from registration.
    const rect = door.current!.getBoundingClientRect();
    const { width: vw, height: vh, left, top } = el.getBoundingClientRect();
    const dx = rect.left - left + rect.width / 2,
      dy = rect.top - top + rect.height / 2;
    const scale = Math.min(
      8,
      Math.max(3.5, Math.max(vw / rect.width, vh / rect.height) * 1.15),
    );
    for (const [key, value] of Object.entries({
      dx: dx + "px",
      dy: dy + "px",
      tx: vw / 2 - dx + "px",
      ty: vh / 2 - dy + "px",
      zoom: scale,
      near: scale * 1.35,
    }))
      el.style.setProperty("--" + key, String(value));
    // Seed the reverse transition behind the opaque room before enabling transitions.
    el.dataset.primed = "true";
    void door.current!.offsetWidth;
    move(true);
    setInside(!inside);
  }
  function finish() {
    if (!isTransitioning.current) return;
    isTransitioning.current = false;
    delete stage.current!.dataset.primed;
    move(false);
  }
  useEffect(() => {
    if (!moving) return;
    const pref = matchMedia("(prefers-reduced-motion: reduce)");
    const id = setTimeout(finish, pref.matches ? 410 : 1420);

    pref.addEventListener("change", finish);
    return () => {
      clearTimeout(id);

      pref.removeEventListener("change", finish);
    };
  }, [moving]);
  const wasMoving = useRef(false);
  useEffect(() => {
    if (!moving && wasMoving.current)
      stage.current
        ?.querySelector<HTMLElement>(
          inside ? ".room-choice h2" : ".enter-house",
        )
        ?.focus({ preventScroll: true });
    wasMoving.current = moving;
  }, [moving, inside]);
  return (
    <main
      ref={stage}
      className="cabin-stage"
      data-room={inside}
      data-moving={moving}
      aria-busy={moving}
      onTransitionEnd={(e) => {
        if (
          e.propertyName === "opacity" &&
          (e.target as Element).matches(inside ? ".cabin-room" : ".forest-ui")
        )
          finish();
      }}
    >
      <div
        className="forest"
        inert={moving || inside}
        aria-hidden={moving || inside}
      >
        <div className="world">
          <div className="artwork">
            <button
              className="door-frame"
              aria-label={t("Открыть дверь домика")}
              ref={door}
              onClick={travel}
            >
              <span className="door-light" />
              <span className="door-leaf" />
            </button>
          </div>
        </div>
        <div className="near" aria-hidden="true">
          {snow}
        </div>
        <div className="forest-ui">
          <div className="forest-title">
            <div className="cabin-lang">{langSwitch}</div>
            <h1>
              {t("Тайный")} <em>{t("Санта")}</em>
            </h1>
            <p className="forest-tagline">
              {t("Анонимный обмен подарками: жеребьёвка, вишлисты и тайный чат")}
            </p>
            <p>powered by Dobrini</p>
          </div>
          <button className="enter-house" onClick={travel}>
            {t("Открыть дверь")}
          </button>
        </div>
      </div>
      <div
        className="cabin-room"
        inert={moving || !inside}
        aria-hidden={moving || !inside}
      >
        <div className="room-art" />
        <button className="back-forest" onClick={travel}>
          {t("← В лес")}
        </button>
        <section className="room-choice">
          <h2 tabIndex={-1}>{t("Кто вы в этом году?")}</h2>
          <div className="role-cards">
            {(
              [
                ["host", t("Санта"), t("Создать группу и позвать друзей"), "santa"],
                ["elf", t("Гость"), t("Меня пригласили — ввести код"), "elf"],
              ] as const
            ).map(([role, name, action, icon], i) => (
              <button
                key={role}
                className={"invitation " + role}
                onClick={() => choose(role)}
              >
                <img
                  className="role-sprite"
                  src={"/pixels/" + icon + ".svg"}
                  alt=""
                  draggable={false}
                />
                <span>
                  <b>{name}</b>
                  <span>{action}</span>
                </span>
                <small aria-hidden="true">0{i + 1}</small>
              </button>
            ))}
          </div>
          <button className="account-link" onClick={login}>
            {t("Уже есть аккаунт? Войти")}
          </button>
        </section>
      </div>
      <div className="veil" aria-hidden="true" />
    </main>
  );
}
