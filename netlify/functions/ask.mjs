// 選物小幫手的 AI 後端：把訪客的一句話和候選商品交給 Gemini，請它挑出最適合的幾樣。
// 金鑰放在 Netlify 環境變數 GEMINI_API_KEY，不會出現在網頁上。
import { bump, pushQ, today } from "../lib/stats.mjs";
const MODEL = process.env.GEMINI_MODEL || "gemini-flash-latest";
const hits = new Map(); // 簡單的每分鐘次數限制（同一台機器內）

export default async (req, context) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const key = process.env.GEMINI_API_KEY;
  if (!key) return json({ error: "no_key" }, 503);

  const ip = context.ip || "x";
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < 60000);
  if (arr.length >= 8) return json({ error: "rate" }, 429);
  arr.push(now); hits.set(ip, arr);

  let body;
  try { body = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
  const q = String(body.q || "").slice(0, 200).trim();
  const items = Array.isArray(body.items) ? body.items.slice(0, 40) : [];
  if (!q || !items.length) return json({ error: "empty" }, 400);
  try { await bump("a-" + today()); await pushQ(q, "ai"); } catch {}

  const list = items.map((i) => `${i.id}｜${String(i.n).slice(0, 40)}｜$${i.pr}｜${i.a}｜${String(i.t || "").slice(0, 40)}`).join("\n");
  const prompt = `你是台灣選物網站「暖冬選物櫃」的選物小幫手，用台灣繁體中文、口語、親切地回答，稱呼訪客用「你」。
訪客的需求：「${q}」
下面是站上的候選商品（編號｜名稱｜價格｜分類｜重點），只能從這些商品裡挑，不能編造商品、價格或功能：
${list}

請挑 3 到 6 樣最適合的商品，照適合程度排序。注意預算、送禮對象、對方喜好，以及訪客說「不要」的東西。
回傳 JSON：{"reply":"一到兩句話的開場，說明你怎麼理解需求、最推哪一樣","picks":[{"id":"編號","why":"12 字以內的推薦理由"}]}
推薦理由只能根據上面列出的名稱和重點，不能自己加上沒寫到的功能或成分（例如無香、防水）。不要提到分潤、不要用表情符號、不要寫使用心得。`;

  try {
    // 先關掉／壓低「思考」，回答比較快；不同版本的模型參數不同，依序嘗試
    const thinkOpts = [{ thinkingLevel: "minimal" }, { thinkingBudget: 0 }, null];
    let r, lastMsg = "";
    for (const t of thinkOpts) {
      const gc = { temperature: 0.4, responseMimeType: "application/json", maxOutputTokens: 4096 };
      if (t) gc.thinkingConfig = t;
      r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: gc }),
      });
      if (r.ok) break;
      try { lastMsg = (await r.clone().json())?.error?.message || ""; } catch {}
      if (r.status !== 400 || !/think/i.test(lastMsg)) break;
    }
    if (!r.ok) return json({ error: "upstream", status: r.status, msg: String(lastMsg).slice(0, 160) }, 502);
    const data = await r.json();
    const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) return json({ error: "no_json", finish: data?.candidates?.[0]?.finishReason || "", model: MODEL }, 502);
    const out = JSON.parse(m[0]);
    const ids = new Set(items.map((i) => String(i.id)));
    const picks = (out.picks || []).filter((p) => ids.has(String(p.id))).slice(0, 6)
      .map((p) => ({ id: String(p.id), why: String(p.why || "").slice(0, 24) }));
    if (!picks.length) return json({ error: "no_picks" }, 502);
    return json({ reply: String(out.reply || "").slice(0, 200), picks });
  } catch (e) {
    return json({ error: "fail", detail: String(e && e.message || e).slice(0, 120) }, 502);
  }
};

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });

export const config = { path: "/api/ask" };
