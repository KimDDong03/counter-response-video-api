# AGENTS.md - Coding Guidelines for Counter-Response Video API

## Build/Test Commands

```bash
# Start production server
npm start

# Start development server (auto-restart on changes)
npm run dev

# Install dependencies
npm install
```

**Note:** This project has no test framework configured. When adding tests, consider:
- Jest or Mocha for testing
- Use `-- --watch` for single test execution once configured

## Code Style Guidelines

### Imports
- Use CommonJS `require()` syntax
- Node.js built-ins: use `node:` prefix → `require("node:fs/promises")`
- Local modules: use relative paths → `require("./validate")`
- Order: `node:` built-ins → npm packages → local modules

```javascript
require("dotenv").config();
const fs = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("playwright-core");
const { validateRequest } = require("./validate");
```

### Formatting
- **Indentation:** 2 spaces (no tabs)
- **No auto-formatter** configured — maintain manual consistency
- Use trailing commas in multi-line objects/arrays

### Types
- Pure JavaScript (no TypeScript)
- Runtime validation in `src/validate.js` for API inputs
- Type coercion helpers: `String(value)`, `Number(value)`

### Naming Conventions

```javascript
// Constants
const BRAND = { primary: '#1e40af' };
const API_BASE = "https://api.elevenlabs.io/v1";

// Classes
class TemplateEngine { }
class ScriptBuilder { }

// Functions
async function generateVideo(jobDir, payload) { }
function validateRequest(body) { }

// Variables
const jobId = `job_${randomUUID()}`;
const job = { status: "queued" };
```

### Error Handling

```javascript
// Async operations
try {
  await fs.writeFile(path, content);
} catch (error) {
  console.error(`Failed: ${error.message}`);
  throw error; // Propagate to caller
}

// Validation pattern (returns result object)
function validateRequest(body) {
  const errors = [];
  if (!body) errors.push("JSON body is required");
  return { ok: errors.length === 0, errors };
}

// API error responses
if (!result.ok) {
  return res.status(400).json({ message: "Invalid request", errors: result.errors });
}
```

### Comments & Documentation

```javascript
// === SECTION HEADER ===
// Brief description of section purpose

/**
 * Function description
 * @param {Type} paramName - Parameter description
 */
async function functionName(paramName) {
  // Implementation
}
```

- Use `// ====` for major section dividers
- JSDoc comments for exported functions (concise)
- Inline comments for complex logic

### File Structure

```
src/
├── server.js           # Entry point, Express routes
├── validate.js         # Request validation
├── pipeline.js         # Main video generation pipeline
├── html_renderer.js    # HTML scene rendering
├── elevenlabs_tts.js   # TTS integration
└── core/
    └── template_render.js  # Core template architecture
```

### API Design

```javascript
// Route pattern: `/api/v1/{resource}/{action}`
app.post("/api/v1/counter-video/jobs", async (req, res) => {
  // 1. Validate input
  const result = validateRequest(req.body);
  if (!result.ok) return res.status(400).json({ ... });

  // 2. Process
  const jobId = createJob(req.body);

  // 3. Respond
  return res.status(202).json({ job_id: jobId });
});

// Status codes
200 OK           // Successful GET
201 Created      // Successful POST with resource
202 Accepted     // Job queued for processing
400 Bad Request  // Invalid input
404 Not Found    // Resource not found
409 Conflict     // Resource state conflict (e.g., video not ready)
500 Internal     // Server error
```

### Async/Await Patterns

```javascript
// Prefer async/await over callbacks
async function processJob(jobId) {
  const job = await getJob(jobId);
  const outputs = await generateVideo(jobDir, request);
  await fs.writeFile(logPath, JSON.stringify(outputs));
  return outputs;
}

// Use fs/promises for async file operations
const fs = require("node:fs/promises");
await fs.mkdir(jobDir, { recursive: true });
await fs.writeFile(path, content);
const data = await fs.readFile(path);
```

### Environment Variables

```javascript
// Required in .env file
PORT=8000
PLAYWRIGHT_CHROMIUM_PATH=C:/Program Files/Google/Chrome/Application/chrome.exe

// Optional
GEMINI_API_KEY=
ELEVENLABS_API_KEY=

// Access with process.env
const port = process.env.PORT || 8000;
const apiKey = process.env.GEMINI_API_KEY;
```

### Code Organization Principles

1. **Classes for encapsulated logic:** `ScriptBuilder`, `Timeline`, `TemplateEngine`
2. **Utility functions for pure logic:** `normalizeEvidence()`, `truncate()`
3. **Async functions return Promises:** always await or return
4. **Error messages in Korean** (for user-facing messages)
5. **Log messages in English** (for debugging)

### Common Patterns

```javascript
// Normalization pattern
function normalizeEvidence(evidence) {
  const cleaned = (Array.isArray(evidence) ? evidence : [])
    .map(item => String(item || "").trim())
    .filter(Boolean);
  while (cleaned.length < 3) cleaned.push("추가 근거 확인 중");
  return cleaned.slice(0, 3);
}

// Truncation with ellipsis
function truncate(text, max) {
  const cleaned = String(text || "").replace(/\s+/g, " ").trim();
  return cleaned.length > max ? `${cleaned.slice(0, max - 1)}...` : cleaned;
}

// Map pattern for result objects
const jobs = new Map();
jobs.set(jobId, job);
const job = jobs.get(jobId);
```

### Third-Party Dependencies

- **express** - HTTP server
- **playwright-core** - Browser automation (Chrome)
- **dotenv** - Environment variables
- **node:** built-in modules - fs/promises, path, crypto, child_process

### Working with FFmpeg

```javascript
const { spawn } = require("node:child_process");

async function runFFmpeg(args) {
  return new Promise((resolve, reject) => {
    const child = spawn('ffmpeg', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', chunk => stderr += String(chunk));
    child.on('close', code => code === 0 ? resolve() : reject(new Error(stderr)));
  });
}
```

### Working with Playwright

```javascript
const { chromium } = require("playwright-core");

async function renderScene(html, width, height, outputPath) {
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_PATH;
  const browser = await chromium.launch({ executablePath, headless: true });
  const context = await browser.newContext({ viewport: { width, height } });
  const page = await context.newPage();
  await page.setContent(html, { waitUntil: "networkidle" });
  await page.screenshot({ path: outputPath, type: "png" });
  await context.close();
  await browser.close();
}
```

## Project-Specific Notes

1. **Template-Based Rendering** — NOT AI video generation. Video structure is deterministic.
2. **Dual Layout** — Generates both 16:9 (landscape) and 9:16 (portrait) versions.
3. **Brand Colors** — Use `BRAND` constants from `src/pipeline.js` for consistency.
4. **Evidence Format** — Always normalize evidence arrays to exactly 3 items.
5. **Korean Language** — User-facing strings should be in Korean; logs/comments in English or Korean.
