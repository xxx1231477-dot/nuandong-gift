// 記錄瀏覽和「到蝦皮看看」點擊
import { bump, today } from "../lib/stats.mjs";
export default async (req) => {
  if (req.method !== "POST") return new Response(null, { status: 405 });
  try {
    const b = await req.json();
    const d = today();
    if (b.t === "view") await bump("v-" + d);
    else if (b.t === "share") await bump("sh-" + d);
    else if (b.t === "sopen") await bump("so-" + d);
    else if (b.t === "click" && /^[A-Za-z0-9]{1,20}$/.test(String(b.k))) { await bump("c-" + d); await bump("ck-" + b.k); }
  } catch {}
  return new Response(null, { status: 204 });
};
export const config = { path: "/api/track" };
