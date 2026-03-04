// ================== CONFIGURATION ==================
const API_BASE = "http://localhost:5000/api";
let currentUserId = "user-" + Math.random().toString(36).substr(2, 9);

// ================== DOM ELEMENTS ==================
const messageInput = document.getElementById("message-input");
const sendBtn = document.getElementById("send-btn");
const voiceBtn = document.getElementById("voice-btn");
const chatMessages = document.getElementById("chat-messages");
const loadingIndicator = document.getElementById("loading");
const voiceModal = document.getElementById("voice-modal");
const voiceTextDisplay = document.getElementById("voice-text");
const stopVoiceBtn = document.getElementById("stop-voice");

// ================== SIDEBAR TOGGLE ==================
const sidebarToggle = document.getElementById("sidebar-toggle");
const sidebar = document.getElementById("sidebar");
const container = document.getElementById("main-container");

let overlay = document.getElementById("overlay");
if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "overlay";
    overlay.className = "overlay";
    document.body.appendChild(overlay);
}

function isDesktop() { return window.innerWidth > 992; }
function computeShiftGap(extraGap = 30) {
    const sidebarWidth = (sidebar && sidebar.getBoundingClientRect) ? Math.round(sidebar.getBoundingClientRect().width) : 350;
    return sidebarWidth + extraGap;
}
function moveButtonOut() { if (!sidebarToggle) return; if (!isDesktop()) { sidebarToggle.style.transform = ""; return; } sidebarToggle.style.transform = `translateX(${computeShiftGap(28)}px)`; }
function resetButtonPosition() { if (!sidebarToggle) return; sidebarToggle.style.transform = ""; }
function openSidebar() { sidebar.classList.add("active"); sidebarToggle.classList.add("active"); overlay.classList.add("active"); if (isDesktop()) container.classList.add("sidebar-open"); moveButtonOut(); }
function closeSidebar() { sidebar.classList.remove("active"); sidebarToggle.classList.remove("active"); overlay.classList.remove("active"); container.classList.remove("sidebar-open"); resetButtonPosition(); }
if (sidebarToggle) sidebarToggle.addEventListener("click", () => { if (sidebar.classList.contains("active")) closeSidebar(); else openSidebar(); });
overlay.addEventListener("click", closeSidebar);
window.addEventListener("keydown", (e) => { if (e.key === "Escape") closeSidebar(); });
window.addEventListener("resize", () => { if (!sidebar.classList.contains("active")) { resetButtonPosition(); return; } if (isDesktop()) moveButtonOut(); else resetButtonPosition(); });

// ================== TYPING EFFECT ==================
function typeMessage(element, text, speed = 20) { let i = 0; element.innerHTML = ""; const interval = setInterval(() => { element.innerHTML += text.charAt(i); i++; if (i >= text.length) clearInterval(interval); }, speed); }

// ================== CHAT FUNCTIONS ==================
async function sendMessage() {
    const message = messageInput.value.trim();
    if (!message) return;

    // Add user message locally
    addMessageToChat("user", message);
    messageInput.value = "";
    loadingIndicator.style.display = "flex";

    try {
        // Send user message to backend
        const response = await fetch(`${API_BASE}/chat`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message: message, userId: currentUserId })
        });
        const data = await response.json();

        if (data.success) {
            // Add AI response locally
            addMessageToChat("assistant", data.response);

            // Speak only if response is not code
            const isCode = /```|function|class|{|}|console\.log|return/i.test(data.response);
            if (!isCode) speakText(data.response);

            // Persist AI message to backend
            await fetch(`${API_BASE}/chat/save`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ userId: currentUserId, role: "assistant", content: data.response })
            });
        } else {
            addMessageToChat("assistant", "Sorry, I encountered an error. Please try again.");
        }
    } catch (error) {
        console.error("Error sending message:", error);
        addMessageToChat("assistant", "Network error. Please check your connection.");
    } finally {
        loadingIndicator.style.display = "none";
    }
}

function addMessageToChat(role, content) {
    const messageDiv = document.createElement("div");
    messageDiv.className = `message ${role}`;
    const avatarDiv = document.createElement("div");
    avatarDiv.className = "message-avatar";
    avatarDiv.innerHTML = `<div class="avatar-glow"><span class="avatar-text">${role === "assistant" ? "I" : "U"}</span><div class="avatar-scan"></div></div>`;
    const contentDiv = document.createElement("div");
    contentDiv.className = "message-content";
    const typingDiv = document.createElement("div");
    typingDiv.className = "typing-effect";
    const messageP = document.createElement("p");
    typingDiv.appendChild(messageP);
    const timeDiv = document.createElement("div");
    timeDiv.className = "message-time";
    timeDiv.textContent = new Date().toLocaleTimeString();
    contentDiv.appendChild(typingDiv);
    contentDiv.appendChild(timeDiv);
    messageDiv.appendChild(avatarDiv);
    messageDiv.appendChild(contentDiv);
    chatMessages.appendChild(messageDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    if (role === "assistant") typeMessage(messageP, content, 20);
    else messageP.textContent = content;
}

// ================== VOICE FUNCTIONS ==================
function speakText(text) {
    if (!('speechSynthesis' in window)) return;
    const utterance = new SpeechSynthesisUtterance(text);
    const speedInput = document.getElementById('voice-speed');
    const pitchInput = document.getElementById('voice-pitch');
    utterance.rate = speedInput ? parseFloat(speedInput.value) : 1;
    utterance.pitch = pitchInput ? parseFloat(pitchInput.value) : 0.8;
    window.speechSynthesis.speak(utterance);
}

let recognition = null;
if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';
    recognition.onstart = () => { voiceModal.style.display = 'flex'; voiceTextDisplay.textContent = 'Listening...'; };
    recognition.onresult = (event) => { const transcript = event.results[0][0].transcript; voiceTextDisplay.textContent = transcript; messageInput.value = transcript; setTimeout(() => sendMessage(), 500); };
    recognition.onend = () => { voiceModal.style.display = 'none'; };
    recognition.onerror = (event) => { console.error('Speech recognition error:', event.error); voiceModal.style.display = 'none'; addMessageToChat("assistant", "Voice recognition error. Please try typing instead."); };
}

// ================== EVENT LISTENERS ==================
sendBtn.addEventListener('click', sendMessage);
messageInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') sendMessage(); });
voiceBtn.addEventListener('click', () => { if (recognition) recognition.start(); else addMessageToChat("assistant", "Voice recognition is not supported in your browser."); });
if (stopVoiceBtn) stopVoiceBtn.addEventListener('click', () => { if (recognition) recognition.stop(); voiceModal.style.display = 'none'; });

// ================== INITIALIZATION ==================
async function loadChatHistory() {
    try {
        const response = await fetch(`${API_BASE}/chat/history/${currentUserId}`);
        const data = await response.json();
        if (data.success && data.messages.length > 0) {
            chatMessages.innerHTML = '';
            data.messages.forEach(msg => addMessageToChat(msg.role, msg.content));
        }
    } catch (error) {
        console.error("Error loading chat history:", error);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    loadChatHistory();
    const speedSlider = document.getElementById('voice-speed');
    const pitchSlider = document.getElementById('voice-pitch');
    if (speedSlider) speedSlider.addEventListener('input', (e) => { document.querySelector('.voice-btn').title = `Voice Speed: ${e.target.value}x`; });
    if (pitchSlider) pitchSlider.addEventListener('input', (e) => { document.querySelector('.voice-btn').title = `Voice Pitch: ${e.target.value}`; });

    const actionButtons = document.querySelectorAll('.action-btn');
    actionButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const action = e.target.dataset.action;
            switch (action) {
                case 'clear': if (confirm('Clear all chat history?')) clearChatHistory(); break;
                case 'export': exportChatHistory(); break;
                case 'settings': alert('Settings feature coming soon!'); break;
            }
        });
    });
});

// ================== UTILITY FUNCTIONS ==================
async function clearChatHistory() {
    try {
        const response = await fetch(`${API_BASE}/chat/history/${currentUserId}`, { method: 'DELETE' });
        const data = await response.json();
        if (data.success) {
            chatMessages.innerHTML = '';
            addMessageToChat("assistant", "Chat history cleared. How can I help you?");
        }
    } catch (error) { console.error("Error clearing history:", error); }
}

function exportChatHistory() { alert('Export feature coming soon!'); }
