const STATUS_FLOW = ["待开始", "已裁剪", "缝纫中", "整烫中", "已完成"];

function pad(value) {
  return value < 10 ? `0${value}` : `${value}`;
}

function formatDateTime(date) {
  const target = date || new Date();
  return `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(target.getDate())} ${pad(target.getHours())}:${pad(target.getMinutes())}`;
}

function formatDate(date) {
  if (!date) {
    return "";
  }
  const target = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(target.getTime())) {
    return "";
  }
  return `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(target.getDate())}`;
}

function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function roundToTwo(value) {
  return Math.round(toNumber(value) * 100) / 100;
}

function formatDecimalText(value, fallback) {
  if (value === "" || value === null || typeof value === "undefined") {
    return typeof fallback === "undefined" ? "" : fallback;
  }
  return roundToTwo(value).toFixed(2);
}

function formatLength(value) {
  return `${roundToTwo(value).toFixed(2)} m`;
}

function formatCurrency(value) {
  return `¥${roundToTwo(value).toFixed(2)}`;
}

function createId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function getProgressIndex(progress) {
  return STATUS_FLOW.indexOf(progress);
}

function isInventoryLocked(progress) {
  return getProgressIndex(progress) >= 1;
}

function isOverdue(dateText, progress) {
  if (!dateText || progress === "已完成") {
    return false;
  }
  const deadline = new Date(`${dateText}T23:59:59`);
  if (Number.isNaN(deadline.getTime())) {
    return false;
  }
  return deadline.getTime() < Date.now();
}

module.exports = {
  STATUS_FLOW,
  createId,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatDecimalText,
  formatLength,
  getProgressIndex,
  isInventoryLocked,
  isOverdue,
  roundToTwo,
  toNumber
};
