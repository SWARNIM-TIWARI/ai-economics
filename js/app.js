/**
 * ScaleIQ — Application Logic
 *
 * Architecture: Zero-backend, single-page application.
 * AI provider: Pollinations.ai (free, no auth required)
 * Security: DOMPurify sanitises all LLM output before DOM injection.
 *
 * Core modules (all in this file, intentionally):
 *   1. Slider state management
 *   2. IntersectionObserver scroll animations
 *   3. Prompt assembly engine (dynamic, parameterised)
 *   4. Pollinations.ai API client
 *   5. Markdown → HTML renderer (with DOMPurify sanitisation)
 *   6. Conversation history manager (stateful multi-turn)
 *   7. DOM utilities (toast, message rendering)
 *
 * Production upgrade path:
 *   - Replace direct fetch() with a server-side proxy that holds API keys
 *   - Add SSE streaming for token-by-token delivery
 *   - Add Redis caching for repeated queries (see docs/architecture.md)
 */

'use strict';

/* ─────────────────────────────────────────────
   1. CONSTANTS — prompt vocabulary
───────────────────────────────────────────── */

const ROLE_LABELS = {
  architect:   'Senior Software Architect focused on system design, scalability patterns, and technical trade-offs',
  cto:         'Startup CTO with P&L responsibility focused on unit economics, burn rate, and infrastructure ROI',
  pm:          'Product Manager focused on activation metrics, retention, DAU/MAU ratio, and user journey optimisation',
  interviewer: 'Technical Interviewer who asks deep system design questions and probes architectural decisions',
  mentor:      'Engineering mentor for junior developers — uses clear analogies, builds confidence, avoids jargon'
};

const ROLE_ICONS = {
  architect: '🏗️', cto: '🚀', pm: '📊', interviewer: '🎤', mentor: '🌱'
};

const PILLAR_LABELS = {
  all:            'all 8 pillars: consumer products, scalability metrics, user adoption, monetisation, deployment scale, infrastructure economics, latency optimisation, enterprise revenue impact',
  consumer:       'Consumer Products — B2C AI apps, retention-first design, habit loops, product-led growth',
  scalability:    'Scalability & Business Metrics — MAU, DAU/MAU stickiness, CAC, LTV, schema design for 100× scale',
  adoption:       'User Adoption — cold start strategies, network effects, K-factor viral coefficient, time-to-value activation',
  monetization:   'Monetisation — freemium conversion funnels, usage-based pricing, per-seat licensing, outcome-aligned revenue',
  deployment:     'Deployment Scale — multi-region serving, edge inference, blue/green deploys, zero-downtime at 10M+ MAU',
  infrastructure: 'Infrastructure Economics — GPU spot vs. reserved pricing, request batching, KV-cache optimisation, quantisation',
  latency:        'Latency Optimisation — token streaming via SSE, speculative decoding, RAG cache layers, P99 budget management',
  enterprise:     'Enterprise Revenue Impact — ROI framing, SOC 2/GDPR posture, procurement cycle management, expansion ARR'
};

/* ─────────────────────────────────────────────
   2. STATE — conversation memory
   
   Design decision: plain array in module scope.
   For production: move to a state manager (Zustand / Redux).
   Each entry: { role: 'user' | 'assistant', content: string }
───────────────────────────────────────────── */

let conversationHistory = [];
let messageCount = 0;

/* ─────────────────────────────────────────────
   3. SLIDER STATE MANAGEMENT
───────────────────────────────────────────── */

/** Format raw user count integer to human-readable string. */
function formatUsers(v) {
  v = Number(v);
  if (v >= 1e6) return (v / 1e6).toFixed(1) + 'M';
  if (v >= 1e3) return (v / 1e3).toFixed(0) + 'K';
  return String(v);
}

function initSliders() {
  const sliders = [
    { id: 'users-slider',   display: 'users-val',   format: v => formatUsers(v) },
    { id: 'margin-slider',  display: 'margin-val',  format: v => v + '%' },
    { id: 'latency-slider', display: 'latency-val', format: v => v + 'ms' }
  ];

  sliders.forEach(({ id, display, format }) => {
    const slider = document.getElementById(id);
    const badge  = document.getElementById(display);
    if (!slider || !badge) return;

    slider.addEventListener('input', () => {
      badge.textContent = format(slider.value);
      // Update ARIA value for screen readers
      slider.setAttribute('aria-valuenow', slider.value);
    });
  });
}

/* ─────────────────────────────────────────────
   4. SCROLL ANIMATIONS
   
   IntersectionObserver is used instead of scroll event listeners.
   Reason: IntersectionObserver is asynchronous (off main thread),
   while scroll listeners fire synchronously and can block rendering.
───────────────────────────────────────────── */

function initScrollAnimations() {
  const observer = new IntersectionObserver(
    entries => entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('visible'); }),
    { threshold: 0.08 }
  );
  document.querySelectorAll('.clay-reveal').forEach(el => observer.observe(el));
}

/* ─────────────────────────────────────────────
   5. PROMPT ASSEMBLY ENGINE
   
   System prompt is assembled at runtime from user parameters.
   This is parameterised prompt engineering — the core AI logic.
   Formatting instructions are included so the Markdown renderer
   can parse output predictably.
───────────────────────────────────────────── */

function buildSystemPrompt(role, pillar, users, margin, latency) {
  return `You are a ${ROLE_LABELS[role]} advising on the AI Scaling Pattern.

The AI Scaling Pattern:
Infrastructure costs fall roughly 10× every 12–18 months (Moore's Law for inference).
Revenue scales super-linearly as user bases compound. The crossover point between
falling cost and rising revenue is the defining inflection in an AI company's lifecycle.

User context:
- Scale: ${users} users
- Target gross margin: ${margin}%
- Latency budget: ${latency}ms
- Focus domain: ${PILLAR_LABELS[pillar]}

Response format rules (follow strictly):
- Use ## for main section headings
- Use **bold** for key metrics and technical terms
- Use - for bullet lists
- Use > for critical warnings or key insights
- Include specific numbers and real-world benchmarks
- Be direct and opinionated — no generic advice
- End every first response with a ## Quick Win section
  (one concrete action implementable this week)
- Respond in the authentic voice of your stated role`;
}

/* ─────────────────────────────────────────────
   6. AI API CLIENT — Pollinations.ai
   
   Pollinations.ai provides free, unauthenticated access to text
   generation models. No API key required. Suitable for open-source
   and portfolio projects.
   
   API pattern: GET https://text.pollinations.ai/{url-encoded-prompt}
   
   Production upgrade: replace this function with a POST to your
   own server-side proxy that holds a proper API key securely.
   The proxy should also add: rate limiting, Redis caching, logging.
   
   See: docs/api-integrations.md for alternative providers.
───────────────────────────────────────────── */

async function callPollinationsAI(messages, systemPrompt) {
  // Build the full prompt from system context + conversation history
  const historyText = messages
    .map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
    .join('\n\n');

  const fullPrompt = `${systemPrompt}\n\n${historyText}\n\nAssistant:`;

  // Pollinations accepts prompt as URL-encoded path segment
  const url = `https://text.pollinations.ai/${encodeURIComponent(fullPrompt)}?model=openai&seed=${Date.now()}`;

  const response = await fetch(url, {
    method: 'GET',
    headers: { 'Accept': 'text/plain' }
  });

  if (!response.ok) {
    throw new Error(`Pollinations API error: HTTP ${response.status}`);
  }

  return (await response.text()).trim();
}

/* ─────────────────────────────────────────────
   7. MARKDOWN → HTML RENDERER
   
   Transforms the LLM's Markdown-formatted response into HTML.
   Uses regex chains over the CommonMark spec for simplicity.
   
   Security: ALL output is passed through DOMPurify.sanitize()
   before touching the DOM. This prevents XSS from adversarial
   prompt injection that causes the LLM to emit script tags.
   
   Production upgrade: replace with marked.js + DOMPurify.
   marked.js handles edge cases (nested lists, tables, etc.)
   that this implementation does not.
───────────────────────────────────────────── */

function renderMarkdown(rawText) {
  // Escape HTML entities first — prevents any raw HTML from the LLM
  let html = rawText
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // Apply Markdown transformations in order (order matters)
  html = html
    .replace(/^## (.+)$/gm,      '<h2>$1</h2>')
    .replace(/^### (.+)$/gm,     '<h3>$1</h3>')
    .replace(/\*\*(.+?)\*\*/g,   '<strong>$1</strong>')
    .replace(/`(.+?)`/g,         '<code>$1</code>')
    .replace(/^&gt; (.+)$/gm,    '<div class="highlight-box">$1</div>')
    .replace(/^- (.+)$/gm,       '<li>$1</li>');

  // Wrap consecutive <li> elements in <ul>
  html = html.replace(/(<li>[\s\S]*?<\/li>)/g, m => `<ul>${m}</ul>`);

  // Wrap bare lines in <p> tags
  html = html.split('\n').filter(l => l.trim()).map(line => {
    return line.startsWith('<') ? line : `<p>${line}</p>`;
  }).join('\n');

  // Sanitise before injection — critical security step
  if (typeof DOMPurify === 'undefined') {
    console.warn('DOMPurify not loaded — output not sanitised. Load DOMPurify from CDN.');
    return html;
  }

  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS:  ['h2', 'h3', 'p', 'strong', 'code', 'ul', 'li', 'div', 'br'],
    ALLOWED_ATTR:  ['class']
  });
}

/* ─────────────────────────────────────────────
   8. DOM — MESSAGE RENDERING
───────────────────────────────────────────── */

/** Remove empty state placeholder on first message. */
function removeEmptyState() {
  const el = document.getElementById('empty-state');
  if (el) el.remove();
}

/** Append a message bubble to the conversation history panel. */
function appendMessage(role, content, roleKey) {
  removeEmptyState();

  const history = document.getElementById('conv-history');
  const bubble  = document.createElement('div');
  bubble.className = `msg-bubble msg-${role}`;

  if (role === 'ai') {
    const roleLabel = document.createElement('div');
    roleLabel.className = 'msg-ai-role';
    const icon = ROLE_ICONS[roleKey] || '🤖';
    const name = (ROLE_LABELS[roleKey] || 'AI Expert').split(' ').slice(0, 3).join(' ');
    roleLabel.textContent = `${icon} ${name}`;
    bubble.appendChild(roleLabel);

    const content_div = document.createElement('div');
    content_div.innerHTML = renderMarkdown(content);
    bubble.appendChild(content_div);
  } else {
    // User messages: plain text only, no HTML
    bubble.textContent = content;
  }

  history.appendChild(bubble);
  history.scrollTop = history.scrollHeight;

  messageCount++;
  const counter = document.getElementById('msg-count');
  if (counter) counter.textContent = `${messageCount} ${messageCount === 1 ? 'message' : 'messages'}`;
}

/* ─────────────────────────────────────────────
   9. UI STATE — loading / idle
───────────────────────────────────────────── */

function setLoadingState(isLoading) {
  const btn    = document.getElementById('analyze-btn');
  const send   = document.getElementById('send-btn');
  const think  = document.getElementById('thinking');
  const status = document.getElementById('status-blob');

  if (btn)    btn.disabled  = isLoading;
  if (send)   send.disabled = isLoading;
  if (think)  think.classList.toggle('active', isLoading);
  if (status) status.classList.toggle('active', isLoading);
}

/* ─────────────────────────────────────────────
   10. CORE ANALYSIS — primary entry point
───────────────────────────────────────────── */

/**
 * runAnalysis()
 *
 * Called by the Analyse button click. Reads configuration state,
 * builds the system prompt, sends the API request, and renders the response.
 * Initialises a new conversation or extends an existing one.
 */
async function runAnalysis() {
  const role    = document.getElementById('role-select').value;
  const pillar  = document.getElementById('pillar-select').value;
  const users   = formatUsers(document.getElementById('users-slider').value);
  const margin  = document.getElementById('margin-slider').value;
  const latency = document.getElementById('latency-slider').value;
  const inputEl = document.getElementById('conv-input');

  const question = inputEl.value.trim() ||
    `Provide a comprehensive analysis focused on ${PILLAR_LABELS[pillar]}. Be specific, include benchmarks, and be direct.`;

  conversationHistory.push({ role: 'user', content: question });
  appendMessage('user', question, role);
  inputEl.value = '';

  setLoadingState(true);

  try {
    const systemPrompt = buildSystemPrompt(role, pillar, users, margin, latency);
    const response     = await callPollinationsAI(conversationHistory, systemPrompt);

    conversationHistory.push({ role: 'assistant', content: response });
    appendMessage('ai', response, role);
  } catch (error) {
    console.error('Analysis failed:', error);
    const errText = `Unable to reach the AI service. ${error.message}\n\n` +
      `Ensure you have an active internet connection. ScaleIQ uses Pollinations.ai — ` +
      `a free, public AI API. If the issue persists, see docs/api-integrations.md ` +
      `for alternative provider configuration.`;
    conversationHistory.push({ role: 'assistant', content: errText });
    appendMessage('ai', errText, role);
  } finally {
    setLoadingState(false);
  }
}

/* ─────────────────────────────────────────────
   11. FOLLOW-UP CONVERSATION
───────────────────────────────────────────── */

/**
 * sendFollowUp()
 *
 * Sends a follow-up message in an existing conversation session.
 * If no session exists, delegates to runAnalysis() instead.
 * Uses the same conversation history array for context continuity.
 */
async function sendFollowUp() {
  const inputEl = document.getElementById('conv-input');
  const question = inputEl.value.trim();
  if (!question) return;

  // No existing session — treat as initial analysis
  if (conversationHistory.length === 0) {
    await runAnalysis();
    return;
  }

  const role    = document.getElementById('role-select').value;
  const pillar  = document.getElementById('pillar-select').value;
  const users   = formatUsers(document.getElementById('users-slider').value);
  const margin  = document.getElementById('margin-slider').value;
  const latency = document.getElementById('latency-slider').value;

  conversationHistory.push({ role: 'user', content: question });
  appendMessage('user', question, role);
  inputEl.value = '';

  setLoadingState(true);

  try {
    const systemPrompt = buildSystemPrompt(role, pillar, users, margin, latency);
    const response     = await callPollinationsAI(conversationHistory, systemPrompt);

    conversationHistory.push({ role: 'assistant', content: response });
    appendMessage('ai', response, role);
  } catch (error) {
    console.error('Follow-up failed:', error);
    appendMessage('ai', `Error: ${error.message}`, role);
  } finally {
    setLoadingState(false);
  }
}

/* ─────────────────────────────────────────────
   12. CONVERSATION MANAGEMENT
───────────────────────────────────────────── */

function clearConversation() {
  conversationHistory = [];
  messageCount = 0;

  const counter = document.getElementById('msg-count');
  if (counter) counter.textContent = '0 messages';

  const history = document.getElementById('conv-history');
  history.innerHTML = `
    <div class="empty-state" id="empty-state">
      <div class="es-emoji">🤖</div>
      <p>Conversation cleared. Configure the context panel and press <strong>Analyse</strong> to begin.</p>
    </div>`;
}

/* ─────────────────────────────────────────────
   13. TOAST NOTIFICATION
───────────────────────────────────────────── */

function showToast(message) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2600);
}

/* ─────────────────────────────────────────────
   14. KEYBOARD SHORTCUTS
───────────────────────────────────────────── */

function initKeyboardShortcuts() {
  const input = document.getElementById('conv-input');
  if (!input) return;

  input.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    // Ctrl+Enter or just Enter in follow-up input
    conversationHistory.length === 0 ? runAnalysis() : sendFollowUp();
  });
}

/* ─────────────────────────────────────────────
   15. INIT
───────────────────────────────────────────── */

document.addEventListener('DOMContentLoaded', () => {
  initSliders();
  initScrollAnimations();
  initKeyboardShortcuts();
});

/* ─────────────────────────────────────────────
   16. PUBLIC API
   Expose only the functions called by HTML event handlers.
───────────────────────────────────────────── */
window.runAnalysis      = runAnalysis;
window.sendFollowUp     = sendFollowUp;
window.clearConversation = clearConversation;
window.showToast        = showToast;
