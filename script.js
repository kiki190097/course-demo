const TOKEN_STORAGE_KEY = "hf_token";
const ASR_MODEL = "openai/whisper-large-v3";
const CHAT_MODEL = "google/gemma-4-31B-it:novita";
const MAX_AUDIO_BYTES = 25 * 1024 * 1024;

const $ = (id) => document.getElementById(id);
const resultEl = $("result");
const statusEl = $("status");
const artButton = $("analyzeArtBtn");
const voiceButton = $("analyzeVoiceBtn");
const copyButton = $("copyResultBtn");

function setStatus(message) { statusEl.textContent = message; }
function setResult(message) {
  resultEl.textContent = message;
  copyButton.disabled = !message || message === "分析完成後，結果會顯示在這裡。";
}
function getHFToken() {
  let token = (localStorage.getItem(TOKEN_STORAGE_KEY) || "").trim();
  const params = new URLSearchParams(location.search);
  const urlToken = params.get("token");
  if (urlToken) {
    token = urlToken.trim();
    if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token);
    params.delete("token");
    history.replaceState(null, "", location.pathname + (params.toString() ? `?${params}` : "") + location.hash);
  }
  if (!token) {
    token = (prompt("請輸入 Hugging Face Token（只會儲存在此瀏覽器）") || "").trim();
    if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token);
  }
  return token;
}
function setBusy(button, busy, label) {
  button.disabled = busy;
  button.dataset.originalText ||= button.textContent;
  button.textContent = busy ? label : button.dataset.originalText;
}
function extractAsrText(data) {
  if (!data) return "";
  if (typeof data === "string") return data;
  if (typeof data.text === "string") return data.text;
  if (Array.isArray(data) && data[0] && typeof data[0].text === "string") return data[0].text;
  if (Array.isArray(data.chunks)) return data.chunks.map(chunk => chunk.text || "").join(" ").trim();
  return "";
}
function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const value = String(reader.result);
      const comma = value.indexOf(",");
      resolve(comma >= 0 ? value.slice(comma + 1) : value);
    };
    reader.onerror = () => reject(new Error("讀取音檔失敗"));
    reader.readAsDataURL(file);
  });
}
function compressImage(file, maxSize = 1024, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width >= height && width > maxSize) {
          height *= maxSize / width; width = maxSize;
        } else if (height > width && height > maxSize) {
          width *= maxSize / height; height = maxSize;
        }
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(width); canvas.height = Math.round(height);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = () => reject(new Error("無法讀取圖片，請更換檔案後再試。"));
      img.src = event.target.result;
    };
    reader.onerror = () => reject(new Error("讀取圖片失敗"));
    reader.readAsDataURL(file);
  });
}
async function requestJSON(url, options) {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error?.message || data.error || `服務回應錯誤（${response.status}）`);
  return data;
}
async function transcribeAudio(token, file) {
  if (file.size > MAX_AUDIO_BYTES) throw new Error("音檔超過 25 MB，請壓縮或剪短後再試。");
  const base64 = await fileToBase64(file);
  const data = await requestJSON(`https://router.huggingface.co/hf-inference/models/${ASR_MODEL}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ inputs: base64, parameters: { return_timestamps: false } })
  });
  const transcript = extractAsrText(data);
  if (!transcript) throw new Error("Whisper 未回傳文字，請確認音檔是否包含清晰語音。");
  return transcript.trim();
}
async function askGemmaText(token, instruction, transcript) {
  const data = await requestJSON("https://router.huggingface.co/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: CHAT_MODEL,
      messages: [{ role: "user", content: `${instruction}\n\n【逐字稿】\n${transcript}` }],
      max_tokens: 900
    })
  });
  if (!data.choices?.length) throw new Error("Gemma 沒有回傳分析內容。");
  return data.choices[0].message.content.trim();
}
function artInstruction() {
  const grade = $("gradeLevel").value;
  const focus = $("artFocus").value;
  const extra = $("artPrompt").value.trim();
  return `你是一位具備國小藝術教育專業的形成性評量助教。請以繁體中文分析這件${grade}學生的美術作品。${focus}。
請依下列架構回覆：
一、作品觀察：先客觀描述畫面中看得到的內容，不要臆測學生背景或創作動機。
二、值得肯定的地方：指出 2 至 3 個具體可見的優點，避免空泛稱讚。
三、藝術表現分析：分別觀察構圖、色彩、造形／創意、材料與技法；看不出來的項目請註明無法判斷。
四、給學生的鼓勵：用符合其年齡、溫暖且具體的語氣，提供 2 句可以直接對學生說的回饋。
五、教師引導建議：提出 1 至 2 個開放式提問或下一步創作建議。
重要原則：不打分數、不排名、不以成人審美定論；尊重多元表達，避免把 AI 推測當成事實。${extra ? `\n教師補充的課程目標：${extra}` : ""}`;
}
function voiceInstruction() {
  const mode = $("voiceMode").value;
  const extra = $("voicePrompt").value.trim();
  const instructions = {
    teacher: "請整理成「教師教學反思紀錄」，包含：1. 本次教學重點 2. 教學順利之處 3. 遇到的困難或學生反應 4. 可調整之處 5. 下一步行動。請區分逐字稿明確提到的內容與你的整理推論。",
    lesson: "請整理成「課堂觀察與學生學習紀錄」，包含：1. 課堂活動流程 2. 學生參與與反應 3. 學習表現或困難 4. 教師支持策略 5. 後續教學建議。不要推測學生未被提及的個人特質。",
    meeting: "請整理成「會議／行政工作紀錄」，包含：1. 討論主題 2. 重要決議 3. 待辦事項（負責人與期限若逐字稿有提及才列出）4. 尚待確認事項。",
    general: "請用繁體中文整理：1. 重點摘要 2. 主要主題 3. 重要資訊 4. 行動項目。"
  };
  return `${instructions[mode]}\n請使用清楚的小標題與條列，內容以逐字稿為依據，不要自行補造細節。${extra ? `\n補充需求：${extra}` : ""}`;
}
async function analyzeArtwork() {
  const file = $("imageInput").files[0];
  if (!file) { alert("請先上傳學生作品照片。"); return; }
  const token = getHFToken();
  if (!token) { alert("尚未設定 Hugging Face Token，無法進行分析。"); return; }
  setBusy(artButton, true, "AI 正在觀察作品…");
  setStatus("正在上傳並分析作品，請稍候…");
  setResult("Gemma 正在觀察作品中的視覺元素…");
  try {
    const image = await compressImage(file);
    const data = await requestJSON("https://router.huggingface.co/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: CHAT_MODEL,
        messages: [{ role: "user", content: [
          { type: "text", text: artInstruction() },
          { type: "image_url", image_url: { url: image } }
        ] }],
        max_tokens: 900
      })
    });
    if (!data.choices?.length) throw new Error("Gemma 沒有回傳評析內容。");
    setResult(data.choices[0].message.content.trim());
    setStatus("作品評析完成。請由教師依學生作品與課程脈絡確認回饋。");
  } catch (error) {
    setResult(`發生錯誤：${error.message}`);
    setStatus("分析未完成，請檢查 Token、網路或模型服務狀態。");
  } finally { setBusy(artButton, false); }
}
async function analyzeVoice() {
  const file = $("audioInput").files[0];
  if (!file) { alert("請先上傳語音檔。"); return; }
  const token = getHFToken();
  if (!token) { alert("尚未設定 Hugging Face Token，無法進行分析。"); return; }
  setBusy(voiceButton, true, "正在轉錄與整理…");
  setStatus("步驟 1／2：Whisper 正在轉換語音…");
  setResult("正在產生逐字稿，請稍候…");
  try {
    const transcript = await transcribeAudio(token, file);
    setStatus("步驟 2／2：Gemma 正在整理教學紀錄…");
    const analysis = await askGemmaText(token, voiceInstruction(), transcript);
    setResult(`【語音逐字稿】\n${transcript}\n\n【整理結果】\n${analysis}`);
    setStatus("語音紀錄整理完成。請檢查逐字稿與摘要是否正確。");
  } catch (error) {
    setResult(`發生錯誤：${error.message}`);
    setStatus("語音處理未完成，請檢查音檔、Token 或模型服務狀態。");
  } finally { setBusy(voiceButton, false); }
}

document.querySelectorAll(".tab-button").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".tab-button").forEach(tab => {
      const active = tab === button;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", String(active));
    });
    document.querySelectorAll(".tool-panel").forEach(panel => panel.classList.toggle("hidden", panel.id !== button.dataset.panel));
    setStatus(button.dataset.panel === "art-panel" ? "美術作品評析模式已就緒。" : "教師語音紀錄模式已就緒。");
  });
});
$("imageInput").addEventListener("change", event => {
  const file = event.target.files[0];
  const preview = $("imagePreview");
  if (!file) { preview.removeAttribute("src"); preview.style.display = "none"; return; }
  if (!file.type.startsWith("image/")) { alert("請選擇圖片檔案。"); event.target.value = ""; return; }
  preview.src = URL.createObjectURL(file);
  preview.style.display = "inline-block";
});
$("analyzeArtBtn").addEventListener("click", analyzeArtwork);
$("analyzeVoiceBtn").addEventListener("click", analyzeVoice);
copyButton.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(resultEl.textContent);
    setStatus("分析結果已複製。");
  } catch {
    setStatus("無法自動複製，請選取結果文字後手動複製。");
  }
});
