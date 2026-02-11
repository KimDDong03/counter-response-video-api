// ElevenLabs TTS Integration Module
// High-quality voice synthesis for video narration

const fs = require("node:fs/promises");
const path = require("node:path");

const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY;
const DEFAULT_VOICE_ID = "Xb7hH8MSUJpSbSDYk0k2"; // Adam - professional Korean male voice
const API_BASE = "https://api.elevenlabs.io/v1";

/**
 * Generate narration scripts for each scene
 * Policy-safe, clear, professional tone
 */
function generateNarrationScripts(payload) {
  const verdict = payload.analysis?.["3-class"] || "거짓";
  const confidence = payload.analysis?.confidence || 0.95;
  const evidence = normalizeEvidence(payload.analysis?.["근거"]);
  const agency = payload.agency_name || "국가 팩트체크 대응센터";
  const claim = truncate(payload.source_texts?.[0] || "", 100);

  return {
    title: `${agency}에서 긴급 사실확인 브리핑을 전달드립니다. 현재 온라인에서 확산 중인 허위정보에 대한 검증 결과입니다.`,
    
    claim: `검증 대상 주장입니다. ${claim}`,
    
    evidence1: `첫 번째 근거입니다. ${truncate(evidence[0], 80)}`,
    
    evidence2: `두 번째 근거입니다. ${truncate(evidence[1], 80)}`,
    
    evidence3: `세 번째 근거입니다. ${truncate(evidence[2], 80)}`,
    
    conclusion: verdict === "왜곡" 
      ? `결론입니다. 해당 내용은 사실과 다른 부분이 포함된 왜곡 정보입니다. 공식 채널 발표를 우선 확인하시기 바랍니다.`
      : `결론입니다. 해당 주장은 사실이 아닌 거짓 정보로 확인되었습니다. 출처 없는 정보는 공유하지 마세요.`,
    
    disclaimer: `본 영상은 ${agency}의 자동 대응 시스템으로 생성되었습니다.`
  };
}

/**
 * Generate audio for a single narration text using ElevenLabs API
 */
async function generateSpeech(text, outputPath, options = {}) {
  if (!ELEVENLABS_API_KEY) {
    throw new Error("ELEVENLABS_API_KEY environment variable is required");
  }

  const voiceId = options.voiceId || DEFAULT_VOICE_ID;
  const modelId = options.modelId || "eleven_multilingual_v2";
  
  const url = `${API_BASE}/text-to-speech/${voiceId}`;
  
  const requestBody = {
    text: text,
    model_id: modelId,
    voice_settings: {
      stability: 0.5,
      similarity_boost: 0.75,
      style: 0.3,
      use_speaker_boost: true
    }
  };

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Accept": "audio/mpeg",
      "Content-Type": "application/json",
      "xi-api-key": ELEVENLABS_API_KEY
    },
    body: JSON.stringify(requestBody)
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`ElevenLabs API error ${response.status}: ${errorText}`);
  }

  const audioBuffer = Buffer.from(await response.arrayBuffer());
  await fs.writeFile(outputPath, audioBuffer);
  
  return outputPath;
}

/**
 * Generate all scene narrations and return audio file paths
 */
async function generateAllNarrations(jobDir, payload) {
  const scripts = generateNarrationScripts(payload);
  const audioFiles = [];
  const sceneOrder = ['title', 'claim', 'evidence1', 'evidence2', 'evidence3', 'conclusion', 'disclaimer'];
  
  console.log("Generating TTS narrations with ElevenLabs...");
  
  for (const sceneType of sceneOrder) {
    const text = scripts[sceneType];
    const outputPath = path.join(jobDir, `audio_${sceneType}.mp3`);
    
    try {
      await generateSpeech(text, outputPath);
      audioFiles.push({
        sceneType,
        path: outputPath,
        text
      });
      console.log(`  ✓ Generated: ${sceneType}`);
    } catch (error) {
      console.error(`  ✗ Failed: ${sceneType} - ${error.message}`);
      throw error;
    }
  }
  
  return audioFiles;
}

/**
 * Get audio duration using ffprobe
 */
async function getAudioDuration(audioPath) {
  return new Promise((resolve, reject) => {
    const { spawn } = require("node:child_process");
    const ffprobe = spawn("ffprobe", [
      "-v", "error",
      "-show_entries", "format=duration",
      "-of", "default=noprint_wrappers=1:nokey=1",
      audioPath
    ], { stdio: ["ignore", "pipe", "pipe"] });
    
    let output = "";
    ffprobe.stdout.on("data", data => output += data);
    ffprobe.on("close", code => {
      if (code === 0) {
        resolve(parseFloat(output.trim()));
      } else {
        reject(new Error("ffprobe failed"));
      }
    });
  });
}

/**
 * Normalize evidence array
 */
function normalizeEvidence(evidence) {
  const cleaned = (Array.isArray(evidence) ? evidence : [])
    .map(item => String(item || "").trim())
    .filter(Boolean);
  while (cleaned.length < 3) cleaned.push("추가 근거 확인 중");
  return cleaned.slice(0, 3);
}

/**
 * Truncate text
 */
function truncate(text, max) {
  const cleaned = String(text || "").replace(/\s+/g, " ").trim();
  return cleaned.length > max ? cleaned.slice(0, max - 1) + "..." : cleaned;
}

module.exports = {
  generateNarrationScripts,
  generateSpeech,
  generateAllNarrations,
  getAudioDuration
};
