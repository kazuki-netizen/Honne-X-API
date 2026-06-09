const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { PostHog } = require("posthog-node");
const { requestAuthorized, schedulerAuthorized } = require("./lib/auth");
const { allSlots, currentSlotDecision, selectedSlotsForDate } = require("./lib/schedule");

const posthog = new PostHog(
  process.env.POSTHOG_API_KEY || "",
  {
    host: process.env.POSTHOG_HOST || "https://us.i.posthog.com",
    flushAt: 1,
    flushInterval: 0,
    enableExceptionAutocapture: true,
  }
);

const TOTAL_DAILY_PICKS = parsePositiveInteger(process.env.MAX_DAILY_PICKUPS || process.env.TOTAL_DAILY_PICKS, 10);
const HIGH_FOLLOWER_THRESHOLD = parsePositiveInteger(process.env.HIGH_FOLLOWER_THRESHOLD, 30000);
const SIGNALS_PER_PICKUP = parsePositiveInteger(process.env.SIGNALS_PER_PICKUP, 1);
const MAX_SEARCH_CALLS_PER_PICKUP = parsePositiveInteger(process.env.MAX_SEARCH_CALLS_PER_PICKUP, 3);
const XAI_SEARCH_MAX_TURNS = parsePositiveInteger(process.env.XAI_SEARCH_MAX_TURNS, 1);
const XAI_X_SEARCH_LOOKBACK_DAYS = parsePositiveInteger(process.env.XAI_X_SEARCH_LOOKBACK_DAYS, 14);
const AUTHOR_CONTEXT_RECENT_POSTS = parsePositiveInteger(process.env.AUTHOR_CONTEXT_RECENT_POSTS, 20);
const AUTHOR_CONTEXT_FETCH_POSTS = parsePositiveInteger(process.env.AUTHOR_CONTEXT_FETCH_POSTS, 100);
const AUTHOR_CONTEXT_NEARBY_RADIUS = parsePositiveInteger(process.env.AUTHOR_CONTEXT_NEARBY_RADIUS, 10);
const MAX_CATCH_UP_PICKUPS_PER_RUN = parsePositiveInteger(process.env.MAX_CATCH_UP_PICKUPS_PER_RUN, 3);
const SCHEDULE_LOOKAHEAD_MINUTES = parseNonNegativeInteger(process.env.SCHEDULE_LOOKAHEAD_MINUTES, 0);
const DEFAULT_XAI_SEARCH_MODEL = "grok-4-1-fast-non-reasoning";
const XAI_TEXT_INPUT_USD_PER_MILLION = parseNonNegativeNumber(process.env.XAI_TEXT_INPUT_USD_PER_MILLION, 0.20);
const XAI_TEXT_OUTPUT_USD_PER_MILLION = parseNonNegativeNumber(process.env.XAI_TEXT_OUTPUT_USD_PER_MILLION, 0.50);
const XAI_IMAGE_USD_PER_IMAGE = parseNonNegativeNumber(process.env.XAI_IMAGE_USD_PER_IMAGE, 0.01);
const SCHEDULED_PICKUPS_PAUSED = process.env.SCHEDULED_PICKUPS_PAUSED === "true";
const SCHEDULED_PICKUPS_START_DATE = process.env.SCHEDULED_PICKUPS_START_DATE || "2026-06-02";
const RUNTIME_CONFIG_PATH = path.join(__dirname, "..", "config", "pick-signal-config.json");
const IMAGE_PROMPT_PLACEHOLDERS = [
  "original_post",
  "surface_words",
  "honne",
  "human_translation",
  "motion",
  "category",
  "author",
  "reply_text"
];
const PROMPT_PLACEHOLDERS = {
  search: [
    "language_settings",
    "policy",
    "runtime_filters",
    "high_follower_search",
    "high_follower_threshold",
    "audience",
    "excluded_urls",
    "fallback_queries"
  ],
  highFollowerSearch: [
    "high_follower_threshold",
    "audience",
    "runtime_filters"
  ],
  selection: [
    "verified_candidates",
    "selection_contract",
    "language_settings",
    "display_language",
    "candidate_count"
  ],
  selectionContract: [
    "verified_candidates",
    "language_settings",
    "display_language",
    "candidate_count"
  ],
  authorAnalysis: [
    "selected_post_context",
    "public_author_context",
    "author",
    "original_post",
    "surface_words",
    "honne",
    "human_translation",
    "motion",
    "category"
  ],
  reply: [
    "selected_post_context",
    "author_analysis",
    "author_analysis_source",
    "current_reply_text",
    "author",
    "original_post",
    "surface_words",
    "honne",
    "human_translation",
    "motion",
    "category"
  ],
  image: IMAGE_PROMPT_PLACEHOLDERS
};

function loadRuntimeConfig() {
  try {
    if (!fs.existsSync(RUNTIME_CONFIG_PATH)) return {};
    return JSON.parse(fs.readFileSync(RUNTIME_CONFIG_PATH, "utf8"));
  } catch {
    return {};
  }
}

const RUNTIME_CONFIG = loadRuntimeConfig();

function runtimePrompt(key, fallback) {
  const value = RUNTIME_CONFIG.prompts?.[key];
  return typeof value === "string" && value.trim() ? value.trim() : fallback.trim();
}

function promptValue(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  return JSON.stringify(value, null, 2);
}

function renderPromptTemplate(text, values = {}) {
  return String(text || "").replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key) => {
    if (!Object.prototype.hasOwnProperty.call(values, key)) return match;
    return promptValue(values[key]);
  });
}

function dashboardPrompt(key) {
  const prompt = runtimePrompt(key, "");
  if (!prompt) throw new Error(`Dashboard ${key} prompt is empty.`);
  return prompt;
}

function previewText(value, length = 180) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, length);
}

function runtimeConfigStatus() {
  const serialized = JSON.stringify(RUNTIME_CONFIG || {});
  const promptKeys = [
    "search",
    "highFollowerSearch",
    "selection",
    "selectionContract",
    "authorAnalysis",
    "reply",
    "artwork",
    "imageGuard"
  ];
  const prompts = Object.fromEntries(promptKeys.map((key) => [
    key,
    previewText(RUNTIME_CONFIG.prompts?.[key], 260)
  ]));
  return {
    path: RUNTIME_CONFIG_PATH,
    hash: makeHash(serialized, 16),
    prompts,
    museum_definition: RUNTIME_CONFIG.museumDefinition || {},
    language_settings: runtimeLanguageSettings(),
    image_generation_process: {
      source: "config/pick-signal-config.json",
      editable_from_dashboard: true,
      prompt_order: ["prompts.artwork", "prompts.imageGuard"],
      editable_keys: [
        "prompts.artwork",
        "prompts.imageGuard"
      ],
      supported_placeholders: IMAGE_PROMPT_PLACEHOLDERS.map((key) => `{{${key}}}`),
      placeholder_source: "selected candidate fields",
      placeholder_scope: "placeholders are replaced only inside the two dashboard image prompt fields"
    },
    prompt_control: {
      search: PROMPT_PLACEHOLDERS.search.map((key) => `{{${key}}}`),
      high_follower_search: PROMPT_PLACEHOLDERS.highFollowerSearch.map((key) => `{{${key}}}`),
      selection: PROMPT_PLACEHOLDERS.selection.map((key) => `{{${key}}}`),
      selection_contract: PROMPT_PLACEHOLDERS.selectionContract.map((key) => `{{${key}}}`),
      author_analysis: PROMPT_PLACEHOLDERS.authorAnalysis.map((key) => `{{${key}}}`),
      reply: PROMPT_PLACEHOLDERS.reply.map((key) => `{{${key}}}`),
      image: PROMPT_PLACEHOLDERS.image.map((key) => `{{${key}}}`)
    }
  };
}

const SUPPORTED_OUTPUT_LANGUAGES = {
  ja: "Japanese",
  zh: "Chinese",
  ko: "Korean",
  de: "German",
  es: "Spanish",
  en: "English",
  th: "Thai",
  ceb: "Bisaya",
  hi: "Hindi",
  ru: "Russian",
  it: "Italian",
  fr: "French",
  pt: "Portuguese"
};

function normalizeRuntimeLanguage(value) {
  const raw = String(value || "").toLowerCase().replace("_", "-").trim();
  if (!raw) return "";
  if (raw.startsWith("zh") || raw === "cn") return "zh";
  if (raw === "kr") return "ko";
  if (raw === "ph" || raw === "vis" || raw === "bisaya") return "ceb";
  const code = raw.startsWith("ceb") ? "ceb" : raw.slice(0, 2);
  return SUPPORTED_OUTPUT_LANGUAGES[code] ? code : "";
}

function runtimeLanguageSettings(languageOverride = "") {
  const settings = RUNTIME_CONFIG.languageSettings || {};
  const overrideCode = normalizeRuntimeLanguage(languageOverride);
  const overrideLanguage = overrideCode ? SUPPORTED_OUTPUT_LANGUAGES[overrideCode] : "";
  const fallbackQueries = settings.fallback_queries && typeof settings.fallback_queries === "object" && !Array.isArray(settings.fallback_queries)
    ? settings.fallback_queries
    : {};
  return {
    source_language: typeof settings.source_language === "string" && settings.source_language.trim() ? settings.source_language.trim() : "Japanese",
    x_search_lang: typeof settings.x_search_lang === "string" ? settings.x_search_lang.trim() : "ja",
    output_language: overrideLanguage || (typeof settings.output_language === "string" && settings.output_language.trim()
      ? settings.output_language.trim()
      : (process.env.DISPLAY_LANGUAGE || "Japanese")),
    selection_language_rule: overrideLanguage
      ? `Keep original_post exactly in its original source language. Write generated interpretation fields, reply_text, and hashtags in ${overrideLanguage}.`
      : (typeof settings.selection_language_rule === "string" && settings.selection_language_rule.trim()
      ? settings.selection_language_rule.trim()
      : "Select Japanese quiet monologue posts. Keep original_post exactly as found."),
    supported_languages: settings.supported_languages && typeof settings.supported_languages === "object"
      ? settings.supported_languages
      : SUPPORTED_OUTPUT_LANGUAGES,
    fallback_queries: {
      default: Array.isArray(fallbackQueries.default) && fallbackQueries.default.length
        ? fallbackQueries.default.filter((item) => typeof item === "string" && item.trim())
        : [
          "(雨 OR 朝 OR 夜 OR 電車 OR 音 OR 光 OR 眠い OR 帰り道)",
          "(寒い OR 暑い OR 窓 OR 部屋 OR 散歩 OR 夕方 OR 生活)"
        ],
      business_it: Array.isArray(fallbackQueries.business_it) && fallbackQueries.business_it.length
        ? fallbackQueries.business_it.filter((item) => typeof item === "string" && item.trim())
        : [
          "(仕事 OR 開発 OR AI OR プロダクト OR 経営 OR エンジニア)",
          "(スタートアップ OR 技術 OR 研究 OR デザイン OR 投資)"
        ]
    }
  };
}

function runtimePolicyText() {
  const policy = RUNTIME_CONFIG.policy || {};
  return [
    policy.positive ? `採用したい投稿:\n${policy.positive}` : "",
    policy.negative ? `除外する投稿:\n${policy.negative}` : "",
    policy.notes ? `探索メモ:\n${policy.notes}` : ""
  ].filter(Boolean).join("\n\n");
}

function parsePositiveInteger(value, fallback) {
  const parsed = Number.parseInt(value || "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function parseNonNegativeInteger(value, fallback) {
  const parsed = Number.parseInt(value || "", 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function parseNonNegativeNumber(value, fallback) {
  const parsed = Number.parseFloat(value || "");
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function json(res, status, payload) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload, null, 2));
}

function createCostMetrics() {
  return {
    trace_id: crypto.randomUUID(),
    started_at: Date.now(),
    calls: [],
    by_kind: {},
    totals: {
      xai_search_calls: 0,
      xai_selection_calls: 0,
      xai_image_calls: 0,
      prompt_chars: 0,
      response_chars: 0,
      verified_candidate_urls: 0,
      input_tokens: 0,
      output_tokens: 0,
      total_tokens: 0,
      usage_available_calls: 0,
      estimated_text_usd: 0,
      estimated_image_usd: 0,
      estimated_usd: 0
    }
  };
}

function usageNumber(usage, keys) {
  for (const key of keys) {
    const value = usage?.[key];
    if (Number.isFinite(value)) return value;
  }
  return 0;
}

function callTokenUsage(call) {
  if (!call.usage) return { inputTokens: 0, outputTokens: 0, totalTokens: 0 };
  const inputTokens = usageNumber(call.usage, ["input_tokens", "prompt_tokens"]);
  const outputTokens = usageNumber(call.usage, ["output_tokens", "completion_tokens"]);
  const totalTokens = usageNumber(call.usage, ["total_tokens"]) || inputTokens + outputTokens;
  return { inputTokens, outputTokens, totalTokens };
}

function estimateCallCost(call) {
  if (call.provider !== "xai") return { textUsd: 0, imageUsd: 0, totalUsd: 0 };
  const { inputTokens, outputTokens } = callTokenUsage(call);
  const inputUsd = (inputTokens * XAI_TEXT_INPUT_USD_PER_MILLION) / 1000000;
  const outputUsd = (outputTokens * XAI_TEXT_OUTPUT_USD_PER_MILLION) / 1000000;
  const textUsd = inputUsd + outputUsd;
  const imageUsd = call.kind === "image" ? (call.image_count || 0) * XAI_IMAGE_USD_PER_IMAGE : 0;
  return { inputUsd, outputUsd, textUsd, imageUsd, totalUsd: textUsd + imageUsd };
}

function roundUsd(value) {
  return Math.round(value * 1000000) / 1000000;
}

function aiMessages(content) {
  return [{ role: "user", content }];
}

function aiOutputChoices(content) {
  return [{ message: { role: "assistant", content: String(content || "") } }];
}

function aiGenerationName(kind) {
  if (kind === "search") return "Find candidate X posts";
  if (kind === "selection") return "Select signal and write response";
  if (kind === "image") return "Generate signal artwork";
  return "AI generation";
}

function recordMetric(metrics, call) {
  if (!metrics) return;
  const usage = callTokenUsage(call);
  const estimatedCost = estimateCallCost(call);
  call.generation_id ||= crypto.randomUUID();
  call.estimated_input_cost_usd = roundUsd(estimatedCost.inputUsd || 0);
  call.estimated_output_cost_usd = roundUsd((estimatedCost.outputUsd || 0) + (estimatedCost.imageUsd || 0));
  call.estimated_cost_usd = roundUsd(estimatedCost.totalUsd);
  metrics.calls.push(call);
  if (call.provider === "xai" && call.kind === "search") metrics.totals.xai_search_calls += 1;
  if (call.provider === "xai" && call.kind === "selection") metrics.totals.xai_selection_calls += 1;
  if (call.provider === "xai" && call.kind === "image") metrics.totals.xai_image_calls += 1;
  metrics.totals.prompt_chars += call.prompt_chars || 0;
  metrics.totals.response_chars += call.response_chars || 0;
  metrics.totals.verified_candidate_urls += call.verified_candidate_urls || 0;
  if (call.usage) {
    metrics.totals.input_tokens += usage.inputTokens;
    metrics.totals.output_tokens += usage.outputTokens;
    metrics.totals.total_tokens += usage.totalTokens;
    metrics.totals.usage_available_calls += 1;
  }
  metrics.totals.estimated_text_usd += estimatedCost.textUsd;
  metrics.totals.estimated_image_usd += estimatedCost.imageUsd;
  metrics.totals.estimated_usd += estimatedCost.totalUsd;
  const kind = call.kind || "unknown";
  metrics.by_kind[kind] ||= {
    calls: 0,
    input_tokens: 0,
    output_tokens: 0,
    total_tokens: 0,
    prompt_chars: 0,
    response_chars: 0,
    image_count: 0,
    estimated_usd: 0
  };
  metrics.by_kind[kind].calls += 1;
  metrics.by_kind[kind].input_tokens += usage.inputTokens;
  metrics.by_kind[kind].output_tokens += usage.outputTokens;
  metrics.by_kind[kind].total_tokens += usage.totalTokens;
  metrics.by_kind[kind].prompt_chars += call.prompt_chars || 0;
  metrics.by_kind[kind].response_chars += call.response_chars || 0;
  metrics.by_kind[kind].image_count += call.image_count || 0;
  metrics.by_kind[kind].estimated_usd += estimatedCost.totalUsd;
  metrics.totals.estimated_text_usd = roundUsd(metrics.totals.estimated_text_usd);
  metrics.totals.estimated_image_usd = roundUsd(metrics.totals.estimated_image_usd);
  metrics.totals.estimated_usd = roundUsd(metrics.totals.estimated_usd);
  metrics.by_kind[kind].estimated_usd = roundUsd(metrics.by_kind[kind].estimated_usd);
}

function captureAiUsage(status, decision, metrics, extra = {}) {
  if (!metrics) return;
  posthog.capture({
    distinctId: "honne-system",
    event: "$ai_trace",
    properties: {
      "$ai_trace_id": metrics.trace_id,
      "$ai_trace_name": "Honne signal pickup",
      "$ai_session_id": decision.date,
      "$ai_input_state": {
        slot: decision.slot,
        date: decision.date,
        forced: Boolean(decision.forced),
        high_follower: Boolean(decision.high_follower),
        audience: decision.audience || "",
        language: decision.language || ""
      },
      "$ai_output_state": {
        status,
        ...extra
      },
      "$ai_latency": (Date.now() - metrics.started_at) / 1000,
      "$ai_is_error": status !== "success",
      "$ai_total_cost_usd": metrics.totals.estimated_usd || 0,
      status,
      slot: decision.slot,
      date: decision.date,
      forced: Boolean(decision.forced)
    }
  });
  metrics.calls.forEach((call, index) => {
    const usage = callTokenUsage(call);
    posthog.capture({
      distinctId: "honne-system",
      event: "$ai_generation",
      properties: {
        "$ai_trace_id": metrics.trace_id,
        "$ai_parent_id": metrics.trace_id,
        "$ai_generation_id": call.generation_id || crypto.randomUUID(),
        "$ai_generation_name": call.generation_name || aiGenerationName(call.kind),
        "$ai_session_id": decision.date,
        "$ai_model": call.model,
        "$ai_provider": call.provider,
        "$ai_input": call.ai_input || [],
        "$ai_output_choices": call.ai_output_choices || [],
        "$ai_input_tokens": usage.inputTokens,
        "$ai_output_tokens": usage.outputTokens,
        "$ai_input_cost_usd": call.estimated_input_cost_usd || 0,
        "$ai_output_cost_usd": call.estimated_output_cost_usd || 0,
        "$ai_total_cost_usd": call.estimated_cost_usd || 0,
        "$ai_latency": call.latency_ms ? call.latency_ms / 1000 : 0,
        "$ai_http_status": call.http_status || 200,
        "$ai_is_error": Boolean(call.is_error),
        "$ai_error": call.error || "",
        "$ai_base_url": "https://api.x.ai",
        honne_ai_kind: call.kind,
        signal_slot: decision.slot,
        signal_date: decision.date,
        forced: Boolean(decision.forced)
      }
    });
    posthog.capture({
      distinctId: "honne-system",
      event: "ai usage call reported",
      properties: {
        status,
        slot: decision.slot,
        date: decision.date,
        forced: Boolean(decision.forced),
        call_index: index,
        provider: call.provider,
        kind: call.kind,
        model: call.model,
        input_tokens: usage.inputTokens,
        output_tokens: usage.outputTokens,
        total_tokens: usage.totalTokens,
        prompt_chars: call.prompt_chars || 0,
        response_chars: call.response_chars || 0,
        verified_candidate_urls: call.verified_candidate_urls || 0,
        image_count: call.image_count || 0,
        estimated_usd: call.estimated_cost_usd || 0
      }
    });
  });
  posthog.capture({
    distinctId: "honne-system",
    event: "ai usage reported",
    properties: {
      status,
      slot: decision.slot,
      date: decision.date,
      forced: Boolean(decision.forced),
      calls: metrics.calls.length,
      by_kind: metrics.by_kind,
      pricing: {
        provider: "xai",
        text_input_usd_per_1m_tokens: XAI_TEXT_INPUT_USD_PER_MILLION,
        text_output_usd_per_1m_tokens: XAI_TEXT_OUTPUT_USD_PER_MILLION,
        image_usd_per_image: XAI_IMAGE_USD_PER_IMAGE
      },
      ...metrics.totals,
      ...extra
    }
  });
}

async function supabase(path, options = {}) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.");
  const response = await fetch(`${url}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...(options.headers || {})
    }
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Supabase ${response.status}: ${text}`);
  return text ? JSON.parse(text) : null;
}

async function supabaseStorage(path, options = {}) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.");
  const response = await fetch(`${url}/storage/v1/${path}`, {
    ...options,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      ...(options.headers || {})
    }
  });
  const text = await response.text();
  if (response.status === 409 || text.includes('"statusCode":"409"') || text.includes('"Duplicate"')) return null;
  if (!response.ok) throw new Error(`Supabase storage ${response.status}: ${text}`);
  return text ? JSON.parse(text) : null;
}

function makeSignalId(postUrl) {
  const digest = crypto.createHash("sha1").update(postUrl).digest("hex").slice(0, 12);
  return `signal-${digest}`;
}

function makeHash(value, length = 24) {
  return crypto.createHash("sha256").update(String(value || "")).digest("hex").slice(0, length);
}

function decodeHtml(value = "") {
  return String(value)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(Number.parseInt(code, 16)))
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function postUrlsFromText(value = "") {
  const urls = new Set();
  const pattern = /https?:\/\/(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/status(?:es)?\/(\d+)/g;
  let match;
  while ((match = pattern.exec(String(value)))) {
    urls.add(`https://x.com/${match[1]}/status/${match[2]}`);
  }
  return [...urls];
}

function normalizePostUrl(value = "") {
  return postUrlsFromText(value)[0] || String(value || "");
}

function makeForceSlot(req, decision) {
  const provided = req.query?.idempotencyKey || req.query?.idempotency_key;
  const material = provided || JSON.stringify({
    date: decision.date,
    category: req.query?.category || "",
    audience: req.query?.audience || "",
    high_follower: req.query?.highFollower || req.query?.high_follower || "",
    input: req.query?.input || req.query?.post_url || req.query?.url || ""
  });
  return `force:${makeHash(material, 16)}`;
}

function tweetIdFromUrl(url) {
  const match = String(url || "").match(/status\/(\d+)/);
  return match ? match[1] : null;
}

function usernameFromUrl(url) {
  const match = String(url || "").match(/(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})(?:\/|$)/);
  return match ? match[1] : "";
}

async function validatePublicPostUrl(postUrl) {
  const tweetId = tweetIdFromUrl(postUrl);
  if (!tweetId) throw new Error("Candidate post_url does not include a tweet id.");

  const oembedResponse = await fetch(`https://publish.twitter.com/oembed?omit_script=1&url=${encodeURIComponent(postUrl)}`);
  if (oembedResponse.ok) return;
  if (oembedResponse.status === 404) throw new Error(`Candidate post does not exist or is unavailable: ${postUrl}`);

  const oauth2Token = process.env.X_USER_ACCESS_TOKEN;
  const url = `https://api.x.com/2/tweets/${tweetId}`;
  const oauth1 = oauth1Header("GET", url);
  if (!oauth2Token && !oauth1) return;

  const response = await fetch(url, {
    headers: {
      Authorization: oauth2Token ? `Bearer ${oauth2Token}` : oauth1
    }
  });
  if (response.ok) return;
  const text = await response.text();
  if (response.status === 404) throw new Error(`Candidate post does not exist or is unavailable: ${postUrl}`);
  if (response.status === 401 || response.status === 403 || response.status === 429) return;
  throw new Error(`Candidate post validation failed ${response.status}: ${text}`);
}

async function verifiedPublicPost(postUrl) {
  const tweetId = tweetIdFromUrl(postUrl);
  if (!tweetId) return null;
  const response = await fetch(`https://publish.twitter.com/oembed?omit_script=1&url=${encodeURIComponent(postUrl)}`);
  if (response.ok) {
    const payload = await response.json();
    const html = payload.html || "";
    const paragraph = html.match(/<p\b[^>]*>([\s\S]*?)<\/p>/i)?.[1] || "";
    const originalPost = decodeHtml(paragraph);
    if (originalPost) {
      return {
        post_url: normalizePostUrl(payload.url || postUrl),
        author: payload.author_name || "",
        author_url: payload.author_url || "",
        username: usernameFromUrl(payload.author_url || payload.url || postUrl),
        original_post: originalPost,
        verification_source: "oembed"
      };
    }
  }

  return xTweetPost(postUrl);
}

async function xTweetPost(postUrl) {
  const tweetId = tweetIdFromUrl(postUrl);
  if (!tweetId) return null;
  const oauth2Token = process.env.X_USER_ACCESS_TOKEN;
  const url = `https://api.x.com/2/tweets/${tweetId}?tweet.fields=author_id,text,created_at,conversation_id,referenced_tweets,in_reply_to_user_id&expansions=author_id&user.fields=username,name,public_metrics`;
  const oauth1 = oauth1Header("GET", url);
  if (!oauth2Token && !oauth1) return null;

  const response = await fetch(url, {
    headers: {
      Authorization: oauth2Token ? `Bearer ${oauth2Token}` : oauth1
    }
  });
  const text = await response.text();
  if (!response.ok) return null;
  const payload = JSON.parse(text);
  const tweet = payload.data;
  const user = payload.includes?.users?.find((item) => item.id === tweet?.author_id);
  const originalPost = decodeHtml(tweet?.text || "");
  if (!tweet?.id || !originalPost) return null;
  const username = user?.username || usernameFromUrl(postUrl);
  return {
    id: tweet.id,
    post_url: `https://x.com/${username}/status/${tweet.id}`,
    author: user?.name || (username ? `@${username}` : ""),
    author_url: username ? `https://x.com/${username}` : "",
    username,
    author_id: tweet.author_id || "",
    author_followers: user?.public_metrics?.followers_count,
    created_at: tweet.created_at || "",
    conversation_id: tweet.conversation_id || "",
    referenced_tweets: normalizeReferencedTweets(tweet.referenced_tweets),
    in_reply_to_user_id: tweet.in_reply_to_user_id || "",
    kind: tweetKind(tweet),
    original_post: originalPost,
    verification_source: "x_api"
  };
}

async function xRecentSearchPosts(query, maxResults = 10) {
  const oauth2Token = process.env.X_USER_ACCESS_TOKEN;
  const params = new URLSearchParams({
    query,
    max_results: String(Math.min(Math.max(maxResults, 10), 100)),
    "tweet.fields": "author_id,text,created_at",
    expansions: "author_id",
    "user.fields": "username,name,public_metrics"
  });
  const url = `https://api.x.com/2/tweets/search/recent?${params.toString()}`;
  const oauth1 = oauth1Header("GET", url);
  if (!oauth2Token && !oauth1) return [];

  const response = await fetch(url, {
    headers: {
      Authorization: oauth2Token ? `Bearer ${oauth2Token}` : oauth1
    }
  });
  const text = await response.text();
  if (!response.ok) return [];
  const payload = JSON.parse(text);
  const users = new Map((payload.includes?.users || []).map((user) => [user.id, user]));
  return (payload.data || []).map((tweet) => {
    const user = users.get(tweet.author_id);
    const username = user?.username || "";
    return {
      post_url: username ? `https://x.com/${username}/status/${tweet.id}` : "",
      author: user?.name || (username ? `@${username}` : ""),
      author_url: username ? `https://x.com/${username}` : "",
      username,
      author_followers: user?.public_metrics?.followers_count,
      created_at: tweet.created_at || "",
      original_post: decodeHtml(tweet.text || ""),
      verification_source: "x_recent_search"
    };
  }).filter((post) => post.post_url && post.original_post);
}

async function xRecentSearchFallback({ requireHighFollower, audience, excludedUrlSet, language }) {
  const languageSettings = runtimeLanguageSettings(language);
  const baseQueries = audience === "business_it"
    ? languageSettings.fallback_queries.business_it
    : languageSettings.fallback_queries.default;
  const languageFilter = languageSettings.x_search_lang ? ` lang:${languageSettings.x_search_lang}` : "";
  const queries = baseQueries.map((query) => `${query}${languageFilter} -is:retweet -is:reply`);
  const verified = [];
  const rejected = [];
  for (const query of queries) {
    const posts = await xRecentSearchPosts(query, 25);
    for (const post of posts) {
      if (excludedUrlSet.has(normalizePostUrl(post.post_url))) continue;
      if (requireHighFollower && (!Number.isFinite(post.author_followers) || post.author_followers < HIGH_FOLLOWER_THRESHOLD)) {
        rejected.push({
          url: post.post_url,
          username: post.username,
          followers: Number.isFinite(post.author_followers) ? post.author_followers : null
        });
        continue;
      }
      if (!verified.some((item) => item.post_url === post.post_url)) verified.push(post);
      if (verified.length >= 8) return { verified, rejected };
    }
  }
  return { verified, rejected };
}

async function xUserByUsername(username) {
  if (!username) return null;
  const oauth2Token = process.env.X_USER_ACCESS_TOKEN;
  const url = `https://api.x.com/2/users/by/username/${encodeURIComponent(username)}?user.fields=created_at,description,location,public_metrics,url,verified`;
  const oauth1 = oauth1Header("GET", url);
  if (!oauth2Token && !oauth1) return null;

  const response = await fetch(url, {
    headers: {
      Authorization: oauth2Token ? `Bearer ${oauth2Token}` : oauth1
    }
  });
  const text = await response.text();
  if (!response.ok) return null;
  const payload = JSON.parse(text);
  return payload.data || null;
}

function normalizeReferencedTweets(referencedTweets) {
  return Array.isArray(referencedTweets)
    ? referencedTweets
      .filter((item) => item && item.type && item.id)
      .map((item) => ({ type: item.type, id: item.id }))
    : [];
}

function tweetKind(tweet = {}) {
  const references = normalizeReferencedTweets(tweet.referenced_tweets);
  if (references.some((item) => item.type === "replied_to")) return "reply";
  if (references.some((item) => item.type === "quoted")) return "quote";
  return "post";
}

function timelineTweetContext(tweet = {}, username = "") {
  const references = normalizeReferencedTweets(tweet.referenced_tweets);
  const kind = tweetKind(tweet);
  return {
    id: tweet.id || "",
    post_url: username && tweet.id ? `https://x.com/${username}/status/${tweet.id}` : "",
    created_at: tweet.created_at || "",
    kind,
    is_reply: kind === "reply",
    conversation_id: tweet.conversation_id || "",
    in_reply_to_user_id: tweet.in_reply_to_user_id || "",
    referenced_tweets: references,
    text: decodeHtml(tweet.text || "")
  };
}

async function xTimelinePostsByUserId(userId, username = "", maxResults = AUTHOR_CONTEXT_FETCH_POSTS) {
  if (!userId) return [];
  const oauth2Token = process.env.X_USER_ACCESS_TOKEN;
  const params = new URLSearchParams({
    max_results: String(Math.min(Math.max(maxResults, 5), 100)),
    exclude: "retweets",
    "tweet.fields": "created_at,text,conversation_id,referenced_tweets,in_reply_to_user_id"
  });
  const url = `https://api.x.com/2/users/${encodeURIComponent(userId)}/tweets?${params.toString()}`;
  const oauth1 = oauth1Header("GET", url);
  if (!oauth2Token && !oauth1) return [];

  const response = await fetch(url, {
    headers: {
      Authorization: oauth2Token ? `Bearer ${oauth2Token}` : oauth1
    }
  });
  const text = await response.text();
  if (!response.ok) return [];
  const payload = JSON.parse(text);
  return (payload.data || [])
    .filter((tweet) => tweet?.id && tweet.text)
    .map((tweet) => timelineTweetContext(tweet, username))
    .filter((tweet) => tweet.id && tweet.text);
}

function postsAroundSelectedPost(posts = [], selectedTweetId = "", selectedCreatedAt = "", radius = AUTHOR_CONTEXT_NEARBY_RADIUS) {
  const selectedTime = Date.parse(selectedCreatedAt || "");
  const chronological = posts
    .filter((post) => post?.id && post.created_at && Number.isFinite(Date.parse(post.created_at)))
    .slice()
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  const selectedIndex = chronological.findIndex((post) => post.id === selectedTweetId);
  if (selectedIndex >= 0) {
    return {
      selected_found_in_timeline: true,
      before: chronological.slice(Math.max(0, selectedIndex - radius), selectedIndex),
      after: chronological.slice(selectedIndex + 1, selectedIndex + 1 + radius)
    };
  }
  if (Number.isFinite(selectedTime)) {
    return {
      selected_found_in_timeline: false,
      before: chronological.filter((post) => Date.parse(post.created_at) < selectedTime).slice(-radius),
      after: chronological.filter((post) => Date.parse(post.created_at) > selectedTime).slice(0, radius)
    };
  }
  return {
    selected_found_in_timeline: false,
    before: [],
    after: []
  };
}

async function authorPublicContext(candidate) {
  const username = candidate.username || usernameFromUrl(candidate.author_url || candidate.post_url);
  const selectedTweetId = tweetIdFromUrl(candidate.post_url);
  const selectedPostFromApi = await xTweetPost(candidate.post_url);
  const resolvedUsername = username || selectedPostFromApi?.username || "";
  const user = await xUserByUsername(resolvedUsername);
  const timelineUsername = user?.username || resolvedUsername;
  const timelinePosts = await xTimelinePostsByUserId(user?.id || selectedPostFromApi?.author_id, timelineUsername, AUTHOR_CONTEXT_FETCH_POSTS);
  const selectedTimelinePost = timelinePosts.find((post) => post.id === selectedTweetId);
  const selectedPost = {
    id: selectedTweetId || selectedPostFromApi?.id || "",
    post_url: candidate.post_url || selectedPostFromApi?.post_url || "",
    created_at: candidate.created_at || selectedPostFromApi?.created_at || selectedTimelinePost?.created_at || "",
    kind: selectedPostFromApi?.kind || selectedTimelinePost?.kind || "post",
    conversation_id: selectedPostFromApi?.conversation_id || selectedTimelinePost?.conversation_id || "",
    in_reply_to_user_id: selectedPostFromApi?.in_reply_to_user_id || selectedTimelinePost?.in_reply_to_user_id || "",
    referenced_tweets: selectedPostFromApi?.referenced_tweets || selectedTimelinePost?.referenced_tweets || [],
    text: candidate.original_post || selectedPostFromApi?.original_post || ""
  };
  const nearbyPosts = postsAroundSelectedPost(
    timelinePosts,
    selectedTweetId,
    selectedPost.created_at,
    AUTHOR_CONTEXT_NEARBY_RADIUS
  );
  const recentPosts = timelinePosts
    .filter((post) => post.id !== selectedTweetId)
    .slice(0, AUTHOR_CONTEXT_RECENT_POSTS);
  const replyCount = timelinePosts.filter((post) => post.is_reply).length;
  return {
    username: timelineUsername,
    profile: {
      name: user?.name || candidate.author || "",
      description: user?.description || "",
      location: user?.location || "",
      url: user?.url || "",
      verified: Boolean(user?.verified),
      public_metrics: user?.public_metrics || {}
    },
    selected_post: selectedPost,
    recent_posts: recentPosts,
    nearby_posts: nearbyPosts,
    collection: {
      profile_source: user ? "x_api" : "",
      selected_post_source: selectedPostFromApi ? "x_api" : "candidate",
      recent_posts_include_replies: true,
      recent_posts_exclude_retweets: true,
      recent_posts_limit: AUTHOR_CONTEXT_RECENT_POSTS,
      timeline_fetch_limit: AUTHOR_CONTEXT_FETCH_POSTS,
      nearby_radius: AUTHOR_CONTEXT_NEARBY_RADIUS,
      fetched_timeline_count: timelinePosts.length,
      fetched_reply_count: replyCount,
      nearby_before_count: nearbyPosts.before.length,
      nearby_after_count: nearbyPosts.after.length
    }
  };
}

async function followerCountForPost(post) {
  const username = post.username || usernameFromUrl(post.author_url || post.post_url);
  const user = await xUserByUsername(username);
  const count = user?.public_metrics?.followers_count;
  return Number.isFinite(count) ? count : null;
}

function encodeOAuth(value) {
  return encodeURIComponent(value)
    .replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
}

function oauth1Header(method, url) {
  const consumerKey = process.env.X_API_KEY;
  const consumerSecret = process.env.X_API_KEY_SECRET;
  const token = process.env.X_ACCESS_TOKEN;
  const tokenSecret = process.env.X_ACCESS_TOKEN_SECRET;
  if (!consumerKey || !consumerSecret || !token || !tokenSecret) return null;

  const parsedUrl = new URL(url);
  const params = {
    oauth_consumer_key: consumerKey,
    oauth_nonce: crypto.randomBytes(16).toString("hex"),
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
    oauth_token: token,
    oauth_version: "1.0"
  };
  const signatureParams = [
    ...Object.entries(params),
    ...Array.from(parsedUrl.searchParams.entries())
  ];
  const paramString = signatureParams
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${encodeOAuth(key)}=${encodeOAuth(value)}`)
    .join("&");
  const baseUrl = `${parsedUrl.origin}${parsedUrl.pathname}`;
  const baseString = [
    method.toUpperCase(),
    encodeOAuth(baseUrl),
    encodeOAuth(paramString)
  ].join("&");
  const signingKey = `${encodeOAuth(consumerSecret)}&${encodeOAuth(tokenSecret)}`;
  params.oauth_signature = crypto
    .createHmac("sha1", signingKey)
    .update(baseString)
    .digest("base64");

  return `OAuth ${Object.entries(params)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${encodeOAuth(key)}="${encodeOAuth(value)}"`)
    .join(", ")}`;
}

async function findSignalCandidate(excludeUrls = [], options = {}, metrics = null) {
  const apiKey = process.env.XAI_API_KEY;
  if (!apiKey) throw new Error("XAI_API_KEY is not set.");
  const languageSettings = runtimeLanguageSettings(options.language);
  const displayLanguage = languageSettings.output_language || process.env.DISPLAY_LANGUAGE || "Japanese";
  const requireHighFollower = Boolean(options.requireHighFollower);
  const audience = options.audience || "";
  const excludedUrlSet = new Set(excludeUrls.map((url) => normalizePostUrl(url)));
  const searchRuntimeValues = {
    language_settings: runtimeLanguageSettings(options.language),
    policy: runtimePolicyText(),
    runtime_filters: {
      require_high_follower: requireHighFollower,
      high_follower_threshold: requireHighFollower ? HIGH_FOLLOWER_THRESHOLD : null,
      audience,
      excluded_urls: excludeUrls,
      source_language: languageSettings.source_language,
      output_language: languageSettings.output_language,
      x_search_lang: languageSettings.x_search_lang,
      selection_language_rule: languageSettings.selection_language_rule
    },
    high_follower_search: "",
    high_follower_threshold: HIGH_FOLLOWER_THRESHOLD,
    audience,
    excluded_urls: excludeUrls,
    fallback_queries: languageSettings.fallback_queries
  };
  const highFollowerDiscoveryPrompt = requireHighFollower
    ? renderPromptTemplate(runtimePrompt("highFollowerSearch", ""), searchRuntimeValues)
    : "";
  const searchPrompt = renderPromptTemplate(dashboardPrompt("search"), {
    ...searchRuntimeValues,
    high_follower_search: highFollowerDiscoveryPrompt
  });
  const searchModel = process.env.XAI_SEARCH_MODEL || DEFAULT_XAI_SEARCH_MODEL;
  const xSearchTool = {
    type: "x_search",
    from_date: isoDateDaysAgo(XAI_X_SEARCH_LOOKBACK_DAYS),
    to_date: new Date().toISOString().slice(0, 10),
    enable_image_understanding: false,
    enable_video_understanding: false
  };
  const searchStartedAt = Date.now();
  const searchResponse = await fetch("https://api.x.ai/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: searchModel,
      input: [{ role: "user", content: searchPrompt }],
      max_turns: XAI_SEARCH_MAX_TURNS,
      tools: [xSearchTool]
    })
  });
  const searchText = await searchResponse.text();
  const searchLatencyMs = Date.now() - searchStartedAt;
  if (!searchResponse.ok) throw new Error(`xAI ${searchResponse.status}: ${searchText}`);
  const searchPayload = JSON.parse(searchText);
  const foundUrls = postUrlsFromText(JSON.stringify(searchPayload));
  const verified = [];
  const highFollowerRejected = [];
  for (const url of foundUrls) {
    if (excludedUrlSet.has(normalizePostUrl(url))) continue;
    const post = await verifiedPublicPost(url);
    if (post && excludedUrlSet.has(normalizePostUrl(post.post_url))) continue;
    if (post && requireHighFollower) {
      const verifiedFollowers = await followerCountForPost(post);
      post.author_followers = verifiedFollowers;
      if (!Number.isFinite(verifiedFollowers) || verifiedFollowers < HIGH_FOLLOWER_THRESHOLD) {
        highFollowerRejected.push({
          url: post.post_url,
          username: post.username || usernameFromUrl(post.author_url || post.post_url),
          followers: Number.isFinite(verifiedFollowers) ? verifiedFollowers : null
        });
        continue;
      }
    }
    if (post && !verified.some((item) => item.post_url === post.post_url)) verified.push(post);
    if (verified.length >= 8) break;
  }
  let fallbackRejected = [];
  if (!verified.length) {
    const fallback = await xRecentSearchFallback({ requireHighFollower, audience, excludedUrlSet, language: options.language });
    verified.push(...fallback.verified);
    fallbackRejected = fallback.rejected;
  }
  recordMetric(metrics, {
    provider: "xai",
    kind: "search",
    model: searchModel,
    prompt_chars: searchPrompt.length,
    response_chars: searchText.length,
    found_url_count: foundUrls.length,
    found_url_sample: foundUrls.slice(0, 8),
    verified_candidate_urls: verified.length,
    high_follower_threshold: requireHighFollower ? HIGH_FOLLOWER_THRESHOLD : null,
    high_follower_rejected_count: highFollowerRejected.length + fallbackRejected.length,
    high_follower_rejected_sample: [...highFollowerRejected, ...fallbackRejected].slice(0, 5),
    fallback_verified_candidate_urls: verified.length,
    search_max_turns: XAI_SEARCH_MAX_TURNS,
    search_lookback_days: XAI_X_SEARCH_LOOKBACK_DAYS,
    latency_ms: searchLatencyMs,
    http_status: searchResponse.status,
    ai_input: aiMessages(searchPrompt),
    ai_output_choices: aiOutputChoices(extractText(searchPayload) || searchText),
    usage: searchPayload.usage || null
  });
  if (!verified.length) {
    if (requireHighFollower && highFollowerRejected.length) {
      throw new Error(`No candidates met the ${HIGH_FOLLOWER_THRESHOLD}+ follower verification. Found ${foundUrls.length} URLs; rejected ${highFollowerRejected.length} after X follower checks.`);
    }
    throw new Error(`xAI search did not return any usable public X post URLs. Found ${foundUrls.length} raw URLs.`);
  }

  const verifiedCandidates = verified.map((item, index) => ({ index, ...item }));
  const selectionContract = dashboardPrompt("selectionContract");
  const selectionValues = {
    verified_candidates: verifiedCandidates,
    selection_contract: selectionContract,
    language_settings: languageSettings,
    display_language: displayLanguage,
    candidate_count: verifiedCandidates.length
  };
  const prompt = [
    renderPromptTemplate(dashboardPrompt("selection"), selectionValues),
    renderPromptTemplate(selectionContract, selectionValues)
  ].filter((text) => typeof text === "string" && text.trim()).join("\n\n");
  const selectionStartedAt = Date.now();
  const response = await fetch("https://api.x.ai/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: searchModel,
      input: [{ role: "user", content: prompt }]
    })
  });
  const text = await response.text();
  const selectionLatencyMs = Date.now() - selectionStartedAt;
  if (!response.ok) throw new Error(`xAI ${response.status}: ${text}`);
  const payload = JSON.parse(text);
  const output = extractText(payload);
  recordMetric(metrics, {
    provider: "xai",
    kind: "selection",
    model: searchModel,
    prompt_chars: prompt.length,
    response_chars: text.length,
    candidate_count: verified.length,
    latency_ms: selectionLatencyMs,
    http_status: response.status,
    ai_input: aiMessages(prompt),
    ai_output_choices: aiOutputChoices(output || text),
    usage: payload.usage || null
  });
  const jsonText = output.match(/\{[\s\S]*\}/)?.[0];
  if (!jsonText) throw new Error("xAI response did not include JSON.");
  const candidate = JSON.parse(jsonText);
  if (!candidate.post_url || !candidate.original_post) throw new Error("Candidate is missing post_url or original_post.");
  for (const key of ["category", "motion", "surface_words", "honne", "human_translation"]) {
    if (typeof candidate[key] !== "string" || !candidate[key].trim()) {
      throw new Error(`Candidate is missing ${key}. Update the dashboard selection prompts or JSON contract.`);
    }
  }
  if (!Array.isArray(candidate.hashtags)) candidate.hashtags = [];
  candidate.post_url = normalizePostUrl(candidate.post_url);
  const verifiedCandidate = verified.find((item) => item.post_url === candidate.post_url);
  if (!verifiedCandidate) throw new Error("xAI returned a post_url outside the verified candidate list.");
  candidate.post_url = verifiedCandidate.post_url;
  candidate.original_post = verifiedCandidate.original_post;
  candidate.author = candidate.author || verifiedCandidate.author || "@unknown";
  candidate.author_url = verifiedCandidate.author_url || candidate.author_url || "";
  candidate.username = verifiedCandidate.username || candidate.username || usernameFromUrl(candidate.author_url || candidate.post_url);
  candidate.created_at = verifiedCandidate.created_at || candidate.created_at || "";
  if (Number.isFinite(verifiedCandidate.author_followers)) {
    candidate.author_followers = verifiedCandidate.author_followers;
  }
  if (excludedUrlSet.has(normalizePostUrl(candidate.post_url))) throw new Error("xAI returned an excluded post URL.");
  await validatePublicPostUrl(candidate.post_url);
  const followerCount = Number(candidate.author_followers);
  if (requireHighFollower && Number.isFinite(followerCount) && followerCount > 0 && followerCount < HIGH_FOLLOWER_THRESHOLD) {
    throw new Error(`Candidate author has fewer than ${HIGH_FOLLOWER_THRESHOLD} followers: ${candidate.author_followers}.`);
  }
  return candidate;
}

function cleanGeneratedReply(text) {
  return String(text || "")
    .replace(/^```(?:text)?/i, "")
    .replace(/```$/i, "")
    .replace(/^reply_text\s*[:：]\s*/i, "")
    .replace(/^['"「]|['"」]$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanAuthorAnalysis(text) {
  return String(text || "")
    .replace(/^```(?:text|markdown)?/i, "")
    .replace(/```$/i, "")
    .trim();
}

function selectedPostPromptContext(candidate = {}, extra = {}) {
  return {
    author: candidate.author || "",
    post_url: candidate.post_url || "",
    original_post: candidate.original_post || "",
    category: candidate.category || "",
    motion: candidate.motion || "",
    surface_words: candidate.surface_words || "",
    honne: candidate.honne || "",
    human_translation: candidate.human_translation || "",
    reply_text: candidate.reply_text || "",
    ...extra
  };
}

async function generateAuthorAnalysisForCandidate(candidate, metrics = null) {
  const analysisPrompt = runtimePrompt("authorAnalysis", "");
  if (!analysisPrompt) return "";
  const apiKey = process.env.XAI_API_KEY;
  if (!apiKey) throw new Error("XAI_API_KEY is required for author analysis.");
  const model = process.env.XAI_AUTHOR_ANALYSIS_MODEL || process.env.XAI_REPLY_MODEL || process.env.XAI_SEARCH_MODEL || DEFAULT_XAI_SEARCH_MODEL;
  const publicContext = await authorPublicContext(candidate);
  const selectedPostContext = selectedPostPromptContext(candidate, {
    username: publicContext.username || ""
  });
  const prompt = renderPromptTemplate(analysisPrompt, {
    selected_post_context: selectedPostContext,
    public_author_context: publicContext,
    author: candidate.author || "",
    original_post: candidate.original_post || "",
    surface_words: candidate.surface_words || "",
    honne: candidate.honne || "",
    human_translation: candidate.human_translation || "",
    motion: candidate.motion || "",
    category: candidate.category || ""
  });
  const startedAt = Date.now();
  const response = await fetch("https://api.x.ai/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      input: [{ role: "user", content: prompt }]
    })
  });
  const text = await response.text();
  const latencyMs = Date.now() - startedAt;
  if (!response.ok) throw new Error(`xAI author analysis ${response.status}: ${text}`);
  const payload = JSON.parse(text);
  const output = cleanAuthorAnalysis(extractText(payload));
  recordMetric(metrics, {
    provider: "xai",
    kind: "author_analysis",
    model,
    prompt_chars: prompt.length,
    response_chars: text.length,
    recent_post_count: publicContext.recent_posts.length,
    recent_reply_count: publicContext.collection.fetched_reply_count,
    nearby_before_count: publicContext.nearby_posts.before.length,
    nearby_after_count: publicContext.nearby_posts.after.length,
    selected_post_found_in_timeline: publicContext.nearby_posts.selected_found_in_timeline,
    has_profile_description: Boolean(publicContext.profile.description),
    latency_ms: latencyMs,
    http_status: response.status,
    ai_input: aiMessages(prompt),
    ai_output_choices: aiOutputChoices(output || text),
    usage: payload.usage || null
  });
  return output;
}

async function upsertSignalAuthorAnalysis(candidate, decision) {
  const authorAnalysis = String(candidate.author_analysis || "").trim();
  if (!authorAnalysis) return "";
  const id = makeSignalId(candidate.post_url);
  const signal = {
    id,
    source: process.env.DISPLAY_LANGUAGE === "English" ? "X public post" : "Xの公開投稿",
    author: candidate.author || "@unknown",
    post_url: candidate.post_url,
    original_post: candidate.original_post,
    category: candidate.category || "",
    motion: candidate.motion || "",
    surface_words: candidate.surface_words || "",
    honne: candidate.honne || "",
    human_translation: candidate.human_translation || "",
    author_analysis: authorAnalysis,
    post_type: "standalone_or_quote",
    picked_reason: `author-analysis:${decision.date}:${decision.slot}`,
    hashtags: Array.isArray(candidate.hashtags) ? candidate.hashtags : [],
    status: "author_analysis_ready"
  };
  await supabase("signals", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates" },
    body: JSON.stringify(signal)
  });
  return authorAnalysis;
}

async function authorAnalysisFromSupabase(candidate) {
  const id = makeSignalId(candidate.post_url);
  const rows = await supabase(`signals?select=author_analysis&or=(id.eq.${encodeURIComponent(id)},post_url.eq.${encodeURIComponent(candidate.post_url)})&limit=1`);
  const value = Array.isArray(rows) && rows.length ? rows[0]?.author_analysis : "";
  return String(value || "").trim();
}

async function generateReplyTextForCandidate(candidate, metrics = null) {
  const apiKey = process.env.XAI_API_KEY;
  const replyPrompt = runtimePrompt("reply", "");
  if (!apiKey) throw new Error("XAI_API_KEY is required for reply generation.");
  if (!replyPrompt) throw new Error("Dashboard reply prompt is empty.");
  const model = process.env.XAI_REPLY_MODEL || process.env.XAI_SEARCH_MODEL || DEFAULT_XAI_SEARCH_MODEL;
  const supabaseAuthorAnalysis = await authorAnalysisFromSupabase(candidate);
  const authorAnalysis = supabaseAuthorAnalysis || candidate.author_analysis || "";
  const authorAnalysisSource = supabaseAuthorAnalysis ? "supabase.signals.author_analysis" : (candidate.author_analysis ? "runtime" : "");
  const selectedPostContext = selectedPostPromptContext(candidate, {
    author_analysis: authorAnalysis,
    author_analysis_source: authorAnalysisSource,
    current_reply_text: candidate.reply_text || ""
  });
  const prompt = renderPromptTemplate(replyPrompt, {
    selected_post_context: selectedPostContext,
    author_analysis: authorAnalysis,
    author_analysis_source: authorAnalysisSource,
    current_reply_text: candidate.reply_text || "",
    author: candidate.author || "",
    original_post: candidate.original_post || "",
    surface_words: candidate.surface_words || "",
    honne: candidate.honne || "",
    human_translation: candidate.human_translation || "",
    motion: candidate.motion || "",
    category: candidate.category || ""
  });
  const startedAt = Date.now();
  const response = await fetch("https://api.x.ai/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      input: [{ role: "user", content: prompt }]
    })
  });
  const text = await response.text();
  const latencyMs = Date.now() - startedAt;
  if (!response.ok) throw new Error(`xAI reply ${response.status}: ${text}`);
  const payload = JSON.parse(text);
  const output = cleanGeneratedReply(extractText(payload));
  recordMetric(metrics, {
    provider: "xai",
    kind: "reply",
    model,
    prompt_chars: prompt.length,
    response_chars: text.length,
    latency_ms: latencyMs,
    http_status: response.status,
    ai_input: aiMessages(prompt),
    ai_output_choices: aiOutputChoices(output || text),
    usage: payload.usage || null
  });
  if (!output) throw new Error("Reply generation returned empty text.");
  return output;
}

function imagePromptPlaceholderValues(candidate = {}) {
  return {
    original_post: candidate.original_post || "",
    surface_words: candidate.surface_words || "",
    honne: candidate.honne || "",
    human_translation: candidate.human_translation || "",
    motion: candidate.motion || "",
    category: candidate.category || "",
    author: candidate.author || "",
    reply_text: candidate.reply_text || ""
  };
}

function renderImagePromptSection(text, candidate) {
  return renderPromptTemplate(text, imagePromptPlaceholderValues(candidate));
}

function artworkPrompt(candidate = {}) {
  const prompt = [
    renderImagePromptSection(runtimePrompt("artwork", ""), candidate),
    renderImagePromptSection(runtimePrompt("imageGuard", ""), candidate)
  ].filter((text) => typeof text === "string" && text.trim()).join("\n\n");
  if (!prompt.trim()) {
    throw new Error("Image prompts are empty. Set 絵 or 画像禁止事項 in the dashboard.");
  }
  return { prompt, variation: null };
}

function publicStorageUrl(objectPath) {
  const base = process.env.SUPABASE_URL.replace(/\/$/, "");
  return `${base}/storage/v1/object/public/signal-artworks/${objectPath}`;
}

async function generateArtwork(candidate, signalId, metrics = null) {
  const apiKey = process.env.XAI_API_KEY;
  if (!apiKey) throw new Error("XAI_API_KEY is not set.");
  const { prompt, variation } = artworkPrompt(candidate);
  const promptHash = makeHash(prompt);
  const objectPath = `${signalId}-${Date.now()}-${promptHash}.jpg`;

  const imageModel = process.env.XAI_IMAGE_MODEL || "grok-imagine-image";
  const imageStartedAt = Date.now();
  const response = await fetch("https://api.x.ai/v1/images/generations", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: imageModel,
      prompt,
      response_format: "url",
      n: 1
    })
  });
  const text = await response.text();
  const imageLatencyMs = Date.now() - imageStartedAt;
  if (!response.ok) throw new Error(`xAI image ${response.status}: ${text}`);
  const payload = JSON.parse(text);
  const image = payload.data?.[0];
  recordMetric(metrics, {
    provider: "xai",
    kind: "image",
    model: imageModel,
    prompt_chars: prompt.length,
    response_chars: text.length,
    image_count: 1,
    latency_ms: imageLatencyMs,
    http_status: response.status,
    ai_input: aiMessages(prompt),
    ai_output_choices: aiOutputChoices(image?.revised_prompt || image?.url || text),
    usage: payload.usage || null
  });
  if (!image?.url) throw new Error("xAI image response did not include an image URL.");
  return {
    url: image.url,
    prompt,
    prompt_hash: promptHash,
    object_path: objectPath,
    signal_id: signalId,
    variation,
    revised_prompt: image.revised_prompt || "",
    mime_type: image.mime_type || "image/jpeg",
    cached: false
  };
}

async function persistArtwork(artwork) {
  if (artwork.cached && artwork.url) return artwork.url;

  await supabaseStorage("bucket", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: "signal-artworks", name: "signal-artworks", public: true })
  });

  const imageResponse = await fetch(artwork.url);
  if (!imageResponse.ok) throw new Error(`Artwork download ${imageResponse.status}`);
  const contentType = imageResponse.headers.get("content-type") || artwork.mime_type || "image/jpeg";
  const extension = contentType.includes("png") ? "png" : "jpg";
  const objectPath = artwork.object_path || `${artwork.prompt_hash || artwork.signal_id}.${extension}`;
  const bytes = Buffer.from(await imageResponse.arrayBuffer());

  await supabaseStorage(`object/signal-artworks/${objectPath}`, {
    method: "POST",
    headers: {
      "Content-Type": contentType,
      "x-upsert": "true"
    },
    body: bytes
  });

  return publicStorageUrl(objectPath);
}

function extractText(payload) {
  if (typeof payload.output_text === "string") return payload.output_text;
  const parts = [];
  for (const item of payload.output || []) {
    for (const content of item.content || []) {
      if (content.type === "output_text" || content.type === "text") parts.push(content.text);
    }
  }
  return parts.join("\n");
}

async function insertSignal(candidate, decision, artwork) {
  const id = makeSignalId(candidate.post_url);
  const existing = await findExistingSignal(candidate.post_url);
  if (existing?.image_url) return { ...existing, cached: true };

  const persistentArtworkUrl = await persistArtwork(artwork);
  const signal = {
    id,
    source: process.env.DISPLAY_LANGUAGE === "English" ? "X public post" : "Xの公開投稿",
    author: candidate.author || "@unknown",
    post_url: candidate.post_url,
    original_post: candidate.original_post,
    category: candidate.category || "",
    motion: candidate.motion || "",
    surface_words: candidate.surface_words || "",
    honne: candidate.honne || "",
    human_translation: candidate.human_translation || "",
    author_analysis: candidate.author_analysis || null,
    post_type: "standalone_or_quote",
    picked_reason: `scheduled:${decision.date}:${decision.slot}`,
    hashtags: Array.isArray(candidate.hashtags) ? candidate.hashtags : [],
    image_url: persistentArtworkUrl,
    image_alt: candidate.motion ? `${candidate.motion} をもとに生成した絵` : "生成した絵",
    status: "published",
    published_at: new Date().toISOString()
  };
  await supabase("signals", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify(signal)
  });
  return { ...signal, reply_text: candidate.reply_text, author_analysis: candidate.author_analysis || signal.author_analysis || "" };
}

async function findExistingSignal(postUrl) {
  const id = makeSignalId(postUrl);
  const rows = await supabase(`signals?select=*&or=(id.eq.${encodeURIComponent(id)},post_url.eq.${encodeURIComponent(postUrl)})&limit=1`);
  return Array.isArray(rows) && rows.length ? rows[0] : null;
}

async function recentSignalUrls(limit = 200) {
  const rows = await supabase(`signals?select=post_url&image_url=not.is.null&order=created_at.desc&limit=${limit}`);
  return (Array.isArray(rows) ? rows : [])
    .map((row) => row.post_url)
    .filter(Boolean);
}

async function markSlot(decision, status, details = {}) {
  await supabase("signal_pick_slots", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({
      date_key: decision.date,
      slot_label: decision.slot,
      priority: Boolean(decision.priority),
      status,
      signal_id: details.signal_id || null,
      error: details.error || null,
      updated_at: new Date().toISOString()
    })
  });
}

async function claimSlot(decision) {
  try {
    await supabase("signal_pick_slots", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        date_key: decision.date,
        slot_label: decision.slot,
        priority: Boolean(decision.priority),
        status: "running",
        signal_id: null,
        error: null,
        updated_at: new Date().toISOString()
      })
    });
    return true;
  } catch (error) {
    const message = String(error.message || "");
    if (
      message.includes("23505") ||
      message.includes("409") ||
      message.toLowerCase().includes("duplicate key")
    ) {
      return false;
    }
    throw error;
  }
}

async function slotAlreadyHandled(decision) {
  const rows = await supabase(`signal_pick_slots?select=status,signal_id&date_key=eq.${decision.date}&slot_label=eq.${decision.slot}`);
  return Array.isArray(rows) && rows.length > 0;
}

async function dailyPickupLimitReached(decision) {
  const rows = await supabase(`signal_pick_slots?select=slot_label,status&date_key=eq.${decision.date}`);
  const completed = (Array.isArray(rows) ? rows : [])
    .filter((row) => (
      !String(row.slot_label || "").startsWith("force:") &&
      ["published", "published_with_errors"].includes(row.status)
    ))
    .length;
  return completed >= TOTAL_DAILY_PICKS;
}

async function resolveDueDecisions(decision) {
  if (!decision.active) return [];
  const currentMinute = (decision.jst_hour * 60) + decision.jst_minute;
  const rows = await supabase(`signal_pick_slots?select=slot_label,status&date_key=eq.${decision.date}`);
  const slotRows = Array.isArray(rows) ? rows : [];
  const handled = new Set(slotRows.map((row) => row.slot_label));
  return decision.selected_slots
    .filter((slot) => slot.minute_of_day <= currentMinute + SCHEDULE_LOOKAHEAD_MINUTES && !handled.has(slot.label))
    .sort((a, b) => a.minute_of_day - b.minute_of_day)
    .slice(0, MAX_CATCH_UP_PICKUPS_PER_RUN)
    .map((slot) => ({
      ...decision,
      slot: slot.label,
      selected: true,
      priority: Boolean(slot.priority),
      high_follower: Boolean(slot.high_follower),
      catch_up: slot.label !== decision.slot
    }));
}

function compactForPost(value, maxLength) {
  const normalized = String(value || "").replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, maxLength - 1)}…`;
}

function isoDateDaysAgo(days) {
  const date = new Date(Date.now() - (days * 24 * 60 * 60 * 1000));
  return date.toISOString().slice(0, 10);
}

function quotedOriginalPost(signal, maxLength = 42) {
  const quote = compactForPost(signal.original_post || signal.surface_words || "", maxLength);
  return quote ? `「${quote}」` : "";
}

function notificationText(signal, mention = "") {
  const siteUrl = (process.env.SITE_URL || "").replace(/\/$/, "");
  const artworkUrl = siteUrl ? `${siteUrl}/#/signals/${signal.id}` : "";
  const lines = [];
  const quote = quotedOriginalPost(signal);
  if (quote) lines.push(quote, "");
  const replyText = String(signal.reply_text || "").trim();
  if (!replyText) throw new Error("reply_text is missing. Reply fallback has been removed.");
  lines.push(replyText, "");
  if (artworkUrl) lines.push(artworkUrl);
  if (mention) lines.push("", mention);
  return lines.join("\n");
}

async function replyToPost(signal) {
  if (process.env.AUTO_REPLY_ENABLED !== "true") return { skipped: "AUTO_REPLY_ENABLED is not true" };
  const oauth2Token = process.env.X_USER_ACCESS_TOKEN;
  const oauth1 = oauth1Header("POST", "https://api.x.com/2/tweets");
  if (!oauth2Token && !oauth1) return { skipped: "X reply credentials are not set" };
  const tweetId = tweetIdFromUrl(signal.post_url);
  if (!tweetId) return { skipped: "tweet id not found" };
  const text = notificationText(signal);
  const response = await fetch("https://api.x.com/2/tweets", {
    method: "POST",
    headers: {
      Authorization: oauth2Token ? `Bearer ${oauth2Token}` : oauth1,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ text, reply: { in_reply_to_tweet_id: tweetId } })
  });
  const responseText = await response.text();
  const log = {
    signal_id: signal.id,
    post_url: signal.post_url,
    reply_text: text,
    status: response.ok ? "sent" : "failed",
    response: responseText
  };
  await supabase("x_reply_logs", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify(log) });
  if (!response.ok) return { ok: false, error: `X reply ${response.status}: ${responseText}` };
  const payload = JSON.parse(responseText);
  return { ok: true, tweet_id: payload.data?.id || payload.id || "", raw: payload };
}

async function uploadTweetImage(signal) {
  const oauth1 = oauth1Header("POST", "https://upload.twitter.com/1.1/media/upload.json");
  if (!oauth1) throw new Error("X media upload credentials are not set");
  if (!signal.image_url) throw new Error("Signal image_url is not set");

  const imageResponse = await fetch(signal.image_url);
  if (!imageResponse.ok) throw new Error(`Signal image download ${imageResponse.status}`);
  const contentType = imageResponse.headers.get("content-type") || "image/jpeg";
  const bytes = Buffer.from(await imageResponse.arrayBuffer());
  if (bytes.length > 5 * 1024 * 1024) throw new Error("Signal image is larger than X image upload limit");

  const form = new FormData();
  form.append("media", new Blob([bytes], { type: contentType }), `${signal.id}.jpg`);
  form.append("media_category", "tweet_image");

  const response = await fetch("https://upload.twitter.com/1.1/media/upload.json", {
    method: "POST",
    headers: { Authorization: oauth1 },
    body: form
  });
  const responseText = await response.text();
  if (!response.ok) throw new Error(`X media upload ${response.status}: ${responseText}`);
  const payload = JSON.parse(responseText);
  const mediaId = payload.media_id_string || String(payload.media_id || "");
  if (!mediaId) throw new Error(`X media upload response did not include media_id: ${responseText}`);
  return mediaId;
}

function mentionTarget(author) {
  const match = String(author || "").match(/@?[A-Za-z0-9_]{1,15}/);
  if (!match) return "";
  return match[0].startsWith("@") ? match[0] : `@${match[0]}`;
}

function mentionTargetFromPostUrl(postUrl) {
  const match = String(postUrl || "").match(/x\.com\/([A-Za-z0-9_]{1,15})\/status\//);
  return match ? `@${match[1]}` : "";
}

async function notifyByMention(signal) {
  if (process.env.AUTO_REPLY_ENABLED !== "true") return { skipped: "AUTO_REPLY_ENABLED is not true" };
  const oauth2Token = process.env.X_USER_ACCESS_TOKEN;
  const oauth1 = oauth1Header("POST", "https://api.x.com/2/tweets");
  if (!oauth2Token && !oauth1) return { skipped: "X post credentials are not set" };
  const mention = mentionTargetFromPostUrl(signal.post_url) || mentionTarget(signal.author);
  if (!mention) return { skipped: "mention target not found" };
  let mediaId = null;
  try {
    mediaId = await uploadTweetImage(signal);
  } catch (error) {
    const log = {
      signal_id: signal.id,
      post_url: signal.post_url,
      reply_text: "",
      status: "media_upload_failed",
      response: JSON.stringify({ error: error.message })
    };
    await supabase("x_reply_logs", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify(log) });
    return { ok: false, error: error.message };
  }
  const text = notificationText(signal, mention);
  const response = await fetch("https://api.x.com/2/tweets", {
    method: "POST",
    headers: {
      Authorization: oauth2Token ? `Bearer ${oauth2Token}` : oauth1,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ text, media: { media_ids: [mediaId] } })
  });
  const responseText = await response.text();
  const log = {
    signal_id: signal.id,
    post_url: signal.post_url,
    reply_text: text,
    status: response.ok ? "mention_sent" : "mention_failed",
    response: responseText
  };
  await supabase("x_reply_logs", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify(log) });
  if (!response.ok) return { ok: false, error: `X mention ${response.status}: ${responseText}` };
  const payload = JSON.parse(responseText);
  return { ok: true, tweet_id: payload.data?.id || payload.id || "", raw: payload };
}

function authorized(req) {
  return requestAuthorized(req);
}

function runtimeStatus() {
  return {
    has_cron_secret: Boolean(process.env.CRON_SECRET),
    auto_reply_enabled: process.env.AUTO_REPLY_ENABLED === "true",
    has_x_oauth2_token: Boolean(process.env.X_USER_ACCESS_TOKEN),
    has_x_oauth1_credentials: Boolean(
      process.env.X_API_KEY &&
      process.env.X_API_KEY_SECRET &&
      process.env.X_ACCESS_TOKEN &&
      process.env.X_ACCESS_TOKEN_SECRET
    ),
    has_site_url: Boolean(process.env.SITE_URL),
    has_supabase: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY),
    has_xai: Boolean(process.env.XAI_API_KEY)
  };
}

function notificationStatus(notification = {}) {
  if (notification.ok === true && notification.tweet_id) return { state: "posted", id: notification.tweet_id, url: `https://x.com/i/web/status/${notification.tweet_id}` };
  if (notification.skipped) return { state: "skipped", reason: notification.skipped };
  if (notification.error) return { state: "failed", reason: notification.error };
  if (notification.data?.id || notification.id) {
    const id = notification.data?.id || notification.id;
    return { state: "posted", id, url: `https://x.com/i/web/status/${id}` };
  }
  if (notification.raw?.data?.id) return { state: "posted", id: notification.raw.data.id, url: `https://x.com/i/web/status/${notification.raw.data.id}` };
  return { state: "unknown" };
}

async function diagnosticsPayload() {
  const [signals, replyLogs, slotLogs] = await Promise.all([
    supabase("signals?select=id,created_at,published_at,post_url,image_url,status,author_analysis&order=created_at.desc&limit=5"),
    supabase("x_reply_logs?select=id,created_at,signal_id,post_url,status,response&order=created_at.desc&limit=10"),
    supabase("signal_pick_slots?select=date_key,slot_label,status,error,signal_id,updated_at&order=updated_at.desc&limit=20")
  ]);
  return {
    ok: true,
    diagnostics: true,
    runtime: runtimeStatus(),
    config: runtimeConfigStatus(),
    signals: (signals || []).map((signal) => ({
      id: signal.id,
      created_at: signal.created_at,
      published_at: signal.published_at,
      post_url: signal.post_url,
      has_image: Boolean(signal.image_url),
      image_url: signal.image_url,
      has_author_analysis: Boolean(String(signal.author_analysis || "").trim()),
      status: signal.status
    })),
    x_reply_logs: (replyLogs || []).map((log) => ({
      id: log.id,
      created_at: log.created_at,
      signal_id: log.signal_id,
      post_url: log.post_url,
      status: log.status,
      response: String(log.response || "").slice(0, 2000)
    })),
    slot_logs: (slotLogs || []).map((slot) => ({
      date_key: slot.date_key,
      slot_label: slot.slot_label,
      status: slot.status,
      error: slot.error,
      signal_id: slot.signal_id,
      updated_at: slot.updated_at
    }))
  };
}

async function publishSignalsForDecision(decision, metrics, selectedUrls) {
  const results = [];
  const errors = [];
  const targetCount = SIGNALS_PER_PICKUP;
  const searchLimit = MAX_SEARCH_CALLS_PER_PICKUP;

  let attempts = 0;
  while (results.length < targetCount && attempts < searchLimit) {
    attempts += 1;
    try {
      const candidate = await findSignalCandidate(selectedUrls, {
        requireHighFollower: decision.high_follower,
        audience: decision.audience,
        language: decision.language
      }, metrics);
      selectedUrls.push(candidate.post_url);
      const existing = await findExistingSignal(candidate.post_url);
      if (existing?.image_url) {
        errors.push({ index: attempts - 1, error: `Candidate already archived: ${candidate.post_url}` });
        continue;
      }
      candidate.author_analysis = await generateAuthorAnalysisForCandidate(candidate, metrics);
      await upsertSignalAuthorAnalysis(candidate, decision);
      candidate.reply_text = await generateReplyTextForCandidate(candidate, metrics);

      const signalId = makeSignalId(candidate.post_url);
      const artwork = await generateArtwork(candidate, signalId, metrics);
      const signal = await insertSignal(candidate, decision, artwork);
      const notification = signal.cached ? { skipped: "signal already exists" } : await notifyByMention(signal);
      const notification_state = notificationStatus(notification);
      if (!signal.cached) {
        posthog.capture({
          distinctId: "honne-system",
          event: "signal published",
          properties: {
            signal_id: signal.id,
            post_url: signal.post_url,
            author: signal.author,
            author_followers: candidate.author_followers,
            category: candidate.category,
            slot: decision.slot,
            date: decision.date,
            high_follower: Boolean(decision.high_follower),
            forced: Boolean(decision.forced),
          },
        });
      }
      if (notification_state.state === "posted") {
        posthog.capture({
          distinctId: "honne-system",
          event: "x notification sent",
          properties: {
            signal_id: signal.id,
            tweet_id: notification_state.id,
          },
        });
      } else if (notification_state.state === "failed") {
        posthog.capture({
          distinctId: "honne-system",
          event: "x notification failed",
          properties: {
            signal_id: signal.id,
            reason: notification_state.reason,
          },
        });
      }
      results.push({
        signal_id: signal.id,
        post_url: signal.post_url,
        author: signal.author,
        author_followers: candidate.author_followers,
        high_follower: Boolean(decision.high_follower),
        cached: Boolean(signal.cached),
        artwork: {
          cached: Boolean(artwork.cached),
          prompt_hash: artwork.prompt_hash,
          variation: artwork.variation,
          mime_type: artwork.mime_type
        },
        image_url: signal.image_url,
        signal_url: process.env.SITE_URL ? `${process.env.SITE_URL.replace(/\/$/, "")}/#/signals/${signal.id}` : "",
        notification_state,
        notification
      });
    } catch (error) {
      errors.push({ index: attempts - 1, error: error.message });
    }
  }

  return { results, errors, attempts };
}

module.exports = async function handler(req, res) {
  if (!authorized(req)) return json(res, 401, { ok: false, error: "Unauthorized" });
  if (req.query?.diagnostics === "1") {
    try {
      return json(res, 200, await diagnosticsPayload());
    } catch (error) {
      return json(res, 500, { ok: false, diagnostics: true, error: error.message, runtime: runtimeStatus() });
    }
  }
  let decision = currentSlotDecision();
  const forced = req.query?.force === "1";
  const forcedHighFollower = req.query?.highFollower === "1" || req.query?.high_follower === "1";
  const forcedAudience = forced ? (req.query?.audience || "") : "";
  const forcedLanguage = forced ? normalizeRuntimeLanguage(req.query?.lang || req.query?.language || "") : "";
  decision.forced = forced;
  if (forcedAudience) decision.audience = forcedAudience;
  if (forcedLanguage) decision.language = forcedLanguage;
  if (forced) {
    decision.high_follower = forcedHighFollower;
    decision.slot = makeForceSlot(req, decision);
    decision.selected = true;
  }
  if (req.query?.dryRun === "1") return json(res, 200, { ok: true, dry_run: true, decision, runtime: runtimeStatus() });
  if (!forced && !schedulerAuthorized(req)) {
    return json(res, 200, {
      ok: true,
      skipped: "normal pickups require a cloud scheduler request; use force=1 for test posts",
      decision,
      runtime: runtimeStatus()
    });
  }
  if (SCHEDULED_PICKUPS_PAUSED && !forced) {
    return json(res, 200, { ok: true, skipped: "scheduled pickups paused", decision });
  }
  if (!forced && SCHEDULED_PICKUPS_START_DATE && decision.date < SCHEDULED_PICKUPS_START_DATE) {
    return json(res, 200, { ok: true, skipped: "scheduled pickups not started", start_date: SCHEDULED_PICKUPS_START_DATE, decision });
  }
  if (!forced && !decision.active) return json(res, 200, { ok: true, skipped: "outside JST pickup window", decision });

  const decisions = forced ? [decision] : await resolveDueDecisions(decision);
  if (!forced && !decisions.length) return json(res, 200, { ok: true, skipped: "not one of today's selected random pickup times", decision });
  decision = decisions[0];
  decision.forced = forced;

  const metrics = createCostMetrics();
  const selectedUrls = [];
  const allResults = [];
  const allErrors = [];
  const runs = [];

  try {
    selectedUrls.push(...await recentSignalUrls());
    for (const item of decisions) {
      if (!forced && await dailyPickupLimitReached(item)) {
        posthog.capture({
          distinctId: "honne-system",
          event: "daily pickup limit reached",
          properties: {
            date: item.date,
            max_pickups: TOTAL_DAILY_PICKS,
          },
        });
        runs.push({ decision: item, skipped: "daily pickup limit reached" });
        break;
      }
      if (await slotAlreadyHandled(item)) {
        runs.push({ decision: item, skipped: "slot already handled" });
        continue;
      }
      if (!await claimSlot(item)) {
        runs.push({ decision: item, skipped: "slot already claimed" });
        continue;
      }

      const run = await publishSignalsForDecision(item, metrics, selectedUrls);
      if (!run.results.length) {
        const message = run.errors.map((entry) => entry.error).join(" / ") || "No signals were published.";
        await markSlot(item, "failed", { error: message }).catch(() => {});
        allErrors.push(...run.errors.map((entry) => ({ ...entry, slot: item.slot })));
        runs.push({ decision: item, count: 0, search_calls: run.attempts, errors: run.errors });
        continue;
      }

      await markSlot(item, run.errors.length ? "published_with_errors" : "published", { signal_id: run.results[0].signal_id });
      allResults.push(...run.results.map((result) => ({ ...result, slot: item.slot })));
      allErrors.push(...run.errors.map((entry) => ({ ...entry, slot: item.slot })));
      runs.push({ decision: item, count: run.results.length, search_calls: run.attempts, errors: run.errors });
    }

    if (!allResults.length) throw new Error(allErrors.map((item) => item.error).join(" / ") || "No signals were published.");
    captureAiUsage("success", decision, metrics, {
      signal_count: allResults.length,
      error_count: allErrors.length,
      search_calls: runs.reduce((total, run) => total + (run.search_calls || 0), 0)
    });
    await posthog.shutdown();
    return json(res, 200, {
      ok: true,
      decision,
      count: allResults.length,
      notification_summary: {
        posted: allResults.filter((item) => item.notification_state?.state === "posted").length,
        skipped: allResults.filter((item) => item.notification_state?.state === "skipped").length,
        failed: allResults.filter((item) => item.notification_state?.state === "failed").length,
        unknown: allResults.filter((item) => item.notification_state?.state === "unknown").length
      },
      runtime: runtimeStatus(),
      limits: {
        max_pickups: TOTAL_DAILY_PICKS,
        max_catch_up_pickups: MAX_CATCH_UP_PICKUPS_PER_RUN,
        max_search_calls: MAX_SEARCH_CALLS_PER_PICKUP,
        search_calls: runs.reduce((total, run) => total + (run.search_calls || 0), 0)
      },
      runs,
      signals: allResults,
      errors: allErrors,
      metrics
    });
  } catch (error) {
    posthog.captureException(error, "honne-system", { slot: decision.slot, date: decision.date, forced: Boolean(decision.forced) });
    posthog.capture({
      distinctId: "honne-system",
      event: "signal pickup failed",
      properties: {
        error: error.message,
        slot: decision.slot,
        date: decision.date,
        forced: Boolean(decision.forced),
      },
    });
    captureAiUsage("failed", decision, metrics, {
      error: error.message,
      error_count: allErrors.length
    });
    await posthog.shutdown();
    await markSlot(decision, "failed", { error: error.message }).catch(() => {});
    return json(res, 500, { ok: false, decision, runs, errors: allErrors, error: error.message, runtime: runtimeStatus(), metrics });
  }
};

module.exports._private = { currentSlotDecision, selectedSlotsForDate, allSlots };
