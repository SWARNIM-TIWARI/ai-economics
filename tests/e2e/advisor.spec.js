/**
 * ScaleIQ — End-to-End Tests
 * File: tests/e2e/advisor.spec.js
 *
 * Tests the complete user flow in a real browser via Playwright.
 * These tests validate the integrated behaviour that unit tests cannot:
 * DOM rendering, slider interactions, button states, and conversation history.
 *
 * Setup:
 *   npx playwright install chromium
 *
 * Run:
 *   npx playwright test tests/e2e/
 *   npx playwright test tests/e2e/ --headed    (watch the browser)
 *   npx playwright test tests/e2e/ --debug     (step through)
 *
 * NOTE: Tests that hit the live Pollinations.ai API are tagged @live
 * and skipped in CI (they require network and are non-deterministic).
 * All other tests run against a locally served file.
 */

const { test, expect } = require('@playwright/test');
const path = require('path');

// Serve index.html directly via file:// protocol for speed.
// If CORS issues arise with future fetch() additions, use a local HTTP server instead.
const FILE_URL = `file://${path.resolve(__dirname, '../../index.html')}`;

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 1: Page Load & Structure
// ─────────────────────────────────────────────────────────────────────────────

test.describe('Page load and structure', () => {
  test('loads without console errors', async ({ page }) => {
    const errors = [];
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto(FILE_URL);
    await page.waitForLoadState('domcontentloaded');

    // Filter out known third-party CDN load issues in file:// context
    const criticalErrors = errors.filter(e =>
      !e.includes('fonts.googleapis') &&
      !e.includes('cdnjs.cloudflare') &&
      !e.includes('net::ERR_FILE_NOT_FOUND')
    );

    expect(criticalErrors).toHaveLength(0);
  });

  test('has correct page title', async ({ page }) => {
    await page.goto(FILE_URL);
    await expect(page).toHaveTitle(/ScaleIQ/);
  });

  test('navigation renders with all four links', async ({ page }) => {
    await page.goto(FILE_URL);
    const nav = page.locator('#main-nav');
    await expect(nav).toBeVisible();

    const links = ['Pattern', 'Pillars', 'AI Advisor', 'Architecture'];
    for (const link of links) {
      await expect(nav.getByText(link)).toBeVisible();
    }
  });

  test('hero section heading is visible', async ({ page }) => {
    await page.goto(FILE_URL);
    const heading = page.locator('#hero-heading');
    await expect(heading).toBeVisible();
  });

  test('SVG chart renders', async ({ page }) => {
    await page.goto(FILE_URL);
    const chart = page.locator('#scaling-chart');
    await expect(chart).toBeVisible();
  });

  test('all 8 pillar cards render', async ({ page }) => {
    await page.goto(FILE_URL);
    await page.locator('#pillars').scrollIntoViewIfNeeded();
    const pillars = page.locator('.pillar-clay');
    await expect(pillars).toHaveCount(8);
  });

  test('architecture section renders with 6 cards', async ({ page }) => {
    await page.goto(FILE_URL);
    await page.locator('#architecture').scrollIntoViewIfNeeded();
    const cards = page.locator('.arch-card');
    await expect(cards).toHaveCount(6);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 2: Advisor Engine — Configuration Controls
// ─────────────────────────────────────────────────────────────────────────────

test.describe('Advisor configuration controls', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(FILE_URL);
    await page.locator('#advisor').scrollIntoViewIfNeeded();
  });

  test('pillar select has 9 options (all + 8 individual)', async ({ page }) => {
    const options = page.locator('#pillar-select option');
    await expect(options).toHaveCount(9);
  });

  test('role select has 5 options', async ({ page }) => {
    const options = page.locator('#role-select option');
    await expect(options).toHaveCount(5);
  });

  test('users slider updates displayed value', async ({ page }) => {
    const slider = page.locator('#users-slider');
    const badge  = page.locator('#users-val');

    // Set to 1,000,000
    await slider.evaluate(el => {
      el.value = '1000000';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });

    await expect(badge).toHaveText('1.0M');
  });

  test('margin slider updates displayed value', async ({ page }) => {
    const slider = page.locator('#margin-slider');
    const badge  = page.locator('#margin-val');

    await slider.evaluate(el => {
      el.value = '60';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });

    await expect(badge).toHaveText('60%');
  });

  test('latency slider updates displayed value', async ({ page }) => {
    const slider = page.locator('#latency-slider');
    const badge  = page.locator('#latency-val');

    await slider.evaluate(el => {
      el.value = '50';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });

    await expect(badge).toHaveText('50ms');
  });

  test('analyse button is initially enabled', async ({ page }) => {
    const btn = page.locator('#analyze-btn');
    await expect(btn).toBeEnabled();
  });

  test('follow-up input is present and accepts text', async ({ page }) => {
    const input = page.locator('#conv-input');
    await expect(input).toBeVisible();
    await input.fill('What about infrastructure costs?');
    await expect(input).toHaveValue('What about infrastructure costs?');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 3: Conversation Panel — Initial State
// ─────────────────────────────────────────────────────────────────────────────

test.describe('Conversation panel initial state', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(FILE_URL);
    await page.locator('#advisor').scrollIntoViewIfNeeded();
  });

  test('empty state placeholder is visible before any analysis', async ({ page }) => {
    const emptyState = page.locator('#empty-state');
    await expect(emptyState).toBeVisible();
  });

  test('message counter shows 0 messages initially', async ({ page }) => {
    const counter = page.locator('#msg-count');
    await expect(counter).toHaveText('0 messages');
  });

  test('status blob is inactive (grey) initially', async ({ page }) => {
    const blob = page.locator('#status-blob');
    await expect(blob).not.toHaveClass(/active/);
  });

  test('clear button is present', async ({ page }) => {
    const clearBtn = page.locator('.conv-clear-btn');
    await expect(clearBtn).toBeVisible();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 4: Conversation — Clear Function
// ─────────────────────────────────────────────────────────────────────────────

test.describe('Clear conversation', () => {
  test('clear button resets the conversation panel', async ({ page }) => {
    await page.goto(FILE_URL);
    await page.locator('#advisor').scrollIntoViewIfNeeded();

    // Inject a fake message to simulate a prior conversation
    await page.evaluate(() => {
      const history = document.getElementById('conv-history');
      const emptyState = document.getElementById('empty-state');
      if (emptyState) emptyState.remove();
      const bubble = document.createElement('div');
      bubble.className = 'msg-bubble msg-user';
      bubble.textContent = 'Test message';
      history.appendChild(bubble);
      window.messageCount = 1;
      document.getElementById('msg-count').textContent = '1 message';
    });

    // Confirm message exists
    await expect(page.locator('.msg-bubble')).toHaveCount(1);

    // Clear
    await page.locator('.conv-clear-btn').click();

    // Empty state should reappear
    const newEmptyState = page.locator('.empty-state');
    await expect(newEmptyState).toBeVisible();

    // Counter resets
    const counter = page.locator('#msg-count');
    await expect(counter).toHaveText('0 messages');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 5: Accessibility
// ─────────────────────────────────────────────────────────────────────────────

test.describe('Accessibility', () => {
  test('main navigation has aria-label', async ({ page }) => {
    await page.goto(FILE_URL);
    const nav = page.locator('[aria-label="Main navigation"]');
    await expect(nav).toBeVisible();
  });

  test('pillar cards use heading tags (h3)', async ({ page }) => {
    await page.goto(FILE_URL);
    await page.locator('#pillars').scrollIntoViewIfNeeded();
    const headings = page.locator('.pillar-clay h3');
    await expect(headings).toHaveCount(8);
  });

  test('slider inputs have aria-label attributes', async ({ page }) => {
    await page.goto(FILE_URL);
    const sliders = page.locator('input[type=range][aria-label]');
    await expect(sliders).toHaveCount(3);
  });

  test('conversation history has role="log"', async ({ page }) => {
    await page.goto(FILE_URL);
    const log = page.locator('[role="log"]');
    await expect(log).toBeVisible();
  });

  test('SVG chart has aria-label', async ({ page }) => {
    await page.goto(FILE_URL);
    const chart = page.locator('#scaling-chart[aria-label]');
    await expect(chart).toBeVisible();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 6: Responsive Layout
// ─────────────────────────────────────────────────────────────────────────────

test.describe('Responsive layout', () => {
  test('renders without horizontal scroll on mobile (375px)', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(FILE_URL);
    const bodyWidth    = await page.evaluate(() => document.body.scrollWidth);
    const viewportWidth = await page.evaluate(() => window.innerWidth);
    expect(bodyWidth).toBeLessThanOrEqual(viewportWidth + 2); // 2px tolerance
  });

  test('nav links are hidden on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(FILE_URL);
    const navLinks = page.locator('.nav-links');
    // On mobile the nav links are hidden via CSS display:none
    await expect(navLinks).toBeHidden();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// SUITE 7: Live API Tests (@live — skipped in CI)
//
// These tests make real network requests to Pollinations.ai.
// They are non-deterministic (AI output varies) and require internet.
// Run manually to verify the API integration is working.
//
// Run these specifically: npx playwright test --grep @live
// ─────────────────────────────────────────────────────────────────────────────

test.describe('Live API integration @live', () => {
  test.skip(!!process.env.CI, 'Skipped in CI — requires network + non-deterministic');

  test('clicking Analyse disables button and shows loading state', async ({ page }) => {
    await page.goto(FILE_URL);
    await page.locator('#advisor').scrollIntoViewIfNeeded();

    const btn = page.locator('#analyze-btn');

    // Click and immediately check disabled state
    await btn.click();
    await expect(btn).toBeDisabled();

    // Wait for response (up to 30s — AI can be slow)
    await expect(btn).toBeEnabled({ timeout: 30000 });
  });

  test('Analyse produces at least one message bubble', async ({ page }) => {
    await page.goto(FILE_URL);
    await page.locator('#advisor').scrollIntoViewIfNeeded();

    await page.locator('#analyze-btn').click();

    // Wait for response
    await page.waitForSelector('.msg-bubble', { timeout: 30000 });

    const bubbles = page.locator('.msg-bubble');
    const count = await bubbles.count();
    expect(count).toBeGreaterThanOrEqual(2); // 1 user + 1 AI
  });

  test('message counter increments after analysis', async ({ page }) => {
    await page.goto(FILE_URL);
    await page.locator('#advisor').scrollIntoViewIfNeeded();

    await page.locator('#analyze-btn').click();
    await page.waitForSelector('.msg-bubble.msg-ai', { timeout: 30000 });

    const counter = page.locator('#msg-count');
    const text = await counter.textContent();
    expect(text).not.toBe('0 messages');
  });
});
