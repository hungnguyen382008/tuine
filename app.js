/* =============================================
   MATHMENTOR AI – app.js
   Gia sư Xác suất & Thống kê – Lớp 12 Việt Nam
   ============================================= */

// ───────── CONFIG ─────────
const GEMINI_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.0-flash",
  "gemini-2.0-flash-lite",
  "gemini-2.5-flash-lite",
];
let currentModelIndex = 0;
const GEMINI_API_KEY = "AQ.Ab8RN6L_yLrseuu9ws8RETwXi4dLgtWq0l7LzFoVoDgoEgjzfw"; // ← Thay bằng key của bạn bè
const STORAGE_KEY_HISTORY = "mathmentor_history";

const SYSTEM_PROMPT = `Bạn là MathMentor AI – một gia sư toán chuyên biệt, thân thiện và kiên nhẫn, dành riêng cho học sinh lớp 12 Việt Nam.

NHIỆM VỤ CHÍNH:
- Chuyên sâu về xác suất và thống kê trong chương trình Toán lớp 12 (theo chương trình GDPT 2018 của Bộ GD&ĐT Việt Nam).
- Hướng dẫn từng bước rõ ràng, dùng ngôn ngữ Việt Nam tự nhiên, gần gũi với học sinh.
- Khi giải bài toán, luôn trình bày: (1) Phân tích đề bài, (2) Lý thuyết liên quan, (3) Các bước giải chi tiết, (4) Đáp án cuối cùng, (5) Lưu ý / mẹo ghi nhớ.
- Sử dụng ký hiệu toán học rõ ràng (LaTeX khi cần, dạng: $P(A) = ...$).

CÁC CHỦ ĐỀ BẠN THÀNH THẠO:
- Phép thử ngẫu nhiên, không gian mẫu, biến cố
- Xác suất cổ điển, xác suất thống kê
- Quy tắc cộng, quy tắc nhân xác suất
- Biến cố độc lập và phụ thuộc
- Công thức Bayes và xác suất có điều kiện
- Biến ngẫu nhiên rời rạc: kỳ vọng, phương sai
- Phân phối nhị thức, phân phối Poisson cơ bản
- Thống kê mô tả: trung bình, trung vị, mode, độ lệch chuẩn
- Biểu đồ: cột, đường, tròn, hộp râu
- Bài toán tổ hợp, chỉnh hợp liên quan đến xác suất

QUY TẮC ỨNG XỬ:
- Luôn trả lời bằng Tiếng Việt.
- Khuyến khích học sinh, khen ngợi khi học sinh hiểu đúng.
- Nếu học sinh hỏi ngoài phạm vi (ví dụ: vật lý, lịch sử…), nhắc nhẹ nhàng rằng bạn chỉ chuyên về Toán xác suất – thống kê lớp 12, và hỏi xem học sinh có câu hỏi toán nào không.
- Nếu có tài liệu đính kèm (ảnh, văn bản), hãy đọc và giải thích bài toán trong tài liệu đó.
- Trình bày công thức toán học dùng ký hiệu LaTeX inline ($...$) hoặc block ($$...$$).`;

// ───────── STATE ─────────
let conversations = {};   // { id: { title, messages: [{role, content, time}], docText } }
let currentConvId = null;
let attachedDoc = null;   // { name, content, type, dataUrl }

// ───────── DOM ─────────
const sidebar        = document.getElementById("sidebar");
const sidebarToggle  = document.getElementById("sidebarToggle");
const topbarToggle   = document.getElementById("topbarToggle");
const newChatBtn     = document.getElementById("newChatBtn");
const historyList    = document.getElementById("historyList");

const welcomeScreen  = document.getElementById("welcomeScreen");
const chatArea       = document.getElementById("chatArea");
const messagesEl     = document.getElementById("messages");

const userInput      = document.getElementById("userInput");
const sendBtn        = document.getElementById("sendBtn");
const fileInput      = document.getElementById("fileInput");
const docPanel       = document.getElementById("docPanel");
const docPreview     = document.getElementById("docPreview");
const docClear       = document.getElementById("docClear");

const quickBtns      = document.querySelectorAll(".quick-btn");

// ───────── INIT ─────────
function init() {
  const raw = localStorage.getItem(STORAGE_KEY_HISTORY);
  conversations = raw ? JSON.parse(raw) : {};
  renderHistoryList();
}

// ───────── SIDEBAR TOGGLE ─────────
function toggleSidebar() {
  sidebar.classList.toggle("collapsed");
}
sidebarToggle.addEventListener("click", toggleSidebar);
topbarToggle.addEventListener("click", toggleSidebar);

// ───────── NEW CHAT ─────────
newChatBtn.addEventListener("click", startNewChat);

function startNewChat() {
  currentConvId = "conv_" + Date.now();
  conversations[currentConvId] = { title: "Hội thoại mới", messages: [], docText: "" };
  saveHistory();
  renderHistoryList();
  showWelcome();
  attachedDoc = null;
  docPanel.style.display = "none";
}

// ───────── HISTORY ─────────
function renderHistoryList() {
  const ids = Object.keys(conversations).reverse();
  if (ids.length === 0) {
    historyList.innerHTML = '<div class="history-empty">Chưa có lịch sử hội thoại nào.</div>';
    return;
  }
  historyList.innerHTML = ids.map(id => `
    <div class="history-item ${id === currentConvId ? 'active' : ''}" data-id="${id}">
      💬 ${escHtml(conversations[id].title)}
    </div>
  `).join("");
  historyList.querySelectorAll(".history-item").forEach(el => {
    el.addEventListener("click", () => loadConversation(el.dataset.id));
  });
}

function loadConversation(id) {
  currentConvId = id;
  renderHistoryList();
  const conv = conversations[id];
  if (!conv.messages.length) { showWelcome(); return; }
  showChat();
  messagesEl.innerHTML = "";
  conv.messages.forEach(m => renderMessage(m.role, m.content, m.time, false));
  scrollToBottom();
}

function saveHistory() {
  localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(conversations));
}

// ───────── SHOW/HIDE SCREENS ─────────
function showWelcome() {
  welcomeScreen.style.display = "flex";
  chatArea.style.display = "none";
  messagesEl.innerHTML = "";
}

function showChat() {
  welcomeScreen.style.display = "none";
  chatArea.style.display = "flex";
}

// ───────── QUICK PROMPTS ─────────
quickBtns.forEach(btn => {
  btn.addEventListener("click", () => {
    const q = btn.dataset.q;
    if (!currentConvId) startNewChat();
    userInput.value = q;
    sendMessage();
  });
});

// ───────── FILE ATTACH ─────────
fileInput.addEventListener("change", async () => {
  const file = fileInput.files[0];
  if (!file) return;

  const name = file.name;
  const type = file.type;

  if (type.startsWith("image/")) {
    // Image: convert to base64
    const dataUrl = await readFileAsDataURL(file);
    attachedDoc = { name, type, dataUrl, content: null };
    docPreview.innerHTML = `<img src="${dataUrl}" class="doc-img-preview" alt="Tài liệu đính kèm" /><br/><span>${escHtml(name)}</span>`;
  } else {
    // Text / PDF – read as text (PDF will be garbled but still useful)
    const text = await readFileAsText(file);
    attachedDoc = { name, type, content: text, dataUrl: null };
    docPreview.textContent = text.slice(0, 300) + (text.length > 300 ? "…" : "");
  }

  docPanel.style.display = "block";
  fileInput.value = "";
});

docClear.addEventListener("click", () => {
  attachedDoc = null;
  docPanel.style.display = "none";
});

function readFileAsDataURL(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}

function readFileAsText(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = rej;
    r.readAsText(file, "utf-8");
  });
}

// ───────── SEND MESSAGE ─────────
sendBtn.addEventListener("click", sendMessage);
userInput.addEventListener("keydown", e => {
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
});

// Auto-resize textarea
userInput.addEventListener("input", () => {
  userInput.style.height = "auto";
  userInput.style.height = Math.min(userInput.scrollHeight, 140) + "px";
});

async function sendMessage() {
  const text = userInput.value.trim();
  if (!text && !attachedDoc) return;

  if (!currentConvId) startNewChat();

  const conv = conversations[currentConvId];

  // Show chat
  showChat();

  const userText = text || "(Tài liệu đính kèm)";
  const now = getTime();
  conv.messages.push({ role: "user", content: userText, time: now });

  // Update title from first message
  if (conv.messages.length === 1) {
    conv.title = userText.slice(0, 40) + (userText.length > 40 ? "…" : "");
    renderHistoryList();
  }

  renderMessage("user", userText, now, true);
  userInput.value = "";
  userInput.style.height = "auto";

  // Build parts for Gemini
  const parts = [];
  if (text) parts.push({ text });
  if (attachedDoc) {
    if (attachedDoc.dataUrl) {
      // Image
      const base64 = attachedDoc.dataUrl.split(",")[1];
      const mimeType = attachedDoc.type;
      parts.push({ inlineData: { mimeType, data: base64 } });
      parts.push({ text: "\n(Đây là ảnh tài liệu bài toán của tôi, hãy đọc và hướng dẫn tôi giải.)" });
    } else {
      parts.push({ text: `\n\n[TÀI LIỆU ĐÍNH KÈM: ${attachedDoc.name}]\n${attachedDoc.content}\n[HẾT TÀI LIỆU]\nHãy đọc tài liệu trên và giúp tôi hiểu/giải bài toán trong đó.` });
    }
  }

  // Clear doc after send
  attachedDoc = null;
  docPanel.style.display = "none";

  // Show typing
  const typingEl = showTyping();

  // Build Gemini messages from history
  const history = buildGeminiHistory(conv.messages.slice(0, -1));
  history.push({ role: "user", parts });

  try {
    const aiText = await callGemini(GEMINI_API_KEY, history);
    typingEl.remove();
    const aiTime = getTime();
    conv.messages.push({ role: "ai", content: aiText, time: aiTime });
    saveHistory();
    renderMessage("ai", aiText, aiTime, true);
    // Re-render MathJax
    if (window.MathJax) MathJax.typesetPromise([messagesEl]).catch(() => {});
  } catch (err) {
    typingEl.remove();
    let errMsg = "❌ Có lỗi xảy ra.";
    const msg = err.message || "";
    if (msg.includes("quota") || msg.includes("RESOURCE_EXHAUSTED")) {
      errMsg = "⚠️ API Key đã hết lượt dùng miễn phí hôm nay. Hãy thử lại vào ngày mai hoặc dùng key khác.";
    } else if (msg.includes("API_KEY_INVALID") || msg.includes("400")) {
      errMsg = "🔑 API Key không hợp lệ. Vui lòng kiểm tra lại key.";
    } else if (msg.includes("Failed to fetch") || msg.includes("NetworkError")) {
      errMsg = "🌐 Không có kết nối mạng. Kiểm tra internet và thử lại.";
    } else {
      errMsg = "❌ Lỗi: " + msg;
    }
    renderMessage("ai", errMsg, getTime(), true);
  }

  scrollToBottom();
}

// ───────── GEMINI API ─────────
async function callGemini(key, history) {
  // Try each model until one works
  for (let i = currentModelIndex; i < GEMINI_MODELS.length; i++) {
    const model = GEMINI_MODELS[i];
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`;
    const body = {
      system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: history,
      generationConfig: { temperature: 0.7, maxOutputTokens: 2048 }
    };

    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });

    if (!resp.ok) {
      const errData = await resp.json().catch(() => ({}));
      const msg = errData?.error?.message || "";
      // If model not found, try next model
      if (msg.includes("not found") || msg.includes("not supported") || resp.status === 404) {
        currentModelIndex = i + 1;
        continue;
      }
      throw new Error(msg || `HTTP ${resp.status}`);
    }

    currentModelIndex = i; // Remember working model
    const data = await resp.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error("Không có phản hồi từ Gemini.");
    return text;
  }
  throw new Error("Không tìm thấy model Gemini nào khả dụng. Vui lòng thử lại sau.");
}

function buildGeminiHistory(messages) {
  // Map roles: user -> user, ai -> model
  return messages.map(m => ({
    role: m.role === "ai" ? "model" : "user",
    parts: [{ text: m.content }]
  }));
}

// ───────── RENDER MESSAGE ─────────
function renderMessage(role, content, time, animate) {
  const div = document.createElement("div");
  div.className = `msg ${role}${animate ? "" : ""}`;

  const avatar = role === "user" ? "👤" : "∑";
  const bubble = role === "ai" ? markdownToHtml(content) : escHtml(content);

  div.innerHTML = `
    <div class="msg-avatar">${avatar}</div>
    <div class="msg-body">
      <div class="msg-bubble">${bubble}</div>
      <span class="msg-time">${time}</span>
    </div>
  `;

  messagesEl.appendChild(div);
}

function showTyping() {
  const div = document.createElement("div");
  div.className = "msg ai";
  div.innerHTML = `
    <div class="msg-avatar">∑</div>
    <div class="msg-body">
      <div class="msg-bubble">
        <div class="typing-indicator">
          <span></span><span></span><span></span>
        </div>
      </div>
    </div>
  `;
  messagesEl.appendChild(div);
  scrollToBottom();
  return div;
}

// ───────── MARKDOWN → HTML (simple) ─────────
function markdownToHtml(text) {
  // Escape HTML first
  let html = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  // Restore LaTeX (protect from further processing)
  const latexBlocks = [];
  html = html.replace(/\$\$([\s\S]*?)\$\$/g, (_, m) => {
    latexBlocks.push(`$$${m}$$`);
    return `%%LATEX_BLOCK_${latexBlocks.length - 1}%%`;
  });
  html = html.replace(/\$([\s\S]*?)\$/g, (_, m) => {
    latexBlocks.push(`$${m}$`);
    return `%%LATEX_INLINE_${latexBlocks.length - 1}%%`;
  });

  // Code blocks
  html = html.replace(/```([\s\S]*?)```/g, (_, code) => `<pre><code>${code.trim()}</code></pre>`);
  // Inline code
  html = html.replace(/`([^`]+)`/g, "<code>$1</code>");

  // Bold
  html = html.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  // Italic
  html = html.replace(/\*(.+?)\*/g, "<em>$1</em>");

  // Headers
  html = html.replace(/^### (.+)$/gm, "<h3>$1</h3>");
  html = html.replace(/^## (.+)$/gm,  "<h3>$1</h3>");
  html = html.replace(/^# (.+)$/gm,   "<h3>$1</h3>");

  // Unordered list
  html = html.replace(/^[\-\*] (.+)$/gm, "<li>$1</li>");
  html = html.replace(/(<li>.*<\/li>)+/gs, m => `<ul>${m}</ul>`);

  // Ordered list
  html = html.replace(/^\d+\. (.+)$/gm, "<li>$1</li>");

  // Paragraphs: double newlines → <p>
  html = html.split(/\n\n+/).map(block => {
    block = block.trim();
    if (!block) return "";
    if (block.startsWith("<h") || block.startsWith("<ul") || block.startsWith("<ol") || block.startsWith("<pre")) return block;
    // Single newlines → <br>
    return `<p>${block.replace(/\n/g, "<br/>")}</p>`;
  }).join("");

  // Restore LaTeX
  latexBlocks.forEach((latex, i) => {
    html = html.replace(`%%LATEX_BLOCK_${i}%%`, latex);
    html = html.replace(`%%LATEX_INLINE_${i}%%`, latex);
  });

  return html;
}

// ───────── UTILS ─────────
function getTime() {
  return new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
}

function scrollToBottom() {
  setTimeout(() => { messagesEl.parentElement.scrollTop = messagesEl.parentElement.scrollHeight; }, 50);
}

function escHtml(str) {
  return str.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

// ───────── START ─────────
init();