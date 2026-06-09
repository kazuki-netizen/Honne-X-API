#!/usr/bin/env node
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const envPath = path.join(process.cwd(), ".env.vercel.local");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2];
  }
}

function encodeOAuth(value) {
  return encodeURIComponent(value)
    .replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
}

function parseForm(text) {
  return Object.fromEntries(new URLSearchParams(text));
}

function oauthHeader(method, url, extraParams = {}, tokenSecret = "") {
  const consumerKey = process.env.X_API_KEY;
  const consumerSecret = process.env.X_API_KEY_SECRET;
  if (!consumerKey || !consumerSecret) {
    throw new Error("X_API_KEY and X_API_KEY_SECRET are required in .env.vercel.local.");
  }

  const params = {
    oauth_consumer_key: consumerKey,
    oauth_nonce: crypto.randomBytes(16).toString("hex"),
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
    oauth_version: "1.0",
    ...extraParams
  };
  const paramString = Object.entries(params)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${encodeOAuth(key)}=${encodeOAuth(value)}`)
    .join("&");
  const baseString = [
    method.toUpperCase(),
    encodeOAuth(url),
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

async function start() {
  const url = "https://api.x.com/oauth/request_token";
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: oauthHeader("POST", url, { oauth_callback: "oob" })
    }
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`request_token ${response.status}: ${text}`);
  const token = parseForm(text);
  if (!token.oauth_token || !token.oauth_token_secret) throw new Error(`Unexpected response: ${text}`);
  fs.writeFileSync(".x-oauth-request.json", JSON.stringify(token, null, 2));
  console.log("次のURLを開いて、@honnedayone0 で許可してください。");
  console.log(`https://api.x.com/oauth/authorize?oauth_token=${encodeURIComponent(token.oauth_token)}`);
  console.log("");
  console.log("表示されたPIN/認証コードを、次のコマンドの末尾に入れます。");
  console.log("node scripts/x-oauth1-token.js finish PIN");
}

async function finish(verifier) {
  if (!verifier) throw new Error("PIN/認証コードが必要です。");
  const saved = JSON.parse(fs.readFileSync(".x-oauth-request.json", "utf8"));
  const url = "https://api.x.com/oauth/access_token";
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: oauthHeader("POST", url, {
        oauth_token: saved.oauth_token,
        oauth_verifier: verifier
      }, saved.oauth_token_secret)
    }
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`access_token ${response.status}: ${text}`);
  const token = parseForm(text);
  console.log("Vercelに入れる値です。");
  console.log(`X_ACCESS_TOKEN=${token.oauth_token}`);
  console.log(`X_ACCESS_TOKEN_SECRET=${token.oauth_token_secret}`);
  console.log(`screen_name=${token.screen_name || ""}`);
}

const command = process.argv[2];
if (command === "start") start().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
else if (command === "finish") finish(process.argv[3]).catch((error) => {
  console.error(error.message);
  process.exit(1);
});
else {
  console.log("使い方:");
  console.log("node scripts/x-oauth1-token.js start");
  console.log("node scripts/x-oauth1-token.js finish PIN");
}
