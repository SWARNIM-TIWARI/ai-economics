/**
 * ScaleIQ — Unit Tests
 * File: tests/unit/app.test.js
 *
 * Tests all pure functions extracted from js/app.js.
 * Pure functions have no DOM or network dependencies —
 * they can be tested in isolation with Jest + jsdom.
 *
 * Run:
 *   npx jest tests/unit/app.test.js
 *   npx jest tests/unit/ --coverage
 *
 * Coverage target: 70% lines and functions (see package.json).
 */

'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// HELPERS — inline the pure functions under test so this file is self-contained.
// In a real modular project these would be imported from the source module.
// ScaleIQ intentionally has no module system (no build step), so we replicate
// the logic here and keep both in sync.
// ─────────────────────────────────────────────────────────────────────────────

function formatUsers(v) {
  v = Number(v);
  if (v >= 1e6) return (v / 1e6).toFixed(1) + 'M';
  if (v >= 1e3) return (v / 1e3).toFixed(0) + 'K';
  return String(v);
}

function renderMarkdown(rawText) {
  // Entity escape
  let html = rawText
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // Transforms
  html = html
    .replace(/^## (.+)$/gm,     '<h2>$1</h2>')
    .replace(/^### (.+)$/gm,    '<h3>$1</h3>')
    .replace(/\*\*(.+?)\*\*/g,  '<strong>$1</strong>')
    .replace(/`(.+?)`/g,        '<code>$1</code>')
    .replace(/^&gt; (.+)$/gm,   '<div class="highlight-box">$1</div>')
    .replace(/^- (.+)$/gm,      '<li>$1</li>');

  html = html.replace(/(<li>[\s\S]*?<\/li>)/g, m => `<ul>${m}</ul>`);

  html = html.split('\n').filter(l => l.trim()).map(line =>
    line.startsWith('<') ? line : `<p>${line}</p>`
  ).join('\n');

  return html;
}

const ROLE_LABELS = {
  architect:   'Senior Software Architect focused on system design, scalability patterns, and technical trade-offs',
  cto:         'Startup CTO with P&L responsibility focused on unit economics, burn rate, and infrastructure ROI',
  pm:          'Product Manager focused on activation metrics, retention, DAU/MAU ratio, and user journey optimisation',
  interviewer: 'Technical Interviewer who asks deep system design questions and probes architectural decisions',
  mentor:      'Engineering mentor for junior developers — uses clear analogies, builds confidence, avoids jargon'
};

const PILLAR_LABELS = {
  all:          'all 8 pillars: consumer products, scalability metrics, user adoption, monetisation, deployment scale, infrastructure economics, latency optimisation, enterprise revenue impact',
  consumer:     'Consumer Products — B2C AI apps, retention-first design, habit loops, product-led growth',
  scalability:  'Scalability & Business Metrics — MAU, DAU/MAU stickiness, CAC, LTV, schema design for 100× scale',
  infrastructure: 'Infrastructure Economics — GPU spot vs. reserved pricing, request batching, KV-cache optimisation, quantisation',
  latency:      'Latency Optimisation — token streaming via SSE, speculative decoding, RAG cache layers, P99 budget management'
};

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
- Respond in the authentic voice of your stated role`;
}

// ─────────────────────────────────────────────────────────────────────────────
// TEST SUITE 1: formatUsers()
// ─────────────────────────────────────────────────────────────────────────────

describe('formatUsers()', () => {
  describe('millions range', () => {
    test('formats 1,000,000 as 1.0M', () => {
      expect(formatUsers(1000000)).toBe('1.0M');
    });

    test('formats 5,500,000 as 5.5M', () => {
      expect(formatUsers(5500000)).toBe('5.5M');
    });

    test('formats 10,000,000 as 10.0M', () => {
      expect(formatUsers(10000000)).toBe('10.0M');
    });

    test('preserves one decimal place in millions', () => {
      expect(formatUsers(2750000)).toBe('2.8M');
    });
  });

  describe('thousands range', () => {
    test('formats 1,000 as 1K', () => {
      expect(formatUsers(1000)).toBe('1K');
    });

    test('formats 10,000 as 10K', () => {
      expect(formatUsers(10000)).toBe('10K');
    });

    test('formats 999,999 as 1000K (rounds up from thousands)', () => {
      expect(formatUsers(999999)).toBe('1000K');
    });

    test('formats 500,000 as 500K', () => {
      expect(formatUsers(500000)).toBe('500K');
    });
  });

  describe('sub-thousand range', () => {
    test('formats 100 as string "100"', () => {
      expect(formatUsers(100)).toBe('100');
    });

    test('formats 999 as string "999"', () => {
      expect(formatUsers(999)).toBe('999');
    });

    test('formats 1 as string "1"', () => {
      expect(formatUsers(1)).toBe('1');
    });
  });

  describe('type coercion', () => {
    test('handles string input "10000"', () => {
      expect(formatUsers('10000')).toBe('10K');
    });

    test('handles string input "500000"', () => {
      expect(formatUsers('500000')).toBe('500K');
    });
  });

  describe('boundary values', () => {
    test('formats exactly 999 as "999" (below K threshold)', () => {
      expect(formatUsers(999)).toBe('999');
    });

    test('formats exactly 1000 as "1K" (at K threshold)', () => {
      expect(formatUsers(1000)).toBe('1K');
    });

    test('formats exactly 999999 rounds to 1000K not 1M', () => {
      const result = formatUsers(999999);
      // Should be in K range still (< 1e6)
      expect(result).not.toBe('1.0M');
    });

    test('formats exactly 1000000 as "1.0M" (at M threshold)', () => {
      expect(formatUsers(1000000)).toBe('1.0M');
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TEST SUITE 2: renderMarkdown()
// ─────────────────────────────────────────────────────────────────────────────

describe('renderMarkdown()', () => {
  describe('headings', () => {
    test('converts ## heading to <h2>', () => {
      expect(renderMarkdown('## My Heading')).toContain('<h2>My Heading</h2>');
    });

    test('converts ### heading to <h3>', () => {
      expect(renderMarkdown('### Sub Heading')).toContain('<h3>Sub Heading</h3>');
    });

    test('does not convert # h1 (unsupported level)', () => {
      const result = renderMarkdown('# H1');
      expect(result).not.toContain('<h1>');
    });
  });

  describe('inline formatting', () => {
    test('converts **bold** to <strong>', () => {
      expect(renderMarkdown('**important**')).toContain('<strong>important</strong>');
    });

    test('converts `code` to <code>', () => {
      expect(renderMarkdown('use `fetch()` here')).toContain('<code>fetch()</code>');
    });

    test('does not convert partial bold (single asterisk)', () => {
      const result = renderMarkdown('*not bold*');
      expect(result).not.toContain('<strong>');
    });
  });

  describe('blockquotes', () => {
    test('converts "> text" to highlight-box div', () => {
      const result = renderMarkdown('> Critical insight here');
      expect(result).toContain('<div class="highlight-box">Critical insight here</div>');
    });
  });

  describe('lists', () => {
    test('converts "- item" to <li>', () => {
      expect(renderMarkdown('- List item')).toContain('<li>List item</li>');
    });

    test('wraps <li> elements in <ul>', () => {
      const result = renderMarkdown('- Item one\n- Item two');
      expect(result).toContain('<ul>');
      expect(result).toContain('</ul>');
    });
  });

  describe('XSS prevention — HTML entity escaping', () => {
    test('escapes < and > to prevent raw HTML injection', () => {
      const result = renderMarkdown('<script>alert(1)</script>');
      expect(result).not.toContain('<script>');
      expect(result).toContain('&lt;script&gt;');
    });

    test('escapes & to &amp;', () => {
      const result = renderMarkdown('AT&T');
      expect(result).toContain('AT&amp;T');
    });

    test('script tag in heading context is escaped', () => {
      const result = renderMarkdown('## <script>evil()</script>');
      expect(result).not.toContain('<script>');
    });

    test('onerror attribute injection is escaped', () => {
      const result = renderMarkdown('<img src=x onerror="steal()">');
      expect(result).not.toContain('onerror');
    });
  });

  describe('plain text wrapping', () => {
    test('wraps plain text in <p> tags', () => {
      const result = renderMarkdown('Just a plain line');
      expect(result).toContain('<p>Just a plain line</p>');
    });

    test('does not double-wrap HTML elements in <p>', () => {
      const result = renderMarkdown('## Heading');
      // Should contain <h2> but not <p><h2>
      expect(result).not.toContain('<p><h2>');
    });
  });

  describe('empty and edge inputs', () => {
    test('handles empty string without throwing', () => {
      expect(() => renderMarkdown('')).not.toThrow();
    });

    test('returns empty or whitespace-only content for empty input', () => {
      const result = renderMarkdown('');
      expect(result.trim()).toBe('');
    });

    test('handles string with only whitespace', () => {
      expect(() => renderMarkdown('   \n   ')).not.toThrow();
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TEST SUITE 3: buildSystemPrompt()
// ─────────────────────────────────────────────────────────────────────────────

describe('buildSystemPrompt()', () => {
  const base = buildSystemPrompt('architect', 'all', '10K', '40', '200');

  test('includes the role label in the prompt', () => {
    expect(base).toContain('Senior Software Architect');
  });

  test('includes pillar description for "all"', () => {
    expect(base).toContain('all 8 pillars');
  });

  test('includes user count', () => {
    expect(base).toContain('10K');
  });

  test('includes margin percentage', () => {
    expect(base).toContain('40%');
  });

  test('includes latency budget', () => {
    expect(base).toContain('200ms');
  });

  test('includes formatting instructions', () => {
    expect(base).toContain('## for main section headings');
    expect(base).toContain('**bold**');
    expect(base).toContain('Quick Win');
  });

  test('all 5 roles produce distinct prompts', () => {
    const roles = ['architect', 'cto', 'pm', 'interviewer', 'mentor'];
    const prompts = roles.map(r => buildSystemPrompt(r, 'all', '10K', '40', '200'));
    const uniquePrompts = new Set(prompts);
    expect(uniquePrompts.size).toBe(5);
  });

  test('all 9 pillar values produce distinct prompts', () => {
    const pillars = ['all', 'consumer', 'scalability', 'adoption', 'monetization',
                     'deployment', 'infrastructure', 'latency', 'enterprise'];
    const prompts = pillars.map(p => buildSystemPrompt('architect', p, '10K', '40', '200'));
    const uniquePrompts = new Set(prompts);
    expect(uniquePrompts.size).toBe(9);
  });

  test('different slider values produce different prompts', () => {
    const p1 = buildSystemPrompt('architect', 'all', '10K', '40', '200');
    const p2 = buildSystemPrompt('architect', 'all', '5M',  '60', '50');
    expect(p1).not.toBe(p2);
  });

  test('CTO role emphasises unit economics', () => {
    const ctoPrompt = buildSystemPrompt('cto', 'infrastructure', '500K', '55', '100');
    expect(ctoPrompt).toContain('unit economics');
  });

  test('mentor role emphasises analogies', () => {
    const mentorPrompt = buildSystemPrompt('mentor', 'consumer', '1K', '20', '500');
    expect(mentorPrompt).toContain('analogies');
  });

  test('returns a non-empty string for all valid combinations', () => {
    const roles = Object.keys(ROLE_LABELS);
    const pillars = Object.keys(PILLAR_LABELS);
    roles.forEach(role => {
      pillars.forEach(pillar => {
        const result = buildSystemPrompt(role, pillar, '10K', '40', '200');
        expect(typeof result).toBe('string');
        expect(result.length).toBeGreaterThan(100);
      });
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TEST SUITE 4: ROLE_LABELS and PILLAR_LABELS completeness
// ─────────────────────────────────────────────────────────────────────────────

describe('ROLE_LABELS constant', () => {
  test('defines all 5 required roles', () => {
    const required = ['architect', 'cto', 'pm', 'interviewer', 'mentor'];
    required.forEach(role => {
      expect(ROLE_LABELS).toHaveProperty(role);
      expect(typeof ROLE_LABELS[role]).toBe('string');
      expect(ROLE_LABELS[role].length).toBeGreaterThan(10);
    });
  });

  test('no role label is an empty string', () => {
    Object.values(ROLE_LABELS).forEach(label => {
      expect(label.trim()).not.toBe('');
    });
  });
});

describe('PILLAR_LABELS constant', () => {
  test('defines "all" plus all 8 individual pillars', () => {
    const required = ['all', 'consumer', 'scalability', 'adoption', 'monetization',
                      'deployment', 'infrastructure', 'latency', 'enterprise'];
    required.forEach(pillar => {
      expect(PILLAR_LABELS).toHaveProperty(pillar);
    });
  });

  test('no pillar label is empty', () => {
    Object.values(PILLAR_LABELS).forEach(label => {
      expect(label.trim()).not.toBe('');
    });
  });
});
