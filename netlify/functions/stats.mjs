// 統計資料：需要 STATS_KEY 才看得到
import { store } from "../lib/stats.mjs";
export default async (req) => {
  const key = new URL(req.url).searchParams.get("key") || "";
  if (!process.env.STATS_KEY) return json({ error: "no_stats_key" }, 503);
  if (key !== process.env.STATS_KEY) return json({ error: "wrong_key" }, 401);
  const s = store();
  const days = [];
  for (let i = 0; i < 14; i++) {
    const d = new Date(Date.now() + 8 * 3600e3 - i * 86400e3).toISOString().slice(0, 10);
    const [v, a, af, c, sh, so] = await Promise.all(["v-", "a-", "af-", "c-", "sh-", "so-"].map((p) => s.get(p + d, { type: "json" })));
    days.push({ d, views: v || 0, asks: a || 0, fallback: af || 0, clicks: c || 0, shares: sh || 0, sopens: so || 0 });
  }
  const { blobs } = await s.list({ prefix: "ck-" });
  const clicks = (await Promise.all(blobs.map(async (b) => ({ k: b.key.slice(3), n: (await s.get(b.key, { type: "json" })) || 0 }))))
    .sort((x, y) => y.n - x.n).slice(0, 30);
  const qs = [];
  for (const d of days.slice(0, 3)) {
    const arr = (await s.get("q-" + d.d, { type: "json" })) || [];
    arr.slice().reverse().forEach((x) => qs.push({ d: d.d, ...x }));
  }
  return json({ days, clicks, questions: qs.slice(0, 100) });
};
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
export const config = { path: "/api/stats" };
