# Counter-Response Video REST API

## Architecture: Template-Based Video Rendering (TEMPLATE_RENDER)

This system uses **Template-Based Rendering**, NOT AI video generation.

### What is Template-Based Rendering?

Template-based rendering generates videos by filling predefined video templates with data, rather than letting an AI model freely generate video scenes. It is **video composition (rendering)**, not video generation.

- The video structure (scenes, layout, timing) is **fixed in advance**
- Only the content (text, images, evidence, captions, audio) changes
- Similar to automatically filling a PowerPoint template, but the output is an MP4 video

### Key Characteristics

| Feature | Template-Based | AI Video Generation |
|---------|---------------|---------------------|
| Scene Creation | Predefined layouts | AI creates freely |
| Output Consistency | Deterministic & repeatable | Varies each time |
| Evidence Accuracy | Exact text as provided | May hallucinate |
| Use Case | Official/Legal/Public communication | Creative content |

### What This System IS:
- **Deterministic** - Same input always produces same output
- **Repeatable** - Consistent scene structure
- **Layout-controlled** - Fixed visual templates
- **Evidence-accurate** - Text shown exactly as provided
- **Suitable for official communication** - Government, legal, military use

### What This System is NOT:
- Does NOT invent scenes or camera movements
- Does NOT freely "imagine" visuals like text-to-video models
- Does NOT rewrite or reinterpret evidence

---

## Execution Flow

1. **Normalize Evidence** → Standard schema
2. **Generate Script** → Policy-safe text from evidence
3. **Build Timeline** → Scene order + duration
4. **Generate Assets** → HTML templates per scene
5. **Render Video** → Browser screenshots → ffmpeg composition
6. **Export** → MP4 + SRT subtitles + JSON report

---

## Core Components

### 1. Script Builder (`src/pipeline.js`)
Generates on-screen text and narration
- Focuses on clarity and policy-safe wording
- No creative storytelling
- Evidence-accurate text generation

### 2. Timeline / Storyboard (`src/pipeline.js`)
Defines scene order and timing:
```javascript
[
  { type: 'title', duration: 3.0 },
  { type: 'claim', duration: 4.0 },
  { type: 'evidence1', duration: 4.0 },
  { type: 'evidence2', duration: 4.0 },
  { type: 'evidence3', duration: 4.0 },
  { type: 'conclusion', duration: 3.0 },
  { type: 'disclaimer', duration: 2.0 }
]
```

### 3. Templates / Layouts (`src/pipeline.js`)
Predefined scene layouts:
- **Title Scene**: Breaking news header with verdict badge
- **Claim Scene**: Misinformation claim display
- **Evidence Scenes (1-3)**: Three evidence cards with sources
- **Conclusion Scene**: Verdict and action items
- **Disclaimer Scene**: Copyright and source attribution

### 4. Renderer (`src/pipeline.js`)
- Combines templates + timeline + assets
- Renders HTML templates using Playwright (Chrome)
- Produces final MP4 using ffmpeg with transitions

---

## Input/Output

### Input Schema
```json
{
  "input_type": "stt",
  "title": "[속보] 동북권 대규모 화학사고 발생 주장",
  "agency_name": "국가 팩트체크 대응센터",
  "source_texts": ["확산 주장 텍스트..."],
  "analysis": {
    "3-class": "거짓",
    "근거": ["근거 1", "근거 2", "근거 3"],
    "confidence": 0.97,
    "글작성시간": "2026-02-10T18:42:00+09:00",
    "좋아요수": 18342,
    "공유수": 8291,
    "조회수": 421900
  }
}
```

### Output Files
- **MP4 Video**: `data/jobs/{job_id}/counter_response.mp4`
- **SRT Subtitles**: `data/jobs/{job_id}/subtitles.srt`
- **Scene HTML**: `data/jobs/{job_id}/scene_*.html`
- **Scene Images**: `data/jobs/{job_id}/frame_*.png`
- **JSON Report**: `data/jobs/{job_id}/generation_log.json`

---

## Requirements

- Node.js 20+
- Chrome/Chromium (for template rendering)
- ffmpeg (PATH registered)

---

## Installation

```bash
npm install
```

---

## Environment Variables

Create `.env` file:
```
# Optional: External API keys for AI-generated backgrounds
GEMINI_API_KEY=
RUNWAY_API_KEY=

# Required: Chrome path for template rendering
PLAYWRIGHT_CHROMIUM_PATH=C:/Program Files/Google/Chrome/Application/chrome.exe

PORT=8000
```

---

## Running

```bash
npm start
# or
npm run dev
```

---

## API Endpoints

### Health Check
```bash
GET /health
```

### Create Video Job
```bash
POST /api/v1/counter-video/jobs
Content-Type: application/json

{
  "input_type": "stt",
  "title": "긴급 팩트체크",
  "agency_name": "국가 팩트체크 대응센터",
  "source_texts": ["확산 중인 주장..."],
  "analysis": {
    "3-class": "거짓",
    "근거": ["근거 1", "근거 2", "근거 3"],
    "confidence": 0.95
  }
}
```

### Check Job Status
```bash
GET /api/v1/counter-video/jobs/{job_id}
```

### Download Video
```bash
GET /api/v1/counter-video/jobs/{job_id}/artifact
```

---

## Demo Test

```bash
curl -s -X POST http://localhost:8000/api/v1/counter-video/jobs \
  -H "Content-Type: application/json" \
  --data-binary @examples/demo-breaking-fakenews.json
```

---

## Template-Based Rendering vs AI Video Generation

| Aspect | Template-Based | AI Generation |
|--------|---------------|---------------|
| **Creativity** | Limited to templates | Unlimited |
| **Consistency** | 100% repeatable | Variable |
| **Evidence Accuracy** | Exact text display | May paraphrase |
| **Legal Safety** | High | Risk of hallucination |
| **Use Case** | Official statements | Marketing/Entertainment |
| **Processing Time** | Fast (~10-20s) | Slow (minutes) |
| **Cost** | Low (local rendering) | High (API calls) |

---

## Technical Stack

- **Node.js** + Express - API server
- **Playwright** - Browser-based template rendering
- **HTML/CSS** - Scene templates with fixed layouts
- **ffmpeg** - Video composition with transitions
- **Template Render Engine** - Custom composition pipeline

---

## Why Template-Based?

For counter-disinformation videos that will be used in:
- Government briefings
- Legal proceedings
- Public safety announcements
- Military communications

**Accuracy and consistency are more important than visual creativity.**

This system ensures:
1. Evidence is displayed exactly as provided
2. Same input always produces identical output
3. No AI hallucination of facts
4. Policy-safe, professional appearance
5. Fast, low-cost local rendering
