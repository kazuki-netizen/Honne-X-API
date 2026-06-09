const crypto = require("node:crypto");

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;
const MIN_PRIORITY_PICKS = 5;
const MIN_HIGH_FOLLOWER_PICKS = 1;
const PICKUP_GRACE_MINUTES = 5;
const ACTIVE_START_MINUTE = 9 * 60;
const ACTIVE_END_MINUTE = 22 * 60;
const PRIORITY_RANGES = [
  [9 * 60, (10 * 60) + 59],
  [18 * 60, 22 * 60]
];

function parsePositiveInteger(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function scheduleOptions(overrides = {}) {
  return {
    totalDailyPicks: parsePositiveInteger(overrides.totalDailyPicks ?? process.env.MAX_DAILY_PICKUPS ?? process.env.TOTAL_DAILY_PICKS, 10),
    scheduleSalt: String(overrides.scheduleSalt ?? process.env.SCHEDULE_SALT ?? "honne")
  };
}

function jstParts(date = new Date()) {
  const jst = new Date(date.getTime() + JST_OFFSET_MS);
  return {
    year: jst.getUTCFullYear(),
    month: jst.getUTCMonth() + 1,
    day: jst.getUTCDate(),
    hour: jst.getUTCHours(),
    minute: jst.getUTCMinutes(),
    weekday: jst.getUTCDay()
  };
}

function pad(value) {
  return String(value).padStart(2, "0");
}

function dateKey(parts) {
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
}

function slotLabel(parts) {
  return `${pad(parts.hour)}:${pad(parts.minute)}`;
}

function isActiveWindow(parts) {
  const minuteOfDay = (parts.hour * 60) + parts.minute;
  return minuteOfDay >= ACTIVE_START_MINUTE && minuteOfDay <= ACTIVE_END_MINUTE;
}

function minuteLabel(minuteOfDay) {
  const hour = Math.floor(minuteOfDay / 60);
  const minute = minuteOfDay % 60;
  return `${pad(hour)}:${pad(minute)}`;
}

function isPriorityMinute(minuteOfDay) {
  return PRIORITY_RANGES.some(([start, end]) => minuteOfDay >= start && minuteOfDay <= end);
}

function allSlots() {
  return Array.from({ length: ACTIVE_END_MINUTE - ACTIVE_START_MINUTE + 1 }, (_, index) => {
    const minuteOfDay = ACTIVE_START_MINUTE + index;
    return {
      label: minuteLabel(minuteOfDay),
      minute_of_day: minuteOfDay,
      priority: isPriorityMinute(minuteOfDay)
    };
  });
}

function seededRandom(seed) {
  let state = crypto.createHash("sha256").update(seed).digest().readUInt32BE(0);
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function sample(items, count, random) {
  const pool = [...items];
  const selected = [];
  while (selected.length < count && pool.length) {
    const index = Math.floor(random() * pool.length);
    selected.push(pool.splice(index, 1)[0]);
  }
  return selected;
}

function selectedSlotsForDate(key, overrides = {}) {
  const options = scheduleOptions(overrides);
  const random = seededRandom(`${key}:${options.scheduleSalt}`);
  const slots = allSlots();
  const priority = slots.filter((slot) => slot.priority);
  const normal = slots.filter((slot) => !slot.priority);
  const priorityCount = MIN_PRIORITY_PICKS + Math.floor(random() * 3);
  const selected = [
    ...sample(priority, priorityCount, random),
    ...sample(normal, options.totalDailyPicks - priorityCount, random)
  ].sort((a, b) => a.label.localeCompare(b.label));
  const highFollowerIndexes = new Set(sample(
    selected.map((_, index) => index),
    MIN_HIGH_FOLLOWER_PICKS,
    random
  ));
  return selected.map((slot, index) => ({
    ...slot,
    high_follower: highFollowerIndexes.has(index)
  }));
}

function currentSlotDecision(now = new Date(), overrides = {}) {
  const parts = jstParts(now);
  const key = dateKey(parts);
  const selected = selectedSlotsForDate(key, overrides);
  const currentMinute = (parts.hour * 60) + parts.minute;
  const currentPick = selected.find((item) => (
    currentMinute >= item.minute_of_day && currentMinute < item.minute_of_day + PICKUP_GRACE_MINUTES
  ));
  const label = currentPick ? currentPick.label : slotLabel(parts);
  return {
    date: key,
    slot: label,
    jst_hour: parts.hour,
    jst_minute: parts.minute,
    weekday: parts.weekday,
    active: isActiveWindow(parts),
    selected: Boolean(currentPick),
    priority: Boolean(currentPick?.priority),
    high_follower: Boolean(currentPick?.high_follower),
    selected_slots: selected
  };
}

module.exports = {
  ACTIVE_END_MINUTE,
  ACTIVE_START_MINUTE,
  MIN_HIGH_FOLLOWER_PICKS,
  MIN_PRIORITY_PICKS,
  allSlots,
  currentSlotDecision,
  dateKey,
  isActiveWindow,
  jstParts,
  selectedSlotsForDate
};
