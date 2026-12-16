// 記錄瀏覽和「到蝦皮看看」點擊
import { bump, today } from "../_lib/stats.js";
export const onRequestPost = async ({ request, env }) => {
  try {
    const b = await request.json();
    const d = today();
    if (b.t === "view") await bump(env, "v-" + d);
    else if (b.t === "share") await bump(env, "sh-" + d);
    else if (b.t === "sopen") await bump(env, "so-" + d);
    else if (b.t === "click" && /^[A-Za-z0-9]{1,20}$/.test(String(b.k))) { await bump(env, "c-" + d); await bump(env, "ck-" + b.k); }
  } catch {}
  return new Response(null, { status: 204 });
};
