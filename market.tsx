"use client";
import { useEffect, useRef, useState } from "react";
import { budgetCheck } from "@/lib/price.mjs";
import { t, tServer, formatMoney } from "@/lib/i18n";
type Item = {
  name: string;
  url: string;
  comment: string;
  price?: string;
  image?: string;
};
const stores = [
  ["Ozon", "https://www.ozon.kz/search/?text="],
  ["Wildberries", "https://www.wildberries.kz/catalog/0/search.aspx?search="],
  ["Temu", "https://www.temu.com/search_result.html?search_key="],
];
export function ProductPreview({ item }: { item: Partial<Item> }) {
  return item.image || item.price ? (
    <div className="product">
      {item.image && (
        <img
          key={item.image}
          referrerPolicy="no-referrer"
          loading="lazy"
          src={item.image}
          alt={t("Фото товара")}
          onError={(e) => (e.currentTarget.hidden = true)}
        />
      )}
      {item.price && <strong>{item.price}</strong>}
    </div>
  ) : null;
}
export function Market({
  add,
  close,
  budget,
}: {
  add: (item: Item) => void;
  close: () => void;
  budget?: number;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [q, query] = useState(""),
    [url, link] = useState(""),
    [item, set] = useState<Item | null>(null),
    [busy, wait] = useState(false),
    [message, info] = useState("");
  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => d.close();
  }, []);
  async function inspect() {
    wait(true);
    info("");
    try {
      const response = await fetch("/api/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ a: "lookup", b: { url } }),
      });
      const data = await response.json();
      if (!response.ok) {
        info(tServer(data.error));
        return;
      }
      set({ ...data, url, comment: "" });
      info(
        data.name
          ? t("Проверь данные и цену перед добавлением.")
          : t("Магазин не отдал данные о товаре (Ozon и Temu часто так защищаются). Впишите название и цену сами — это 10 секунд."),
      );
    } catch {
      info(t("Не удалось проверить ссылку. Попробуй ещё раз."));
    } finally {
      wait(false);
    }
  }
  return (
    <dialog ref={dialog} aria-labelledby="market-title" onCancel={close}>
      <div className="dialog-head">
        <h2 id="market-title">{t("Подарок из магазина")}</h2>
        <button onClick={close} aria-label={t("Закрыть")}>
          ×
        </button>
      </div>
      <label>
        {t("Поиск в новой вкладке")}
        <input
          type="search"
          value={q}
          onChange={(e) => query(e.target.value)}
        />
      </label>
      <div className="market-links">
        {stores.map(([store, base]) => (
          <a
            key={store}
            target="_blank"
            rel="noreferrer"
            href={
              q.trim()
                ? base + encodeURIComponent(q.trim())
                : new URL(base).origin
            }
          >
            {store} ↗
          </a>
        ))}
      </div>
      <label>
        {t("Ссылка на товар")}
        <input
          type="url"
          value={url}
          maxLength={1000}
          disabled={busy}
          onChange={(e) => {
            link(e.target.value.trim());
            set(null);
            info("");
          }}
        />
      </label>
      {!item && (
        <button className="secondary" disabled={!url || busy} onClick={inspect}>
          {busy ? t("Загружаем…") : t("Загрузить товар")}
        </button>
      )}
      {message && <p role="status">{message}</p>}
      {item && (
        <>
          <ProductPreview item={{ image: item.image }} />
          <label>
            {t("Название товара")}
            <input
              maxLength={100}
              value={item.name}
              onChange={(e) => set({ ...item, name: e.target.value })}
            />
          </label>
          <label>
            {t("Цена")}
            <input
              maxLength={40}
              value={item.price}
              placeholder={t("Например, 8 000 ₸ или 1500 RUB")}
              onChange={(e) => set({ ...item, price: e.target.value })}
            />
          </label>
          {(() => {
            const c = budgetCheck(item.price || "", budget || 0);
            const fmt = (n: number) =>
              formatMoney(n);
            if (c.status === "over")
              return (
                <p className="budget-badge over" role="alert">
                  {t("≈ {price} — дороже бюджета группы ({budget}). Поищите вариант подешевле.", { price: fmt(c.kzt!), budget: fmt(budget!) })}
                </p>
              );
            if (c.status === "ok")
              return <p className="budget-badge ok">{t("≈ {price} — в бюджете ✓", { price: fmt(c.kzt!) })}</p>;
            return (
              <p className="muted">
                {t("Цена не найдена — впишите её сами, чтобы проверить бюджет.")}
              </p>
            );
          })()}
          <button
            className="primary"
            disabled={
              !item.name.trim() ||
              budgetCheck(item.price || "", budget || 0).status === "over"
            }
            onClick={() => add(item)}
          >
            {t("Добавить в желания")}
          </button>
          <small>{t("После добавления нажмите «Сохранить вишлист».")}</small>
        </>
      )}
    </dialog>
  );
}
