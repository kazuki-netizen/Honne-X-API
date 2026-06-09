const test = require("node:test");
const assert = require("node:assert/strict");
const {
  ACTIVE_END_MINUTE,
  ACTIVE_START_MINUTE,
  MIN_HIGH_FOLLOWER_PICKS,
  MIN_PRIORITY_PICKS,
  allSlots,
  currentSlotDecision,
  selectedSlotsForDate
} = require("../api/lib/schedule");

test("allSlots covers the active JST pickup window", () => {
  const slots = allSlots();
  assert.equal(slots[0].minute_of_day, ACTIVE_START_MINUTE);
  assert.equal(slots.at(-1).minute_of_day, ACTIVE_END_MINUTE);
  assert.equal(slots[0].label, "09:00");
  assert.equal(slots.at(-1).label, "22:00");
});

test("selectedSlotsForDate is deterministic and satisfies pickup quotas", () => {
  const first = selectedSlotsForDate("2026-06-08", { scheduleSalt: "honne", totalDailyPicks: 10 });
  const second = selectedSlotsForDate("2026-06-08", { scheduleSalt: "honne", totalDailyPicks: 10 });
  assert.deepEqual(first, second);
  assert.equal(first.length, 10);
  assert.ok(first.filter((slot) => slot.priority).length >= MIN_PRIORITY_PICKS);
  assert.ok(first.filter((slot) => slot.high_follower).length >= MIN_HIGH_FOLLOWER_PICKS);
  assert.deepEqual(first.map((slot) => slot.label), [...first.map((slot) => slot.label)].sort());
});

test("currentSlotDecision selects a scheduled slot during its grace window", () => {
  const slots = selectedSlotsForDate("2026-06-08", { scheduleSalt: "honne", totalDailyPicks: 10 });
  const slot = slots[0];
  const utc = new Date(Date.UTC(2026, 5, 8, Math.floor(slot.minute_of_day / 60) - 9, slot.minute_of_day % 60));
  const decision = currentSlotDecision(utc, { scheduleSalt: "honne", totalDailyPicks: 10 });
  assert.equal(decision.date, "2026-06-08");
  assert.equal(decision.slot, slot.label);
  assert.equal(decision.selected, true);
  assert.equal(decision.active, true);
});

test("currentSlotDecision skips outside the active JST window", () => {
  const decision = currentSlotDecision(new Date("2026-06-08T14:06:00.000Z"), { scheduleSalt: "honne", totalDailyPicks: 10 });
  assert.equal(decision.date, "2026-06-08");
  assert.equal(decision.jst_hour, 23);
  assert.equal(decision.active, false);
  assert.equal(decision.selected, false);
});
