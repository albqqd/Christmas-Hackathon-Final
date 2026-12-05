import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import path from "node:path";
const initial = () => ({
  users: {},
  sessions: {},
  groups: {},
  notifications: [],
  outbox: [],
  tgLinks: {},
});
const root = globalThis;
const stateFile = () =>
  process.env.SANTA_DATA_FILE ||
  path.join(process.cwd(), ".data", "state.json");
export async function transact(fn) {
  if (process.env.DATABASE_URL) {
    if (!root.__santaPool) {
      const { Pool } = await import("pg");
      root.__santaPool = new Pool({
        connectionString: process.env.DATABASE_URL,
        max: 2,
      });
    }
    const c = await root.__santaPool.connect();
    try {
      await c.query("BEGIN");
      await c.query(
        "insert into santa_private.state(id,data) values (1,$1) on conflict do nothing",
        [JSON.stringify(initial())],
      );
      const { rows } = await c.query(
        "select data from santa_private.state where id=1 for update",
      );
      const state = rows[0].data;
      const before = JSON.stringify(state);
      const result = await fn(state);
      const after = JSON.stringify(state);
      if (after !== before)
        await c.query("update santa_private.state set data=$1 where id=1", [
          after,
        ]);
      await c.query("COMMIT");
      return result;
    } catch (e) {
      await c.query("ROLLBACK");
      throw e;
    } finally {
      c.release();
    }
  }
  if (process.env.VERCEL) throw new Error("DATABASE_URL обязателен на Vercel.");
  const run = async () => {
    const file = stateFile();
    let s, before;
    try {
      before = await readFile(file, "utf8");
      s = JSON.parse(before);
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
      s = initial();
    }
    const result = await fn(s);
    const after = JSON.stringify(s);
    if (after === before) return result;
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file + ".tmp", after, { mode: 0o600 });
    await rename(file + ".tmp", file);
    return result;
  };
  const task = (root.__santaQueue || Promise.resolve()).then(run);
  root.__santaQueue = task.catch(() => {});
  return task;
}
