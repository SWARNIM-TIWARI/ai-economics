# Contributing to ScaleIQ

Thank you for taking the time to contribute. This document covers code style,
the pull request process, and our AI usage policy.

---

## Development Setup

ScaleIQ has no build step. You need only a browser and a text editor.

```bash
# Clone
git clone https://github.com/YOUR_USERNAME/scaleiq.git
cd scaleiq

# Serve locally (pick any option)
python3 -m http.server 3000          # Python — available everywhere
npx serve .                          # Node.js
# OR open index.html directly in your browser
```

---

## Project Conventions

### File structure

```
css/style.css   — design system only; no layout logic in JS
js/app.js       — all application logic; no inline <script> in HTML
index.html      — structure and semantics only; no style attributes
```

### CSS

- All colours, shadows, and radii are defined as CSS custom properties in `:root`.
  Never hardcode a hex value outside of `:root`.
- Class names use `kebab-case`. BEM is not required but be consistent within a component.
- Media queries go at the **bottom** of the file in a single `@media` block per breakpoint.

### JavaScript

- `'use strict'` at the top of every JS file.
- `async/await` over `.then()` chains.
- No `var`. Use `const` by default; `let` when reassignment is needed.
- Functions that touch the DOM are clearly separated from pure logic functions.
- Every public function (called from HTML) must be assigned to `window.*` at the bottom of `app.js`.
- No `console.log` in committed code. `console.error` for caught exceptions is acceptable.

### HTML

- One `<h1>` per page.
- Every interactive element has an `aria-label` or associated `<label>`.
- `role` and `aria-*` attributes are present on dynamic regions (`role="log"`, `aria-live`).

---

## Pull Request Process

1. Fork the repository and create a branch: `git checkout -b feature/your-feature-name`
2. Make changes. Keep commits atomic and use conventional commit messages:
   - `feat:` new feature
   - `fix:` bug fix
   - `docs:` documentation only
   - `style:` CSS/formatting changes
   - `refactor:` code restructure, no behaviour change
   - `test:` adding or updating tests
3. Run unit tests: `npx jest tests/unit/`
4. Open a pull request against `main`. Describe what changed and why.
5. A maintainer will review within 48 hours.

---

## Reporting Bugs

Open a GitHub Issue with:
- Browser and OS version
- Steps to reproduce
- Expected vs. actual behaviour
- Console output if applicable

---

## AI Usage Disclosure

This project was developed with AI assistance. Our policy:

> AI tools (Claude, Copilot) were used for initial scaffolding, refactoring
> suggestions, test generation stubs, and documentation drafting.
> All architecture decisions, security review, prompt engineering logic,
> API integration, debugging, and final review were performed manually.

When contributing, you are welcome to use AI tools. Please note significant
AI assistance in your pull request description so reviewers can focus their
attention appropriately.

---

## Code of Conduct

Be constructive. Critique code, not contributors.
