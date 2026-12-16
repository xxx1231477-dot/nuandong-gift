// 統計資料：需要 STATS_KEY 才看得到
import { store, json } from "../_lib/stats.js";
export const onRequestGet = async ({ request, env }) => {
  const key = new URL(request.url).searchParams.get("key") || "";
  const ns = { "Cache-Control": "no-store" };
  if (!env.STATS_KEY) return json({ error: "no_stats_key" }, 503, ns);
  if (key !== env.STATS_KEY) return json({ error: "wrong_key" }, 401, ns);
  const s = store(env);
  const days = [];
  for (let i = 0; i < 14; i++) {
    const d = new Date(Date.now() + 8 * 3600e3 - i * 86400e3).toISOString().slice(0, 10);
    const [v, a, af, c, sh, so] = await Promise.all(["v-", "a-", "af-", "c-", "sh-", "so-"].map((p) => s.get(p + d)));
    days.push({ d, views: v || 0, asks: a || 0, fallback: af || 0, clicks: c || 0, shares: sh || 0, sopens: so || 0 });
  }
  const keys = await s.list("ck-");
  const clicks = (await Promise.all(keys.map(async (k) => ({ k: k.slice(3), n: (await s.get(k)) || 0 }))))
    .sort((x, y) => y.n - x.n).slice(0, 30);
  const qs = [];
  for (const d of days.slice(0, 3)) {
    const arr = (await s.get("q-" + d.d)) || [];
    arr.slice().reverse().forEach((x) => qs.push({ d: d.d, ...x }));
  }
  return json({ days, clicks, questions: qs.slice(0, 100) }, 200, ns);
};
