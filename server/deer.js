// ============================================================
//  deer.js —— 「鹿日历」：群里刷 🦌 就记账，回一张当月日历图
//
//  用户 2026-12-04 定的口径（8 条，全部照此实现）：
//    ① 单日显示上限 999，多了显示 999+（**只影响显示**，库里存真实值）
//    ② **群共享**：一个群里所有人刷的合并统计，**每个群分开算**
//    ③ 日历要做全（7 列，周一→周日，一个月哪天都不能少）
//    ④ 图里用**纯文字「鹿」**，不画 🦌 图标
//    ⑤ 只做鹿这一种
//    ⑥ **一只就触发**（消息里出现 1 个 🦌 就记 1 次）
//    ⑦ 发图冷却 **60 秒**（群级：冷却里照常计数，只是不出图）
//    ⑧ 鹿了 1 次也打 ✓
//
//  设计约束（沿用项目铁律）：
//    · 0 次模型调用（纯计数 + 画图）
//    · 数据落盘原子写 + .bak；**读失败绝不用默认值回写**（那是数据销毁）
//    · 时区固定北京时间（跨天按北京 0 点切）
// ============================================================
const fs = require('fs');
const nodePath = require('path');

const APP_DIR = process.env.APP_DIR || __dirname;
const DIR = nodePath.join(APP_DIR, 'data');
const FILE = nodePath.join(DIR, 'deer.json');

const EMOJI = '\u{1F98C}';          // 🦌
const RECALL_MS = 60 * 1000;        // 发图冷却（群级）

// ---------- 读 / 写（读失败不覆盖） ----------
let _cache = null;
function load() {
  if (_cache) return _cache;
  try {
    const j = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    _cache = (j && typeof j === 'object' && j.groups && typeof j.groups === 'object')
      ? j : { v: 1, groups: {} };
  } catch (e) {
    if (e && e.code === 'ENOENT') { _cache = { v: 1, groups: {} }; return _cache; }   // 第一次：空库合理
    // 🔴 文件存在但读不出来 ⇒ 抛，让调用方别写（绝不拿空库回写）
    throw new Error('deer.json 读不出来：' + (e && e.message));
  }
  return _cache;
}

function save(db) {
  fs.mkdirSync(DIR, { recursive: true });
  try { if (fs.existsSync(FILE)) fs.copyFileSync(FILE, FILE + '.bak'); } catch { /* 备份失败不挡写 */ }
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, FILE);          // 原子写：tmp → rename
  _cache = db;
}

// ---------- 北京时间日期 ----------
function nowBJ() {
  const now = new Date();
  return new Date(now.getTime() + (now.getTimezoneOffset() + 480) * 60000);
}
function todayKey(d) {
  const x = d || nowBJ();
  return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
}

// ---------- 数这只鹿 ----------
// 一只算一次；不看是否连续（"鹿 鹿 鹿"和"鹿鹿鹿"一样）。
// ⚠️ 变体选择符 U+FE0F 要先剥掉，否则同一个 🦌 会数成两种码点序列（踩过这坑的项目不止一个）。
function countDeer(text) {
  const s = String(text == null ? '' : text).replace(/\uFE0F/g, '');
  if (!s) return 0;
  let n = 0;
  for (const ch of s) if (ch === EMOJI) n++;
  return n;
}

// ---------- 记账 ----------
// 返回 { n, day, totalOfDay }；读失败会抛（调用方自己决定怎么打日志）
function add(scope, n, at) {
  const key = String(scope || '');
  if (!key || !(n > 0)) return { n: 0 };
  const db = load();
  const day = todayKey(at);
  db.groups[key] = db.groups[key] || { days: {} };
  const g = db.groups[key];
  g.days[day] = (Number(g.days[day]) || 0) + n;
  save(db);
  return { n, day, totalOfDay: g.days[day] };
}

// 某月每天的次数：{ '2026-12-01': 8, ... }（没记录的天不出现）
function month(scope, year, mon) {
  const db = load();
  const g = (db.groups || {})[String(scope || '')] || { days: {} };
  const pre = year + '-' + String(mon).padStart(2, '0') + '-';
  const out = {};
  for (const [d, v] of Object.entries(g.days || {})) {
    if (String(d).startsWith(pre)) out[d] = Number(v) || 0;
  }
  return out;
}

// 当月汇总：{ days: 有记录的天数, times: 当月总次数 }
function summary(scope, year, mon) {
  const days = month(scope, year, mon);
  let times = 0, cnt = 0;
  for (const v of Object.values(days)) { times += v; cnt++; }
  return { days: cnt, times };
}

// 显示用：单日上限 999（用户第 1 条：超过显示 999+）
function showNum(n) {
  const v = Number(n) || 0;
  return v > 999 ? '999+' : String(v);
}

// ---------- 发图冷却（群级 60 秒） ----------
const lastAt = new Map();
function cooldownOk(scope, now) {
  const t = Number(now) || Date.now();
  const at = lastAt.get(String(scope)) || 0;
  if (at && t - at < RECALL_MS) return false;
  lastAt.set(String(scope), t);
  return true;
}
function cooldownLeft(scope, now) {
  const t = Number(now) || Date.now();
  const at = lastAt.get(String(scope)) || 0;
  return at ? Math.max(0, RECALL_MS - (t - at)) : 0;
}

// ---------- 画图数据（给 tools/deercal.py） ----------
// 用户第 4 条：图上纯文字「鹿」。第 3 条：7 列做全。
function renderPayload(scope, title, at) {
  const d = at || nowBJ();
  const y = d.getFullYear(), m = d.getMonth() + 1;
  const days = month(scope, y, m);
  const sum = summary(scope, y, m);
  return {
    year: y,
    month: m,
    title: String(title || '本群') + ' 的鹿日历',
    today: todayKey(d),
    // key: 'YYYY-MM-DD' → 显示串（已按 999 截断）
    marks: Object.fromEntries(Object.entries(days).map(([k, v]) => [k, showNum(v)])),
    totalDays: sum.days,
    totalTimes: sum.times,
    totalTimesShow: sum.times > 99999 ? '99999+' : String(sum.times),
  };
}

// 测试用
const _internals = {
  FILE,
  reset: () => { _cache = null; lastAt.clear(); },
  _countDeer: countDeer,
  _showNum: showNum,
};

module.exports = {
  EMOJI, FILE, RECALL_MS,
  countDeer, add, month, summary, showNum,
  cooldownOk, cooldownLeft, renderPayload,
  todayKey, nowBJ,
  _internals,
};
