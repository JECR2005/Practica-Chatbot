/**
 * Asistente de Viajes — Frontend Logic
 * Gestiona chat, configuración e historial de conversaciones.
 */

// ─── DOM refs ─────────────────────────────────────────────────────────────────
const systemPromptEl   = document.getElementById('system-prompt');
const temperatureEl    = document.getElementById('temperature');
const tempDisplayEl    = document.getElementById('temp-display');
const tempHintEl       = document.getElementById('temp-hint');
const btnApply         = document.getElementById('btn-apply');
const sessionStatusEl  = document.getElementById('session-status');
const btnReset         = document.getElementById('btn-reset');
const chatMessages     = document.getElementById('chat-messages');
const typingIndicator  = document.getElementById('typing-indicator');
const messageInput     = document.getElementById('message-input');
const btnSend          = document.getElementById('btn-send');
const chatStatusText   = document.getElementById('chat-status-text');
const toastEl          = document.getElementById('toast');
const sidebarEl        = document.getElementById('sidebar');
const sidebarToggle    = document.getElementById('sidebar-toggle');

// Historial
const btnHistory       = document.getElementById('btn-history');
const historyBadge     = document.getElementById('history-badge');
const historyDrawer    = document.getElementById('history-drawer');
const historyOverlay   = document.getElementById('history-overlay');
const historyClose     = document.getElementById('history-close');
const historyList      = document.getElementById('history-list');
const historySearch    = document.getElementById('history-search-input');

// Modal
const modalOverlay     = document.getElementById('modal-overlay');
const modalClose       = document.getElementById('modal-close');
const modalTitle       = document.getElementById('modal-title');
const modalMeta        = document.getElementById('modal-meta');
const modalMessages    = document.getElementById('modal-messages');
const btnModalDelete   = document.getElementById('btn-modal-delete');

// ─── Estado ───────────────────────────────────────────────────────────────────
let sessionActive   = false;
let allHistory      = [];        // caché local del historial
let currentConvId   = null;      // conv abierta en el modal

// ─── Partículas ───────────────────────────────────────────────────────────────
function initParticles() {
  const container = document.getElementById('particles');
  const emojis = ['✈️','🌍','🗺️','⭐','🌟','💫','🏖️','🗼','🏔️','🌺'];
  for (let i = 0; i < 25; i++) {
    const p = document.createElement('div');
    p.classList.add('particle');
    if (Math.random() > 0.5) {
      p.textContent = emojis[Math.floor(Math.random() * emojis.length)];
      p.style.fontSize = `${Math.random() * 14 + 8}px`;
    } else {
      const s = Math.random() * 4 + 2;
      p.style.width = `${s}px`; p.style.height = `${s}px`;
      p.style.background = Math.random() > 0.5 ? 'rgba(245,158,11,0.5)' : 'rgba(6,182,212,0.4)';
    }
    p.style.left = `${Math.random() * 100}%`;
    p.style.animationDuration = `${Math.random() * 15 + 10}s`;
    p.style.animationDelay = `${Math.random() * 12}s`;
    container.appendChild(p);
  }
}

// ─── Temperatura ──────────────────────────────────────────────────────────────
const TEMP_HINTS = [
  { max: 0.3, text: '🎯 Respuestas muy precisas y deterministas' },
  { max: 0.6, text: '📐 Respuestas precisas con algo de variedad' },
  { max: 1.0, text: '✨ Balance entre creatividad y coherencia' },
  { max: 1.4, text: '🎨 Respuestas creativas y variadas' },
  { max: 2.0, text: '🚀 Alta creatividad y originalidad máxima' },
];

function updateTempUI(val) {
  const v = parseFloat(val);
  tempDisplayEl.textContent = v.toFixed(1);
  const hue = 200 - (v / 2) * 170;
  tempDisplayEl.style.color = `hsl(${hue},80%,65%)`;
  tempDisplayEl.style.borderColor = `hsla(${hue},80%,65%,0.4)`;
  tempDisplayEl.style.background = `hsla(${hue},80%,65%,0.12)`;
  const hint = TEMP_HINTS.find(h => v <= h.max) || TEMP_HINTS[TEMP_HINTS.length - 1];
  tempHintEl.textContent = hint.text;
  tempHintEl.style.color = `hsl(${hue},70%,70%)`;
  tempHintEl.style.borderColor = `hsla(${hue},70%,70%,0.25)`;
  tempHintEl.style.background = `hsla(${hue},70%,70%,0.08)`;
}

temperatureEl.addEventListener('input', () => updateTempUI(temperatureEl.value));
updateTempUI(temperatureEl.value);

// ─── Sidebar toggle ───────────────────────────────────────────────────────────
sidebarToggle.addEventListener('click', () => sidebarEl.classList.toggle('hidden'));

// ─── Destinos clickeables ─────────────────────────────────────────────────────
function bindDestChips(container) {
  container.querySelectorAll('.dest-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      if (!sessionActive) { showToast('Primero configura la sesión 🚀', 'info'); return; }
      const dest = chip.textContent.replace(/^\S+\s/, '');
      messageInput.value = `Cuéntame sobre ${dest}`;
      messageInput.focus();
      autoResize(messageInput);
    });
  });
}
bindDestChips(document);

// ─── Configurar sesión ────────────────────────────────────────────────────────
btnApply.addEventListener('click', async () => {
  const systemPrompt = systemPromptEl.value.trim();
  const temperature  = parseFloat(temperatureEl.value);

  if (!systemPrompt) { showToast('Por favor escribe una instrucción de sistema.', 'error'); return; }

  btnApply.disabled = true;
  btnApply.innerHTML = '<span class="btn-icon">⏳</span> Configurando...';

  try {
    const res  = await fetch('/configurar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ system_prompt: systemPrompt, temperature }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Error al configurar.');

    sessionActive = true;
    setSessionActive(true);
    clearChat();
    appendBotMessage(`✅ **Sesión iniciada** con temperatura **${temperature.toFixed(1)}**.\n\n¡Hola! Soy tu Asistente de Viajes 🌍 ¿Sobre qué destino del mundo te gustaría saber hoy?`);
    showToast(`✅ Sesión configurada (temp: ${temperature.toFixed(1)})`, 'success');

    if (window.innerWidth <= 768) sidebarEl.classList.add('hidden');

  } catch (err) {
    showToast(`❌ ${err.message}`, 'error');
  } finally {
    btnApply.disabled = false;
    btnApply.innerHTML = '<span class="btn-icon">🚀</span> Aplicar Configuración';
  }
});

// ─── Enviar mensaje ───────────────────────────────────────────────────────────
async function sendMessage() {
  const text = messageInput.value.trim();
  if (!text || !sessionActive) return;

  appendUserMessage(text);
  messageInput.value = '';
  autoResize(messageInput);
  setLoading(true);

  try {
    const res  = await fetch('/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Error al obtener respuesta.');
    appendBotMessage(data.reply);
  } catch (err) {
    appendErrorMessage(`❌ ${err.message}`);
    showToast(`Error: ${err.message}`, 'error');
  } finally {
    setLoading(false);
  }
}

btnSend.addEventListener('click', sendMessage);
messageInput.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
});
messageInput.addEventListener('input', () => autoResize(messageInput));

// ─── Reset ────────────────────────────────────────────────────────────────────
btnReset.addEventListener('click', async () => {
  try { await fetch('/reset', { method: 'POST' }); } catch (_) {}
  sessionActive = false;
  setSessionActive(false);
  clearChat(true);
  showToast('🔄 Conversación reiniciada', 'info');
  // Actualizar historial tras reset
  await fetchHistory();
});

// ══════════════════════════════════════════════════════════════════════════════
// HISTORIAL
// ══════════════════════════════════════════════════════════════════════════════

async function fetchHistory() {
  try {
    const res = await fetch('/historial');
    if (!res.ok) return;
    allHistory = await res.json();
    updateHistoryBadge();
    renderHistoryList(allHistory);
  } catch (_) {}
}

function updateHistoryBadge() {
  if (allHistory.length > 0) {
    historyBadge.textContent = allHistory.length;
    historyBadge.style.display = 'flex';
  } else {
    historyBadge.style.display = 'none';
  }
}

function renderHistoryList(list) {
  historyList.innerHTML = '';

  if (list.length === 0) {
    historyList.innerHTML = `
      <div class="history-empty">
        <span class="history-empty-icon">🗺️</span>
        <p>Aún no hay conversaciones guardadas.</p>
        <small>¡Empieza a chatear para crear tu historial!</small>
      </div>`;
    return;
  }

  list.forEach(conv => {
    const card = document.createElement('div');
    card.className = 'history-card';
    card.dataset.convId = conv.id;

    const fechaInicio = new Date(conv.fecha_inicio).toLocaleString('es-MX', {
      day: '2-digit', month: '2-digit', year: '2-digit',
      hour: '2-digit', minute: '2-digit'
    });
    const mensajesText = conv.num_mensajes > 0
      ? `💬 ${conv.num_mensajes / 2 | 0} intercambios`
      : '📭 Sin mensajes';

    card.innerHTML = `
      <div class="history-card-title">${escapeHtml(conv.titulo)}</div>
      <div class="history-card-meta">
        <span>📅 ${fechaInicio}</span>
        <span>🌡️ Temp: ${conv.temperature.toFixed(1)}</span>
      </div>
      <div class="history-card-msgs">${mensajesText}</div>
      <button class="history-card-delete" title="Eliminar" data-id="${conv.id}">🗑️</button>
    `;

    // Ver conversación
    card.addEventListener('click', (e) => {
      if (e.target.classList.contains('history-card-delete') || e.target.closest('.history-card-delete')) return;
      openConversationModal(conv.id);
    });

    // Eliminar desde tarjeta
    card.querySelector('.history-card-delete').addEventListener('click', async (e) => {
      e.stopPropagation();
      await deleteConversation(conv.id);
    });

    historyList.appendChild(card);
  });
}

// Búsqueda en historial
historySearch.addEventListener('input', () => {
  const q = historySearch.value.toLowerCase();
  const filtered = q ? allHistory.filter(c => c.titulo.toLowerCase().includes(q)) : allHistory;
  renderHistoryList(filtered);
});

// Abrir / cerrar drawer
btnHistory.addEventListener('click', async () => {
  await fetchHistory();
  historyDrawer.classList.add('open');
  historyOverlay.classList.add('active');
  historySearch.value = '';
});

function closeHistoryDrawer() {
  historyDrawer.classList.remove('open');
  historyOverlay.classList.remove('active');
}

historyClose.addEventListener('click', closeHistoryDrawer);
historyOverlay.addEventListener('click', closeHistoryDrawer);

// ─── Modal de conversación ────────────────────────────────────────────────────
async function openConversationModal(convId) {
  currentConvId = convId;
  try {
    const res  = await fetch(`/historial/${convId}`);
    if (!res.ok) { showToast('No se pudo cargar la conversación.', 'error'); return; }
    const conv = await res.json();

    // Título y meta
    modalTitle.textContent = conv.titulo;
    const fechaInicio = new Date(conv.fecha_inicio).toLocaleString('es-MX', {
      day: '2-digit', month: '2-digit', year: '2-digit',
      hour: '2-digit', minute: '2-digit'
    });
    modalMeta.innerHTML = `
      <span>📅 ${fechaInicio}</span>
      <span>🌡️ Temperatura: ${conv.temperature.toFixed(1)}</span>
      <span>💬 ${Math.floor(conv.mensajes.length / 2)} intercambios</span>
    `;

    // Mensajes
    modalMessages.innerHTML = '';
    if (conv.mensajes.length === 0) {
      modalMessages.innerHTML = '<p style="color:var(--text-muted);text-align:center;padding:20px">Esta conversación no tiene mensajes.</p>';
    } else {
      conv.mensajes.forEach(msg => {
        const hora = new Date(msg.hora).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
        const avatar = msg.rol === 'usuario' ? '🧑‍✈️' : '🌍';
        const div = document.createElement('div');
        div.className = `modal-msg ${msg.rol}`;
        div.innerHTML = `
          <div class="modal-msg-avatar">${avatar}</div>
          <div>
            <div class="modal-msg-bubble">${msg.rol === 'bot' ? formatMarkdown(msg.texto) : escapeHtml(msg.texto)}</div>
            <div class="modal-msg-time">${hora}</div>
          </div>
        `;
        modalMessages.appendChild(div);
      });
      // Scroll al inicio para leer desde el principio
      setTimeout(() => { modalMessages.scrollTop = 0; }, 50);
    }

    modalOverlay.classList.add('active');
  } catch (err) {
    showToast('Error al cargar la conversación.', 'error');
  }
}

function closeModal() {
  modalOverlay.classList.remove('active');
  currentConvId = null;
}

modalClose.addEventListener('click', closeModal);
modalOverlay.addEventListener('click', e => { if (e.target === modalOverlay) closeModal(); });

// Eliminar conversación desde modal
btnModalDelete.addEventListener('click', async () => {
  if (!currentConvId) return;
  await deleteConversation(currentConvId);
  closeModal();
});

// Cerrar modal con Escape
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (modalOverlay.classList.contains('active')) closeModal();
    else closeHistoryDrawer();
  }
});

async function deleteConversation(convId) {
  try {
    const res = await fetch(`/historial/${convId}`, { method: 'DELETE' });
    if (!res.ok) { showToast('Error al eliminar.', 'error'); return; }
    showToast('🗑️ Conversación eliminada', 'info');
    await fetchHistory();
  } catch (_) {
    showToast('Error de red al eliminar.', 'error');
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// HELPERS DE UI
// ══════════════════════════════════════════════════════════════════════════════

function setSessionActive(active) {
  const dot  = sessionStatusEl.querySelector('.status-dot');
  const span = sessionStatusEl.querySelector('span');
  if (active) {
    dot.className = 'status-dot active';
    span.textContent = 'Sesión activa';
    chatStatusText.textContent = 'En línea • Listo para explorar el mundo';
    messageInput.disabled = false;
    btnSend.disabled = false;
  } else {
    dot.className = 'status-dot inactive';
    span.textContent = 'Sin sesión activa';
    chatStatusText.textContent = 'Configura tu sesión para comenzar';
    messageInput.disabled = true;
    btnSend.disabled = true;
  }
}

function setLoading(show) {
  typingIndicator.style.display = show ? 'flex' : 'none';
  btnSend.disabled = show;
  messageInput.disabled = show;
  if (!show) {
    scrollToBottom();
    messageInput.focus();
    messageInput.disabled = !sessionActive;
    btnSend.disabled = !sessionActive;
  }
}

function clearChat(showWelcome = false) {
  chatMessages.innerHTML = '';
  if (showWelcome) {
    const w = document.createElement('div');
    w.id = 'welcome-screen'; w.className = 'welcome-screen';
    w.innerHTML = `
      <div class="welcome-globe">🌏</div>
      <h3 class="welcome-title">¡Bienvenido al Asistente de Viajes!</h3>
      <p class="welcome-desc">Configura tu sesión en el panel lateral y comienza a explorar el mundo.<br/>Pregúntame sobre cualquier destino: cultura, gastronomía, tradiciones y mucho más.</p>
      <div class="welcome-destinations">
        <span class="dest-chip">🗼 París</span>
        <span class="dest-chip">🏯 Tokio</span>
        <span class="dest-chip">🎭 Roma</span>
        <span class="dest-chip">🌴 Bali</span>
        <span class="dest-chip">🏔️ Machu Picchu</span>
        <span class="dest-chip">🕌 Estambul</span>
      </div>`;
    chatMessages.appendChild(w);
    bindDestChips(w);
  }
}

function getCurrentTime() {
  return new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
}

function appendUserMessage(text) {
  hideWelcome();
  const w = document.createElement('div');
  w.className = 'message-wrapper user';
  w.innerHTML = `
    <div class="message-avatar">🧑‍✈️</div>
    <div>
      <div class="message-bubble">${escapeHtml(text)}</div>
      <div class="message-time">${getCurrentTime()}</div>
    </div>`;
  chatMessages.appendChild(w);
  scrollToBottom();
}

function appendBotMessage(text) {
  hideWelcome();
  const w = document.createElement('div');
  w.className = 'message-wrapper bot';
  w.innerHTML = `
    <div class="message-avatar">🌍</div>
    <div>
      <div class="message-bubble">${formatMarkdown(text)}</div>
      <div class="message-time">${getCurrentTime()}</div>
    </div>`;
  chatMessages.appendChild(w);
  scrollToBottom();
}

function appendErrorMessage(text) {
  const w = document.createElement('div');
  w.className = 'message-wrapper bot error';
  w.innerHTML = `
    <div class="message-avatar">⚠️</div>
    <div>
      <div class="message-bubble">${escapeHtml(text)}</div>
      <div class="message-time">${getCurrentTime()}</div>
    </div>`;
  chatMessages.appendChild(w);
  scrollToBottom();
}

function hideWelcome() {
  const ws = document.getElementById('welcome-screen');
  if (ws) ws.style.display = 'none';
}

function scrollToBottom() {
  chatMessages.scrollTo({ top: chatMessages.scrollHeight, behavior: 'smooth' });
}

function autoResize(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 120) + 'px';
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function formatMarkdown(text) {
  return escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>')
    .replace(/\*(.+?)\*/g,'<em>$1</em>')
    .replace(/^#{1,3} (.+)$/gm,'<strong>$1</strong>')
    .replace(/\n/g,'<br/>');
}

// ─── Toast ────────────────────────────────────────────────────────────────────
let toastTimer = null;
function showToast(msg, type = 'info', duration = 3500) {
  toastEl.textContent = msg;
  toastEl.className = `toast ${type} show`;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), duration);
}

// ─── Init ─────────────────────────────────────────────────────────────────────
initParticles();
updateTempUI(temperatureEl.value);
fetchHistory(); // Cargar historial al iniciar
