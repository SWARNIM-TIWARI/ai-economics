# ScaleIQ — AI Scaling Intelligence Platform

> An interactive visualiser and AI advisory tool for the most important economic pattern in modern technology: AI infrastructure costs collapsing while revenue scales super linearly.

![ScaleIQ Screenshot](docs/assets/screenshot-placeholder.png)

---

## Overview

ScaleIQ makes the AI scaling pattern like falling inference costs × rising revenue concrete and queryable. Users configure their scale context (current users, target gross margin, latency budget), choose an expert persona, and query a free AI model across eight business pillars with full conversation memory.

**Built as a zero backend, single file web application.** No build step. No server. Open `index.html` in any browser.

---

## The Core Pattern

```
Cost (infra)     ↘ falls ~10× per year
Revenue          ↗ scales super-linearly with user growth
                 ✕ crossover = sustainable business
```

---

## Features

| Feature | Description |
|---|---|
| **AI Advisor Engine** | 5 expert personas × 8 business pillars × parameterised context |
| **Conversation Memory** | Full multi turn session history. follow-ups work naturally |
| **SVG Visualisation** | Hand coded cost/revenue crossover chart. Zero dependencies |
| **Dynamic Prompt Assembly** | System prompt built at runtime from user configured parameters |
| **XSS Prevention** | All LLM output sanitised via DOMPurify before DOM injection |
| **Zero Infrastructure** | Single HTML file. No server, no build, no API key |
| **Claymorphism Design** | Thick offset shadows, bright palette, 3D aesthetic |

---

## Tech Stack

| Layer | Technology | Rationale |
|---|---|---|
| Frontend | Vanilla HTML5 / CSS3 / ES2020 | No build step; maximum portability |
| AI Provider | Pollinations.ai (free) | No API key; publicly available |
| Security | DOMPurify 3.1.5 | XSS prevention on LLM output |
| Fonts | Google Fonts CDN | Fredoka One · Nunito · Space Grotesk |
| Visualisation | Inline SVG | Zero dependency; hardware accelerated |

---

## Project Structure

```
scaleiq/
│
├── index.html              # Application entry point
├── css/
│   └── style.css           # Claymorphism design system (CSS custom properties)
├── js/
│   └── app.js              # Application logic (modular, documented)
│
├── docs/
│   ├── architecture.md     # System design, request flow, production upgrade path
│   ├── api-integrations.md # Pollinations.ai + three additional free APIs
│   └── assets/             # Screenshots, diagrams
│
├── tests/
│   ├── unit/
│   │   └── app.test.js     # Unit tests for pure functions
│   └── e2e/
│       └── advisor.spec.js # Playwright tests
│
├── configs/
│   └── api-registry.json   # External API endpoint registry
│
├── scripts/
│   └── serve.sh            # Local development server (Python / Node)
│
├── .github/
│   └── workflows/
│       └── ci.yml          # GitHub Actions CI pipeline
│
├── .env.example            # Environment variables template
├── README.md
├── architecture.md         # → alias for docs/architecture.md
├── SECURITY.md
├── CONTRIBUTING.md
└── LICENSE
```

---

## Quick Start

**No installation required.** Open `index.html` directly:

```bash
# Option 1 — just open the file
open index.html   # macOS
start index.html  # Windows
xdg-open index.html  # Linux
```

For CORS-safe local development (needed if you extend the project with additional fetch() calls to local files):

```bash
# Option 2 — Python built-in server
python3 -m http.server 3000
# Open: http://localhost:3000

# Option 3 — Node.js serve
npx serve .
# Open: http://localhost:3000

# Option 4 — VS Code Live Server extension
# Right-click index.html → Open with Live Server
```

> The `scripts/serve.sh` script wraps these commands. Run `bash scripts/serve.sh`.

---

## Environment Variables

ScaleIQ requires no environment variables in its default configuration — Pollinations.ai needs no API key.

For production deployments with a server-side proxy:

```bash
# Copy the template
cp .env.example .env

# Edit with your values
POLLINATIONS_BASE_URL=https://text.pollinations.ai
REDIS_URL=redis://localhost:6379        # Optional: response caching
RATE_LIMIT_RPM=60                       # Requests per minute per session
```

See `.env.example` for the full list.

---

## Architecture

ScaleIQ uses a **zero backend client side architecture**:

```
Browser
  └── index.html
       ├── css/style.css          (design system)
       └── js/app.js
            ├── Slider state manager
            ├── IntersectionObserver (scroll animations)
            ├── buildSystemPrompt()  (prompt assembly engine)
            ├── callPollinationsAI() (API client)
            ├── renderMarkdown()     (MD→HTML + DOMPurify)
            └── Conversation history (in-memory array)
                        │
                        │  HTTPS GET (prompt URL-encoded)
                        ▼
               text.pollinations.ai
                        │
                        │  Plain text response
                        ▼
               DOMPurify.sanitize()
                        │
                        ▼
               DOM injection (innerHTML)
```

Full architecture documentation: **[docs/architecture.md](docs/architecture.md)**

---

## API Integrations

ScaleIQ currently uses **Pollinations.ai** for AI text generation. Three additional free APIs are documented and ready to integrate independently:

| API | Purpose | Auth |
|---|---|---|
| `text.pollinations.ai` | AI text generation (current) | None |
| `wttr.in` | Live weather data for regional context | None |
| `api.quotable.io` | Engineering quotes | None |
| `openlibrary.org/api` | Book/resource metadata | None |

Integration guide: **[docs/api-integrations.md](docs/api-integrations.md)**

---

## Testing

```bash
# Unit tests (pure functions — no browser required)
npx jest tests/unit/

# End-to-end tests (requires Playwright)
npx playwright install chromium
npx playwright test tests/e2e/
```

See [tests/README.md](tests/README.md) for full instructions.

---

## Known Limitations

| Limitation | Impact | Production Fix |
|---|---|---|
| No server-side API proxy | API calls visible in DevTools; no key security needed for Pollinations.ai but matters for paid providers | Next.js API route or Express proxy |
| In-memory conversation history | Lost on page refresh | localStorage or server-side session |
| No response streaming | 2–5s wait for full response | Anthropic/OpenAI SSE streaming |
| Custom Markdown renderer | Breaks on nested lists, tables | Replace with marked.js |
| No rate limiting | Theoretical abuse by repeat clicks | Server-side rate limiter (express-rate-limit) |

---

## Production Upgrade Path

1. **Add a server side proxy** (Next.js API route) secures paid API keys, adds rate limiting, enables caching
2. **Add Redis response caching**  cache identical query hashes for 24h; reduces API costs 40–60%
3. **Add SSE streaming**  token by token delivery eliminates perceived latency
4. **Replace Markdown renderer**  marked.js + DOMPurify for CommonMark compliance
5. **Add authentication**  Clerk or Auth0; per-user session quotas

Full roadmap: **[docs/architecture.md](docs/architecture.md)**

---

## Contributing

See **[CONTRIBUTING.md](CONTRIBUTING.md)** for code style, pull request process and AI usage disclosure.

---

## Security

See **[SECURITY.md](SECURITY.md)** for known attack surface, DOMPurify configuration and responsible disclosure process.

---

## License

MIT — see [LICENSE](LICENSE)

---

## AI Disclosure

AI tools were used for scaffolding, initial code generation, and documentation drafting. Architecture decisions, security review, prompt engineering design and final integration were handled manually. See [CONTRIBUTING.md](CONTRIBUTING.md).
