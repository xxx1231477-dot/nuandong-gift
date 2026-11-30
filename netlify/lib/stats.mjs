// 統計共用：用 Netlify Blobs 記錄每天的瀏覽、提問、點擊（不記錄 IP 或個人資料）
import { getStore } from "@netlify/blobs";
export const store = () => getStore("stats");
export const today = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10); // 台灣時間
export async function bump(key, n = 1) {
  const s = store();
  const v = (await s.get(key, { type: "json" })) || 0;
  await s.setJSON(key, v + n);
}
export async function pushQ(q, mode) {
  const s = store(); const k = "q-" + today();
  const arr = (await s.get(k, { type: "json" })) || [];
  arr.push({ t: new Date(Date.now() + 8 * 3600e3).toISOString().slice(11, 16), q: String(q).slice(0, 100), m: mode });
  await s.setJSON(k, arr.slice(-500));
}
