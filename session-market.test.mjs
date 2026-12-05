import test from "node:test";
import assert from "node:assert/strict";
import { action, sessionSeconds } from "../lib/core.mjs";
import { metadata, lookup, productImage, productUrl } from "../lib/market.mjs";

// Sign up and confirm the address the way a person would: code from the e-mail.
function reg(s,b,t='',l=''){const r=action(s,'register',b,t,l);if(r.token&&b.channel!=='telegram'){const job=[...s.outbox].reverse().find(j=>j.to===String(b.email).toLowerCase());action(s,'verify',{code:job.body.match(/\b\d{6}\b/)[0]},r.token);}return r;}


test("existing sessions renew, expired and revoked sessions stay invalid", () => {
  const s = {
    users: {},
    groups: {},
    sessions: {},
    notifications: [],
    outbox: [],
  };
  const credentials = {
    name: "A",
    email: "elf@example.test",
    password: "session-test-only",
  };
  const { token } = reg(s, credentials);
  const session = Object.values(s.sessions)[0];
  session.expires = Date.now() + 10000;
  assert.equal(action(s, "state", {}, token).renew, true);
  assert(session.expires > Date.now() + (sessionSeconds - 60) * 1000);
  assert.equal(action(s, "state", {}, token).renew, false);
  session.expires = Date.now() - 1;
  assert.throws(() => action(s, "state", {}, token), { status: 401 });
  const next = action(s, "login", credentials).token;
  action(s, "logout", {}, next);
  assert.throws(() => action(s, "lookup", {}, next), { status: 401 });
});
test("read product, image and currency from structured data and Open Graph", () => {
  const item = metadata(
    '<meta property="og:image" content="https://cdn.ozone.ru/item.jpg"><script type="application/ld+json">{"@type":"Product","name":"Книга","offers":{"price":4000,"priceCurrency":"KZT"}}</script>',
  );
  assert.deepEqual(item, {
    name: "Книга",
    price: "4000 KZT",
    image: "https://cdn.ozone.ru/item.jpg",
  });
  assert.equal(
    metadata('<meta property="og:title" content="A &amp; B">').name,
    "A & B",
  );
});
test("reject untrusted links, images and redirects; blocked stores allow manual entry", async () => {
  for (const link of [
    "http://ozon.ru",
    "https://ozon.ru.evil.test",
    "https://a@ozon.kz",
    "https://temu.com:8443",
  ])
    assert.throws(() => productUrl(link));
  assert.equal(productImage("https://evil.test/ozone.ru"), "");
  let n = 0;
  const item = await lookup("https://www.ozon.kz/product/123", async () => {
    n++;
    return Response.redirect("https://127.0.0.1/");
  });
  assert.equal(n, 1);
  assert.equal(item.name, "");
  assert.equal(
    (
      await lookup(
        "https://www.temu.com/",
        async () => new Response("", { status: 403 }),
      )
    ).price,
    "",
  );
});
import { wildberries } from "../lib/market.mjs";
test("wildberries: name and price come from the product card JSON; failures fall back quietly", async () => {
  const card = { products: [{ id: 106270934, brand: "Ёлочка", name: "Искусственная ель 150 см", sizes: [{ price: { basic: 450000, product: 289900 } }] }] };
  let asked = "";
  const item = await lookup("https://global.wildberries.ru/catalog/106270934/detail.aspx", async (url) => {
    asked = String(url);
    return new Response(JSON.stringify(card), { headers: { "content-type": "application/json" } });
  });
  assert.match(asked, /^https:\/\/card\.wb\.ru\/cards\/v4\/detail\?.*nm=106270934$/);
  assert.equal(item.name, "Ёлочка Искусственная ель 150 см");
  assert.equal(item.price, "2899 RUB");
  assert.equal(await wildberries(new URL("https://www.wildberries.kz/catalog/106270934/detail.aspx"), async () => new Response("nope", { status: 403 })), null);
  assert.equal(await wildberries(new URL("https://www.ozon.kz/product/1/"), async () => { throw new Error("must not call"); }), null);
});
