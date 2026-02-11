const CLASS_ALIAS = {
  정상: "정상",
  왜곡: "왜곡",
  거짓: "거짓",
  normal: "정상",
  distorted: "왜곡",
  false: "거짓",
  real: "정상",
  fake: "거짓",
  uncertain: "왜곡",
};

function normalizeClassLabel(value) {
  const key = String(value || "").trim().toLowerCase();
  return CLASS_ALIAS[key] || CLASS_ALIAS[String(value || "").trim()] || null;
}

function validateRequest(body) {
  const errors = [];

  if (!body || typeof body !== "object") {
    return { ok: false, errors: ["JSON body is required"] };
  }

  // Support both old and new formats
  const isOldFormat = body.input_type && body.source_texts && body.analysis;
  const isClassifierFormat = body.classifier && (body.result || body.claimSummary);

  if (!isOldFormat && !isClassifierFormat) {
    errors.push("Invalid format: requires either (input_type, source_texts, analysis) or (classifier, result/claimSummary)");
  }

  if (isOldFormat) {
    // Old format validation
    if (!["text", "stt"].includes(String(body.input_type || "").toLowerCase())) {
      errors.push("input_type must be 'text' or 'stt'");
    }

    if (!Array.isArray(body.source_texts) || body.source_texts.length === 0) {
      errors.push("source_texts must be a non-empty array");
    }

    const analysis = body.analysis;
    if (!analysis || typeof analysis !== "object") {
      errors.push("analysis is required");
    } else {
      const normalizedClass = normalizeClassLabel(analysis["3-class"]);
      if (!normalizedClass) {
        errors.push("analysis['3-class'] must be one of 정상|왜곡|거짓 (or normal|distorted|false)");
      } else {
        analysis["3-class"] = normalizedClass;
      }
      if (typeof analysis.confidence !== "number" || analysis.confidence < 0 || analysis.confidence > 1) {
        errors.push("analysis.confidence must be a number between 0 and 1");
      }
      if (!Array.isArray(analysis["근거"]) && !Array.isArray(analysis.evidence)) {
        errors.push("analysis['근거'] (or analysis.evidence) must be an array");
      } else if (!Array.isArray(analysis["근거"]) && Array.isArray(analysis.evidence)) {
        analysis["근거"] = analysis.evidence;
      }
    }
  } else if (isClassifierFormat) {
    // New format validation
    const classifier = body.classifier;
    if (!classifier || typeof classifier !== "object") {
      errors.push("classifier is required");
    } else {
      const normalizedClass = normalizeClassLabel(classifier["3-class"] || body.result);
      if (!normalizedClass) {
        errors.push("classifier['3-class'] or result must be one of 정상|왜곡|거짓 (or normal|distorted|false|real|fake|uncertain)");
      } else {
        classifier["3-class"] = normalizedClass;
      }
      if (typeof classifier.confidence !== "number" || classifier.confidence < 0 || classifier.confidence > 1) {
        errors.push("classifier.confidence must be a number between 0 and 1");
      }
      if (!Array.isArray(classifier["근거"]) && !Array.isArray(classifier.evidence)) {
        errors.push("classifier['근거'] (or classifier.evidence) must be an array");
      } else if (!Array.isArray(classifier["근거"]) && Array.isArray(classifier.evidence)) {
        classifier["근거"] = classifier.evidence;
      }
    }

    // Optional: claimSummary for title/source_texts
    if (!body.claimSummary && !body.metadata?.title && !body.source_texts) {
      errors.push("claimSummary or metadata.title or source_texts is required");
    }
  }

  return { ok: errors.length === 0, errors };
}

/**
 * Transform new classifier format to legacy format
 * New format: { result, classifier, claimSummary, metadata, ... }
 * Legacy format: { input_type, title, agency_name, source_texts, analysis, ... }
 */
function transformToLegacyFormat(body) {
  // Check if already in legacy format
  if (body.input_type && body.source_texts && body.analysis) {
    return body;
  }

  // Transform new classifier format to legacy format
  const classifier = body.classifier || {};
  const metadata = body.metadata || {};

  // Build analysis object
  const analysis = {
    "3-class": normalizeClassLabel(classifier["3-class"]) || normalizeClassLabel(body.result) || "거짓",
    confidence: classifier.confidence || body.confidence || 0.95,
    "근거": Array.isArray(classifier["근거"]) ? classifier["근거"]
              : Array.isArray(classifier.evidence) ? classifier.evidence
              : [...(body.indicators || []), ...(body.keyPoints || [])]
  };

  // Ensure at least 3 evidence items
  while (analysis["근거"].length < 3) {
    analysis["근거"].push("추가 검증 필요");
  }
  analysis["근거"] = analysis["근거"].slice(0, 3);

  // Build source_texts (for claim display)
  const sourceTexts = [
    body.claimSummary || body.analysis || metadata.body || ""
  ];

  // Build title
  const title = metadata.title || body.claimSummary || "긴급 팩트체크 대응";

  // Build agency_name
  const agencyName = metadata.press || body.publisher || "국가 팩트체크 대응센터";

  // Build legacy format
  const legacyBody = {
    input_type: body.input_type || "text",
    title: title,
    agency_name: agencyName,
    source_texts: sourceTexts,
    analysis: analysis,
    // Preserve original fields
    _original: body
  };

  return legacyBody;
}

module.exports = {
  normalizeClassLabel,
  validateRequest,
  transformToLegacyFormat,
};
