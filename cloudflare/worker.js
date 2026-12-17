const CHAT = "google/gemma-4-31B-it:novita";
const WHISPER = "openai/whisper-large-v3";
const ORIGIN = "https://kiki190097-demo2.hf.space";

function headers() {
  return {
    "Access-Control-Allow-Origin": ORIGIN,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Cache-Control": "no-store",
    "Vary": "Origin"
  };
}
function reply(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...headers(), "Content-Type": "application/json; charset=utf-8" }
  });
}
function message(data, fallback) {
  return data?.error?.message || data?.error || data?.detail || fallback;
}
async function gemma(env, messages) {
  if (!env.HF_TOKEN) throw new Error("管理者尚未設定 AI 服務 Token。");
  const r = await fetch("https://router.huggingface.co/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": "Bearer " + env.HF_TOKEN,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ model: CHAT, messages, max_tokens: 900 })
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(message(data, "Gemma 模型服務暫時無法使用。"));
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error("Gemma 沒有回傳分析內容。");
  return String(text).trim();
}
async function art(request, env) {
  const input = await request.json();
  const image = String(input.image || "");
  if (!image.startsWith("data:image/") || image.length > 6 * 1024 * 1024) {
    return reply({ detail: "圖片格式不正確或檔案過大，請重新上傳。" }, 400);
  }
  const grade = String(input.grade || "未指定年級").slice(0, 80);
  const focus = String(input.focus || "請綜合觀察構圖、色彩、造形、創意與材料技法").slice(0, 300);
  const extra = String(input.extra || "").slice(0, 1500);
  const prompt = `你是一位具備國小藝術教育專業的形成性評量助教。請以繁體中文分析這件${grade}學生的美術作品。${focus}。
請依下列架構回覆：
一、作品觀察：先客觀描述畫面中看得到的內容，不要臆測學生背景或創作動機。
二、值得肯定的地方：指出 2 至 3 個具體可見的優點，避免空泛稱讚。
三、藝術表現分析：分別觀察構圖、色彩、造形／創意、材料與技法；看不出來的項目請註明無法判斷。
四、給學生的鼓勵：用符合其年齡、溫暖且具體的語氣，提供 2 句可以直接對學生說的回饋。
五、教師引導建議：提出 1 至 2 個開放式提問或下一步創作建議。
重要原則：不打分數、不排名、不以成人審美定論；尊重多元表達，避免把 AI 推測當成事實。${extra ? "\n教師補充的課程目標：" + extra : ""}`;
  const result = await gemma(env, [{ role: "user", content: [
    { type: "text", text: prompt },
    { type: "image_url", image_url: { url: image } }
  ] }]);
  return reply({ result });
}
async function voice(request, env) {
  if (!env.HF_TOKEN) throw new Error("管理者尚未設定 AI 服務 Token。");
  const form = await request.formData();
  const audio = form.get("audio");
  if (!(audio instanceof File) || audio.size === 0) return reply({ detail: "請先選擇有效的語音檔。" }, 400);
  if (audio.size > 25 * 1024 * 1024) return reply({ detail: "音檔超過 25 MB，請壓縮或剪短後再試。" }, 400);

  const hfForm = new FormData();
  hfForm.append("model", WHISPER);
  hfForm.append("file", audio, audio.name || "recording");
  const tr = await fetch("https://router.huggingface.co/v1/audio/transcriptions", {
    method: "POST",
    headers: { "Authorization": "Bearer " + env.HF_TOKEN },
    body: hfForm
  });
  const transcriptData = await tr.json().catch(() => ({}));
  if (!tr.ok) throw new Error(message(transcriptData, "Whisper 語音轉錄服務暫時無法使用。"));
  const transcript = String(transcriptData.text || "").trim();
  if (!transcript) throw new Error("Whisper 未回傳文字，請確認音檔是否包含清晰語音。");

  const modes = {
    teacher: "請整理成「教師教學反思紀錄」，包含：1. 本次教學重點 2. 教學順利之處 3. 遇到的困難或學生反應 4. 可調整之處 5. 下一步行動。請區分逐字稿明確提到的內容與你的整理推論。",
    lesson: "請整理成「課堂觀察與學生學習紀錄」，包含：1. 課堂活動流程 2. 學生參與與反應 3. 學習表現或困難 4. 教師支持策略 5. 後續教學建議。不要推測學生未被提及的個人特質。",
    meeting: "請整理成「會議／行政工作紀錄」，包含：1. 討論主題 2. 重要決議 3. 待辦事項（負責人與期限若逐字稿有提及才列出）4. 尚待確認事項。",
    general: "請用繁體中文整理：1. 重點摘要 2. 主要主題 3. 重要資訊 4. 行動項目。"
  };
  const mode = String(form.get("mode") || "general");
  let prompt = modes[mode] || modes.general;
  prompt += "\n請使用清楚的小標題與條列，內容以逐字稿為依據，不要自行補造細節。";
  const extra = String(form.get("extra") || "").slice(0, 1500);
  if (extra) prompt += "\n補充需求：" + extra;
  const analysis = await gemma(env, [{ role: "user", content: prompt + "\n\n【逐字稿】\n" + transcript }]);
  return reply({ transcript, analysis });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (origin !== ORIGIN) return new Response("Forbidden origin", { status: 403 });
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: headers() });
    const path = new URL(request.url).pathname;
    try {
      if (path === "/api/health" && request.method === "GET") {
        return reply({ ok: true, token_configured: Boolean(env.HF_TOKEN) });
      }
      if (path === "/api/analyze-art" && request.method === "POST") return await art(request, env);
      if (path === "/api/analyze-voice" && request.method === "POST") return await voice(request, env);
      return reply({ detail: "找不到這個 API 路徑。" }, 404);
    } catch (e) {
      return reply({ detail: e?.message || "後端處理失敗，請稍後再試。" }, 502);
    }
  }
};
