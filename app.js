const rooms = [
  {
    id: "worn-clothes",
    number: "01",
    title: "着ていた服",
    summary: "肩書き、年収、正しさ、強さ。生き延びるために身につけた言葉。",
    detail: "服を責めるのではなく、どんな言葉を着てきたのかを観察する部屋。"
  },
  {
    id: "surface-words",
    number: "02",
    title: "表の言葉",
    summary: "もっと稼ぎたい。成長したい。自由になりたい。外側に出てきた言葉。",
    detail: "社会に向かって発された言葉を、そのまま記録する部屋。"
  },
  {
    id: "honne",
    number: "03",
    title: "Honne",
    summary: "怖い。寂しい。休みたい。わかってほしい。服の下に残った声。",
    detail: "強い言葉の下にある、小さくて人間的な声を展示する部屋。"
  },
  {
    id: "human-translation",
    number: "04",
    title: "人間の言葉に戻す",
    summary: "社会の言葉を、人間の声へ翻訳する。",
    detail: "その言葉が本当は何を守ろうとしていたのかを見つめる部屋。"
  }
];

const worksSeed = [
  {
    id: "afraid-of-being-left",
    title: "置いていかれるのが怖かった",
    room: "Honne",
    roomId: "honne",
    worn_clothes: "成長したい人",
    surface_words: "もっと努力しないといけない。",
    honne: "何もしない自分でも、誰かにそばにいてほしい。",
    what_it_protected: "見捨てられないこと。必要とされること。",
    human_translation: "私は、成果を出していない時間にも存在していたい。",
    related_question: "仕事をしていない時間にも、人は価値を持てるのか。",
    tags: ["成長", "不安", "存在価値", "仕事"],
    consent_status: "approved",
    is_anonymized: true,
    created_at: "2026-05-19",
    published_at: "2026-05-19",
    withdrawal_available: true
  },
  {
    id: "freedom-and-return",
    title: "自由と言いながら、帰ってきてほしかった",
    room: "人間の言葉に戻す",
    roomId: "human-translation",
    worn_clothes: "独立した人",
    surface_words: "誰にも縛られずに生きたい。",
    honne: "でも、本当は誰かに帰ってきてほしい。",
    what_it_protected: "支配されないこと。けれど、孤独にならないこと。",
    human_translation: "私は、支配されずに、つながっていたい。",
    related_question: "自由とつながりは、同時に持てるのか。",
    tags: ["自由", "孤独", "つながり", "独立"],
    consent_status: "approved",
    is_anonymized: true,
    created_at: "2026-05-19",
    published_at: "2026-05-19",
    withdrawal_available: true
  },
  {
    id: "wanted-safety",
    title: "稼ぎたいのではなく、安心したかった",
    room: "表の言葉",
    roomId: "surface-words",
    worn_clothes: "野心のある人",
    surface_words: "もっとお金を稼がないと。",
    honne: "不安にならずに眠りたい。",
    what_it_protected: "明日の安心。人から見捨てられない感覚。",
    human_translation: "私は、明日を怖がらずに生きたい。",
    related_question: "お金は、どこまで不安を鎮められるのか。",
    tags: ["お金", "安心", "野心", "眠り"],
    consent_status: "approved",
    is_anonymized: true,
    created_at: "2026-05-19",
    published_at: "2026-05-19",
    withdrawal_available: true
  }
];

const promises = [
  "公開投稿は出典を示す",
  "診断しない",
  "非公開情報は扱わない",
  "削除・非公開化された投稿は外す",
  "批評対象は個人ではなく構造",
  "目的は断罪ではなく翻訳",
  "Honneを唯一の正解にしない",
  "社会的な服も否定しない"
];

const ethics = [
  "公開投稿を扱う場合は、投稿者表示と出典リンクを保持する。",
  "非公開情報、DM、鍵アカウント、削除済み投稿は扱わない。",
  "返信ポストと動画ポストは取得対象にしない。引用ポストは扱ってよい。",
  "個人を診断しない。個人を分類しない。",
  "投稿内容と翻訳を分けて表示する。",
  "批評対象は個人ではなく、声を生み出す構造である。",
  "投稿が削除・非公開化された場合は展示から外す。",
  "この展示は医療・心理療法ではない。必要なときは専門的な支援につながることを優先する。"
];

const publicSignalsSeed = [
  {
    id: "signal-money-fear-text",
    source: "X public post",
    author: "@131963",
    post_url: "https://x.com/131963/status/2057330829781876833",
    original_post: "欲しい物ないしお金欲しいじゃないけど、不安症すぎてお金がないと怖い😢みたいになってる どうにかしてください",
    category: "money fear",
    motion: "欲しいのではなく、ないことが怖い",
    surface_words: "お金がないと怖い。どうにかしてください。",
    honne: "安心できるだけの足場がほしい。",
    human_translation: "私は、欲望ではなく不安からお金を見ている。",
    post_type: "standalone_or_quote",
    hashtags: ["#不安", "#恐怖", "#お金", "#安心", "#切実"],
    image: "assets/optimized/money-fear-text.jpg?v=deploy-20260521",
    image_alt: "冷たい部屋の中で小さな灯りが消えそうに残る抽象画"
  },
  {
    id: "signal-court-courage-text",
    source: "X public post",
    author: "@nabi13go",
    post_url: "https://x.com/nabi13go/status/2057330775759233448",
    original_post: "福田ますみさんの裁判傍聴に行ってきた。堂々と意見陳述される姿に感動しました。法廷で拉致監禁の実態をしっかり語られ、最後まで闘います！との宣言に胸を打たれました。応援をよろしくお願いします🙇‍♂️",
    category: "civic courage",
    motion: "まっすぐ語る姿に、胸が打たれる",
    surface_words: "感動しました。胸を打たれました。応援をよろしくお願いします。",
    honne: "声を上げる人のそばに立ちたい。",
    human_translation: "私は、諦めずに語る姿から勇気を受け取りたい。",
    post_type: "standalone_or_quote",
    hashtags: ["#感動", "#勇気", "#応援", "#正義", "#希望"],
    image: "assets/optimized/court-courage-text.jpg?v=deploy-20260521",
    image_alt: "暗い法廷のような空間にまっすぐな光が立つ抽象画"
  },
  {
    id: "signal-social-anxiety-text",
    source: "X public post",
    author: "@inu_246_456",
    post_url: "https://x.com/inu_246_456/status/2057329966229119025",
    original_post: "周りが陽キャばかりで怖い…自分が陰キャ（淫キャ？）なのか…",
    category: "social anxiety",
    motion: "明るい輪の中で、自分だけ影になる",
    surface_words: "周りが陽キャばかりで怖い。",
    honne: "この場にいていいのか、誰かに確かめてほしい。",
    human_translation: "私は、明るさに合わせられない自分も追い出されたくない。",
    post_type: "standalone_or_quote",
    hashtags: ["#不安", "#疎外感", "#自己嫌悪", "#居場所", "#陰キャ"],
    image: "assets/optimized/social-anxiety-text.jpg?v=deploy-20260521",
    image_alt: "明るい群れの端にひとつの暗い影が立つ抽象画"
  }
];

let works = [...worksSeed];
let publicSignals = [...publicSignalsSeed];

const app = document.querySelector("#main");
const cloudConfig = window.HONNE_CONFIG || {};
const cloudReady = Boolean(cloudConfig.SUPABASE_URL && cloudConfig.SUPABASE_ANON_KEY);

const supportedLanguages = {
  ja: "日本語",
  zh: "中文",
  ko: "한국어",
  de: "Deutsch",
  es: "Español",
  en: "English",
  th: "ไทย",
  ceb: "Bisaya",
  hi: "हिन्दी",
  ru: "Русский",
  it: "Italiano",
  fr: "Français",
  pt: "Português"
};

const regionLanguageMap = {
  JP: "ja", CN: "zh", TW: "zh", HK: "zh", MO: "zh", KR: "ko",
  DE: "de", AT: "de", CH: "de",
  ES: "es", MX: "es", AR: "es", CO: "es", CL: "es", PE: "es",
  US: "en", GB: "en", CA: "en", AU: "en", NZ: "en",
  TH: "th", PH: "ceb", IN: "hi", RU: "ru", IT: "it", FR: "fr", BE: "fr",
  BR: "pt", PT: "pt", AO: "pt", MZ: "pt"
};

const timezoneLanguageMap = {
  "Asia/Tokyo": "ja",
  "Asia/Shanghai": "zh",
  "Asia/Hong_Kong": "zh",
  "Asia/Taipei": "zh",
  "Asia/Seoul": "ko",
  "Europe/Berlin": "de",
  "Europe/Madrid": "es",
  "America/Mexico_City": "es",
  "America/New_York": "en",
  "America/Los_Angeles": "en",
  "Europe/London": "en",
  "Asia/Bangkok": "th",
  "Asia/Manila": "ceb",
  "Asia/Kolkata": "hi",
  "Europe/Moscow": "ru",
  "Europe/Rome": "it",
  "Europe/Paris": "fr",
  "America/Sao_Paulo": "pt",
  "Europe/Lisbon": "pt"
};

const labelTranslations = {
  ja: {
    signal: "シグナル",
    signals: "シグナル",
    publicSignal: "公開シグナル",
    originalPost: "元の投稿",
    author: "投稿者",
    motion: "拾った動き",
    surfaceWords: "表の言葉",
    honne: "Honne",
    translation: "翻訳",
    sourceXPublicPost: "Xの公開投稿",
    sourceUnknown: "公開投稿",
    core: "中心",
    archive: "アーカイブ"
  },
  zh: { signal: "信号", signals: "信号", publicSignal: "公开信号", originalPost: "原帖", author: "作者", motion: "捕捉到的动向", surfaceWords: "表层语言", honne: "本音", translation: "翻译", sourceXPublicPost: "X 公开帖", sourceUnknown: "公开帖", core: "核心", archive: "档案" },
  ko: { signal: "시그널", signals: "시그널", publicSignal: "공개 시그널", originalPost: "원문 게시물", author: "작성자", motion: "포착한 움직임", surfaceWords: "겉의 말", honne: "본심", translation: "번역", sourceXPublicPost: "X 공개 게시물", sourceUnknown: "공개 게시물", core: "중심", archive: "아카이브" },
  de: { signal: "Signal", signals: "Signale", publicSignal: "Öffentliches Signal", originalPost: "Originalbeitrag", author: "Autor", motion: "Aufgegriffene Bewegung", surfaceWords: "Oberflächliche Worte", honne: "Innere Stimme", translation: "Übersetzung", sourceXPublicPost: "Öffentlicher X-Beitrag", sourceUnknown: "Öffentlicher Beitrag", core: "Kern", archive: "Archiv" },
  es: { signal: "Señal", signals: "Señales", publicSignal: "Señal pública", originalPost: "Publicación original", author: "Autor", motion: "Movimiento captado", surfaceWords: "Palabras visibles", honne: "Voz interior", translation: "Traducción", sourceXPublicPost: "Publicación pública en X", sourceUnknown: "Publicación pública", core: "Centro", archive: "Archivo" },
  en: { signal: "Signal", signals: "Signals", publicSignal: "Public Signal", originalPost: "Original Post", author: "Author", motion: "Picked-up Motion", surfaceWords: "Surface Words", honne: "Inner Voice", translation: "Translation", sourceXPublicPost: "Public X Post", sourceUnknown: "Public Post", core: "Core", archive: "Archive" },
  th: { signal: "สัญญาณ", signals: "สัญญาณ", publicSignal: "สัญญาณสาธารณะ", originalPost: "โพสต์ต้นฉบับ", author: "ผู้โพสต์", motion: "ความเคลื่อนไหวที่จับได้", surfaceWords: "ถ้อยคำบนผิวหน้า", honne: "เสียงข้างใน", translation: "คำแปล", sourceXPublicPost: "โพสต์สาธารณะบน X", sourceUnknown: "โพสต์สาธารณะ", core: "แก่น", archive: "คลัง" },
  ceb: { signal: "Signal", signals: "Signals", publicSignal: "Public Signal", originalPost: "Orihinal nga Post", author: "Awtor", motion: "Nakuha nga Lihok", surfaceWords: "Pang-ibabaw nga Pulong", honne: "Sulod nga Tingog", translation: "Hubad", sourceXPublicPost: "Publikong X Post", sourceUnknown: "Publikong Post", core: "Core", archive: "Archive" },
  hi: { signal: "सिग्नल", signals: "सिग्नल", publicSignal: "सार्वजनिक सिग्नल", originalPost: "मूल पोस्ट", author: "लेखक", motion: "पकड़ी गई गति", surfaceWords: "ऊपरी शब्द", honne: "भीतर की आवाज़", translation: "अनुवाद", sourceXPublicPost: "सार्वजनिक X पोस्ट", sourceUnknown: "सार्वजनिक पोस्ट", core: "केंद्र", archive: "आर्काइव" },
  ru: { signal: "Сигнал", signals: "Сигналы", publicSignal: "Публичный сигнал", originalPost: "Исходный пост", author: "Автор", motion: "Уловленное движение", surfaceWords: "Поверхностные слова", honne: "Внутренний голос", translation: "Перевод", sourceXPublicPost: "Публичный пост X", sourceUnknown: "Публичный пост", core: "Суть", archive: "Архив" },
  it: { signal: "Segnale", signals: "Segnali", publicSignal: "Segnale pubblico", originalPost: "Post originale", author: "Autore", motion: "Movimento raccolto", surfaceWords: "Parole in superficie", honne: "Voce interiore", translation: "Traduzione", sourceXPublicPost: "Post pubblico su X", sourceUnknown: "Post pubblico", core: "Centro", archive: "Archivio" },
  fr: { signal: "Signal", signals: "Signaux", publicSignal: "Signal public", originalPost: "Publication originale", author: "Auteur", motion: "Mouvement capté", surfaceWords: "Mots de surface", honne: "Voix intérieure", translation: "Traduction", sourceXPublicPost: "Publication publique X", sourceUnknown: "Publication publique", core: "Centre", archive: "Archive" },
  pt: { signal: "Sinal", signals: "Sinais", publicSignal: "Sinal público", originalPost: "Publicação original", author: "Autor", motion: "Movimento captado", surfaceWords: "Palavras de superfície", honne: "Voz interior", translation: "Tradução", sourceXPublicPost: "Publicação pública no X", sourceUnknown: "Publicação pública", core: "Centro", archive: "Arquivo" }
};

const uiTextTranslations = {
  "シグナル": { zh: "信号", ko: "시그널", de: "Signale", es: "Señales", en: "Signals", th: "สัญญาณ", ceb: "Signals", hi: "सिग्नल", ru: "Сигналы", it: "Segnali", fr: "Signaux", pt: "Sinais" },
  "シグナルを見る": { zh: "查看信号", ko: "시그널 보기", de: "Signale ansehen", es: "Ver señales", en: "View Signals", th: "ดูสัญญาณ", ceb: "View Signals", hi: "सिग्नल देखें", ru: "Смотреть сигналы", it: "Vedi segnali", fr: "Voir les signaux", pt: "Ver sinais" },
  "アーカイブを見る": { zh: "查看档案", ko: "아카이브 보기", de: "Archiv ansehen", es: "Ver archivo", en: "View Archive", th: "ดูคลัง", ceb: "View Archive", hi: "आर्काइव देखें", ru: "Смотреть архив", it: "Vedi archivio", fr: "Voir l'archive", pt: "Ver arquivo" },
  "公開シグナル": { zh: "公开信号", ko: "공개 시그널", de: "Öffentliche Signale", es: "Señales públicas", en: "Public Signals", th: "สัญญาณสาธารณะ", ceb: "Public Signals", hi: "सार्वजनिक सिग्नल", ru: "Публичные сигналы", it: "Segnali pubblici", fr: "Signaux publics", pt: "Sinais públicos" },
  "シグナルへ": { zh: "前往信号", ko: "시그널로", de: "Zu den Signalen", es: "Ir a señales", en: "Go to Signals", th: "ไปยังสัญญาณ", ceb: "Go to Signals", hi: "सिग्नल पर जाएं", ru: "К сигналам", it: "Vai ai segnali", fr: "Aller aux signaux", pt: "Ir para sinais" },
  "アーカイブ": { zh: "档案", ko: "아카이브", de: "Archiv", es: "Archivo", en: "Archive", th: "คลัง", ceb: "Archive", hi: "आर्काइव", ru: "Архив", it: "Archivio", fr: "Archive", pt: "Arquivo" },
  "アーカイブへ": { zh: "前往档案", ko: "아카이브로", de: "Zum Archiv", es: "Ir al archivo", en: "Go to Archive", th: "ไปยังคลัง", ceb: "Go to Archive", hi: "आर्काइव पर जाएं", ru: "К архиву", it: "Vai all'archivio", fr: "Aller à l'archive", pt: "Ir para arquivo" },
  "元の投稿": { zh: "原帖", ko: "원문 게시물", de: "Originalbeitrag", es: "Publicación original", en: "Original Post", th: "โพสต์ต้นฉบับ", ceb: "Orihinal nga Post", hi: "मूल पोस्ट", ru: "Исходный пост", it: "Post originale", fr: "Publication originale", pt: "Publicação original" },
  "投稿者": { zh: "作者", ko: "작성자", de: "Autor", es: "Autor", en: "Author", th: "ผู้โพสต์", ceb: "Awtor", hi: "लेखक", ru: "Автор", it: "Autore", fr: "Auteur", pt: "Autor" },
  "拾った動き": { zh: "捕捉到的动向", ko: "포착한 움직임", de: "Aufgegriffene Bewegung", es: "Movimiento captado", en: "Picked-up Motion", th: "ความเคลื่อนไหวที่จับได้", ceb: "Nakuha nga Lihok", hi: "पकड़ी गई गति", ru: "Уловленное движение", it: "Movimento raccolto", fr: "Mouvement capté", pt: "Movimento captado" },
  "表の言葉": { zh: "表层语言", ko: "겉의 말", de: "Oberflächliche Worte", es: "Palabras visibles", en: "Surface Words", th: "ถ้อยคำบนผิวหน้า", ceb: "Pang-ibabaw nga Pulong", hi: "ऊपरी शब्द", ru: "Поверхностные слова", it: "Parole in superficie", fr: "Mots de surface", pt: "Palavras de superfície" },
  "Honne": { zh: "本音", ko: "본심", de: "Innere Stimme", es: "Voz interior", en: "Inner Voice", th: "เสียงข้างใน", ceb: "Sulod nga Tingog", hi: "भीतर की आवाज़", ru: "Внутренний голос", it: "Voce interiore", fr: "Voix intérieure", pt: "Voz interior" },
  "翻訳": { zh: "翻译", ko: "번역", de: "Übersetzung", es: "Traducción", en: "Translation", th: "คำแปล", ceb: "Hubad", hi: "अनुवाद", ru: "Перевод", it: "Traduzione", fr: "Traduction", pt: "Tradução" },
  "見つかりません": { zh: "未找到", ko: "찾을 수 없음", de: "Nicht gefunden", es: "No encontrado", en: "Not Found", th: "ไม่พบ", ceb: "Wala makita", hi: "नहीं मिला", ru: "Не найдено", it: "Non trovato", fr: "Introuvable", pt: "Não encontrado" },
  "トップへ戻る": { zh: "返回首页", ko: "맨 위로", de: "Zur Startseite", es: "Volver al inicio", en: "Back Home", th: "กลับหน้าแรก", ceb: "Balik Home", hi: "मुखपृष्ठ पर लौटें", ru: "На главную", it: "Torna alla home", fr: "Retour à l'accueil", pt: "Voltar ao início" }
};

const googleTranslateCodes = {
  zh: "zh-CN",
  ko: "ko",
  de: "de",
  es: "es",
  en: "en",
  th: "th",
  ceb: "ceb",
  hi: "hi",
  ru: "ru",
  it: "it",
  fr: "fr",
  pt: "pt"
};

function normalizeLanguage(value) {
  const raw = String(value || "").toLowerCase().replace("_", "-");
  if (!raw) return "";
  if (raw.startsWith("zh") || raw === "cn") return "zh";
  if (raw === "kr") return "ko";
  if (raw === "ph" || raw === "vis" || raw === "bisaya") return "ceb";
  const code = raw.startsWith("ceb") ? "ceb" : raw.slice(0, 2);
  return supportedLanguages[code] ? code : "";
}

function detectLanguage() {
  const queryLang = normalizeLanguage(new URLSearchParams(window.location.search).get("lang"));
  if (queryLang) return queryLang;
  const savedLang = normalizeLanguage(window.localStorage?.getItem("honne-language"));
  if (savedLang) return savedLang;

  const browserLanguages = [...(navigator.languages || []), navigator.language].filter(Boolean);
  for (const locale of browserLanguages) {
    const region = String(locale).split("-")[1]?.toUpperCase();
    if (region && regionLanguageMap[region]) return regionLanguageMap[region];
    const language = normalizeLanguage(locale);
    if (language) return language;
  }

  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return timezoneLanguageMap[timezone] || "ja";
}

const currentLanguage = detectLanguage();
const labels = labelTranslations[currentLanguage] || labelTranslations.ja;
document.documentElement.lang = currentLanguage === "zh" ? "zh-CN" : currentLanguage;
document.documentElement.dataset.honneLanguage = currentLanguage;

function localSource(source) {
  if (source === "X public post") return labels.sourceXPublicPost;
  return source || labels.sourceUnknown;
}

function jstDateKey(value = new Date()) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const shifted = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const day = String(shifted.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isTodaySignal(signal) {
  return jstDateKey(signal.published_at || signal.created_at) === jstDateKey();
}

function currentSignals() {
  const todaySignals = publicSignals.filter(isTodaySignal);
  return todaySignals.length ? todaySignals : publicSignals.slice(0, 12);
}

function archivedSignals() {
  const todaySignals = publicSignals.filter(isTodaySignal);
  if (!todaySignals.length) return publicSignals.slice(12);
  return publicSignals.filter((signal) => !isTodaySignal(signal));
}

function findSignalById(signalId) {
  return publicSignals.find((item) => item.id === signalId);
}

function signalFromCloud(signal) {
  return {
    ...signal,
    image: signal.image_url || signal.image || "assets/optimized/hero-honne.jpg",
    image_alt: signal.image_alt || "Honneの展示画像",
    hashtags: signal.hashtags || []
  };
}

function workFromCloud(work) {
  return {
    ...work,
    roomId: work.room_id || work.roomId,
    tags: work.tags || []
  };
}

async function supabaseRequest(path, options = {}) {
  if (!cloudReady) throw new Error("Supabase is not configured.");
  const response = await fetch(`${cloudConfig.SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: cloudConfig.SUPABASE_ANON_KEY,
      Authorization: `Bearer ${cloudConfig.SUPABASE_ANON_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...(options.headers || {})
    }
  });
  if (!response.ok) throw new Error(`Supabase request failed: ${response.status}`);
  if (response.status === 204) return null;
  return response.json();
}

async function loadCloudContent() {
  if (!cloudReady) return;
  try {
    const cloudSignals = await supabaseRequest("published_signals?select=*&order=created_at.desc");
    if (Array.isArray(cloudSignals) && cloudSignals.length) {
      publicSignals = cloudSignals.map(signalFromCloud);
    }
  } catch (error) {
    console.warn("Using local Honne content because cloud loading failed.", error);
    posthog.captureException?.(error);
  }
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function breakableText(value) {
  return Array.from(String(value)).map((char) => escapeHtml(char)).join("<wbr>");
}

function displayMotion(signal) {
  const motion = String(signal.motion || "").trim();
  const post = String(signal.original_post || "");
  const honne = String(signal.honne || "");
  const aiLike = /(胸の奥|ふわり|じんわり|熱を帯び|溶けていく|光が差し込|心が震え|静かに)/.test(motion);
  if (!aiLike) return motion;
  if (/会える|会え/.test(post)) return "会えることがうれしい";
  if (/泣|涙|感動|胸を打/.test(post)) return "泣くほどよかった";
  if (/怖|不安/.test(post + honne)) return "不安がある";
  if (/寂|孤独/.test(post + honne)) return "さびしさがある";
  if (/安心|ほっと/.test(post + honne)) return "安心したい";
  return "感情が動いた";
}

function pageHero(title, copy, kicker = "Honne") {
  return `
    <section class="page-hero">
      <div class="page-hero-inner">
        <p class="kicker">${kicker}</p>
        <h1>${title}</h1>
        ${copy ? `<p>${copy}</p>` : ""}
      </div>
    </section>
  `;
}

function roomCards() {
  return rooms.map((room) => `
    <a class="room-card" href="#/rooms/${room.id}">
      <span>${room.number}</span>
      <h3>${room.title}</h3>
      <p>${room.summary}</p>
    </a>
  `).join("");
}

function workCards(list = works) {
  return list.map((work) => `
    <a class="work-card" href="#/works/${work.id}">
      <div class="work-card-top">
        <span>${work.room}</span>
        <span>${work.created_at}</span>
      </div>
      <h3>${work.title}</h3>
      <dl>
        <div><dt>表</dt><dd>${work.surface_words}</dd></div>
        <div><dt>${labels.honne}</dt><dd>${work.honne}</dd></div>
        <div><dt>${labels.translation}</dt><dd>${work.human_translation}</dd></div>
      </dl>
    </a>
  `).join("");
}

function signalCards(list = currentSignals()) {
  if (!list.length) return `<p class="empty">公開シグナルはまだありません。</p>`;
  return list.map((signal) => `
    <a class="signal-card" href="#/signals/${signal.id}">
      <figure class="signal-art">
        <img src="${signal.image}" alt="${escapeHtml(signal.image_alt)}" loading="lazy">
      </figure>
      <div class="signal-copy">
        <div class="signal-meta">
          <span>${labels.signal}</span>
          <span>${escapeHtml(signal.author)}</span>
        </div>
        <div class="signal-tags">
          ${signal.hashtags.map((tag) => `<span>${escapeHtml(tag)}</span>`).join("")}
        </div>
        <h3>${breakableText(displayMotion(signal))}</h3>
        <div class="signal-quote">
          <span>${labels.originalPost}</span>
          <p>${breakableText(signal.original_post)}</p>
        </div>
        <dl class="signal-summary">
          <div>
            <dt>${labels.honne}</dt>
            <dd>${escapeHtml(signal.honne)}</dd>
          </div>
          <div>
            <dt>${labels.translation}</dt>
            <dd>${escapeHtml(signal.human_translation)}</dd>
          </div>
        </dl>
      </div>
    </a>
  `).join("");
}

function renderHome() {
  app.innerHTML = `
    <section class="hero">
      <div class="hero-shade"></div>
      <div class="hero-inner">
        <p class="kicker">参加型ウェブ展示</p>
        <h1>Honne</h1>
        <p class="hero-line">公共の言葉から、感情の動きを拾い、絵にする。</p>
        <div class="hero-actions">
          <a class="button" href="#/signals">シグナルを見る</a>
          <a class="button ghost" href="#/archive">アーカイブを見る</a>
        </div>
      </div>
      <aside class="hero-note">
        <span>中心にある考え</span>
        <p>Xなどの公開投稿から、炎上ではなく感情の動きを拾う。投稿者表示と出典URLを残し、Honneと抽象的な絵へ変換します。</p>
      </aside>
    </section>

    <section class="section signal-section">
      <div class="section-heading split">
        <div>
          <p class="kicker">公開シグナル</p>
          <h2>いま動いている感情を、展示作品へ。</h2>
        </div>
        <a class="text-link" href="#/signals">シグナルへ</a>
      </div>
      <div class="signal-grid">${signalCards(currentSignals())}</div>
    </section>

    <section class="section works-section">
      <div class="section-heading split">
        <div>
          <p class="kicker">アーカイブ</p>
          <h2>ハッシュタグでシグナルを眺め直す。</h2>
        </div>
        <a class="text-link" href="#/archive">アーカイブへ</a>
      </div>
    </section>
  `;
}

function renderSignals(signalId) {
  if (signalId) {
    const signal = findSignalById(signalId);
    if (!signal) return renderNotFound();
    posthog.capture("signal viewed", { signal_id: signalId });
    app.innerHTML = `
      ${pageHero("シグナル詳細", signal.human_translation, labels.publicSignal)}
      <section class="section signal-detail">
        <figure class="signal-art">
          <img src="${signal.image}" alt="${escapeHtml(signal.image_alt)}">
        </figure>
        <article class="signal-record">
          <div class="signal-record-head">
            <span>${escapeHtml(localSource(signal.source))}</span>
            <span>${escapeHtml(signal.author)}</span>
          </div>
          <div class="signal-record-tags">
            ${signal.hashtags.map((tag) => `<span>${escapeHtml(tag)}</span>`).join("")}
          </div>
          ${detailRow(labels.motion, displayMotion(signal))}
          ${detailRow(labels.originalPost, signal.original_post)}
          ${detailRow(labels.author, signal.author)}
          ${detailRow(labels.surfaceWords, signal.surface_words)}
          ${detailRow(labels.honne, signal.honne)}
          ${detailRow(labels.translation, signal.human_translation)}
          <a class="button ghost" href="${signal.post_url}" target="_blank" rel="noreferrer">Xで見る</a>
        </article>
      </section>
    `;
    return;
  }

  app.innerHTML = `
    ${pageHero("公開シグナル", "公開投稿の出典を残したまま、そこにある感情の動きを拾い、絵にする。", labels.core)}
      <section class="section signal-section">
      <div class="signal-grid">${signalCards(currentSignals())}</div>
    </section>
  `;
}

function renderRooms(roomId) {
  if (roomId) {
    const room = rooms.find((item) => item.id === roomId);
    if (!room) return renderNotFound();
    const related = works.filter((work) => work.roomId === room.id);
    app.innerHTML = `
      ${pageHero(room.title, room.detail, `展示室 ${room.number}`)}
      <section class="section">
        <div class="room-detail">
          <p>${room.summary}</p>
          <a class="button ghost" href="#/rooms">展示室一覧へ</a>
        </div>
        <div class="work-grid">${related.length ? workCards(related) : `<p class="empty">この部屋の作品は、これから追加されます。</p>`}</div>
      </section>
    `;
    return;
  }

  app.innerHTML = `
    ${pageHero("展示室", "社会の言葉から、人間の言葉への翻訳まで。", "展示室")}
    <section class="section"><div class="room-grid">${roomCards()}</div></section>
  `;
}

function renderWork(workId) {
  const work = works.find((item) => item.id === workId);
  if (!work) return renderNotFound();
  app.innerHTML = `
    ${pageHero(work.title, work.human_translation, work.room)}
    <section class="section work-detail">
      <aside>
        <span>扱い</span>
        <strong>${work.is_anonymized ? "個人情報を含まない作品" : "未確認"}</strong>
        <span>掲載許諾</span>
        <strong>${work.consent_status === "approved" ? "許諾済み" : "確認中"}</strong>
        <span>作成日</span>
        <strong>${work.created_at}</strong>
      </aside>
      <article>
        ${detailRow("着ていた服", work.worn_clothes)}
        ${detailRow("表の言葉", work.surface_words)}
        ${detailRow("Honne", work.honne)}
        ${detailRow("守ろうとしていたもの", work.what_it_protected)}
        ${detailRow("人間の言葉への翻訳", work.human_translation)}
        ${detailRow("関連する問い", work.related_question)}
      </article>
    </section>
  `;
}

function detailRow(label, value) {
  return `<div class="detail-row"><span>${escapeHtml(label)}</span><p>${escapeHtml(value)}</p></div>`;
}

function renderSubmit() {
  app.innerHTML = `
    ${pageHero("声を置く", "作品になる前の、まだ形になっていない声を置くページです。", "投稿")}
    <section class="section form-section">
      <form class="form" id="voice-form">
        ${textareaField("socialVoice", "社会の声", "例：もっと働け、稼げ、強くなれ、何者かになれ。")}
        ${textareaField("scene", "どんな場面で出てきましたか")}
        ${textareaField("underVoice", "その下に、どんな声がありましたか")}
        ${textareaField("protected", "その声は何を守っていましたか")}
        ${textareaField("translation", "人間の言葉に戻すなら")}
        <fieldset>
          <legend>展示での扱い</legend>
          ${radio("usePolicy", "public", "展示に掲載可能", true)}
          ${radio("usePolicy", "alias", "仮名で掲載可能")}
          ${radio("usePolicy", "internal", "展示には使わず、運営者だけに読んでほしい")}
        </fieldset>
        <fieldset>
          <legend>自動展示</legend>
          ${radio("autoPublish", "yes", "内容整理後に自動展示してよい", true)}
          ${radio("autoPublish", "internal", "展示には使わず、運営側の参考だけにする")}
        </fieldset>
        <label class="field">連絡先 任意<input name="contact" type="text" autocomplete="email"></label>
        <label class="check"><input required type="checkbox" name="noPersonalInfo"> 公開してよい内容だけを書いていることを確認しました。</label>
        <label class="check"><input required type="checkbox" name="agreeEthics"> 展示の倫理に同意します。</label>
        <button class="button" type="submit">送る</button>
      </form>
      <div class="success hidden" id="success-message" role="status">
          <h2>受け取りました。</h2>
          <p>送ってくれた言葉は、展示用に整理され、必要に応じてHonne形式へ翻訳されます。</p>
      </div>
    </section>
  `;

  document.querySelector("#voice-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const payload = Object.fromEntries(new FormData(event.currentTarget).entries());
    const submission = {
      ...payload,
      submitted_at: new Date().toISOString()
    };
    localStorage.setItem("honne-last-submission", JSON.stringify(submission));
    if (cloudReady) {
      try {
        await supabaseRequest("voice_submissions", {
          method: "POST",
          headers: { Prefer: "return=minimal" },
          body: JSON.stringify({
            social_voice: payload.socialVoice,
            scene: payload.scene,
            under_voice: payload.underVoice,
            protected_thing: payload.protected,
            translation: payload.translation,
            use_policy: payload.usePolicy,
            auto_publish: payload.autoPublish,
            contact: payload.contact || null,
            no_personal_info: payload.noPersonalInfo === "on",
            agree_ethics: payload.agreeEthics === "on",
            status: payload.autoPublish === "internal" ? "internal_only" : "received"
          })
        });
      } catch (error) {
        console.warn("Voice submission was saved locally because cloud save failed.", error);
        posthog.captureException?.(error);
      }
    }
    posthog.capture("voice submitted", {
      use_policy: payload.usePolicy,
      auto_publish: payload.autoPublish
    });
    event.currentTarget.reset();
    document.querySelector("#success-message").classList.remove("hidden");
    document.querySelector("#success-message").scrollIntoView({ behavior: "smooth", block: "center" });
  });
}

function textareaField(id, label, helper = "") {
  return `
    <label class="field" for="${id}">
      ${label}
      ${helper ? `<span>${helper}</span>` : ""}
      <textarea id="${id}" name="${id}" required></textarea>
    </label>
  `;
}

function radio(name, value, label, checked = false) {
  return `<label class="choice"><input type="radio" name="${name}" value="${value}" ${checked ? "checked" : ""}> ${label}</label>`;
}

function renderEthics() {
  app.innerHTML = `
    ${pageHero("倫理", "Honneは、公開された言葉を出典付きで扱い、診断や断罪ではなく翻訳として展示します。", "倫理")}
    <section class="section"><div class="ethics-list">${ethics.map((item) => `<p>${item}</p>`).join("")}</div></section>
  `;
}

function renderAbout() {
  app.innerHTML = `
    ${pageHero("Honneについて", "Honneは、社会の言葉の下にある人間の声を集め、翻訳し、展示する参加型ウェブ展示です。", "プロジェクト")}
    <section class="section about-copy">
      <p>目的は、断罪ではなく、観察、翻訳、回復です。</p>
      <p>見るだけでもよいし、自分の中にある声を置くこともできます。</p>
    </section>
  `;
}

function renderArchive() {
  const records = [
    ...archivedSignals().map((signal) => ({ type: labels.signal, tags: signal.hashtags, data: signal }))
  ];
  const tags = ["すべて", ...Array.from(new Set(records.flatMap((record) => record.tags)))];
  const archiveCards = (list = records) => list.map((record) => {
    if (record.type === labels.signal) {
      const signal = record.data;
      return `
        <a class="archive-card signal-archive-card" href="#/signals/${signal.id}">
          <img src="${signal.image}" alt="${escapeHtml(signal.image_alt)}" loading="lazy">
          <div>
            <span class="archive-type">${labels.signal}</span>
            <h3>${escapeHtml(displayMotion(signal))}</h3>
            <p>${escapeHtml(signal.original_post)}</p>
            <div class="signal-tags">${signal.hashtags.map((tag) => `<span>${escapeHtml(tag)}</span>`).join("")}</div>
          </div>
        </a>
      `;
    }
    return "";
  }).join("");

  app.innerHTML = `
    ${pageHero("アーカイブ", "シグナルと作品を、ハッシュタグで眺め直す場所です。", labels.archive)}
    <section class="section">
      <div class="filters">
        ${tags.map((tag, index) => `<button type="button" data-tag="${escapeHtml(tag)}" aria-pressed="${index === 0 ? "true" : "false"}">${escapeHtml(tag)}</button>`).join("")}
      </div>
      <div class="archive-grid" id="archive-results">${records.length ? archiveCards() : `<p class="empty">昨日以前の展示はまだありません。</p>`}</div>
    </section>
  `;

  document.querySelectorAll(".filters button").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".filters button").forEach((chip) => chip.setAttribute("aria-pressed", "false"));
      button.setAttribute("aria-pressed", "true");
      const tag = button.dataset.tag;
      posthog.capture("archive tag filtered", { tag });
      const list = tag === "すべて" ? records : records.filter((record) => record.tags.includes(tag));
      document.querySelector("#archive-results").innerHTML = archiveCards(list);
    });
  });
}

function renderAdmin() {
  const hashtagCounts = publicSignals
    .flatMap((signal) => signal.hashtags)
    .reduce((acc, tag) => {
      acc[tag] = (acc[tag] || 0) + 1;
      return acc;
    }, {});
  const draft = localStorage.getItem("honne-admin-signal-draft") || "";

  app.innerHTML = `
    ${pageHero("管理画面", "シグナル取得、アーカイブ分類、クラウド移行の状態を確認する運用画面です。", "管理")}
    <section class="section admin-grid">
      <article class="admin-panel">
        <span class="archive-type">概要</span>
        <div class="admin-metrics">
          <div><strong>${publicSignals.length}</strong><span>シグナル</span></div>
          <div><strong>${works.length}</strong><span>作品</span></div>
          <div><strong>${Object.keys(hashtagCounts).length}</strong><span>ハッシュタグ</span></div>
        </div>
      </article>

      <article class="admin-panel">
        <span class="archive-type">取得ルール</span>
        <ul class="admin-list">
          <li>返信ポストは取得しない</li>
          <li>動画ポスト、動画前提の投稿は取得しない</li>
          <li>引用ポストは扱ってよい</li>
          <li>本文だけで感情が読める投稿を優先する</li>
          <li>取得メモは管理側だけで扱う</li>
        </ul>
      </article>

      <article class="admin-panel admin-wide">
        <span class="archive-type">ハッシュタグ分類</span>
        <div class="admin-tags">
          ${Object.entries(hashtagCounts).map(([tag, count]) => `<span>${escapeHtml(tag)} <b>${count}</b></span>`).join("")}
        </div>
      </article>

      <article class="admin-panel admin-wide">
        <span class="archive-type">次のシグナル下書き</span>
        <label class="field" for="admin-signal-json">
          取得したシグナルJSON
          <span>取得した公開投稿のJSONをここに貼る。保存はこのブラウザのlocalStorageだけです。</span>
          <textarea id="admin-signal-json" spellcheck="false">${escapeHtml(draft)}</textarea>
        </label>
        <div class="admin-actions">
          <button class="button" type="button" id="save-admin-draft">下書きを保存</button>
          <button class="button ghost" type="button" id="clear-admin-draft">消す</button>
        </div>
        <p class="admin-note" id="admin-draft-status">クラウドDB接続後は、この下書きをSupabaseへ保存する処理に置き換えます。</p>
      </article>

      <article class="admin-panel admin-wide">
        <span class="archive-type">クラウドDB</span>
        <div class="admin-links">
          <a class="text-link" href="db/supabase-schema.sql" target="_blank" rel="noreferrer">スキーマSQL</a>
          <a class="text-link" href="docs/cloud-database.md" target="_blank" rel="noreferrer">クラウド計画</a>
          <a class="text-link" href="docs/github-workflow.md" target="_blank" rel="noreferrer">GitHub運用</a>
        </div>
      </article>
    </section>
  `;

  document.querySelector("#save-admin-draft").addEventListener("click", () => {
    localStorage.setItem("honne-admin-signal-draft", document.querySelector("#admin-signal-json").value);
    document.querySelector("#admin-draft-status").textContent = "下書きを保存しました。";
  });

  document.querySelector("#clear-admin-draft").addEventListener("click", () => {
    localStorage.removeItem("honne-admin-signal-draft");
    document.querySelector("#admin-signal-json").value = "";
    document.querySelector("#admin-draft-status").textContent = "下書きを消しました。";
  });
}

function renderNotFound() {
  app.innerHTML = `
    ${pageHero("見つかりません", "指定されたページはありません。", "404")}
    <section class="section"><a class="button" href="#/">トップへ戻る</a></section>
  `;
}

function setCurrentNav(path) {
  document.querySelectorAll(".site-nav a").forEach((link) => {
    const href = link.getAttribute("href").replace("#", "");
    const active = href === path || (href !== "/" && path.startsWith(href));
    link.toggleAttribute("aria-current", active);
  });
}

function translateRenderedUi() {
  if (currentLanguage === "ja") return;
  document.querySelectorAll("a, button, span, p.kicker, dt, h1").forEach((node) => {
    if (node.children.length) return;
    const text = node.textContent.trim();
    const translated = uiTextTranslations[text]?.[currentLanguage];
    if (translated) node.textContent = translated;
  });
}

function mountLanguageSwitcher() {
  const header = document.querySelector(".site-header");
  if (!header || document.querySelector(".language-switcher")) return;

  const label = document.createElement("label");
  label.className = "language-switcher";
  label.setAttribute("aria-label", "Language");

  const select = document.createElement("select");
  Object.entries(supportedLanguages).forEach(([code, name]) => {
    const option = document.createElement("option");
    option.value = code;
    option.textContent = name;
    option.selected = code === currentLanguage;
    select.appendChild(option);
  });

  select.addEventListener("change", () => {
    const newLanguage = select.value;
    posthog.capture("language switched", {
      from_language: currentLanguage,
      to_language: newLanguage
    });
    window.localStorage?.setItem("honne-language", newLanguage);
    const url = new URL(window.location.href);
    url.searchParams.set("lang", newLanguage);
    window.location.href = url.toString();
  });

  label.appendChild(select);
  header.appendChild(label);
}

function loadMachineTranslation() {
  const translateCode = googleTranslateCodes[currentLanguage];
  if (!translateCode || document.querySelector('script[data-honne-translate="google"]')) return;

  document.cookie = `googtrans=/ja/${translateCode};path=/;SameSite=Lax`;
  const mount = document.createElement("div");
  mount.id = "honne-google-translate";
  mount.hidden = true;
  document.body.appendChild(mount);

  window.googleTranslateElementInit = () => {
    if (!window.google?.translate?.TranslateElement) return;
    new window.google.translate.TranslateElement({
      pageLanguage: "ja",
      includedLanguages: "ja,zh-CN,ko,de,es,en,th,ceb,hi,ru,it,fr,pt",
      autoDisplay: false
    }, "honne-google-translate");
  };

  const script = document.createElement("script");
  script.src = "https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
  script.async = true;
  script.dataset.honneTranslate = "google";
  document.head.appendChild(script);
}

function route() {
  const path = location.hash.replace(/^#/, "") || "/";
  const parts = path.split("/").filter(Boolean);
  setCurrentNav(path);

  if (path === "/") renderHome();
  else if (["rooms", "works", "submit", "ethics", "about", "admin"].includes(parts[0])) renderSignals();
  else if (parts[0] === "signals") renderSignals(parts[1]);
  else if (parts[0] === "archive") renderArchive();
  else renderNotFound();

  translateRenderedUi();
  mountLanguageSwitcher();
  loadMachineTranslation();
  window.scrollTo({ top: 0, behavior: "instant" });
  app.focus({ preventScroll: true });
}

window.addEventListener("hashchange", route);
window.addEventListener("DOMContentLoaded", async () => {
  await loadCloudContent();
  route();
});
