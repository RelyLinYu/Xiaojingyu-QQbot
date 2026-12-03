// ============================================================
//  scripts/probes/_util.cjs —— 各探针公用的三件东西
//
//    ① 临时数据目录：process.env.APP_DIR 指到系统临时目录，**绝不写进仓库的 data/**
//    ② 统一输出格式：PASS/FAIL 名称 [细节] + 末尾一行「结果：N 通过 / M 失败」
//    ③ 失败时退出码 1（test-all.cjs 靠它判断整批红绿）
//
//  ⚠️ 用法顺序有讲究：**先 makeAppDir()，再 require 业务模块**。
//     业务模块（settings/imglib/memes…）在 require 时就把 APP_DIR 算成常量了，
//     顺序反了就会读到仓库里真实的 data/。
// ============================================================
const fs = require('fs');
const os = require('os');
const path = require('path');

// 仓库根（本文件在 <root>/scripts/probes/ 下）
const ROOT = path.join(__dirname, '..', '..');
const SERVER = path.join(ROOT, 'server');

// 每次跑都是一个全新的临时根目录，跑完整个删掉
const TMP_ROOT = path.join(os.tmpdir(), 'xlj-probe-' + process.pid.toString(36) + '-' + Date.now().toString(36));

// 取业务模块（探针统一用它 require，避免各处手拼相对路径）
function req(...parts) {
  return require(path.join(SERVER, ...parts));
}

// 建 + 切到临时数据目录。tag 只是为了让目录名好认（每个探针一个）
function makeAppDir(tag) {
  const dir = path.join(TMP_ROOT, String(tag || 'probe'));
  fs.mkdirSync(path.join(dir, 'data'), { recursive: true });
  process.env.APP_DIR = dir;
  return dir;
}

// ---------- 断言 + 输出 ----------
const rows = [];
function ok(name, cond, extra) {
  const pass = !!cond;
  rows.push([pass ? 'PASS' : 'FAIL', name, extra === undefined ? '' : String(extra)]);
  return pass;
}
// 相等断言：失败时把期望值和实际值一起打出来（省得再跑一遍才知道差在哪）
function eq(name, actual, expect) {
  return ok(name, actual === expect, actual === expect ? '' : `期望 ${JSON.stringify(expect)} 实际 ${JSON.stringify(actual)}`);
}
// 包含断言
function has(name, haystack, needle) {
  const s = String(haystack == null ? '' : haystack);
  return ok(name, s.includes(needle), s.includes(needle) ? '' : `没找到「${needle}」（实际长度 ${s.length}）`);
}
function notHas(name, haystack, needle) {
  const s = String(haystack == null ? '' : haystack);
  return ok(name, !s.includes(needle), s.includes(needle) ? `不该出现「${needle}」` : '');
}
// 分组标题（只影响可读性，不计入断言数）
function group(title) {
  console.log('\n—— ' + title + ' ——');
}

function cleanup() {
  try { fs.rmSync(TMP_ROOT, { recursive: true, force: true }); } catch { /* Windows 上偶发占用，忽略 */ }
}

// 收尾：打印全部结果 + 退出码。所有探针最后一行都必须调它
//
// ⚠️ 除了打屏幕，还把结果**写成一份 JSON** 给 test-all.cjs 汇总用。
//    为什么不靠管道抓输出：Windows 沙箱下父进程用 pipe 抓子进程输出会被拒（EPERM），
//    而且中文输出走管道还有编码坑。写文件既稳又不影响屏幕上照常看。
function writeResult() {
  const file = process.env.PROBE_RESULT_FILE;
  if (!file) return;
  const bad = rows.filter((r) => r[0] === 'FAIL').length;
  try {
    fs.writeFileSync(file, JSON.stringify({
      total: rows.length,
      pass: rows.length - bad,
      fail: bad,
      rows: rows.map((r) => ({ s: r[0], name: r[1], extra: r[2] })),
    }), 'utf8');
  } catch { /* 写不了结果文件也不影响探针本身的结论 */ }
}

function done() {
  console.log('');
  for (const r of rows) console.log(r[0].padEnd(5), r[1], r[2] ? '  [' + r[2] + ']' : '');
  const bad = rows.filter((r) => r[0] === 'FAIL').length;
  console.log('\n结果：' + (rows.length - bad) + ' 通过 / ' + bad + ' 失败');
  writeResult();
  cleanup();
  process.exit(bad ? 1 : 0);
}

// ---------- 打桩：拦住一切外网 ----------
// 探针的纪律是「不联网、不花钱」。所有模型/QQ 请求都走 global.fetch，
// 这里整体换掉：默认**一旦被调用就失败**，逼着每条用例显式说明它要不要联网。
function stubFetch(handler) {
  const orig = global.fetch;
  global.fetch = async (url, opts) => {
    const u = String(url);
    if (!handler) throw new Error('探针禁止联网，但代码请求了 ' + u);
    return handler(u, opts);
  };
  return () => { global.fetch = orig; };
}

// 造一个假的 fetch 响应（够 qqapi / brain 的调用方式用）
function fakeResponse(json, status) {
  const text = typeof json === 'string' ? json : JSON.stringify(json);
  return {
    ok: (status || 200) >= 200 && (status || 200) < 300,
    status: status || 200,
    text: async () => text,
    json: async () => JSON.parse(text),
  };
}

// 造一条群消息（字段形状照 QQ 真实事件；只写用例需要的部分）
function mkMsg(o = {}) {
  const msg = {
    id: o.id || ('ROBOT1.0_' + Math.random().toString(36).slice(2, 10)),
    content: o.content === undefined ? '' : o.content,
    message_type: o.message_type === undefined ? 0 : o.message_type,
    author: o.author || { username: '群友A', member_openid: 'u_' + Math.random().toString(36).slice(2, 8), bot: false },
  };
  if (o.mentions !== undefined) msg.mentions = o.mentions;
  if (o.msg_elements !== undefined) msg.msg_elements = o.msg_elements;
  if (o.scene !== undefined) msg.message_scene = o.scene;
  return msg;
}

module.exports = {
  ROOT, SERVER, req, makeAppDir, ok, eq, has, notHas, group, done, cleanup,
  stubFetch, fakeResponse, mkMsg, TMP_ROOT,
};
