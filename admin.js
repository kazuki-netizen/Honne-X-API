const DEFAULT_ENDPOINT = "https://honne-exhibition.vercel.app/api/pick-signal";
const SETTINGS_KEY = "honne-admin-settings";
const SECRET_KEY = "honne-admin-secret";
const LAST_RUN_KEY = "honne-admin-last-run";

const promptMeta = {
  search: {
    title: "探索プロンプト",
    description: "X searchで候補URLを拾うための条件です。ここはコストと候補品質に直結します。"
  },
  highFollowerSearch: {
    title: "高フォロワー探索プロンプト",
    description: "フォロワー下限指定時に探索プロンプトへ追加される条件です。探索プロンプト自体より優先せず、追加条件として扱われます。"
  },
  selection: {
    title: "抽出プロンプト",
    description: "oEmbed確認済み候補から1件を選び、Honne構造へ翻訳する条件です。"
  },
  selectionContract: {
    title: "抽出JSON仕様",
    description: "抽出モデルに必ず返させるJSONキーと検証条件です。ここもダッシュボード設定として本番へ書き出されます。"
  },
  authorAnalysis: {
    title: "作者分析プロンプト",
    description: "採用ポストの作者プロフィールと他の投稿を分析し、その分析結果を返信生成へ渡すための指示です。空欄なら実行しません。"
  },
  reply: {
    title: "返信テキスト生成プロンプト",
    description: "採用後にXへ投稿する短い返信文を生成するための指示です。selection後に独立して実行されます。"
  },
  artwork: {
    title: "絵生成プロンプト",
    description: "採用後に1枚だけ生成する画像の方向性です。"
  },
  imageGuard: {
    title: "画像禁止事項プロンプト",
    description: "画像内に文字やロゴを出さないための禁止事項です。"
  }
};

const promptPlaceholders = {
  search: [
    "{{language_settings}}",
    "{{policy}}",
    "{{runtime_filters}}",
    "{{high_follower_search}}",
    "{{high_follower_threshold}}",
    "{{audience}}",
    "{{excluded_urls}}",
    "{{fallback_queries}}"
  ],
  highFollowerSearch: [
    "{{high_follower_threshold}}",
    "{{audience}}",
    "{{runtime_filters}}"
  ],
  selection: [
    "{{verified_candidates}}",
    "{{selection_contract}}",
    "{{language_settings}}",
    "{{display_language}}",
    "{{candidate_count}}"
  ],
  selectionContract: [
    "{{verified_candidates}}",
    "{{language_settings}}",
    "{{display_language}}",
    "{{candidate_count}}"
  ],
  authorAnalysis: [
    "{{selected_post_context}}",
    "{{public_author_context}}",
    "{{author}}",
    "{{original_post}}",
    "{{surface_words}}",
    "{{honne}}",
    "{{human_translation}}",
    "{{motion}}",
    "{{category}}"
  ],
  reply: [
    "{{selected_post_context}}",
    "{{author_analysis}}",
    "{{author_analysis_source}}",
    "{{current_reply_text}}",
    "{{author}}",
    "{{original_post}}",
    "{{surface_words}}",
    "{{honne}}",
    "{{human_translation}}",
    "{{motion}}",
    "{{category}}"
  ],
  artwork: [
    "{{original_post}}",
    "{{surface_words}}",
    "{{honne}}",
    "{{human_translation}}",
    "{{motion}}",
    "{{category}}",
    "{{author}}",
    "{{reply_text}}"
  ],
  imageGuard: [
    "{{original_post}}",
    "{{surface_words}}",
    "{{honne}}",
    "{{human_translation}}",
    "{{motion}}",
    "{{category}}",
    "{{author}}",
    "{{reply_text}}"
  ]
};
const defaultConfig = {
  prompts: {
    search: `SNSから、以下の特徴を持つ日本語の「静かな独白」の候補を複数探してください。

探すもの:
1. 承認欲求や拡散を目的としていない、純度の高い個人の呟き
2. 身体感覚、たとえば光、温度、音、質感、重さに基づいた日常の描写
3. 繰り返される日常の中にある、微かなズレや執着が感じられるもの
4. 社会的な役割の言葉ではなく、その人自身の体温が宿った言葉

NG:
- 政治、ニュースへの反応、宣伝、告知、キャンペーン、過度な自虐、攻撃的な内容、流行語の多用
- リプライ
- 動画投稿、または意味が動画に依存する投稿
- 投稿者を分析、診断、分類、暴露するような扱い

引用投稿は、表示されている本文だけで静かな独白として成立する場合のみ可。
投稿は公開情報として扱い、その人の人格全体の証拠として扱わないでください。
毎回、できるだけ違う作者、違う日常感覚、違う沈黙を選んでください。

実在確認:
- x_search の検索結果に実在する公開X投稿URLだけを、そのまま正確に列挙してください。
- ユーザー名や status ID を推測・生成・補完しないでください。
- URLを確実に確認できない場合は、その候補を捨てて別の投稿を探してください。
- 可能なら6から8件の候補URLを出してください。

実行時データ:
{{language_settings}}

採用/除外ポリシー:
{{policy}}

実行時フィルター:
{{runtime_filters}}

フォロワー下限指定時の追加条件:
{{high_follower_search}}

既に採用済みで除外するURL:
{{excluded_urls}}

フォールバック検索語:
{{fallback_queries}}

Return only candidate X post URLs, one per line. Do not include notes or markdown.`,
    highFollowerSearch: `フォロワー下限指定時の追加条件:
- 著者が指定フォロワー下限以上である可能性が高い公開X投稿URLを多めに探す。
- ただし探索プロンプトの採用/除外条件を上書きしない。
- フォロワー数の説明ではなく、検証可能な実在URLを優先する。
- アイドル、芸能、スポーツ、ファンアカウント等を避けたい場合は、ここに明示する。`,
    selection: `以下は oEmbed で実在確認済みの公開X投稿候補です。この候補リストの中から、日本語の「静かな独白」として最も合うものを1件だけ選んでください。

候補リスト:
{{verified_candidates}}

重要:
- post_url は候補リストにあるURLを完全一致で返してください。
- original_post は候補リストにある original_post をそのまま返してください。
- 候補リストにないURL、本文、作者を作らないでください。
- 相手を分析・診断せず、その言葉から立ち上がった景色を報告する距離感で書いてください。

Return only JSON with these exact keys:
author, author_followers, post_url, original_post, category, motion, surface_words, honne, human_translation, reply_text, hashtags

Writing rules:
- original_post: keep the original post text exactly as found.
- surface_words: 表面上の内容を短く忠実に抽出。創作しない。
- honne: その人が自分でも気づいていないかもしれない「本当の声」の輪郭。分析や診断ではなく、言葉から立ち上がった景色として、やわらかく一人称で書く。
- human_translation: 「私は、」で始まる一文。投稿の要約ではなく、奥にある静かな必要を翻訳する。
- reply_text: 返信生成プロンプトで最終生成するため、候補段階では空文字または短い下書きに留める。
- motion: 8から18文字程度の自然な観察ラベル。
- hashtags: 感情テーマと分類に基づく3から6個。`,
    selectionContract: `Return only JSON with these exact keys:
author, author_followers, post_url, original_post, category, motion, surface_words, honne, human_translation, reply_text, hashtags

必須条件:
- post_url は候補リスト内のURLと完全一致。
- original_post は候補リスト内の original_post と完全一致。
- 候補リストにないURL、本文、作者を作らない。
- author_followers は整数。正確に不明な場合は確認できる範囲の推定値。
- JSON以外の文章、markdown、説明文を返さない。`,
    authorAnalysis: "",
    reply: `対象ポスト:
{{selected_post_context}}

作者分析:
{{author_analysis}}

現在の返信候補:
{{current_reply_text}}

出力:
- Xへ投稿する返信文だけを書く。
- 作者分析の内容を直接説明しない。
- 元ポストへの自然な返信として成立させる。
- JSON、markdown、説明文は返さない。`,
    artwork: `入力された投稿文から、その人の視界に映っているはずの「世界の解像度」を抽出して、その人の中の時間軸や場所などを汲み取り、1枚の絵にする。みんなが素敵だなと思う絵にすること。

NG:
・気持ち悪さを感じるような絵にはしないこと
・ひとつのポストで、展覧会のような複数の絵にしないこと
・元ポストの情景と異なるものにしないこと`,
    imageGuard: `Do not render readable characters, Japanese text, English text, handwriting, captions, signs, labels, numbers, logos, UI, screenshots, or watermarks anywhere in the image.
Do not make an infographic, poster, comic page, document, book cover, quote card, menu, signboard, or social media screenshot.
Do not include typography-like strokes, fake letters, pseudo-text, calligraphy, subtitles, speech balloons, or text boxes.
Do not include portraits or identifiable people unless the dashboard artwork prompt explicitly allows it.
Do not imitate a specific living artist, brand, copyrighted character, or famous artwork.`
  },
  policy: {
    positive: `承認欲求や拡散目的ではない個人の呟き
身体感覚がある日常描写
繰り返しの生活の中にある微かなズレ
社会的役割ではなく本人の体温が宿る言葉
単体の本文だけで成立する公開投稿`,
    negative: `政治、ニュース反応、宣伝、告知
過度な自虐、攻撃、晒し、診断が必要な投稿
リプライ、動画依存、画像だけで意味が成立する投稿
流行語やミームに強く依存する投稿
投稿者の人格全体を推測させる扱い`,
    notes: `検索は候補URLだけを拾う。
実在確認はoEmbedで行う。
選定モデルには確認済み候補だけを渡す。
画像生成は採用後に1枚だけ。`
  },
  museumDefinition: {
    purpose: "",
    experience: ""
  },
  languageSettings: {
    source_language: "Japanese",
    x_search_lang: "ja",
    output_language: "Japanese",
    selection_language_rule: "Select Japanese quiet monologue posts. Keep original_post exactly as found.",
    fallback_queries: {
      default: [
        "(雨 OR 朝 OR 夜 OR 電車 OR 音 OR 光 OR 眠い OR 帰り道)",
        "(寒い OR 暑い OR 窓 OR 部屋 OR 散歩 OR 夕方 OR 生活)"
      ],
      business_it: [
        "(仕事 OR 開発 OR AI OR プロダクト OR 経営 OR エンジニア)",
        "(スタートアップ OR 技術 OR 研究 OR デザイン OR 投資)"
      ]
    }
  }
};

const languageModePresets = {
  japanese: {
    source_language: "Japanese",
    x_search_lang: "ja",
    output_language: "Japanese",
    selection_language_rule: "Select Japanese quiet monologue posts. Keep original_post exactly as found.",
    fallback_queries: {
      default: [
        "(雨 OR 朝 OR 夜 OR 電車 OR 音 OR 光 OR 眠い OR 帰り道)",
        "(寒い OR 暑い OR 窓 OR 部屋 OR 散歩 OR 夕方 OR 生活)"
      ],
      business_it: [
        "(仕事 OR 開発 OR AI OR プロダクト OR 経営 OR エンジニア)",
        "(スタートアップ OR 技術 OR 研究 OR デザイン OR 投資)"
      ]
    }
  },
  multilingual: {
    source_language: "multilingual",
    x_search_lang: "",
    output_language: "Japanese",
    selection_language_rule: "Select the best quiet monologue regardless of source language. Keep original_post exactly in its original source language. Write generated interpretation fields in Japanese.",
    fallback_queries: {
      default: [
        "(quiet OR tired OR morning OR night OR train OR room OR rain OR light OR lonely OR home OR work OR sleep)",
        "(生活 OR 朝 OR 夜 OR 電車 OR 音 OR 光 OR 部屋 OR 帰り道 OR 眠い)"
      ],
      business_it: [
        "(startup OR AI OR product OR engineering OR work OR founder OR design OR research OR investing)",
        "(仕事 OR 開発 OR AI OR プロダクト OR 経営 OR エンジニア OR 投資)"
      ]
    }
  }
};

function cloneConfig(value) {
  if (typeof structuredClone === "function") return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
}

function readJsonStorage(storage, key, fallback = null) {
  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

let state = cloneConfig(defaultConfig);
let activePrompt = "search";
let runStartedAt = null;
let languageModeExplicitlySelected = false;

const $ = (selector) => document.querySelector(selector);

function setStatus(text, mode = "idle") {
  $("#statusText").textContent = text;
  const dot = document.querySelector(".status-dot");
  dot.className = `status-dot ${mode}`;
}

function readSettings() {
  const saved = readJsonStorage(localStorage, SETTINGS_KEY, {});
  return {
    endpoint: saved.endpoint || DEFAULT_ENDPOINT,
    idempotencyPrefix: saved.idempotencyPrefix || "admin-local",
    audience: saved.audience || "",
    secret: sessionStorage.getItem(SECRET_KEY) || ""
  };
}

function writeSettings() {
  const settings = {
    endpoint: $("#endpointInput").value.trim() || DEFAULT_ENDPOINT,
    idempotencyPrefix: $("#idempotencyPrefixInput").value.trim() || "admin-local",
    audience: $("#audienceInput").value
  };
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  sessionStorage.setItem(SECRET_KEY, $("#secretInput").value);
  setStatus("接続設定を保存しました", "ok");
  refreshSchedule();
}

function applySettings() {
  const settings = readSettings();
  $("#endpointInput").value = settings.endpoint;
  $("#secretInput").value = settings.secret;
  $("#idempotencyPrefixInput").value = settings.idempotencyPrefix;
  $("#audienceInput").value = settings.audience;
}

async function loadConfig() {
  try {
    const response = await fetch("/api/local/config");
    if (!response.ok) throw new Error(`config ${response.status}`);
    const payload = await response.json();
    if (!sessionStorage.getItem(SECRET_KEY) && payload.local_secret) {
      sessionStorage.setItem(SECRET_KEY, payload.local_secret);
      $("#secretInput").value = payload.local_secret;
    }
    if (payload.config) state = mergeConfig(defaultConfig, payload.config);
  } catch {
    const saved = readJsonStorage(localStorage, "honne-admin-config");
    if (saved) state = mergeConfig(defaultConfig, saved);
  }
  renderPrompt();
  renderLanguageSettings();
  renderPolicy();
  renderMuseumDefinition();
  renderConfigPreview();
}

function mergeConfig(base, next) {
  return {
    prompts: { ...base.prompts, ...(next.prompts || {}) },
    policy: { ...base.policy, ...(next.policy || {}) },
    museumDefinition: mergeMuseumDefinition(base.museumDefinition, next.museumDefinition),
    languageSettings: mergeLanguageSettings(base.languageSettings, next.languageSettings)
  };
}

function mergeMuseumDefinition(base, next = {}) {
  if (!next || typeof next !== "object" || Array.isArray(next)) return cloneConfig(base);
  return {
    purpose: typeof next.purpose === "string" ? next.purpose : base.purpose,
    experience: typeof next.experience === "string" ? next.experience : base.experience
  };
}

function mergeLanguageSettings(base, next = {}) {
  if (!next || typeof next !== "object" || Array.isArray(next)) return cloneConfig(base);
  const fallbackQueries = next.fallback_queries && typeof next.fallback_queries === "object" && !Array.isArray(next.fallback_queries)
    ? next.fallback_queries
    : {};
  return {
    source_language: typeof next.source_language === "string" && next.source_language.trim() ? next.source_language : base.source_language,
    x_search_lang: typeof next.x_search_lang === "string" ? next.x_search_lang.trim() : base.x_search_lang,
    output_language: typeof next.output_language === "string" && next.output_language.trim() ? next.output_language : base.output_language,
    selection_language_rule: typeof next.selection_language_rule === "string" && next.selection_language_rule.trim()
      ? next.selection_language_rule
      : base.selection_language_rule,
    fallback_queries: {
      default: nonEmptyStringArray(fallbackQueries.default, base.fallback_queries.default),
      business_it: nonEmptyStringArray(fallbackQueries.business_it, base.fallback_queries.business_it)
    }
  };
}

function nonEmptyStringArray(value, fallback) {
  return Array.isArray(value) && value.some((item) => typeof item === "string" && item.trim())
    ? value.filter((item) => typeof item === "string" && item.trim()).map((item) => item.trim())
    : cloneConfig(fallback);
}

function promptsRequestJapaneseOnly() {
  const search = state.prompts?.search || "";
  const selection = state.prompts?.selection || "";
  const combined = `${search}\n${selection}`;
  return /日本語/.test(combined) && !/多言語|multilingual|regardless of source language/i.test(combined);
}

function querySetLooksMultilingual(fallbackQueries) {
  const values = [
    ...(fallbackQueries?.default || []),
    ...(fallbackQueries?.business_it || [])
  ];
  return values.some((value) => /[A-Za-z]{3,}/.test(String(value || "")));
}

function syncLanguageSettingsFromPrompts() {
  if (languageModeExplicitlySelected) return false;
  if (!promptsRequestJapaneseOnly()) return false;
  const current = state.languageSettings || {};
  const fallbackQueries = querySetLooksMultilingual(current.fallback_queries)
    ? cloneConfig(languageModePresets.japanese.fallback_queries)
    : (current.fallback_queries || cloneConfig(languageModePresets.japanese.fallback_queries));
  const next = mergeLanguageSettings(languageModePresets.japanese, {
    ...current,
    ...languageModePresets.japanese,
    fallback_queries: fallbackQueries
  });
  const changed = JSON.stringify(state.languageSettings || {}) !== JSON.stringify(next);
  state.languageSettings = next;
  return changed;
}

function detectLanguageMode(settings = state.languageSettings || {}) {
  const source = String(settings.source_language || "").trim().toLowerCase();
  const searchLang = String(settings.x_search_lang || "").trim().toLowerCase();
  const rule = String(settings.selection_language_rule || "").toLowerCase();
  if (source === "japanese" && searchLang === "ja" && !/multilingual|regardless of source language/.test(rule)) return "japanese";
  if ((source === "multilingual" || !searchLang) && /multilingual|regardless of source language/.test(rule)) return "multilingual";
  return "custom";
}

function renderLanguageControls() {
  const settings = state.languageSettings || {};
  const modeInput = $("#languageModeInput");
  if (!modeInput) return;
  modeInput.value = detectLanguageMode(settings);
  $("#sourceLanguageInput").value = settings.source_language || "";
  $("#xSearchLangInput").value = settings.x_search_lang || "";
  $("#outputLanguageInput").value = settings.output_language || "";
  $("#selectionLanguageRuleInput").value = settings.selection_language_rule || "";
}

function applyLanguageMode(mode) {
  if (!languageModePresets[mode]) return;
  state.languageSettings = mergeLanguageSettings(defaultConfig.languageSettings, cloneConfig(languageModePresets[mode]));
  renderLanguageSettings();
  renderConfigPreview();
}

function captureLanguageControls() {
  try {
    languageModeExplicitlySelected = true;
    const next = mergeLanguageSettings(defaultConfig.languageSettings, {
      ...(state.languageSettings || {}),
      source_language: $("#sourceLanguageInput").value.trim() || defaultConfig.languageSettings.source_language,
      x_search_lang: $("#xSearchLangInput").value.trim(),
      output_language: $("#outputLanguageInput").value.trim() || defaultConfig.languageSettings.output_language,
      selection_language_rule: $("#selectionLanguageRuleInput").value.trim() || defaultConfig.languageSettings.selection_language_rule
    });
    validateLanguageSettings(next);
    state.languageSettings = next;
    $("#languageModeInput").value = detectLanguageMode(next);
    $("#languageSettingsTextarea").value = JSON.stringify(state.languageSettings, null, 2);
    $("#languageSettingsError").textContent = "";
    renderConfigPreview();
    return true;
  } catch (error) {
    $("#languageSettingsError").textContent = error.message;
    return false;
  }
}

function prepareConfigForPersistence() {
  const languageChanged = syncLanguageSettingsFromPrompts();
  if (languageChanged) renderLanguageSettings();
}

async function persistConfig() {
  prepareConfigForPersistence();
  localStorage.setItem("honne-admin-config", JSON.stringify(state));
  try {
    await fetch("/api/local/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ config: state })
    });
  } catch {
    // Static file fallback keeps localStorage as the source.
  }
  renderConfigPreview();
  setStatus("ローカル設定を保存しました", "ok");
}

function localAdminFetchError(error) {
  const message = error?.message || "";
  if (message === "Failed to fetch" || message.includes("NetworkError") || message.includes("Load failed")) {
    return new Error("ローカル管理サーバーに接続できません。`npm run admin` を起動して、http://127.0.0.1:4174/admin.html から開いてください。");
  }
  return error;
}

async function fetchLocalAdmin(path, options = {}) {
  try {
    return await fetch(path, options);
  } catch (error) {
    throw localAdminFetchError(error);
  }
}

async function applyProductionConfig() {
  capturePrompt();
  if (!captureLanguageSettings()) {
    throw new Error($("#languageSettingsError").textContent || "言語設定を直してください");
  }
  capturePolicy();
  captureMuseumDefinition();
  await persistConfig();
  const response = await fetchLocalAdmin("/api/local/production-config", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ config: state })
  });
  const payload = await response.json();
  if (!response.ok || payload.ok === false) throw new Error(payload.error || "本番設定への反映に失敗しました");
  setStatus("本番設定ファイルへ反映しました", "ok");
  $("#runResult").textContent = JSON.stringify({
    ok: true,
    message: "config/pick-signal-config.json を現在のダッシュボード設定で置き換えました。pushしてdeployで本番へ反映されます。",
    local_path: payload.local_path,
    production_path: payload.production_path
  }, null, 2);
}

async function refreshGitStatus() {
  const response = await fetchLocalAdmin("/api/local/git-status");
  const payload = await response.json();
  $("#deployPreview").textContent = JSON.stringify(payload, null, 2);
  setStatus(payload.ok ? "git statusを更新しました" : "git statusエラー", payload.ok ? "ok" : "error");
  return payload;
}

async function pushProductionConfig() {
  capturePrompt();
  if (!captureLanguageSettings()) {
    throw new Error($("#languageSettingsError").textContent || "言語設定を直してください");
  }
  capturePolicy();
  captureMuseumDefinition();
  await persistConfig();
  const message = $("#commitMessageInput").value.trim() || "Update pickup production config";
  setStatus("ダッシュボード設定で本番ファイルを置き換えてpush/deploy中", "loading");
  const response = await fetchLocalAdmin("/api/local/push-production-config", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, config: state })
  });
  const payload = await response.json();
  $("#deployPreview").textContent = JSON.stringify(payload, null, 2);
  if (!response.ok || payload.ok === false) throw new Error(payload.error || "pushに失敗しました");
  setStatus(payload.skipped ? "本番設定は変更なし: deployを起動しました" : "本番設定を置き換えてpushしました", "ok");
  return payload;
}

async function triggerDeploy() {
  setStatus("deploy workflowを起動中", "loading");
  const response = await fetchLocalAdmin("/api/local/deploy", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}"
  });
  const payload = await response.json();
  $("#deployPreview").textContent = JSON.stringify(payload, null, 2);
  if (!response.ok || payload.ok === false) throw new Error(payload.error || "deploy起動に失敗しました");
  setStatus("deploy workflowを起動しました", "ok");
  return payload;
}

function renderPrompt() {
  const meta = promptMeta[activePrompt];
  $("#promptTextarea").value = state.prompts[activePrompt] || "";
  $("#promptTitle").textContent = meta.title;
  $("#promptDescription").textContent = meta.description;
  $("#promptChars").textContent = String($("#promptTextarea").value.length);
  $("#promptPlaceholders").textContent = (promptPlaceholders[activePrompt] || []).join(" / ") || "-";
  document.querySelectorAll(".tab-button").forEach((button) => {
    button.classList.toggle("active", button.dataset.promptTab === activePrompt);
  });
}

function renderPolicy() {
  $("#positivePolicy").value = state.policy.positive || "";
  $("#negativePolicy").value = state.policy.negative || "";
  $("#operatorNotes").value = state.policy.notes || "";
}

function capturePrompt() {
  state.prompts[activePrompt] = $("#promptTextarea").value;
  $("#promptChars").textContent = String($("#promptTextarea").value.length);
  if (activePrompt === "search" || activePrompt === "selection") {
    const languageChanged = syncLanguageSettingsFromPrompts();
    if (languageChanged) renderLanguageSettings();
  }
  renderConfigPreview();
}

function capturePolicy() {
  state.policy.positive = $("#positivePolicy").value;
  state.policy.negative = $("#negativePolicy").value;
  state.policy.notes = $("#operatorNotes").value;
  renderConfigPreview();
}

function renderMuseumDefinition() {
  $("#museumPurpose").value = state.museumDefinition.purpose || "";
  $("#museumExperience").value = state.museumDefinition.experience || "";
}

function captureMuseumDefinition() {
  state.museumDefinition.purpose = $("#museumPurpose").value;
  state.museumDefinition.experience = $("#museumExperience").value;
  renderConfigPreview();
}

function validateLanguageSettings(settings) {
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) throw new Error("languageSettings はobjectにしてください");
  ["source_language", "output_language", "selection_language_rule"].forEach((key) => {
    if (typeof settings[key] !== "string" || !settings[key].trim()) throw new Error(`${key} が必要です`);
  });
  if (typeof settings.x_search_lang !== "string") throw new Error("x_search_lang は文字列にしてください。多言語なら空文字にしてください");
  if (!settings.fallback_queries || typeof settings.fallback_queries !== "object" || Array.isArray(settings.fallback_queries)) {
    throw new Error("fallback_queries が必要です");
  }
  ["default", "business_it"].forEach((key) => {
    if (!Array.isArray(settings.fallback_queries[key]) || !settings.fallback_queries[key].every((item) => typeof item === "string" && item.trim())) {
      throw new Error(`fallback_queries.${key} は空でない文字列配列にしてください`);
    }
  });
}

function renderLanguageSettings() {
  renderLanguageControls();
  $("#languageSettingsTextarea").value = JSON.stringify(state.languageSettings, null, 2);
  $("#languageSettingsError").textContent = "";
}

function captureLanguageSettings() {
  try {
    languageModeExplicitlySelected = true;
    const raw = $("#languageSettingsTextarea").value.trim();
    const languageSettings = raw ? JSON.parse(raw) : cloneConfig(defaultConfig.languageSettings);
    validateLanguageSettings(languageSettings);
    state.languageSettings = languageSettings;
    renderLanguageControls();
    $("#languageSettingsError").textContent = "";
    renderConfigPreview();
    return true;
  } catch (error) {
    $("#languageSettingsError").textContent = error.message;
    return false;
  }
}

function syncVisibleTextEditors() {
  const promptTextarea = $("#promptTextarea");
  if (promptTextarea && state.prompts && activePrompt) {
    state.prompts[activePrompt] = promptTextarea.value;
    $("#promptChars").textContent = String(promptTextarea.value.length);
  }
  if ($("#positivePolicy") && state.policy) {
    state.policy.positive = $("#positivePolicy").value;
    state.policy.negative = $("#negativePolicy").value;
    state.policy.notes = $("#operatorNotes").value;
  }
  if ($("#museumPurpose") && state.museumDefinition) {
    state.museumDefinition.purpose = $("#museumPurpose").value;
    state.museumDefinition.experience = $("#museumExperience").value;
  }
}

function renderImageProcessPreview() {
  const process = {
    deployTarget: "config/pick-signal-config.json",
    promptStages: [
      "prompts.search",
      "prompts.highFollowerSearch",
      "prompts.selection",
      "prompts.selectionContract",
      "prompts.authorAnalysis",
      "prompts.reply",
      "prompts.artwork",
      "prompts.imageGuard"
    ],
    dashboardEditable: {
      search: "Prompts > 探索",
      highFollowerSearch: "Prompts > 高フォロワー探索",
      selection: "Prompts > 抽出",
      selectionContract: "Prompts > 抽出JSON仕様",
      authorAnalysis: "Prompts > 作者分析",
      reply: "Prompts > 返信",
      artworkPrompt: "Prompts > 絵",
      imageGuard: "Prompts > 画像禁止事項"
    },
    supportedPlaceholders: promptPlaceholders,
    placeholderSource: "探索条件、確認済み候補、採用された元ポスト、作者分析、Supabaseの作者分析結果",
    currentValues: {
      search: state.prompts.search || "",
      highFollowerSearch: state.prompts.highFollowerSearch || "",
      selection: state.prompts.selection || "",
      selectionContract: state.prompts.selectionContract || "",
      authorAnalysis: state.prompts.authorAnalysis || "",
      reply: state.prompts.reply || "",
      artwork: state.prompts.artwork || "",
      imageGuard: state.prompts.imageGuard || ""
    }
  };
  const preview = $("#imageProcessPreview");
  if (preview) preview.textContent = JSON.stringify(process, null, 2);
}

function renderConfigPreview() {
  syncVisibleTextEditors();
  renderImageProcessPreview();
  $("#configPreview").textContent = JSON.stringify(state, null, 2);
}

function setRunning(isRunning, mode = "-") {
  $("#normalRunButton").disabled = isRunning;
  $("#forceRunButton").disabled = isRunning;
  $("#refreshScheduleButton").disabled = isRunning;
  $("#runState").textContent = isRunning ? "running" : "idle";
  $("#runMode").textContent = mode;
  if (isRunning) {
    runStartedAt = new Date();
    $("#runStarted").textContent = runStartedAt.toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    $("#runDuration").textContent = "計測中";
  } else if (runStartedAt) {
    const seconds = Math.max(0, Math.round((Date.now() - runStartedAt.getTime()) / 1000));
    $("#runDuration").textContent = `${seconds}s`;
    runStartedAt = null;
  }
}

function notificationFailureReason(payload) {
  const signals = Array.isArray(payload.signals) ? payload.signals : [];
  const failed = signals.find((signal) => signal.notification_state?.state === "failed" || signal.notification?.ok === false);
  const error = failed?.notification?.error;
  if (error) return error;

  const raw = failed?.notification?.raw || failed?.notification?.response;
  if (typeof raw === "string" && raw.trim()) return raw.slice(0, 180);
  if (raw && typeof raw === "object") {
    return JSON.stringify(raw).slice(0, 180);
  }
  return "";
}

function proxyUrl(params) {
  const settings = readSettings();
  const url = new URL("/api/local/pick-signal", window.location.origin);
  url.searchParams.set("endpoint", settings.endpoint);
  if (settings.secret) url.searchParams.set("secret", settings.secret);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, value);
  });
  return url;
}

async function callPickup(params, options = {}) {
  const updateMetrics = options.updateMetrics !== false;
  const mode = params.force === "1" ? "test" : params.dryRun === "1" ? "dryRun" : "normal";
  setRunning(true, mode);
  setStatus(`${mode} 実行中`, "loading");
  try {
    const response = await fetch(proxyUrl(params));
    const text = await response.text();
    let payload;
    try {
      payload = text ? JSON.parse(text) : {};
    } catch {
      payload = {
        ok: false,
        error: "API response was not JSON",
        status: response.status,
        body: text.slice(0, 2000)
      };
    }
    $("#runResult").textContent = JSON.stringify(payload, null, 2);
    if (updateMetrics) {
      localStorage.setItem(LAST_RUN_KEY, JSON.stringify(payload));
      renderMetrics(payload);
    }
    if (!response.ok || payload.ok === false) {
      setStatus(payload.error ? `APIエラー: ${payload.error}` : "APIエラー", "error");
    } else if (payload.notification_summary) {
      const summary = payload.notification_summary;
      if ((summary.posted || 0) > 0) {
        setStatus(`X投稿完了: ${summary.posted}件`, "ok");
      } else if ((summary.failed || 0) > 0) {
        const reason = notificationFailureReason(payload);
        setStatus(reason ? `X投稿失敗: ${reason}` : `X投稿失敗: ${summary.failed}件`, "error");
      } else if ((summary.skipped || 0) > 0) {
        setStatus(`Signal作成済み / X投稿skip: ${summary.skipped}件`, "error");
      } else {
        setStatus("Signal作成済み / X投稿状態不明", "error");
      }
    } else if (payload.count === 0 || (Array.isArray(payload.signals) && payload.signals.length === 0)) {
      setStatus("完了: 新規Signalなし", "error");
    } else {
      setStatus(payload.skipped ? `skip: ${payload.skipped}` : "実行完了", "ok");
    }
    return payload;
  } catch (error) {
    const payload = { ok: false, error: error.message };
    $("#runResult").textContent = JSON.stringify(payload, null, 2);
    if (updateMetrics) {
      localStorage.setItem(LAST_RUN_KEY, JSON.stringify(payload));
      renderMetrics(payload);
    }
    setStatus("接続エラー", "error");
    return payload;
  } finally {
    setRunning(false, mode);
  }
}

async function refreshSchedule() {
  const payload = await callPickup({ dryRun: "1" }, { updateMetrics: false });
  if (payload.decision) {
    renderSchedule(payload.decision, "本番 dryRun");
    return;
  }
  const localResponse = await fetch("/api/local/schedule");
  const localPayload = await localResponse.json();
  if (localPayload.decision) {
    renderSchedule(localPayload.decision, "local estimate");
    setStatus(payload.error === "HTTP Error 401: Unauthorized" ? "secret未設定: ローカル推定を表示" : "ローカル推定を表示", "error");
    $("#scheduleNote").textContent = payload.error
      ? `本番 dryRun は ${payload.error}。CRON_SECRET を保存すると本番スケジュールに更新できます。現在はローカル推定です。`
      : "本番 dryRun が取得できなかったため、ローカル推定を表示しています。";
  }
}

function renderSchedule(decision, source = "") {
  const slots = decision.selected_slots || [];
  const nowMinute = (decision.jst_hour * 60) + decision.jst_minute;
  const next = slots.find((slot) => slot.minute_of_day >= nowMinute);
  $("#scheduleDate").textContent = decision.date || "-";
  $("#scheduleNow").textContent = `${String(decision.jst_hour).padStart(2, "0")}:${String(decision.jst_minute).padStart(2, "0")}`;
  $("#scheduleNext").textContent = next ? next.label : "-";
  $("#scheduleNote").textContent = source ? `source: ${source}` : "";
  $("#scheduleList").innerHTML = slots.map((slot) => {
    const done = slot.minute_of_day < nowMinute;
    const isNext = next && next.label === slot.label;
    const tags = [
      slot.priority ? "priority" : "normal",
      slot.high_follower ? "high follower" : "",
      isNext ? "next" : done ? "passed" : "waiting"
    ].filter(Boolean);
    return `
      <div class="slot-row">
        <span class="slot-time">${slot.label}</span>
        <span class="slot-meta">${tags.join(" / ")}</span>
        <span class="pill ${isNext ? "next" : done ? "done" : ""}">${isNext ? "next" : done ? "passed" : "waiting"}</span>
      </div>
    `;
  }).join("");
  if (!slots.length) {
    $("#scheduleList").innerHTML = `<div class="empty-row">表示できるスケジュールがありません。</div>`;
  }
}

function renderMetrics(payload) {
  const totals = payload.metrics?.totals || {};
  const notificationSummary = payload.notification_summary;
  const runtime = payload.runtime;
  const values = [
    totals.xai_search_calls,
    totals.xai_selection_calls,
    totals.xai_image_calls,
    totals.verified_candidate_urls,
    totals.prompt_chars,
    totals.response_chars,
    totals.input_tokens,
    totals.output_tokens,
    totals.total_tokens,
    totals.usage_available_calls
  ].map((value) => value ?? "-");
  const note = payload.metrics ? "" : (payload.skipped || payload.error || "実行結果にmetricsがありません");
  const postState = notificationSummary
    ? `posted ${notificationSummary.posted ?? 0} / skipped ${notificationSummary.skipped ?? 0} / failed ${notificationSummary.failed ?? 0}`
    : "-";
  const runtimeState = runtime
    ? `auto_reply ${runtime.auto_reply_enabled ? "on" : "off"} / oauth ${runtime.has_x_oauth2_token || runtime.has_x_oauth1_credentials ? "ok" : "missing"}`
    : "-";
  $("#metricGrid").innerHTML = `
    <div><span class="metric-label">search</span><strong>${values[0]}</strong></div>
    <div><span class="metric-label">selection</span><strong>${values[1]}</strong></div>
    <div><span class="metric-label">image</span><strong>${values[2]}</strong></div>
    <div><span class="metric-label">verified</span><strong>${values[3]}</strong></div>
    <div><span class="metric-label">prompt chars</span><strong>${values[4]}</strong></div>
    <div><span class="metric-label">response chars</span><strong>${values[5]}</strong></div>
    <div><span class="metric-label">input tokens</span><strong>${values[6]}</strong></div>
    <div><span class="metric-label">output tokens</span><strong>${values[7]}</strong></div>
    <div><span class="metric-label">total tokens</span><strong>${values[8]}</strong></div>
    <div><span class="metric-label">usage calls</span><strong>${values[9]}</strong></div>
    <div><span class="metric-label">X post</span><strong>${postState}</strong></div>
    <div><span class="metric-label">runtime</span><strong>${runtimeState}</strong></div>
    <div class="metric-note"><span class="metric-label">note</span><strong>${note || "metrics available"}</strong></div>
  `;
}

function forceParams() {
  const settings = readSettings();
  const stamp = new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14);
  return {
    force: "1",
    idempotencyKey: `${settings.idempotencyPrefix}-${stamp}`,
    highFollower: $("#highFollowerInput").checked ? "1" : "",
    audience: settings.audience
  };
}

function bindAsync(selector, eventName, handler) {
  $(selector).addEventListener(eventName, async () => {
    try {
      await handler();
    } catch (error) {
      setStatus(error.message || "実行エラー", "error");
    }
  });
}

function bindEvents() {
  $("#saveSettingsButton").addEventListener("click", writeSettings);
  bindAsync("#refreshScheduleButton", "click", refreshSchedule);
  bindAsync("#normalRunButton", "click", () => callPickup({ dryRun: "1" }));
  bindAsync("#forceRunButton", "click", () => callPickup(forceParams()));
  $("#clearResultButton").addEventListener("click", () => {
    $("#runResult").textContent = "{}";
    localStorage.removeItem(LAST_RUN_KEY);
    renderMetrics({});
  });
  bindAsync("#savePromptsButton", "click", async () => {
    capturePrompt();
    await persistConfig();
  });
  bindAsync("#applyProductionConfigButton", "click", applyProductionConfig);
  bindAsync("#refreshGitStatusButton", "click", refreshGitStatus);
  bindAsync("#pushConfigButton", "click", pushProductionConfig);
  bindAsync("#deployButton", "click", triggerDeploy);
  $("#resetPromptsButton").addEventListener("click", () => {
    state.prompts[activePrompt] = defaultConfig.prompts[activePrompt];
    renderPrompt();
    renderConfigPreview();
    setStatus("現在のプロンプトを初期値に戻しました", "ok");
  });
  ["input", "change", "keyup"].forEach((eventName) => {
    $("#promptTextarea").addEventListener(eventName, capturePrompt);
  });
  document.querySelectorAll(".tab-button").forEach((button) => {
    button.addEventListener("click", () => {
      capturePrompt();
      activePrompt = button.dataset.promptTab;
      renderPrompt();
    });
  });
  bindAsync("#saveMuseumDefinitionButton", "click", async () => {
    captureMuseumDefinition();
    await persistConfig();
  });
  ["museumPurpose", "museumExperience"].forEach((id) => {
    $(`#${id}`).addEventListener("input", captureMuseumDefinition);
  });
  bindAsync("#savePolicyButton", "click", async () => {
    if (!captureLanguageSettings()) throw new Error($("#languageSettingsError").textContent || "言語設定を直してください");
    capturePolicy();
    await persistConfig();
  });
  $("#languageModeInput").addEventListener("change", () => {
    languageModeExplicitlySelected = true;
    applyLanguageMode($("#languageModeInput").value);
  });
  ["sourceLanguageInput", "xSearchLangInput", "outputLanguageInput", "selectionLanguageRuleInput"].forEach((id) => {
    $(`#${id}`).addEventListener("input", captureLanguageControls);
  });
  $("#languageSettingsTextarea").addEventListener("input", captureLanguageSettings);
  ["positivePolicy", "negativePolicy", "operatorNotes"].forEach((id) => {
    $(`#${id}`).addEventListener("input", capturePolicy);
  });
  bindAsync("#copyConfigButton", "click", async () => {
    const text = $("#configPreview").textContent;
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      throw new Error("Clipboard APIが使えません");
    }
    setStatus("JSONをコピーしました", "ok");
  });
}

async function boot() {
  applySettings();
  bindEvents();
  await loadConfig();
  renderMetrics(readJsonStorage(localStorage, LAST_RUN_KEY, {}));
  setStatus("ローカルダッシュボード準備完了", "ok");
  await refreshSchedule();
}

boot();
