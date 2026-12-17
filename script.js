const MAX_AUDIO_BYTES = 25 * 1024 * 1024;
// Replace this with the workers.dev URL after creating the Cloudflare Worker.
const API_BASE_URL = "https://YOUR-WORKER-NAME.YOUR-SUBDOMAIN.workers.dev";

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
function setBusy(button, busy, label) {
  button.disabled = busy;
  button.dataset.originalText ||= button.textContent;
  button.textContent = busy ? label : button.dataset.originalText;
}
function apiUrl(path) {
  if (API_BASE_URL.includes("YOUR-WORKER-NAME")) {
    throw new Error("管理者尚未完成 AI 後端網址設定。");
  }
  return API_BASE_URL.replace(/\/$/, "") + path;
}
async function requestJSON(url, options) {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = data.detail || data.error?.message || data.error || `服務回應錯誤（${response.status}）`;
    throw new Error(typeof detail === "string" ? detail : JSON.stringify(detail));
  }
  return data;
}
function compressImage(file, maxSize = 1024, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width >= height && width > maxSize) { height *= maxSize / width; width = maxSize; }
        else if (height > width && height > maxSize) { width *= maxSize / height; height = maxSize; }
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(width);
        canvas.height = Math.round(height);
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
async function analyzeArtwork() {
  const file = $("imageInput").files[0];
  if (!file) { alert("請先上傳學生作品照片。"); return; }
  setBusy(artButton, true, "AI 正在觀察作品…");
  setStatus("正在上傳並分析作品，請稍候…");
  setResult("Gemma 正在觀察作品中的視覺元素…");
  try {
    const image = await compressImage(file);
    const data = await requestJSON(apiUrl("/api/analyze-art"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        image,
        grade: $("gradeLevel").value,
        focus: $("artFocus").value,
        extra: $("artPrompt").value.trim()
      })
    });
    setResult(data.result);
    setStatus("作品評析完成。請由教師依學生作品與課程脈絡確認回饋。");
  } catch (error) {
    setResult(`發生錯誤：${error.message}`);
    setStatus("分析未完成，請檢查後端網址、服務設定或模型狀態。");
  } finally { setBusy(artButton, false); }
}
async function analyzeVoice() {
  const file = $("audioInput").files[0];
  if (!file) { alert("請先上傳語音檔。"); return; }
  if (file.size > MAX_AUDIO_BYTES) { alert("音檔超過 25 MB，請壓縮或剪短後再試。"); return; }
  setBusy(voiceButton, true, "正在轉錄與整理…");
  setStatus("步驟 1／2：Whisper 正在轉換語音…");
  setResult("正在產生逐字稿，請稍候…");
  try {
    const form = new FormData();
    form.append("audio", file, file.name);
    form.append("mode", $("voiceMode").value);
    form.append("extra", $("voicePrompt").value.trim());
    const data = await requestJSON(apiUrl("/api/analyze-voice"), {
      method: "POST",
      body: form
    });
    setResult(`【語音逐字稿】\n${data.transcript}\n\n【整理結果】\n${data.analysis}`);
    setStatus("語音紀錄整理完成。請檢查逐字稿與摘要是否正確。");
  } catch (error) {
    setResult(`發生錯誤：${error.message}`);
    setStatus("語音處理未完成，請檢查音檔、後端網址或模型狀態。");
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
  try { await navigator.clipboard.writeText(resultEl.textContent); setStatus("分析結果已複製。"); }
  catch { setStatus("無法自動複製，請選取結果文字後手動複製。"); }
});
