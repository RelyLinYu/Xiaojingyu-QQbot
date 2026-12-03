#!/usr/bin/env node
// ============================================================
//  scripts/negative-check.cjs —— 负面自测（探针红得可信吗？）
//
//  🔴 为什么必须有这一道（项目铁律）：
//    一个验收工具的"绿"只有在**它能复现目标 bug** 时才可信。
//    历史上就吃过这个亏：脱敏审计的特征清单丢了，脚本打一句"跳过"然后照样输出
//    「✅✅ 脱敏彻底」，坏东西一路推上公开仓库。
//
//  做法（不改仓库里的任何文件）：
//    ① 把 server/linkparse.js + server/config.js 复制到系统临时目录
//    ② 在**副本**里把抖音规则加回去（= 把用户明确要求删掉的功能复活）
//    ③ 用同一份 probe-linkparse.cjs 去跑这份坏副本
//         · 期望：退出码 1，且失败项里有「douyin」
//    ④ 再用同一份探针跑仓库里的好模块
//         · 期望：退出码 0（全绿）
//    ⇒ 两件事同时成立 = 探针既不是"永远红"也不是"永远绿"。
//
//  用法：node scripts/negative-check.cjs
// ============================================================
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const TMP = path.join(os.tmpdir(), 'xlj-neg-' + process.pid.toString(36) + '-' + Date.now().toString(36));

function run(probeFile, env, resultFile) {
  const r = spawnSync(process.execPath, [path.join(__dirname, 'probes', probeFile)], {
    cwd: ROOT,
    stdio: 'inherit',
    timeout: 120000,
    env: { ...process.env, ...env, PROBE_RESULT_FILE: resultFile },
  });
  let res = null;
  try { res = JSON.parse(fs.readFileSync(resultFile, 'utf8')); } catch { res = null; }
  return { status: r.status, res };
}

function main() {
  fs.mkdirSync(TMP, { recursive: true });
  const srcLp = fs.readFileSync(path.join(ROOT, 'server', 'linkparse.js'), 'utf8');
  const srcCfg = fs.readFileSync(path.join(ROOT, 'server', 'config.js'), 'utf8');

  // 副本放在同一个目录里，`require('./config')` 就能正常解析（不需要整个 server/ 搬过来）
  fs.writeFileSync(path.join(TMP, 'config.js'), srcCfg, 'utf8');

  // —— 故意改坏：把抖音规则加回去（用户 2026-12-04 明确要求删掉的东西）
  const anchor = "  ['github', /(^|\\.)github\\.com$/],";
  if (!srcLp.includes(anchor)) {
    console.log('❌ 找不到锚点，无法注入坏规则（linkparse.js 的 PLATFORM_RULES 结构变了）');
    process.exit(1);
  }
  const broken = srcLp.replace(anchor, anchor + "\n  ['douyin', /(^|\\.)douyin\\.com$/],");
  const brokenFile = path.join(TMP, 'linkparse.broken.js');
  fs.writeFileSync(brokenFile, broken, 'utf8');

  console.log('\n===== ① 用坏副本跑探针（期望：变红）=====\n');
  const badRun = run('probe-linkparse.cjs',
    { PROBE_LINKPARSE_FILE: brokenFile },
    path.join(TMP, 'bad.json'));

  const badReds = (badRun.res && badRun.res.rows ? badRun.res.rows : []).filter((x) => x.s === 'FAIL');
  const douyinRed = badReds.some((x) => /douyin/i.test(x.name));

  console.log('\n===== ② 用仓库里的真模块跑探针（期望：全绿）=====\n');
  const goodRun = run('probe-linkparse.cjs', {}, path.join(TMP, 'good.json'));

  // ---------- 汇总结论 ----------
  let bad = 0;
  const check = (name, cond, extra) => {
    console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  [' + extra + ']' : ''));
    if (!cond) bad += 1;
  };
  console.log('');
  check('坏副本让探针退出码变成 1', badRun.status === 1, '退出码 ' + badRun.status);
  check('坏副本至少红了一条', badReds.length >= 1, badReds.length + ' 条红');
  check('红的是「抖音又冒出来了」那几条', douyinRed, badReds.map((x) => x.name).join(' / ') || '（没红）');
  check('好模块下探针退出码是 0', goodRun.status === 0, '退出码 ' + goodRun.status);
  check('好模块下 0 失败', !!(goodRun.res && goodRun.res.fail === 0),
    goodRun.res ? goodRun.res.fail + ' 失败' : '没交回结果');

  try { fs.rmSync(TMP, { recursive: true, force: true }); } catch { /* 忽略 */ }

  console.log('\n=========================================');
  if (bad) {
    console.log('❌ 负面自测没过：探针的"绿"不能信（' + bad + ' 项不成立）');
    process.exit(1);
  }
  console.log('✅ 负面自测通过：探针会红也会绿，红绿都可信');
}

main();
