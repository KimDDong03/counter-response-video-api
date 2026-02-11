// Template-Based Video Rendering Pipeline with All Improvements
// - Dual layout (16:9 + 9:16)
// - Logo watermark on all scenes
// - Brand colors & animations
// - Gemini background images
// - ElevenLabs TTS

const fs = require("node:fs/promises");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { chromium } = require("playwright-core");
const { generateAllNarrations, getAudioDuration } = require("./elevenlabs_tts");

const GEMINI_IMAGE_MODEL = process.env.GEMINI_IMAGE_MODEL || "gemini-2.0-flash-exp-image-generation";

// Brand Colors (ARMY CENTER theme)
const BRAND = {
  primary: '#1e40af',      // Deep blue
  secondary: '#3b82f6',    // Bright blue
  accent: '#60a5fa',       // Light blue
  warning: '#ef4444',      // Red for false
  caution: '#f59e0b',      // Orange for distorted
  success: '#10b981',      // Green
  dark: '#0f172a',         // Dark navy
  text: '#f8fafc',         // White text
  textMuted: '#cbd5e1'     // Gray text
};

// ============================================
// GEMINI IMAGE GENERATION
// ============================================

async function generateSceneBackground(jobDir, sceneType, payload) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const prompts = {
    title: `Professional military fact-checking briefing background. Deep navy blue (#0f172a) with digital hexagon patterns. Tech-circuit overlay. Authoritative government style. Clean, modern, no text. Subtle blue glow effects.`,
    claim: `Alert warning background. Dark red to navy gradient. Urgent military communication style. Subtle alert icons. Professional broadcast design. No text.`,
    evidence: `Technical evidence background. Navy blue with data visualization patterns. Digital verification theme. Grid lines with blue accents. Scientific aesthetic. No text.`,
    conclusion: `Official military announcement background. Gold and navy gradient. Authority and finality theme. Subtle medal/badge patterns. Government style. No text.`,
    disclaimer: `Professional military closing background. Dark navy with subtle hexagon fade. Clean and minimal. No text.`
  };

  const prompt = prompts[sceneType] || prompts.title;
  
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_IMAGE_MODEL}:generateContent?key=${apiKey}`;
    
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseModalities: ["TEXT", "IMAGE"] }
      })
    });

    if (!response.ok) throw new Error(`Gemini API error: ${response.status}`);

    const data = await response.json();
    const candidates = data.candidates || [];
    
    for (const candidate of candidates) {
      const parts = candidate?.content?.parts || [];
      for (const part of parts) {
        if (part.inlineData?.data) {
          const imagePath = path.join(jobDir, `bg_${sceneType}.png`);
          await fs.writeFile(imagePath, Buffer.from(part.inlineData.data, 'base64'));
          return imagePath;
        }
      }
    }
    return null;
  } catch (error) {
    console.error(`Background generation failed: ${error.message}`);
    return null;
  }
}

// ============================================
// TEMPLATE ENGINE WITH ALL IMPROVEMENTS
// ============================================

class TemplateEngine {
  constructor(jobDir) {
    this.jobDir = jobDir;
    this.backgrounds = {};
    this.logoBase64 = null;
  }

  async loadLogo() {
    try {
      const logoPath = path.join(process.cwd(), 'assets', 'logo.png');
      const logoData = await fs.readFile(logoPath);
      this.logoBase64 = `data:image/png;base64,${logoData.toString('base64')}`;
    } catch (e) {
      console.log('Logo not found');
    }
  }

  async generateBackgrounds(payload) {
    console.log("Generating backgrounds...");
    const types = ['title', 'claim', 'evidence', 'conclusion', 'disclaimer'];
    for (const type of types) {
      const bg = await generateSceneBackground(this.jobDir, type, payload);
      if (bg) {
        this.backgrounds[type] = bg;
        console.log(`  ✓ ${type}`);
      }
    }
  }

  getBackground(sceneType) {
    if (this.backgrounds[sceneType]) {
      return `background-image: url('file://${this.backgrounds[sceneType]}'); background-size: cover; background-position: center;`;
    }
    // Premium gradients
    const grads = {
      title: `linear-gradient(135deg, ${BRAND.dark} 0%, #1e293b 50%, ${BRAND.primary} 100%)`,
      claim: `linear-gradient(180deg, #1a0505 0%, #2d1515 50%, ${BRAND.dark} 100%)`,
      evidence: `linear-gradient(135deg, ${BRAND.dark} 0%, #1e3a5f 50%, ${BRAND.primary} 100%)`,
      conclusion: `linear-gradient(180deg, ${BRAND.dark} 0%, #1e293b 50%, #0f172a 100%)`,
      disclaimer: `linear-gradient(180deg, ${BRAND.dark} 0%, #020617 100%)`
    };
    return `background: ${grads[sceneType] || grads.title};`;
  }

  getLogoHTML(width, height, position = 'top-left') {
    if (!this.logoBase64) return '';
    
    const positions = {
      'top-left': `position: absolute; top: 30px; left: 40px;`,
      'top-center': `position: absolute; top: 40px; left: 50%; transform: translateX(-50%);`,
      'watermark': `position: absolute; bottom: 30px; right: 40px; opacity: 0.6;`
    };
    
    const style = positions[position] || positions['top-left'];
    
    return `
<div class="logo" style="${style} width: ${width}px; height: ${height}px; z-index: 10; animation: logoFadeIn 0.8s ease-out;">
  <img src="${this.logoBase64}" style="width: 100%; height: 100%; object-fit: contain; filter: drop-shadow(0 4px 12px rgba(0,0,0,0.4));" alt="">
</div>`;
  }

  getCommonStyles() {
    return `
@import url('https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700;800;900&display=swap');

* { margin: 0; padding: 0; box-sizing: border-box; }

@keyframes logoFadeIn {
  from { opacity: 0; transform: translateY(-20px) scale(0.9); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

@keyframes fadeInUp {
  from { opacity: 0; transform: translateY(30px); }
  to { opacity: 1; transform: translateY(0); }
}

@keyframes pulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(59, 130, 246, 0.4); }
  50% { box-shadow: 0 0 0 15px rgba(59, 130, 246, 0); }
}

.glass-panel {
  background: rgba(15, 23, 42, 0.7);
  backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 16px;
}

.text-shadow {
  text-shadow: 0 2px 10px rgba(0,0,0,0.5), 0 4px 20px rgba(0,0,0,0.3);
}

.glow-text {
  text-shadow: 0 0 20px rgba(59, 130, 246, 0.5), 0 0 40px rgba(59, 130, 246, 0.3);
}
`;
  }

  // 16:9 TEMPLATES
  title16x9(data) {
    const bg = this.getBackground('title');
    const logo = this.getLogoHTML(120, 120, 'top-left');
    const verdictColor = data.verdict?.includes('거짓') ? BRAND.warning : BRAND.caution;
    
    return `<!DOCTYPE html>
<html><head><meta charset="UTF-8"><style>
${this.getCommonStyles()}
body {
  width: 1920px; height: 1080px;
  ${bg}
  font-family: 'Noto Sans KR', sans-serif;
  color: ${BRAND.text};
  display: flex; flex-direction: column;
  justify-content: center; align-items: center;
  position: relative; overflow: hidden;
}
.overlay { position: absolute; inset: 0; background: linear-gradient(to bottom, rgba(15,23,42,0.3), rgba(15,23,42,0.6)); }
.accent-bar { position: absolute; top: 0; left: 0; right: 0; height: 8px; background: linear-gradient(90deg, ${BRAND.primary}, ${BRAND.secondary}, ${BRAND.accent}); }
.content { z-index: 5; text-align: center; animation: fadeInUp 0.6s ease-out; }
.badge { 
  display: inline-block; background: ${verdictColor}; 
  padding: 16px 48px; border-radius: 50px;
  font-size: 28px; font-weight: 800; letter-spacing: 4px;
  margin-bottom: 50px; box-shadow: 0 10px 40px rgba(239,68,68,0.4);
  animation: pulse 2s infinite;
}
.headline { 
  font-size: 84px; font-weight: 900; line-height: 1.15;
  margin-bottom: 40px; max-width: 1600px;
}
.agency { font-size: 40px; color: ${BRAND.accent}; font-weight: 700; margin-bottom: 30px; }
.confidence { font-size: 36px; color: ${verdictColor}; font-weight: 800; }
</style></head>
<body>
<div class="overlay"></div>
<div class="accent-bar"></div>
${logo}
<div class="content">
  <div class="badge">${data.verdict || 'FACT CHECK'}</div>
  <div class="headline text-shadow">${data.headline}</div>
  <div class="agency">${data.agency}</div>
  <div class="confidence">신뢰도 ${data.confidence}</div>
</div>
</body></html>`;
  }

  claim16x9(data) {
    const bg = this.getBackground('claim');
    const logo = this.getLogoHTML(100, 100, 'top-left');
    
    return `<!DOCTYPE html>
<html><head><meta charset="UTF-8"><style>
${this.getCommonStyles()}
body {
  width: 1920px; height: 1080px;
  ${bg}
  font-family: 'Noto Sans KR', sans-serif;
  color: ${BRAND.text};
  display: flex; flex-direction: column;
  padding: 100px 140px; position: relative;
}
.overlay { position: absolute; inset: 0; background: rgba(15,23,42,0.5); }
.content { z-index: 5; animation: fadeInUp 0.6s ease-out; }
.header { 
  font-size: 32px; color: ${BRAND.warning}; font-weight: 800;
  letter-spacing: 6px; margin-bottom: 40px; display: flex; align-items: center; gap: 15px;
}
.header::before { content: "⚠️"; font-size: 40px; }
.claim-box { 
  background: rgba(239,68,68,0.1); 
  border-left: 6px solid ${BRAND.warning};
  border-radius: 0 20px 20px 0;
  padding: 60px 70px;
  backdrop-filter: blur(10px);
}
.claim-text { 
  font-size: 52px; line-height: 1.6; color: #fef2f2;
  font-weight: 500;
}
.footer { 
  margin-top: auto; font-size: 32px; color: ${BRAND.textMuted};
  display: flex; align-items: center; gap: 15px;
}
</style></head>
<body>
<div class="overlay"></div>
${logo}
<div class="content">
  <div class="header">확산 주장</div>
  <div class="claim-box">
    <div class="claim-text">"${data.claim}"</div>
  </div>
  <div class="footer">⚠️ 위 주장은 사실이 아닙니다</div>
</div>
</body></html>`;
  }

  evidence16x9(data, number, color) {
    const bg = this.getBackground('evidence');
    const logo = this.getLogoHTML(90, 90, 'top-left');
    
    return `<!DOCTYPE html>
<html><head><meta charset="UTF-8"><style>
${this.getCommonStyles()}
body {
  width: 1920px; height: 1080px;
  ${bg}
  font-family: 'Noto Sans KR', sans-serif;
  color: ${BRAND.text};
  display: flex; padding: 100px 140px; position: relative;
}
.overlay { position: absolute; inset: 0; background: rgba(15,23,42,0.4); }
.content { z-index: 5; display: flex; flex-direction: column; justify-content: center; animation: fadeInUp 0.6s ease-out; }
.number { 
  position: absolute; top: 40px; right: 120px;
  font-size: 200px; font-weight: 900; color: ${color}; opacity: 0.15;
}
.label { 
  font-size: 32px; color: ${color}; font-weight: 800;
  letter-spacing: 4px; margin-bottom: 40px;
  display: flex; align-items: center; gap: 15px;
}
.label::before { 
  content: "${number}"; 
  background: ${color}; color: white;
  width: 50px; height: 50px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: 24px;
}
.evidence { 
  font-size: 48px; line-height: 1.7; color: ${BRAND.text};
  margin-bottom: 50px; font-weight: 500;
}
.source { 
  font-size: 28px; color: ${BRAND.accent}; 
  display: flex; align-items: center; gap: 12px;
  font-weight: 600;
}
.source::before { content: "✓"; color: ${color}; font-size: 32px; font-weight: bold; }
</style></head>
<body>
<div class="overlay"></div>
<div class="number">${number}</div>
${logo}
<div class="content">
  <div class="label">검증 근거</div>
  <div class="evidence text-shadow">${data.evidence}</div>
  <div class="source">${data.source}</div>
</div>
</body></html>`;
  }

  conclusion16x9(data) {
    const bg = this.getBackground('conclusion');
    const logo = this.getLogoHTML(100, 100, 'top-left');
    const verdictColor = data.verdict?.includes('거짓') ? BRAND.warning : BRAND.caution;
    
    return `<!DOCTYPE html>
<html><head><meta charset="UTF-8"><style>
${this.getCommonStyles()}
body {
  width: 1920px; height: 1080px;
  ${bg}
  font-family: 'Noto Sans KR', sans-serif;
  color: ${BRAND.text};
  display: flex; flex-direction: column;
  justify-content: center; align-items: center;
  text-align: center; padding: 100px;
  position: relative;
}
.overlay { position: absolute; inset: 0; background: rgba(15,23,42,0.5); }
.content { z-index: 5; animation: fadeInUp 0.6s ease-out; }
.label { 
  font-size: 36px; color: ${verdictColor}; font-weight: 800;
  letter-spacing: 6px; margin-bottom: 50px;
}
.message { 
  font-size: 64px; font-weight: 800; line-height: 1.4;
  margin-bottom: 60px; max-width: 1400px;
}
.action-box { 
  background: rgba(59,130,246,0.15);
  border: 2px solid rgba(59,130,246,0.5);
  padding: 40px 80px; border-radius: 16px;
  backdrop-filter: blur(10px);
}
.action { font-size: 40px; color: ${BRAND.accent}; font-weight: 700; }
</style></head>
<body>
<div class="overlay"></div>
${logo}
<div class="content">
  <div class="label">📋 판정 결과</div>
  <div class="message text-shadow">${data.message}</div>
  <div class="action-box">
    <div class="action">${data.action}</div>
  </div>
</div>
</body></html>`;
  }

  disclaimer16x9(data) {
    const bg = this.getBackground('disclaimer');
    const logo = this.getLogoHTML(140, 140, 'top-center');
    
    return `<!DOCTYPE html>
<html><head><meta charset="UTF-8"><style>
${this.getCommonStyles()}
body {
  width: 1920px; height: 1080px;
  ${bg}
  font-family: 'Noto Sans KR', sans-serif;
  color: ${BRAND.textMuted};
  display: flex; flex-direction: column;
  justify-content: center; align-items: center;
  text-align: center; position: relative;
}
.overlay { position: absolute; inset: 0; background: rgba(2,6,23,0.8); }
.content { z-index: 5; animation: fadeInUp 0.6s ease-out; }
.logo-section { margin-bottom: 40px; }
.text { font-size: 32px; margin-bottom: 20px; line-height: 1.6; }
.copy { font-size: 24px; color: #64748b; }
.divider {
  width: 100px; height: 2px;
  background: linear-gradient(90deg, transparent, ${BRAND.secondary}, transparent);
  margin: 30px auto;
}
</style></head>
<body>
<div class="overlay"></div>
<div class="content">
  <div class="logo-section">${logo}</div>
  <div class="text">본 영상은 <strong style="color:${BRAND.accent}">${data.agency}</strong> 자동 대응 시스템으로 생성되었습니다.</div>
  <div class="divider"></div>
  <div class="copy">© ${new Date().getFullYear()} All rights reserved.</div>
</div>
</body></html>`;
  }

  // 9:16 TEMPLATES
  title9x16(data) {
    const bg = this.getBackground('title');
    const logo = this.getLogoHTML(200, 200, 'top-center');
    const verdictColor = data.verdict?.includes('거짓') ? BRAND.warning : BRAND.caution;
    
    return `<!DOCTYPE html>
<html><head><meta charset="UTF-8"><style>
${this.getCommonStyles()}
body {
  width: 1080px; height: 1920px;
  ${bg}
  font-family: 'Noto Sans KR', sans-serif;
  color: ${BRAND.text};
  display: flex; flex-direction: column;
  justify-content: center; align-items: center;
  position: relative; padding: 60px 50px;
}
.overlay { position: absolute; inset: 0; background: rgba(15,23,42,0.5); }
.accent-bar { position: absolute; top: 0; left: 0; right: 0; height: 12px; background: linear-gradient(90deg, ${BRAND.primary}, ${BRAND.secondary}); }
.content { z-index: 5; text-align: center; margin-top: 200px; animation: fadeInUp 0.6s ease-out; }
.badge { 
  display: inline-block; background: ${verdictColor}; 
  padding: 20px 50px; border-radius: 50px;
  font-size: 36px; font-weight: 800; letter-spacing: 3px;
  margin-bottom: 60px; box-shadow: 0 10px 40px rgba(239,68,68,0.4);
}
.headline { 
  font-size: 64px; font-weight: 900; line-height: 1.3;
  margin-bottom: 60px; word-break: keep-all;
}
.agency { font-size: 36px; color: ${BRAND.accent}; font-weight: 700; margin-bottom: 30px; }
.confidence { font-size: 44px; color: ${verdictColor}; font-weight: 800; }
</style></head>
<body>
<div class="overlay"></div>
<div class="accent-bar"></div>
${logo}
<div class="content">
  <div class="badge">${data.verdict || 'FACT CHECK'}</div>
  <div class="headline text-shadow">${data.headline}</div>
  <div class="agency">${data.agency}</div>
  <div class="confidence">신뢰도 ${data.confidence}</div>
</div>
</body></html>`;
  }

  claim9x16(data) {
    const bg = this.getBackground('claim');
    const logo = this.getLogoHTML(120, 120, 'top-center');
    
    return `<!DOCTYPE html>
<html><head><meta charset="UTF-8"><style>
${this.getCommonStyles()}
body {
  width: 1080px; height: 1920px;
  ${bg}
  font-family: 'Noto Sans KR', sans-serif;
  color: ${BRAND.text};
  display: flex; flex-direction: column;
  padding: 80px 50px; position: relative;
}
.overlay { position: absolute; inset: 0; background: rgba(15,23,42,0.5); }
.content { z-index: 5; margin-top: 180px; animation: fadeInUp 0.6s ease-out; }
.header { 
  font-size: 40px; color: ${BRAND.warning}; font-weight: 800;
  letter-spacing: 4px; margin-bottom: 60px; text-align: center;
}
.claim-box { 
  background: rgba(239,68,68,0.12); 
  border: 3px solid ${BRAND.warning};
  border-radius: 24px;
  padding: 60px 40px;
}
.claim-text { 
  font-size: 48px; line-height: 1.7; color: #fef2f2;
  font-weight: 500; word-break: keep-all;
}
.footer { 
  margin-top: auto; font-size: 36px; color: ${BRAND.warning};
  text-align: center; font-weight: 600;
}
</style></head>
<body>
<div class="overlay"></div>
${logo}
<div class="content">
  <div class="header">⚠️ 확산 주장</div>
  <div class="claim-box">
    <div class="claim-text">"${data.claim}"</div>
  </div>
  <div class="footer">해당 주장은 사실이 아닙니다</div>
</div>
</body></html>`;
  }

  evidence9x16(data, number, color) {
    const bg = this.getBackground('evidence');
    const logo = this.getLogoHTML(100, 100, 'top-center');
    
    return `<!DOCTYPE html>
<html><head><meta charset="UTF-8"><style>
${this.getCommonStyles()}
body {
  width: 1080px; height: 1920px;
  ${bg}
  font-family: 'Noto Sans KR', sans-serif;
  color: ${BRAND.text};
  display: flex; flex-direction: column;
  padding: 80px 50px; position: relative;
}
.overlay { position: absolute; inset: 0; background: rgba(15,23,42,0.4); }
.content { z-index: 5; margin-top: 160px; animation: fadeInUp 0.6s ease-out; }
.number-badge { 
  width: 80px; height: 80px; background: ${color};
  border-radius: 50%; display: flex; align-items: center; justify-content: center;
  font-size: 36px; font-weight: 900; margin: 0 auto 40px;
  box-shadow: 0 0 30px ${color}80;
}
.label { 
  font-size: 40px; color: ${color}; font-weight: 800;
  text-align: center; margin-bottom: 50px;
}
.evidence { 
  font-size: 44px; line-height: 1.8; color: ${BRAND.text};
  margin-bottom: 60px; font-weight: 500; word-break: keep-all;
}
.source { 
  font-size: 32px; color: ${BRAND.accent}; 
  text-align: center; font-weight: 600;
  padding: 20px 40px;
  background: rgba(59,130,246,0.1);
  border-radius: 12px;
}
</style></head>
<body>
<div class="overlay"></div>
${logo}
<div class="content">
  <div class="number-badge">${number}</div>
  <div class="label">검증 근거 ${number}</div>
  <div class="evidence text-shadow">${data.evidence}</div>
  <div class="source">✓ ${data.source}</div>
</div>
</body></html>`;
  }

  conclusion9x16(data) {
    const bg = this.getBackground('conclusion');
    const logo = this.getLogoHTML(150, 150, 'top-center');
    const verdictColor = data.verdict?.includes('거짓') ? BRAND.warning : BRAND.caution;
    
    return `<!DOCTYPE html>
<html><head><meta charset="UTF-8"><style>
${this.getCommonStyles()}
body {
  width: 1080px; height: 1920px;
  ${bg}
  font-family: 'Noto Sans KR', sans-serif;
  color: ${BRAND.text};
  display: flex; flex-direction: column;
  justify-content: center; align-items: center;
  text-align: center; padding: 60px 50px;
  position: relative;
}
.overlay { position: absolute; inset: 0; background: rgba(15,23,42,0.5); }
.content { z-index: 5; animation: fadeInUp 0.6s ease-out; }
.label { 
  font-size: 40px; color: ${verdictColor}; font-weight: 800;
  letter-spacing: 4px; margin-bottom: 60px;
}
.message { 
  font-size: 52px; font-weight: 800; line-height: 1.5;
  margin-bottom: 80px; word-break: keep-all;
}
.action-box { 
  background: rgba(59,130,246,0.15);
  border: 3px solid rgba(59,130,246,0.5);
  padding: 50px 40px; border-radius: 20px;
}
.action { font-size: 40px; color: ${BRAND.accent}; font-weight: 700; }
</style></head>
<body>
<div class="overlay"></div>
${logo}
<div class="content">
  <div class="label">📋 판정 결과</div>
  <div class="message text-shadow">${data.message}</div>
  <div class="action-box">
    <div class="action">${data.action}</div>
  </div>
</div>
</body></html>`;
  }

  disclaimer9x16(data) {
    const bg = this.getBackground('disclaimer');
    const logo = this.getLogoHTML(200, 200, 'top-center');
    
    return `<!DOCTYPE html>
<html><head><meta charset="UTF-8"><style>
${this.getCommonStyles()}
body {
  width: 1080px; height: 1920px;
  ${bg}
  font-family: 'Noto Sans KR', sans-serif;
  color: ${BRAND.textMuted};
  display: flex; flex-direction: column;
  justify-content: center; align-items: center;
  text-align: center; padding: 60px;
  position: relative;
}
.overlay { position: absolute; inset: 0; background: rgba(2,6,23,0.85); }
.content { z-index: 5; animation: fadeInUp 0.6s ease-out; }
.logo-section { margin-bottom: 60px; }
.text { font-size: 36px; margin-bottom: 30px; line-height: 1.6; word-break: keep-all; }
.copy { font-size: 28px; color: #64748b; }
.divider {
  width: 120px; height: 2px;
  background: linear-gradient(90deg, transparent, ${BRAND.secondary}, transparent);
  margin: 40px auto;
}
</style></head>
<body>
<div class="overlay"></div>
<div class="content">
  <div class="logo-section">${logo}</div>
  <div class="text">본 영상은 <strong style="color:${BRAND.accent}">${data.agency}</strong> 자동 대응 시스템으로 생성되었습니다.</div>
  <div class="divider"></div>
  <div class="copy">© ${new Date().getFullYear()} All rights reserved.</div>
</div>
</body></html>`;
  }

  // Render methods
  getTemplate16x9(sceneType, data) {
    const templates = {
      title: this.title16x9(data),
      claim: this.claim16x9(data),
      evidence1: this.evidence16x9(data, "01", "#3b82f6"),
      evidence2: this.evidence16x9(data, "02", "#8b5cf6"),
      evidence3: this.evidence16x9(data, "03", "#10b981"),
      conclusion: this.conclusion16x9(data),
      disclaimer: this.disclaimer16x9(data)
    };
    return templates[sceneType];
  }

  getTemplate9x16(sceneType, data) {
    const templates = {
      title: this.title9x16(data),
      claim: this.claim9x16(data),
      evidence1: this.evidence9x16(data, "01", "#3b82f6"),
      evidence2: this.evidence9x16(data, "02", "#8b5cf6"),
      evidence3: this.evidence9x16(data, "03", "#10b981"),
      conclusion: this.conclusion9x16(data),
      disclaimer: this.disclaimer9x16(data)
    };
    return templates[sceneType];
  }
}

// ============================================
// VIDEO COMPOSITION
// ============================================

async function renderScene(browser, html, width, height, outputPath) {
  const context = await browser.newContext({ viewport: { width, height } });
  const page = await context.newPage();
  await page.setContent(html, { waitUntil: "networkidle" });
  await page.waitForTimeout(600);
  await page.screenshot({ path: outputPath, type: "png" });
  await context.close();
}

async function composeVideo(scenes, audioFiles, outputPath) {
  const videoInputs = scenes.map(s => ['-loop', '1', '-t', String(s.duration), '-i', s.imagePath]).flat();
  const audioInputs = audioFiles.map(a => ['-i', a.path]).flat();
  
  const videoFilters = [];
  const transitions = [];
  
  for (let i = 0; i < scenes.length; i++) {
    videoFilters.push(`[${i}:v]format=yuv420p,setsar=1[v${i}]`);
  }

  let prev = '[v0]';
  const transDuration = 0.5;
  
  for (let i = 1; i < scenes.length; i++) {
    const offset = scenes.slice(0, i).reduce((sum, s) => sum + s.duration, 0) - (transDuration * i);
    const nextLabel = i === scenes.length - 1 ? '[vout]' : `[vx${i}]`;
    const transType = i % 2 === 0 ? 'fade' : 'slideleft';
    transitions.push(`${prev}[v${i}]xfade=transition=${transType}:duration=${transDuration}:offset=${offset}${nextLabel}`);
    prev = nextLabel;
  }

  const audioFilterParts = [];
  const audioOffset = scenes.length;
  
  for (let i = 0; i < audioFiles.length; i++) {
    const sceneDuration = scenes[i].duration;
    audioFilterParts.push(`[${audioOffset + i}:a]atrim=0:${sceneDuration},asetpts=PTS-STARTPTS[a${i}]`);
  }
  
  const audioSegments = audioFiles.map((_, i) => `[a${i}]`).join('');
  audioFilterParts.push(`${audioSegments}concat=n=${audioFiles.length}:v=0:a=1[aout]`);
  
  const filterComplex = [...videoFilters, ...transitions, ...audioFilterParts].join(';');
  const totalDuration = scenes.reduce((sum, s) => sum + s.duration, 0) - (transDuration * (scenes.length - 1));

  const args = [
    '-y', ...videoInputs, ...audioInputs, '-filter_complex', filterComplex,
    '-map', '[vout]', '-map', '[aout]', '-r', '30', '-crf', '16', '-preset', 'slow',
    '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-ar', '44100',
    '-t', String(totalDuration), outputPath
  ];

  return new Promise((resolve, reject) => {
    const child = spawn('ffmpeg', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', chunk => stderr += String(chunk));
    child.on('close', code => code === 0 ? resolve() : reject(new Error(stderr)));
  });
}

// ============================================
// MAIN PIPELINE
// ============================================

async function generateVideo(jobDir, payload) {
  const results = { landscape: null, portrait: null };
  const engine = new TemplateEngine(jobDir);

  await engine.loadLogo();
  await engine.generateBackgrounds(payload);
  
  console.log("Generating TTS...");
  const audioFiles = await generateAllNarrations(jobDir, payload);
  
  const verdict = payload.analysis?.["3-class"] || "거짓";
  const confidence = payload.analysis?.confidence || 0.95;
  const evidence = (Array.isArray(payload.analysis?.["근거"]) ? payload.analysis["근거"] : [])
    .map(x => String(x || "").trim()).filter(Boolean);
  while (evidence.length < 3) evidence.push("추가 근거 확인 중");
  
  const agency = payload.agency_name || "국가 팩트체크 대응센터";
  const claimText = String(payload.source_texts?.[0] || "").slice(0, 180);
  
  const scriptData = {
    title: { 
      headline: payload.title || "긴급 사실확인 브리핑", 
      agency, 
      verdict: `분류: ${verdict}`, 
      confidence: `${(confidence * 100).toFixed(0)}%` 
    },
    claim: { claim: claimText },
    evidence1: { evidence: evidence[0].slice(0, 140), source: "교차검증 완료" },
    evidence2: { evidence: evidence[1].slice(0, 140), source: "공식 문서 대조" },
    evidence3: { evidence: evidence[2].slice(0, 140), source: "기술적 분석" },
    conclusion: { 
      verdict, 
      message: verdict === "왜곡" 
        ? "해당 내용은 사실과 다른 부분이 포함되어 있습니다." 
        : "해당 주장은 사실이 아닙니다.", 
      action: "공식 채널 발표를 우선 확인하세요." 
    },
    disclaimer: { agency }
  };

  const timeline = [
    { type: 'title', data: scriptData.title },
    { type: 'claim', data: scriptData.claim },
    { type: 'evidence1', data: scriptData.evidence1 },
    { type: 'evidence2', data: scriptData.evidence2 },
    { type: 'evidence3', data: scriptData.evidence3 },
    { type: 'conclusion', data: scriptData.conclusion },
    { type: 'disclaimer', data: scriptData.disclaimer }
  ];

  for (let i = 0; i < timeline.length; i++) {
    const audioFile = audioFiles.find(a => a.sceneType === timeline[i].type);
    timeline[i].duration = audioFile ? 
      Math.max(3, (await getAudioDuration(audioFile.path)) + 0.5) : 4;
  }

  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_PATH || 
    "C:/Program Files/Google/Chrome/Application/chrome.exe";
  const browser = await chromium.launch({ executablePath, headless: true });

  try {
    // 16:9
    console.log("\nRendering 16:9...");
    const scenes16x9 = [];
    for (const scene of timeline) {
      const html = engine.getTemplate16x9(scene.type, scene.data);
      const path_ = `${jobDir}/frame_16x9_${scene.type}.png`;
      await renderScene(browser, html, 1920, 1080, path_);
      scenes16x9.push({ imagePath: path_, duration: scene.duration });
    }
    results.landscape = `${jobDir}/counter_response_16x9.mp4`;
    await composeVideo(scenes16x9, audioFiles, results.landscape);
    console.log("  ✓ 16:9 done");

    // 9:16
    console.log("\nRendering 9:16...");
    const scenes9x16 = [];
    for (const scene of timeline) {
      const html = engine.getTemplate9x16(scene.type, scene.data);
      const path_ = `${jobDir}/frame_9x16_${scene.type}.png`;
      await renderScene(browser, html, 1080, 1920, path_);
      scenes9x16.push({ imagePath: path_, duration: scene.duration });
    }
    results.portrait = `${jobDir}/counter_response_9x16.mp4`;
    await composeVideo(scenes9x16, audioFiles, results.portrait);
    console.log("  ✓ 9:16 done");

  } finally {
    await browser.close();
  }

  // Copy default
  await fs.copyFile(results.landscape, `${jobDir}/counter_response.mp4`);

  const report = {
    generated_at: new Date().toISOString(),
    dual_layout: true,
    has_audio: true,
    has_logo: !!engine.logoBase64,
    brand_applied: true,
    timeline: timeline.map(t => ({ type: t.type, duration: t.duration })),
    outputs: results
  };
  
  await fs.writeFile(`${jobDir}/generation_log.json`, JSON.stringify(report, null, 2));
  
  return { ...results, defaultOutput: `${jobDir}/counter_response.mp4` };
}

module.exports = { generateVideo };
