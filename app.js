// DOM Elements
const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');
const workspace = document.getElementById('workspace');
const qualityRange = document.getElementById('qualityRange');
const qualityValue = document.getElementById('qualityValue');
const formatSelect = document.getElementById('formatSelect');
const maxWidthInput = document.getElementById('maxWidthInput');
const downloadBtn = document.getElementById('downloadBtn');
const resetBtn = document.getElementById('resetBtn');
const originalSizeEl = document.getElementById('originalSize');
const compressedSizeEl = document.getElementById('compressedSize');
const savingsPercentEl = document.getElementById('savingsPercent');
const originalPreview = document.getElementById('originalPreview');
const compressedPreview = document.getElementById('compressedPreview');

const chatPanel = document.getElementById('chatPanel');
const toggleChatBtn = document.getElementById('toggleChatBtn');
const closeChatBtn = document.getElementById('closeChatBtn');
const chatMessages = document.getElementById('chatMessages');
const chatForm = document.getElementById('chatForm');
const chatInput = document.getElementById('chatInput');
const installBtn = document.getElementById('installBtn');

let currentFile = null;
let compressedBlob = null;
let deferredPrompt = null;

// --- PWA Registration & Install ---
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  installBtn.classList.remove('hidden');
});

installBtn.addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  installBtn.classList.add('hidden');
});

// --- File Upload & Drag/Drop ---
dropZone.addEventListener('click', () => fileInput.click());
dropZone.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') fileInput.click();
});

dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('dragover');
});

dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));

dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('dragover');
  if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]);
});

fileInput.addEventListener('change', (e) => {
  if (e.target.files.length) handleFile(e.target.files[0]);
});

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function handleFile(file) {
  if (!file.type.startsWith('image/')) {
    addBotMessage('Please upload a valid image file (JPEG, PNG, WebP, etc.).');
    return;
  }
  currentFile = file;
  originalSizeEl.textContent = formatBytes(file.size);
  originalPreview.src = URL.createObjectURL(file);
  dropZone.classList.add('hidden');
  workspace.classList.remove('hidden');
  compressImage();
  addBotMessage(`Loaded <strong>${file.name}</strong> (${formatBytes(file.size)}). Compressing now!`);
}

// --- Compression Engine ---
function compressImage() {
  if (!currentFile) return;

  const quality = parseInt(qualityRange.value, 10) / 100;
  const format = formatSelect.value;
  const maxWidth = parseInt(maxWidthInput.value, 10) || 0;

  const img = new Image();
  img.onload = () => {
    let { width, height } = img;
    if (maxWidth > 0 && width > maxWidth) {
      height = Math.round((height * maxWidth) / width);
      width = maxWidth;
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, width, height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        compressedBlob = blob;
        compressedPreview.src = URL.createObjectURL(blob);
        compressedSizeEl.textContent = formatBytes(blob.size);
        const saved = ((1 - blob.size / currentFile.size) * 100).toFixed(1);
        savingsPercentEl.textContent = saved > 0 ? `${saved}% smaller` : '0% (larger)';
        downloadBtn.disabled = false;
      },
      format,
      quality
    );
  };
  img.src = URL.createObjectURL(currentFile);
}

qualityRange.addEventListener('input', () => {
  qualityValue.textContent = `${qualityRange.value}%`;
  compressImage();
});
formatSelect.addEventListener('change', compressImage);
maxWidthInput.addEventListener('change', compressImage);

downloadBtn.addEventListener('click', () => {
  if (!compressedBlob || !currentFile) return;
  const ext = formatSelect.value.split('/')[1];
  const baseName = currentFile.name.replace(/\.[^/.]+$/, '');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(compressedBlob);
  a.download = `${baseName}-compressed.${ext}`;
  a.click();
});

resetBtn.addEventListener('click', () => {
  currentFile = null;
  compressedBlob = null;
  fileInput.value = '';
  downloadBtn.disabled = true;
  workspace.classList.add('hidden');
  dropZone.classList.remove('hidden');
});

// --- Chatbot ---
toggleChatBtn.addEventListener('click', () => chatPanel.classList.toggle('hidden'));
closeChatBtn.addEventListener('click', () => chatPanel.classList.add('hidden'));

function addMessage(html, sender) {
  const div = document.createElement('div');
  div.className = `msg ${sender}`;
  div.innerHTML = html;
  chatMessages.appendChild(div);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function addBotMessage(html) {
  addMessage(html, 'bot');
}

chatForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = chatInput.value.trim();
  if (!text) return;
  addMessage(text, 'user');
  chatInput.value = '';
  setTimeout(() => handleChatReply(text), 200);
});

function handleChatReply(input) {
  const q = input.toLowerCase();

  // Command: set quality
  const qualityMatch = q.match(/quality\s*(?:to\s*)?(\d{1,3})/);
  if (qualityMatch) {
    const val = Math.min(100, Math.max(10, parseInt(qualityMatch[1], 10)));
    qualityRange.value = val;
    qualityValue.textContent = `${val}%`;
    compressImage();
    return addBotMessage(`Set quality to <strong>${val}%</strong>${currentFile ? ' and re-compressed your photo.' : '.'}`);
  }

  // Command: max width
  const widthMatch = q.match(/(?:width|resize)\s*(?:to\s*)?(\d{3,4})/);
  if (widthMatch) {
    maxWidthInput.value = widthMatch[1];
    compressImage();
    return addBotMessage(`Set max width to <strong>${widthMatch[1]}px</strong>.`);
  }

  // Command: format
  if (q.includes('webp')) {
    formatSelect.value = 'image/webp';
    compressImage();
    return addBotMessage('Switched output format to <strong>WebP</strong> (best compression).');
  }
  if (q.includes('jpeg') || q.includes('jpg')) {
    formatSelect.value = 'image/jpeg';
    compressImage();
    return addBotMessage('Switched output format to <strong>JPEG</strong>.');
  }
  if (q.includes('png')) {
    formatSelect.value = 'image/png';
    compressImage();
    return addBotMessage('Switched output format to <strong>PNG</strong> (lossless).');
  }

  // Command: download / reset
  if (q.includes('download')) {
    if (!compressedBlob) return addBotMessage('Upload a photo first so I can compress it!');
    downloadBtn.click();
    return addBotMessage('Downloading your compressed photo now!');
  }
  if (q.includes('reset') || q.includes('new photo')) {
    resetBtn.click();
    return addBotMessage('Cleared! Drop a new photo whenever you are ready.');
  }

  // Q&A
  if (q.includes('format') || q.includes('best')) {
    return addBotMessage('<strong>WebP</strong> gives the smallest file size with great quality. Use <strong>JPEG</strong> for universal compatibility, and <strong>PNG</strong> for lossless graphics or transparency.');
  }
  if (q.includes('privacy') || q.includes('server') || q.includes('safe')) {
    return addBotMessage('Your photos never leave your device! All compression happens 100% locally in your browser using HTML5 Canvas.');
  }
  if (q.includes('pwa') || q.includes('install') || q.includes('offline')) {
    return addBotMessage('This app is a Progressive Web App (PWA). Click <strong>Install App</strong> in the header (or your browser’s install icon) to use it offline!');
  }
  if (q.includes('hi') || q.includes('hello') || q.includes('hey')) {
    return addBotMessage('Hello! Upload any photo on the left, or tell me commands like <em>"set quality 75"</em> or <em>"use webp"</em>.');
  }

  return addBotMessage('I can adjust settings for you! Try <em>"set quality 70"</em>, <em>"use webp"</em>, <em>"max width 1080"</em>, <em>"download"</em>, or ask about formats &amp; privacy.');
}
