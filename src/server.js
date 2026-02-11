require("dotenv").config();

const express = require("express");
const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

const { validateRequest, transformToLegacyFormat } = require("./validate");
const { generateVideo } = require("./pipeline");

const app = express();
app.use(express.json({ limit: "2mb" }));

const PORT = Number(process.env.PORT || 8000);
const JOB_ROOT = path.resolve("data", "jobs");

const jobs = new Map();

function nowIso() {
  return new Date().toISOString();
}

function toMultiStatusResponse(job) {
  const base = {
    job_id: job.job_id,
    status: job.status,
    message: job.message,
    created_at: job.created_at,
    updated_at: job.updated_at
  };

  // Videos available for download
  const videos = {};
  if (job.outputs?.template_16x9?.path) {
    videos.template_16x9 = `/api/v1/counter-video/jobs/${job.job_id}/video/template_16x9`;
  }
  if (job.outputs?.template_9x16?.path) {
    videos.template_9x16 = `/api/v1/counter-video/jobs/${job.job_id}/video/template_9x16`;
  }
  base.videos = videos;

  // Generation log
  base.log_path = job.output_log_path ? `/api/v1/counter-video/jobs/${job.job_id}/log` : null;

  return base;
}

function toStatusResponse(job) {
  // Legacy function for backward compatibility
  return {
    job_id: job.job_id,
    status: job.status,
    message: job.message,
    created_at: job.created_at,
    updated_at: job.updated_at,
    video_download_url: job.output_video_path ? `/api/v1/counter-video/jobs/${job.job_id}/artifact` : null,
    log_path: job.output_log_path || null,
  };
}

async function processJob(jobId) {
  const job = jobs.get(jobId);
  if (!job) return;

  job.status = "running";
  job.updated_at = nowIso();
  job.message = "영상 생성 파이프라인 실행 중";

  try {
    const classLabel = job.request.analysis["3-class"];
    if (classLabel === "정상") {
      job.status = "completed_noop";
      job.updated_at = nowIso();
      job.message = "정상 판별 건은 대응영상 생성 없이 종료됩니다.";
      return;
    }

    const jobDir = path.join(JOB_ROOT, jobId);
    await fs.mkdir(jobDir, { recursive: true });

    // Template videos (16:9 + 9:16)
    console.log(`\n=== Job ${jobId} Started ===`);
    const templateOutputs = await generateVideo(jobDir, job.request);

    job.status = "completed";
    job.message = "영상 생성 완료";
    job.outputs = {
      template_16x9: { path: templateOutputs.landscape, method: "template" },
      template_9x16: { path: templateOutputs.portrait, method: "template" }
    };
    job.output_video_path = templateOutputs.defaultOutput;
    job.output_log_path = templateOutputs.logPath;
    job.updated_at = nowIso();

  } catch (error) {
    job.status = "failed";
    job.updated_at = nowIso();
    job.message = `영상 생성 실패: ${error.message}`;
  }
}

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "Counter-Response Video API" });
});

app.post("/api/v1/counter-video/jobs", async (req, res) => {
  const result = validateRequest(req.body);
  if (!result.ok) {
    return res.status(400).json({ message: "Invalid request", errors: result.errors });
  }

  // Transform new classifier format to legacy format
  const legacyBody = transformToLegacyFormat(req.body);

  const jobId = `job_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
  const job = {
    job_id: jobId,
    status: "queued",
    message: "작업이 큐에 등록되었습니다.",
    created_at: nowIso(),
    updated_at: nowIso(),
    request: legacyBody,
    output_video_path: null,
    output_log_path: null,
  };
  jobs.set(jobId, job);

  setImmediate(() => {
    processJob(jobId);
  });

  return res.status(202).json({
    job_id: jobId,
    status: "queued",
    detail: "작업이 접수되었습니다.",
  });
});

app.get("/api/v1/counter-video/jobs/:jobId", (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job) {
    return res.status(404).json({ message: "Job not found" });
  }
  return res.json(toMultiStatusResponse(job));
});

app.get("/api/v1/counter-video/jobs/:jobId/video/:type", (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job) {
    return res.status(404).json({ message: "Job not found" });
  }

  const type = req.params.type; // "template_16x9", "template_9x16"
  const videoPath = job.outputs?.[type]?.path;

  if (!videoPath) {
    return res.status(404).json({
      message: `Video type '${type}' not available for this job`,
      available_types: Object.keys(job.outputs || {}).filter(k => job.outputs[k]?.path)
    });
  }

  const ext = path.extname(videoPath).toLowerCase();
  const contentType = ext === ".mp4" ? "video/mp4" : "application/octet-stream";

  res.setHeader("Content-Type", contentType);
  res.setHeader("Content-Disposition", `attachment; filename="${path.basename(videoPath)}"`);
  return res.download(videoPath);
});

app.get("/api/v1/counter-video/jobs/:jobId/artifact", (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job) {
    return res.status(404).json({ message: "Job not found" });
  }
  const videoPath = job.output_video_path ||
                    job.outputs?.template_16x9?.path ||
                    job.outputs?.template_9x16?.path;

  if (!videoPath) {
    return res.status(409).json({ message: "No video generated yet" });
  }
  return res.download(videoPath);
});

app.listen(PORT, async () => {
  await fs.mkdir(JOB_ROOT, { recursive: true });
  console.log(`Counter-Response Video API listening on http://localhost:${PORT}`);
});
