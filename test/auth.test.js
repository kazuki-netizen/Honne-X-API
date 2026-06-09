const test = require("node:test");
const assert = require("node:assert/strict");
const { requestAuthorized, schedulerAuthorized } = require("../api/lib/auth");

test("requestAuthorized fails closed when CRON_SECRET is missing", () => {
  assert.equal(requestAuthorized({ headers: {}, query: {} }, ""), false);
  assert.equal(requestAuthorized({ headers: {}, query: { secret: "anything" } }, ""), false);
});

test("requestAuthorized accepts query and bearer secrets", () => {
  assert.equal(requestAuthorized({ headers: {}, query: { secret: "secret" } }, "secret"), true);
  assert.equal(requestAuthorized({ headers: { authorization: "Bearer secret" }, query: {} }, "secret"), true);
  assert.equal(requestAuthorized({ headers: { authorization: "Bearer wrong" }, query: { secret: "wrong" } }, "secret"), false);
});

test("schedulerAuthorized detects cloud scheduler markers", () => {
  assert.equal(schedulerAuthorized({ headers: {}, query: { scheduler: "1" } }), true);
  assert.equal(schedulerAuthorized({ headers: { "x-honne-scheduler": "1" }, query: {} }), true);
  assert.equal(schedulerAuthorized({ headers: { "user-agent": "vercel-cron/1.0" }, query: {} }), true);
  assert.equal(schedulerAuthorized({ headers: {}, query: {} }), false);
});
