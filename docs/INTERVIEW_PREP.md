# ScaleIQ — Interview Preparation Guide

This document prepares you to discuss every aspect of this project confidently in technical interviews, system design rounds, and portfolio reviews.

---

## 30-Second Pitch

> "ScaleIQ is an interactive web tool that visualises the core economic pattern of the AI era — infrastructure costs falling 10× per year while revenue scales super-linearly. Users configure their scale context and query a free AI model through five professional personas across eight business pillars. The whole thing is a single HTML file with no backend, no build step, and no API key required."

---

## Architectural Decision Points

Every decision below was deliberate. Know the trade-off, not just the choice.

### "Why vanilla JS instead of React?"

**Answer:** Single-file constraint eliminates the need for a build pipeline. React requires Vite or Webpack, a `node_modules` directory, and either a dev server or a compiled bundle. Vanilla JS opens in any browser instantly — which is the correct architecture for a zero-infrastructure portfolio tool. The trade-off is that state management becomes manual (the `conversationHistory` array) and there's no component encapsulation. This becomes a liability at team scale or when the component count grows past ~10. At that point, React is the right migration.

### "Why IntersectionObserver instead of scroll event listeners?"

**Answer:** Scroll event listeners fire synchronously on the main thread on every frame. If the handler does anything non-trivial, it blocks rendering and causes jank. IntersectionObserver is asynchronous — the browser notifies the callback off the main thread when an element enters or exits the viewport. For the fade-in animations in ScaleIQ, which just need to add a CSS class at the right moment, IntersectionObserver is the correct API.

### "Why hand-coded SVG instead of Chart.js or D3?"

**Answer:** The chart is a static conceptual illustration, not a live data visualisation. Using D3 for a fixed diagram is architectural over-engineering — it adds ~70KB of dependency for zero functional benefit. The inline SVG is ~50 lines, loads instantly, and is fully customisable. The trade-off: if requirements change and the chart needs to update dynamically based on slider values, D3 or Recharts would be the right upgrade.

### "Why DOMPurify from CDN instead of a bundled alternative?"

**Answer:** DOMPurify is the industry standard for DOM sanitisation. Loading from cdnjs with an SRI `integrity` hash means: (a) the browser verifies the file hasn't been tampered with, (b) it's cached across sites using the same CDN URL, and (c) no build step is required. The trade-off: CDN dependency means the sanitiser won't load if the CDN is down and the user has no cache. For a client-side app with no secrets at risk, this is acceptable. In production with sensitive content, self-host and bundle DOMPurify.

---

## Questions You Will Be Asked

### Beginner Level

**Q: What is a CSS custom property?**  
A: A CSS custom property (CSS variable) is a value defined once in `:root` and referenced throughout the stylesheet via `var(--name)`. In ScaleIQ, `--coral: #FF6B6B` is defined once. Every element using that colour references `var(--coral)`. Changing the theme accent colour is a single-line edit rather than a grep-and-replace across 800 lines. It is the same concept as a constant in programming, applied to styling.

**Q: What does `async/await` do?**  
A: JavaScript is single-threaded. Without async handling, a network request that takes 3 seconds would freeze the entire browser tab. `async/await` allows JavaScript to initiate the fetch, yield control back to the event loop (so the UI stays responsive), and resume when the response arrives. The `await` keyword marks the suspension point. `try/catch` around it handles network failures gracefully — which is why the `finally` block in `runAnalysis()` always re-enables the button regardless of whether the request succeeded or failed.

### Intermediate Level

**Q: Explain prompt engineering as used in this project.**  
A: The system prompt in ScaleIQ is assembled at runtime from five user-supplied parameters: role, pillar, user count, margin target, and latency budget. A static prompt produces generic output — the same answer regardless of whether the user is a CTO or a fresher mentor. The parameterised approach creates thousands of distinct contexts from one template function. The seven formatting rules embedded in the prompt (`## for headings`, `**bold** for terms`, etc.) are as important as the content instructions — they make the LLM's output predictable enough that the Markdown renderer can parse it reliably. This is the core skill of AI application development.

**Q: What is XSS and how does ScaleIQ prevent it?**  
A: Cross-site scripting is an attack where malicious script executes in a victim's browser because untrusted content was injected into the DOM. In ScaleIQ, all LLM output is untrusted — an adversarial prompt could cause the model to output `<img src=x onerror="stealCookies()">`. The two-layer defence: first, HTML entity escaping converts `<` to `&lt;` before any processing, so the string never becomes a tag; second, `DOMPurify.sanitize()` with an explicit allowlist (`['h2','h3','p','strong','code','ul','li','div','br']`) strips anything not on the list even if it somehow survived the first layer.

### Advanced Level

**Q: How would you scale this to 100,000 concurrent users?**  
A: The current architecture fails at scale for one reason: every user makes their own direct request to the AI provider with no shared caching, no rate limiting, and no cost control. The fix has four layers. First, a server-side proxy (Next.js API route or Express) holds API credentials, rate-limits per session (e.g., 60 req/hour/IP), and logs every request. Second, Redis caching by prompt hash — identical parameter combinations (same role + pillar + slider values) hit the cache instead of the AI provider; at moderate usage, this reduces API calls 40–60%. Third, a request queue (BullMQ) smooths traffic spikes so the provider's rate limit is never exceeded. Fourth, streaming via SSE eliminates the 3–5s perceived wait. At 100K MAU with moderate usage, this stack runs on Vercel (free tier for frontend + serverless functions) + Upstash Redis (~$20/month). Total infrastructure cost: under $100/month.

**Q: The Markdown renderer has a known weakness. What is it?**  
A: The regex-based renderer handles a subset of Markdown — specifically the subset the LLM reliably produces given the formatting instructions. It breaks on nested lists, ordered lists, tables, horizontal rules, and any Markdown the LLM produces that the regex doesn't expect. The production fix is `marked.js` (CommonMark-compliant, 10KB gzipped) wrapped with `DOMPurify.sanitize()`. The reason it wasn't used in ScaleIQ: zero-dependency constraint for the base project. This is a documented known limitation, not an oversight.

---

## Weaknesses to Acknowledge Before Being Asked

Proactively mentioning weaknesses shows engineering maturity, not incompetence.

1. **No conversation persistence** — history is lost on page refresh. Fix: localStorage or server-side session.
2. **No streaming** — 2–5s wait for full response. Fix: SSE streaming.
3. **Custom Markdown renderer** — breaks on edge cases. Fix: marked.js.
4. **No rate limiting** — theoretical click-spam abuse. Fix: server-side rate limiter.
5. **Single-file structure** — works for a prototype, becomes unmaintainable at scale. Fix: modularise with ESModules or migrate to React.

---

## Production vs. Portfolio Gap

| Dimension | Portfolio (current) | Production |
|---|---|---|
| AI provider | Pollinations.ai (free, no key) | Anthropic / OpenAI via server proxy |
| Response delivery | Full response, 2–5s wait | SSE streaming, tokens appear instantly |
| Caching | None | Redis, 24h TTL on prompt hash |
| Rate limiting | Button disabled during request | Server-side: 60 req/hr/IP |
| Auth | None | Clerk/Auth0, per-user quotas |
| Persistence | In-memory only | PostgreSQL for history, Redis for sessions |
| Monitoring | None | Sentry (errors), DataDog (metrics) |
| Deployment | Open file in browser | Vercel CDN + serverless functions |
| Tests | 42 unit + 28 E2E | +integration tests, visual regression |
