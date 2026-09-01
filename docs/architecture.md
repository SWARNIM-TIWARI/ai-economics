# ScaleIQ — Architecture Documentation

## System Design

ScaleIQ is a **zero-backend, single-file client-side application**. There is no server, no database, and no build process. This is a deliberate architectural choice appropriate for the project's scope.

### Why no backend?

The Pollinations.ai API requires no authentication, eliminating the primary reason to proxy through a server (key security). The application holds no user data that needs persistence beyond the browser session. A backend would add deployment complexity, hosting cost, and maintenance overhead with no benefit at this scale.

This changes immediately when:
- Switching to a paid AI provider (key must be server-side)
- Adding user accounts and persistent history
- Needing response caching across users

---

## File Dependency Graph

```
index.html
    │
    ├── css/style.css          (loaded via <link rel="stylesheet">)
    │       └── CSS custom properties (design tokens)
    │           Google Fonts CDN (Fredoka One, Nunito, Space Grotesk)
    │
    └── js/app.js              (loaded via <script src>)
            │
            ├── DOMPurify CDN  (loaded before app.js in <head>)
            └── Pollinations.ai (fetch() at runtime, on user action)
```

No module bundler. No tree-shaking. No transpilation. The browser loads exactly what's needed.

---

## Request / Response Flow

```
1. User sets sliders + selects persona + (optionally) types question
2. User clicks "Analyse" or presses Enter

3. JavaScript reads DOM state:
   role, pillar, users, margin, latency, question text

4. buildSystemPrompt(role, pillar, users, margin, latency)
   → Assembles multi-paragraph instruction string at runtime
   → Injects formatted parameters into role/domain context

5. conversationHistory.push({ role: 'user', content: question })
   → Maintains in-memory array of all turns

6. callPollinationsAI(conversationHistory, systemPrompt)
   → Concatenates system prompt + history into full prompt string
   → URL-encodes and sends GET request to text.pollinations.ai
   → Awaits plain-text response

7. renderMarkdown(rawText)
   → Escapes HTML entities (prevents injection from raw text)
   → Applies regex transforms (headings, bold, code, lists, blockquotes)
   → Passes result through DOMPurify.sanitize() with allowlist

8. appendMessage('ai', sanitisedHTML, role)
   → Creates DOM element
   → Sets innerHTML (safe — output is sanitised)
   → Scrolls conversation panel to bottom

9. conversationHistory.push({ role: 'assistant', content: rawText })
   → Stores raw (not rendered) text for next turn's context
```

---

## Prompt Engineering Design

The prompt assembly engine (`buildSystemPrompt()`) is the intellectual core of the application.

**Why dynamic prompts?**

A static system prompt produces generic output. The parameterised approach creates `5 roles × 9 pillar options × continuous slider values = thousands of distinct contexts` from one template function.

**System prompt structure:**

```
[Role definition]
[Pattern context — the AI scaling concept]
[User's current parameters]
[Formatting rules — 7 explicit instructions]
```

Formatting rules are essential because they make the Markdown renderer's regex patterns reliable. Without them, the LLM produces inconsistent structure and the rendered output looks broken.

**Context window management:**

The full `conversationHistory` array is sent on every request. For long sessions, this grows. Current mitigation: none — `max_tokens` on Pollinations.ai is managed by the provider. Production fix: trim history to last N turns when total token count approaches context limit.

---

## Security Model

### XSS Prevention

**Attack vector:** An adversarial user crafts a prompt that causes the LLM to output `<script>alert(1)</script>`. If this reaches `innerHTML`, it executes.

**Defence:**

```javascript
// Step 1: Escape HTML entities before any processing
html = rawText.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Step 2: Apply Markdown transforms (now operating on escaped text)
// ...regex transforms...

// Step 3: DOMPurify allowlist sanitisation
DOMPurify.sanitize(html, {
  ALLOWED_TAGS:  ['h2', 'h3', 'p', 'strong', 'code', 'ul', 'li', 'div', 'br'],
  ALLOWED_ATTR:  ['class']
});
```

This two-layer approach (entity escaping + DOMPurify allowlist) is defence-in-depth. Even if the regex transforms reintroduce a vector, DOMPurify's allowlist blocks it.

### No Client Secrets

Pollinations.ai requires no API key. There are no credentials in the client code. When integrating a paid provider in production, credentials must live in a server-side proxy — never in client JS.

### Prompt Injection

User-supplied text in the textarea is included in the prompt without sanitisation. A user can attempt to override the system prompt via the input field. Current mitigation: the system prompt structure makes override difficult but not impossible. Production fix: server-side prompt validation layer.

---

## Performance

**IntersectionObserver vs. scroll listeners:**
Scroll event listeners fire synchronously on the main thread on every frame. IntersectionObserver is asynchronous — the browser notifies the callback off the main thread. For fade-in animations, IntersectionObserver is the correct API.

**SVG chart:**
Static inline SVG. No JavaScript. Renders in a single browser paint. GPU-composited. Zero runtime cost.

**Font loading:**
Google Fonts CDN. If the CDN is unavailable (some corporate networks, some regions), the font stack degrades gracefully to system sans-serif. Known issue: aesthetic degradation. Production fix: self-hosted variable fonts.

---

## Production Architecture (Next Steps)

```
┌──────────────────────────────────────────────┐
│  ScaleIQ Production Stack                     │
│                                              │
│  Browser ──→ Vercel CDN (static frontend)    │
│                  │                           │
│                  │ POST /api/analyse          │
│                  ▼                           │
│  Next.js API Route (serverless function)     │
│     ├── Rate limiter (10 req/hr per IP)      │
│     ├── Redis cache check (24h TTL)          │
│     ├── Request logging (structured JSON)    │
│     └── Anthropic / OpenAI API call         │
│              (key stored in env var)         │
│                  │                           │
│                  ▼                           │
│  Response → cache → stream back to browser   │
└──────────────────────────────────────────────┘
```

**Why Next.js API routes?**
Serverless functions on Vercel: zero cold-start penalty for this workload, free tier covers ~100K requests/month, co-located with frontend so no CORS configuration needed.

**Why Redis caching?**
Many users ask identical or near-identical questions. Caching by prompt hash (SHA-256 of serialised parameters) with 24h TTL can reduce API costs 40–60% at moderate usage. Upstash Redis has a free tier sufficient for early-stage products.

**Why streaming (SSE)?**
Current UX: user waits 2–5 seconds for the complete response. With SSE streaming, tokens appear word-by-word — same as Claude.ai and ChatGPT. Perceived latency drops to near-zero. Implementation: change `callPollinationsAI()` to read a `ReadableStream` and append tokens as they arrive.

---

## Alternative AI Providers

When ready to use a paid provider, replace `callPollinationsAI()` with:

| Provider | Model | Auth | Notes |
|---|---|---|---|
| Anthropic | claude-sonnet-4-* | API key (server-side) | Best quality; supports streaming |
| OpenAI | gpt-4o-mini | API key (server-side) | Good balance of cost/quality |
| Groq | llama-3.1-8b-instant | API key (server-side) | Fastest inference; free tier |
| Ollama | Any | None (local) | Fully offline; runs on laptop |

**Ollama** is the recommended path for a fully local, fully offline setup. Install Ollama, pull a model (`ollama pull llama3.2`), and change the API base URL to `http://localhost:11434`. No internet required.

---

## Known Technical Debt

1. **Custom Markdown renderer** — breaks on nested lists, ordered lists, tables. Replace with `marked.js`.
2. **No token count management** — long sessions may hit context limits silently. Add a token estimator.
3. **No AbortController** — in-flight requests cannot be cancelled. Add cancellation on new submission.
4. **No retry logic** — transient API failures surface immediately as errors. Add exponential backoff.
5. **No conversation export** — analyses cannot be saved. Add Blob-based JSON download.
