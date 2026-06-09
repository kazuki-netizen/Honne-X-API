const { spawnSync } = require("node:child_process");
const fs = require("node:fs");

const syntaxFiles = [
  "api/lib/auth.js",
  "api/lib/schedule.js",
  "api/pick-signal.js",
  "admin.js",
  "app.js",
  "config.public.js",
  "scripts/apply-supabase-cron.js",
  "scripts/lint.js",
  "scripts/x-oauth1-token.js"
].filter((file) => fs.existsSync(file));

let failed = false;

for (const file of syntaxFiles) {
  const result = spawnSync(process.execPath, ["--check", file], { stdio: "inherit" });
  if (result.status !== 0) failed = true;
}

const pickupApi = fs.readFileSync("api/pick-signal.js", "utf8");
const authLib = fs.readFileSync("api/lib/auth.js", "utf8");
if (/if\s*\(!secret\)\s*return\s+true/.test(`${pickupApi}\n${authLib}`)) {
  console.error("Unsafe auth guard found: CRON_SECRET must not fail open.");
  failed = true;
}

const removedImageControlKey = ["image", "Generation"].join("");
const removedArtworkSystemPromptKey = ["artwork", "System"].join("");
const removedArtworkSystemLabel = ["画像生成", "仕様"].join("");
const removedReplyPhrases = [
  ["あなたの", "言葉の奥に"].join(""),
  ["形に", "しました"].join(""),
  ["この情報を、文字として描かず、", "構図・色・距離感・素材・場所の気配に変換して1枚の絵にする"].join(""),
  ["Frequency", " Match"].join(""),
  ["共鳴の", "構成要素"].join("")
];
const removedImageControlFiles = [
  "api/pick-signal.js",
  "admin.js",
  "admin.html",
  "scripts/admin-server.py",
  "config/pick-signal-config.json"
];
for (const file of removedImageControlFiles) {
  const content = fs.readFileSync(file, "utf8");
  if (content.includes(removedImageControlKey)) {
    console.error(`${file} must not reintroduce the removed image generation JSON control.`);
    failed = true;
  }
  if (content.includes(removedArtworkSystemPromptKey) || content.includes(removedArtworkSystemLabel)) {
    console.error(`${file} must not reintroduce the removed image generation spec prompt.`);
    failed = true;
  }
  for (const phrase of removedReplyPhrases) {
    if (content.includes(phrase)) {
      console.error(`${file} must not reintroduce removed reply prompt wording: ${phrase}`);
      failed = true;
    }
  }
}

const workflow = fs.readFileSync(".github/workflows/pick-signal.yml", "utf8");
if (!workflow.includes("workflow_dispatch:") || !workflow.includes("Authorization: Bearer $HONNE_CRON_SECRET")) {
  console.error("Pick Signal workflow must keep manual authenticated pickup enabled.");
  failed = true;
}

JSON.parse(fs.readFileSync("vercel.json", "utf8"));

const supabaseCron = fs.readFileSync("scripts/apply-supabase-cron.js", "utf8");
if (
  !supabaseCron.includes("honne_pick_signal_every_5_minutes") ||
  !supabaseCron.includes("*/5 * * * *") ||
  !supabaseCron.includes("/api/pick-signal?scheduler=1") ||
  !supabaseCron.includes("Authorization")
) {
  console.error("Supabase cron installer must keep the 5-minute authenticated cloud scheduler enabled.");
  failed = true;
}

if (failed) process.exit(1);
console.log(`lint ok (${syntaxFiles.length} JS files checked)`);
