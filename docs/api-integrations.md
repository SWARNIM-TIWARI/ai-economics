# ScaleIQ — API Integrations Guide

## Current: Pollinations.ai

**Base URL:** `https://text.pollinations.ai`  
**Auth:** None required  
**Cost:** Free, public  

### How it works

```javascript
// Prompt is URL-encoded as a path segment
const url = `https://text.pollinations.ai/${encodeURIComponent(prompt)}?model=openai`;
const response = await fetch(url);
const text = await response.text();
```

**Limitations:**
- No streaming support
- Response quality varies (uses OpenAI models under the hood)
- No SLA — public service, rate limits may apply
- GET request with prompt in URL (length limit ~2000 chars on some browsers)

---

## Future Integrations (Ready to Add Independently)

These three APIs require **no authentication**, work directly from the browser, and are documented here for independent integration.

---

### 1. wttr.in — Live Weather Data

**Purpose:** Display real-time weather for a user's region. Adds live data context to infrastructure deployment discussions (e.g., "edge nodes in your region are experiencing X conditions").

**Base URL:** `https://wttr.in`  
**Auth:** None  
**Format:** JSON  

```javascript
// Fetch weather for a city
async function getWeather(city = 'London') {
  const res = await fetch(`https://wttr.in/${encodeURIComponent(city)}?format=j1`);
  const data = await res.json();
  return {
    temp_c:      data.current_condition[0].temp_C,
    description: data.current_condition[0].weatherDesc[0].value,
    location:    data.nearest_area[0].areaName[0].value
  };
}
```

**Integration idea for ScaleIQ:** Show regional data centre weather context in the deployment pillar — "Your nearest AWS region (EU-West) is currently experiencing X. Latency implications: …"

---

### 2. Quotable.io — Engineering Quotes

**Purpose:** Surface relevant quotes from technology leaders to complement pillar explanations.

**Base URL:** `https://api.quotable.io`  
**Auth:** None  
**Format:** JSON  

```javascript
// Fetch a random quote (optionally filtered by tag)
async function getQuote(tag = 'technology') {
  const res = await fetch(`https://api.quotable.io/random?tags=${tag}`);
  const data = await res.json();
  return {
    content: data.content,
    author:  data.author
  };
}

// Fetch quotes related to business/success for the monetisation pillar
async function getBusinessQuote() {
  return getQuote('business');
}
```

**Available tags:** `technology`, `business`, `success`, `inspirational`, `science`

**Integration idea:** Display a relevant quote in each pillar card on hover — lightweight, adds depth without cluttering the UI.

---

### 3. Open Library API — Resource Recommendations

**Purpose:** Surface relevant technical books based on the pillar being explored.

**Base URL:** `https://openlibrary.org`  
**Auth:** None  
**Format:** JSON  

```javascript
// Search for books by subject
async function getBooks(subject) {
  const res = await fetch(
    `https://openlibrary.org/subjects/${encodeURIComponent(subject)}.json?limit=3`
  );
  const data = await res.json();
  return data.works.map(book => ({
    title:  book.title,
    author: book.authors?.[0]?.name || 'Unknown',
    url:    `https://openlibrary.org${book.key}`
  }));
}

// Example queries per pillar
const PILLAR_SUBJECTS = {
  scalability:    'distributed-systems',
  monetization:   'business-models',
  infrastructure: 'cloud-computing',
  enterprise:     'enterprise-software'
};
```

**Integration idea:** Add a "📚 Recommended Reading" card at the bottom of each AI response, auto-populated based on the selected pillar.

---

## Switching to a Paid AI Provider

When ready to move beyond Pollinations.ai, replace `callPollinationsAI()` in `js/app.js`.

**Step 1:** Create a server-side proxy (required — never put API keys in client JS).

```javascript
// Example: Next.js API route (pages/api/analyse.js)
export default async function handler(req, res) {
  const { messages, systemPrompt } = req.body;

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': process.env.ANTHROPIC_API_KEY,  // server-side env var
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json'
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1024,
      system: systemPrompt,
      messages
    })
  });

  const data = await response.json();
  res.json({ text: data.content[0].text });
}
```

**Step 2:** Update `callPollinationsAI()` to POST to your proxy:

```javascript
async function callAI(messages, systemPrompt) {
  const res = await fetch('/api/analyse', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, systemPrompt })
  });
  const data = await res.json();
  return data.text;
}
```

**Providers compared:**

| Provider | Quality | Speed | Free Tier | Key Required |
|---|---|---|---|---|
| Pollinations.ai | Good | Medium | Unlimited | No |
| Anthropic Claude | Excellent | Medium | No | Yes |
| OpenAI GPT-4o-mini | Very good | Fast | $5 credit | Yes |
| Groq (Llama 3.1) | Good | Very fast | Yes | Yes |
| Ollama (local) | Good | Varies | Unlimited | No (local) |

**Fully offline with Ollama:**

```bash
# Install Ollama: https://ollama.ai
ollama pull llama3.2

# Ollama runs a local API at http://localhost:11434
# Change API URL in callPollinationsAI() to:
# http://localhost:11434/api/generate
```
