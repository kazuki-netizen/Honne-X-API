const fs = require("node:fs");
const path = require("node:path");

const PROJECT_ROOT = path.resolve(__dirname, "..");
const ENV_FILE = path.join(PROJECT_ROOT, ".env.vercel.local");
const PUBLIC_CONFIG_FILE = path.join(PROJECT_ROOT, "config.public.js");
const JOB_NAME = "honne_pick_signal_every_5_minutes";

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  return fs.readFileSync(filePath, "utf8")
    .split(/\r?\n/)
    .reduce((env, line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) return env;
      const index = trimmed.indexOf("=");
      if (index === -1) return env;
      const key = trimmed.slice(0, index).trim();
      let value = trimmed.slice(index + 1).trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      env[key] = value;
      return env;
    }, {});
}

function required(env, key) {
  const value = process.env[key] || env[key];
  if (!value) throw new Error(`${key} is required.`);
  return value;
}

function positiveInteger(env, key, fallback) {
  const parsed = Number.parseInt(process.env[key] || env[key] || "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function publicSupabaseUrl() {
  if (!fs.existsSync(PUBLIC_CONFIG_FILE)) return "";
  const match = fs.readFileSync(PUBLIC_CONFIG_FILE, "utf8").match(/SUPABASE_URL:\s*["']([^"']+)["']/);
  return match ? match[1] : "";
}

function projectRefFromUrl(url) {
  const match = String(url).match(/^https:\/\/([a-z0-9-]+)\.supabase\.co/i);
  if (!match) throw new Error("SUPABASE_URL must look like https://<project-ref>.supabase.co");
  return match[1];
}

function sqlLiteral(value) {
  return String(value).replace(/'/g, "''");
}

function buildSql({ siteUrl, cronSecret, timeoutMilliseconds }) {
  const endpoint = `${siteUrl.replace(/\/$/, "")}/api/pick-signal?scheduler=1`;
  const headers = JSON.stringify({ Authorization: `Bearer ${cronSecret}` }).replace(/'/g, "''");
  return `
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema extensions;

do $$
begin
  perform cron.unschedule('${JOB_NAME}');
exception
  when others then
    null;
end $$;

select cron.schedule(
  '${JOB_NAME}',
  '*/5 * * * *',
  $job$
    select net.http_get(
      url := '${sqlLiteral(endpoint)}',
      headers := '${headers}'::jsonb,
      timeout_milliseconds := ${timeoutMilliseconds}
    );
  $job$
);

select jobid, jobname, schedule, active
from cron.job
where jobname = '${JOB_NAME}';
`.trim();
}

function siteUrlFromEnv(fileEnv) {
  const value = process.env.SITE_URL || fileEnv.SITE_URL;
  if (!value || value.includes("REPLACE_WITH") || !/^https?:\/\//.test(value)) {
    return "https://honne-exhibition.vercel.app";
  }
  return value;
}

function redactSql(sql, cronSecret) {
  return sql.replaceAll(cronSecret, "[CRON_SECRET]");
}

async function main() {
  const fileEnv = loadEnvFile(ENV_FILE);
  const supabaseUrl = process.env.SUPABASE_URL || fileEnv.SUPABASE_URL || publicSupabaseUrl();
  if (!supabaseUrl) throw new Error("SUPABASE_URL is required.");
  const cronSecret = required(fileEnv, "CRON_SECRET");
  const projectRef = process.env.SUPABASE_PROJECT_REF || fileEnv.SUPABASE_PROJECT_REF || projectRefFromUrl(supabaseUrl);
  const siteUrl = siteUrlFromEnv(fileEnv);
  const timeoutMilliseconds = positiveInteger(fileEnv, "SUPABASE_CRON_TIMEOUT_MS", 180000);
  const query = buildSql({ siteUrl, cronSecret, timeoutMilliseconds });
  const dryRun = process.argv.includes("--dry-run");

  if (dryRun) {
    console.log(redactSql(query, cronSecret));
    return;
  }

  const accessToken = process.env.SUPABASE_ACCESS_TOKEN || fileEnv.SUPABASE_ACCESS_TOKEN || fileEnv.SUPABASE_MANAGEMENT_TOKEN;
  if (!accessToken) {
    throw new Error("SUPABASE_ACCESS_TOKEN is required. Put it in .env.vercel.local or export it only for this command.");
  }

  const response = await fetch(`https://api.supabase.com/v1/projects/${projectRef}/database/query`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ query })
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`Supabase Management API ${response.status}: ${text}`);
  }
  console.log(text || "Supabase cron installed.");
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
