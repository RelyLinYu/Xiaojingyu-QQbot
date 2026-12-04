#!/usr/bin/env node
// ============================================================
//  scripts/test-all.cjs —— 一把跑完所有探针，汇总「X 通过 / Y 失败」
//
//  为什么要有它：
//    旧的 `server/test-brain.js` 是一个 5600 行的单文件，所有断言共享同一层作用域，
//    删一条旧断言极容易切断相邻的 try{} 或变量声明（已经失败 4 次，每次都得整文件回滚）。
//    ⇒ 改成「按模块拆的独立探针」+ 这个串起来的入口。
//
//  用法：
//    node scripts/test-all.cjs            # 跑全部
//    node scripts/test-all.cjs brain      # 只跑名字里带 brain 的（调试用）
//
//  退出码：有任何一个探针失败 → 1（给 CI / 提交前勾子用）
//
//  ⚠️ 子进程一律 `stdio: 'inherit'`（屏幕上照常实时看得到每个探针的输出），
//     结果通过 `PROBE_RESULT_FILE` 这个 JSON 文件回传。
//     不用管道的原因：Windows 沙箱下父进程用 pipe 抓子进程输出会被拒（EPERM），
//     而且中文走管道还有编码坑。
// ============================================================
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const DIR = path.join(__dirname, 'probes');

// 顺序按「最基础 → 最外围」排：前面的红了，后面的结果参考价值下降
const PROBES = [
  ['probe-config.cjs', '配置与额度'],
  ['probe-linkparse.cjs', '链接解析'],
  ['probe-brain.cjs', '触发判定/上下文/分段/复读'],
  ['probe-memes.cjs', '梗库'],
  ['probe-imglib.cjs', '图库'],
  ['probe-caps.cjs', '能力声明/缺能力提示'],
  ['probe-deer.cjs', '鹿日历'],
  ['probe-send.cjs', '发送队列/频控/outbox'],
  ['probe-panel.cjs', '面板'],
];

const filter = String(process.argv[2] || '').trim();
const list = filter ? PROBES.filter(([f]) => f.includes(filter)) : PROBES;

if (!list.length) {
  console.error('没有匹配的探针：' + filter);
  process.exit(1);
}

const RESULT_DIR = path.join(os.tmpdir(), 'xlj-probe-results-' + process.pid.toString(36));
fs.mkdirSync(RESULT_DIR, { recursive: true });

let allPass = 0;
let allFail = 0;
const failed = [];

console.log('跑 ' + list.length + ' 个探针…\n');

for (const [file, label] of list) {
  const full = path.join(DIR, file);
  console.log('================ ' + label + '（' + file + '）================');
  if (!fs.existsSync(full)) {
    console.log('❌ 探针文件不存在：' + path.relative(process.cwd(), full) + '\n');
    allFail += 1;
    failed.push({ label, file, rows: [], why: '文件不存在' });
    continue;
  }

  const outFile = path.join(RESULT_DIR, file + '.json');
  try { fs.unlinkSync(outFile); } catch { /* 本来就没有 */ }

  const t0 = Date.now();
  const r = spawnSync(process.execPath, [full], {
    cwd: path.join(__dirname, '..'),
    stdio: 'inherit',                 // 见文件头：不用管道
    timeout: 180000,
    env: { ...process.env, PROBE_RESULT_FILE: outFile },
  });
  const ms = Date.now() - t0;

  let res = null;
  try { res = JSON.parse(fs.readFileSync(outFile, 'utf8')); } catch { res = null; }

  if (!res) {
    // 探针崩了（连汇总都没打出来）—— 这本身就是失败，别静默跳过
    console.log('\n❌ 这个探针没交回结果（退出码 ' + r.status + (r.error ? '，' + r.error.message : '') + '，' + ms + 'ms）\n');
    allFail += 1;
    failed.push({ label, file, rows: [], why: '崩了（没打出汇总行）' });
    continue;
  }

  allPass += res.pass;
  allFail += res.fail;
  console.log('\n' + (res.fail ? '❌' : '✅') + ' ' + res.pass + ' 通过 / ' + res.fail + ' 失败  (' + ms + 'ms)\n');
  if (res.fail || r.status !== 0) failed.push({ label, file, rows: res.rows, why: '' });
}

// 失败时把「哪些用例红了」集中列一遍（屏幕滚动太长时用）
if (failed.length) {
  console.log('=========================================');
  console.log('失败清单：');
  for (const f of failed) {
    const reds = (f.rows || []).filter((x) => x.s === 'FAIL');
    console.log('· ' + f.label + '（' + f.file + '）' + (f.why ? '：' + f.why : ''));
    for (const x of reds) console.log('    - ' + x.name + (x.extra ? '  [' + x.extra + ']' : ''));
  }
}

console.log('\n=========================================');
console.log('总计：' + allPass + ' 通过 / ' + allFail + ' 失败');
if (allFail) {
  console.log('❌ 有失败项');
  process.exit(1);
}
console.log('✅ 全绿');
