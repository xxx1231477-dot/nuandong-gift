// 統計共用：存在 Cloudflare R2（綁定名稱 ST，路徑 _sites/nuandong/stats/），不記錄 IP 或個人資料
const P = "_sites/nuandong/stats/";
export const today = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10); // 台灣時間
export function store(env) {
  const b = env.ST;
  return {
    async get(key) { const o = await b.get(P + key); return o ? JSON.parse(await o.text()) : null; },
    async setJSON(key, v) { await b.put(P + key, JSON.stringify(v), { httpMetadata: { contentType: "application/json" } }); },
    async list(prefix) {
      const keys = []; let cursor;
      do { const r = await b.list({ prefix: P + prefix, cursor }); r.objects.forEach((o) => keys.push(o.key.slice(P.length))); cursor = r.truncated ? r.cursor : null; } while (cursor);
      return keys;
    },
  };
}
export async function bump(env, key, n = 1) {
  const s = store(env);
  await s.setJSON(key, ((await s.get(key)) || 0) + n);
}
export async function pushQ(env, q, mode) {
  const s = store(env); const k = "q-" + today();
  const arr = (await s.get(k)) || [];
  arr.push({ t: new Date(Date.now() + 8 * 3600e3).toISOString().slice(11, 16), q: String(q).slice(0, 100), m: mode });
  await s.setJSON(k, arr.slice(-500));
}
export const json = (o, status = 200, extra = {}) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json", ...extra } });
