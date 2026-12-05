// Prices from marketplaces come in different currencies; the group budget is in tenge.
// Approximate rates (tenge for 1 unit), checked December 2026. Used only to compare with the budget.
export const RATES = { KZT: 1, RUB: 5.6, USD: 480, EUR: 550, CNY: 66 };
// Converted prices get a small allowance because exchange rates move.
export const CONVERTED_SLACK = 1.05;

const CURRENCIES = [
  ["KZT", /₸|kzt|тг|тенге|тңг/i],
  ["RUB", /₽|rub|руб|р\./i],
  ["USD", /\$|usd|доллар/i],
  ["EUR", /€|eur|евро/i],
  ["CNY", /¥|cny|rmb|юан/i],
];

// "12 990 ₸", "1499 RUB", "$19.99", "15000" (tenge by default) → { amount, currency } or null.
export function parsePrice(text) {
  if (typeof text !== "string" || !text.trim()) return null;
  const s = text.replace(/[  ]/g, " ");
  const m = /\d[\d ]*(?:[.,]\d{1,2})?/.exec(s);
  if (!m) return null;
  const amount = Number(m[0].replace(/ /g, "").replace(",", "."));
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const currency = (CURRENCIES.find(([, re]) => re.test(s)) || ["KZT"])[0];
  return { amount, currency };
}

// Price in tenge (rounded), or null when the price is unknown.
export function toKzt(text) {
  const p = parsePrice(text);
  return p ? Math.round(p.amount * RATES[p.currency]) : null;
}

// How a wish compares with the budget: "ok", "over" or "unknown", and by how much it is over.
export function budgetCheck(price, budget) {
  const p = parsePrice(price);
  if (!p || !(budget > 0)) return { status: "unknown", kzt: null, over: 0 };
  const kzt = Math.round(p.amount * RATES[p.currency]);
  const limit = p.currency === "KZT" ? budget : budget * CONVERTED_SLACK;
  return kzt > limit
    ? { status: "over", kzt, over: kzt - budget }
    : { status: "ok", kzt, over: 0 };
}
