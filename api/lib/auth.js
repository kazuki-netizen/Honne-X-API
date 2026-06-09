const crypto = require("node:crypto");

function constantTimeEqual(left, right) {
  const leftValue = String(left || "");
  const rightValue = String(right || "");
  if (!leftValue || !rightValue || leftValue.length !== rightValue.length) return false;
  return crypto.timingSafeEqual(Buffer.from(leftValue), Buffer.from(rightValue));
}

function requestAuthorized(req, secret = process.env.CRON_SECRET) {
  if (!secret) return false;
  const header = req?.headers?.authorization || "";
  return (
    constantTimeEqual(header, `Bearer ${secret}`) ||
    constantTimeEqual(req?.query?.secret, secret)
  );
}

function schedulerAuthorized(req) {
  const userAgent = String(req?.headers?.["user-agent"] || "");
  return (
    req?.query?.scheduler === "1" ||
    req?.query?.source === "scheduler" ||
    req?.headers?.["x-honne-scheduler"] === "1" ||
    userAgent.includes("vercel-cron/1.0")
  );
}

module.exports = {
  constantTimeEqual,
  requestAuthorized,
  schedulerAuthorized
};
