# ScaleIQ — Testing Guide

## Overview

| Type | File | Runner | Network Required |
|---|---|---|---|
| Unit tests | `tests/unit/app.test.js` | Jest | No |
| E2E tests | `tests/e2e/advisor.spec.js` | Playwright | No (except `@live` suite) |

---

## Unit Tests

Unit tests cover all pure functions in `js/app.js`:

- `formatUsers()` — 16 test cases across all ranges and edge cases
- `renderMarkdown()` — headings, inline formatting, lists, XSS prevention
- `buildSystemPrompt()` — parameterisation, role/pillar coverage, output completeness
- `ROLE_LABELS` / `PILLAR_LABELS` — constant completeness validation

### Setup

```bash
# Install dependencies (only needed for tests — the app itself needs none)
npm install
```

### Run

```bash
# All unit tests
npx jest tests/unit/

# With coverage report
npx jest tests/unit/ --coverage

# Watch mode (re-runs on save)
npx jest tests/unit/ --watch

# Single test file
npx jest tests/unit/app.test.js
```

### Expected output

```
PASS tests/unit/app.test.js
  formatUsers()
    ✓ formats 1,000,000 as 1.0M
    ✓ formats 5,500,000 as 5.5M
    ... (16 tests)
  renderMarkdown()
    ✓ converts ## heading to <h2>
    ✓ XSS: escapes <script> tags
    ... (12 tests)
  buildSystemPrompt()
    ✓ all 5 roles produce distinct prompts
    ... (10 tests)

Test Suites: 1 passed
Tests:       42 passed
Coverage:    ~80%
```

---

## End-to-End Tests

E2E tests open a real Chromium browser and interact with the application exactly as a user would.

### Setup

```bash
npm install
npx playwright install chromium
```

### Run

```bash
# All e2e tests (no network required)
npx playwright test tests/e2e/

# Watch the browser while tests run
npx playwright test tests/e2e/ --headed

# Step through tests interactively
npx playwright test tests/e2e/ --debug

# Only live API tests (requires internet)
npx playwright test --grep @live

# Generate HTML test report
npx playwright test tests/e2e/ --reporter=html
npx playwright show-report
```

### Test suites

| Suite | Tests | Notes |
|---|---|---|
| Page load & structure | 7 | Validates DOM structure, chart, pillar count |
| Configuration controls | 8 | Slider updates, select counts, button state |
| Conversation initial state | 5 | Empty state, counter, status blob |
| Clear conversation | 1 | Resets history and counter |
| Accessibility | 5 | ARIA labels, roles, heading hierarchy |
| Responsive layout | 2 | Mobile viewport, no horizontal scroll |
| Live API `@live` | 3 | Real Pollinations.ai calls — skipped in CI |

---

## CI Behaviour

The GitHub Actions workflow (`.github/workflows/ci.yml`) runs:
1. Unit tests on every push and pull request
2. E2E tests (non-live suites) on every push
3. `@live` tests are always skipped in CI (`process.env.CI === 'true'`)

---

## What Is Not Tested

| Gap | Reason | Future Fix |
|---|---|---|
| `callPollinationsAI()` | Network-dependent; non-deterministic | Mock with `jest.fn()` + `jest-fetch-mock` |
| `appendMessage()` DOM | Requires full browser DOM integration | Covered by E2E tests |
| Keyboard shortcut (Enter) | Minor; covered by manual testing | Add to E2E suite |
| CSS visual regression | Requires visual snapshot tooling | Add Percy or Playwright screenshots |
