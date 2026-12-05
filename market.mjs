import { Parser } from "htmlparser2";
const hosts =
  /^(?:(?:www\.)?(?:ozon\.(?:ru|kz)|wildberries\.(?:ru|kz)|temu\.com)|global\.wildberries\.ru|share\.temu\.com)$/i;
export function productUrl(raw) {
  try {
    const u = new URL(raw);
    if (
      u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      !u.port &&
      hosts.test(u.hostname) &&
      u.href.length <= 1000
    )
      return u;
  } catch {}
  throw Object.assign(
    new Error("Нужна HTTPS-ссылка Ozon, Wildberries или Temu."),
    { status: 400 },
  );
}
export function productImage(raw) {
  try {
    const u = new URL(raw);
    if (
      u.protocol === "https:" &&
      !u.port &&
      !u.username &&
      !u.password &&
      u.href.length <= 500 &&
      /\.(ozone\.ru|wbbasket\.ru|wbstatic\.net|kwcdn\.com)$/.test(u.hostname)
    )
      return u.href;
  } catch {}
  return "";
}
export function metadata(html) {
  const meta = new Map();
  let json = null,
    product;
  const parser = new Parser({
    onopentag(tag, a) {
      if (tag === "meta") meta.set(a.property || a.name, a.content);
      if (tag === "script" && a.type === "application/ld+json") json = "";
    },
    ontext(t) {
      if (json !== null) json += t;
    },
    onclosetag(tag) {
      if (tag !== "script" || json === null) return;
      try {
        const root = JSON.parse(json);
        const list = [root].flat().flatMap((x) => x?.["@graph"] || x);
        product ??= list.find((x) => [x?.["@type"]].flat().includes("Product"));
      } catch {}
      json = null;
    },
  });
  parser.end(html);
  const offer = [product?.offers].flat()[0];
  const price = offer?.price ?? meta.get("product:price:amount");
  const currency = offer?.priceCurrency ?? meta.get("product:price:currency");
  const photo = [product?.image].flat()[0];
  const name = product?.name ?? meta.get("og:title");
  return {
    name: typeof name === "string" ? name.trim().slice(0, 100) : "",
    image: productImage(photo?.url || photo || meta.get("og:image")),
    price:
      /^\d{1,10}([.,]\d{1,2})?$/.test(price) && /^[A-Z]{3}$/.test(currency)
        ? price + " " + currency
        : "",
  };
}
// Wildberries builds product pages in the browser, so the HTML has no name or price.
// Their public product-card endpoint returns them as JSON (prices in kopecks).
export async function wildberries(u, request = fetch) {
  if (!/wildberries\./i.test(u.hostname)) return null;
  const id = /\/catalog\/(\d{4,12})\//.exec(u.pathname)?.[1];
  if (!id) return null;
  try {
    const res = await request(
      `https://card.wb.ru/cards/v4/detail?appType=1&curr=rub&dest=-1257786&spp=30&nm=${id}`,
      { signal: AbortSignal.timeout(5000), cache: "no-store", headers: { Accept: "application/json" } },
    );
    if (!res.ok) return null;
    const data = await res.json();
    const p = (data?.products || data?.data?.products || []).find((x) => String(x?.id) === id);
    if (!p) return null;
    const kopecks = (p.sizes || []).map((x) => x?.price?.product ?? x?.price?.total).find((x) => Number.isFinite(x) && x > 0)
      ?? p.salePriceU;
    const name = [p.brand, p.name].filter((x) => typeof x === "string" && x.trim()).join(" ").trim();
    return {
      name: name.slice(0, 100),
      image: "",
      price: Number.isFinite(kopecks) && kopecks > 0 ? Math.round(kopecks / 100) + " RUB" : "",
    };
  } catch {
    return null;
  }
}
export async function lookup(raw, request = fetch) {
  let u = productUrl(raw);
  const wb = await wildberries(u, request);
  if (wb && (wb.name || wb.price)) return wb;
  const signal = AbortSignal.timeout(6500);
  try {
    for (let i = 0; i < 4; i++) {
      const res = await request(u, {
        redirect: "manual",
        signal,
        cache: "no-store",
      });
      if (
        res.status >= 300 &&
        res.status < 400 &&
        res.headers.has("location")
      ) {
        await res.body?.cancel();
        u = productUrl(new URL(res.headers.get("location"), u).href);
        continue;
      }
      if (
        !res.ok ||
        !res.body ||
        !res.headers.get("content-type")?.includes("text/html")
      ) {
        await res.body?.cancel();
        break;
      }
      const parts = [];
      let size = 0;
      for await (const chunk of res.body) {
        size += chunk.length;
        if (size > 1000000) break;
        parts.push(chunk);
      }
      const item = metadata(Buffer.concat(parts).toString("utf8"));
      if (item.name || item.image || item.price) return item;
      break;
    }
  } catch {}
  return { name: "", price: "", image: "" };
}
