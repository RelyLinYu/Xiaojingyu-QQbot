// ============================================================
//  probe-deer.cjs —— 「鹿日历」（server/deer.js）
//
//  用户 2026-12-04 的 8 条口径，逐条钉成断言：
//    ① 单日 999 封顶、多了显示 999+   ② 群共享、每群独立
//    ③ 日历 7 列做全（这条在 deercal.py 里，探针查 payload 的边界）
//    ④ 图上纯文字「鹿」（同上，探针查渲染脚本没有 emoji 字符）
//    ⑤ 只做鹿   ⑥ 一只就触发   ⑦ 群级 60 秒发图冷却   ⑧ 鹿 1 次也打勾
//  数据目录走临时目录，跑完删掉。
// ============================================================
const u = require('./_util.cjs');

u.makeAppDir('deer');
const fs = require('fs');
const deer = u.req('deer.js');

deer._internals.reset();

u.group('① 数鹿：一只就算，别的 emoji 不算');
u.eq('一只鹿 → 1', deer.countDeer('🦌'), 1);
u.eq('三只连着 → 3', deer.countDeer('🦌🦌🦌'), 3);
u.eq('夹在文字里也数（一只就触发）', deer.countDeer('今天鹿了 🦌 一下'), 1);
u.eq('带变体选择符也认（U+FE0F）', deer.countDeer('🦌\uFE0F'), 1);
u.eq('其他 emoji 不算', deer.countDeer('🐟🐟🐟'), 0);
u.eq('汉字「鹿」不算（避免"指鹿为马"误触发）', deer.countDeer('指鹿为马'), 0);
u.eq('空文本 → 0', deer.countDeer(''), 0);

u.group('② 记账：群共享、每群独立、跨天累加');
{
  const at = new Date('2026-12-03T10:00:00+08:00');
  deer.add('group:A', 3, at);
  const r1 = deer.add('group:A', 5, at);        // 同一群同一天：累加
  u.eq('同群同天累加（3+5=8）', r1.totalOfDay, 8);
  u.eq('同群同天 add 返回本次只加了自己那部分', r1.n, 5);

  deer.add('group:B', 2, at);                    // 另一个群：分开算
  u.eq('每个群分开算（B 只有 2）', deer.summary('group:B', 2026, 12).times, 2);
  u.eq('A 群不受影响（仍 8）', deer.summary('group:A', 2026, 12).times, 8);

  deer.add('group:A', 1, new Date('2026-12-04T09:00:00+08:00'));
  u.eq('跨天分成两天', deer.summary('group:A', 2026, 12).days, 2);
  u.eq('跨天总次数累加（8+1=9）', deer.summary('group:A', 2026, 12).times, 9);
  u.eq('12-03 那天是 8 次', deer.month('group:A', 2026, 12)['2026-12-03'], 8);
  u.eq('别的月份查不到本月数据', Object.keys(deer.month('group:A', 2026, 11)).length, 0);
}

u.group('③ 单日 999 封顶（显示用，库里存真实值）');
u.eq('999 次照实显示', deer.showNum(999), '999');
u.eq('1000 次显示 999+', deer.showNum(1000), '999+');
u.eq('2000 次也是 999+', deer.showNum(2000), '999+');
u.eq('0 次显示 0', deer.showNum(0), '0');
{
  // 真实值不能因为显示封顶而被截断
  const at = new Date('2026-12-20T12:00:00+08:00');
  deer.add('group:C', 1500, at);
  u.eq('库里存的是真实 1500（不是 999）', deer.month('group:C', 2026, 12)['2026-12-20'], 1500);
  const p = deer.renderPayload('group:C', '示例群', at);
  u.eq('渲染时截成 999+', p.marks['2026-12-20'], '999+');
}

u.group('④ 渲染 payload：日历需要的字段齐全');
{
  const at = new Date('2026-12-03T12:00:00+08:00');
  const p = deer.renderPayload('group:A', '示例群 A', at);
  u.eq('年 = 2026', p.year, 2026);
  u.eq('月 = 12', p.month, 12);
  u.has('标题带群名', p.title, '示例群 A');
  u.has('标题带「鹿日历」', p.title, '鹿日历');
  u.eq('今天 = 2026-12-03', p.today, '2026-12-03');
  u.eq('有记录的天数 = 2', p.totalDays, 2);
  u.eq('当月总次数 = 9', p.totalTimes, 9);
  u.eq('12-03 的显示值 = 8', p.marks['2026-12-03'], '8');
  u.eq('没记录的天不出现在 marks 里', p.marks['2026-12-05'], undefined);
}

u.group('⑤ 发图冷却：群级 60 秒');
{
  const t0 = Date.now();
  u.eq('第一次可以发', deer.cooldownOk('group:A', t0), true);
  u.eq('1 秒后再来 → 冷却中', deer.cooldownOk('group:A', t0 + 1000), false);
  u.eq('59 秒时仍在冷却', deer.cooldownOk('group:A', t0 + 59000), false);
  u.eq('60 秒后放行', deer.cooldownOk('group:A', t0 + 60000), true);
  u.eq('另一个群不受影响', deer.cooldownOk('group:B', t0 + 1000), true);
  u.ok('冷却剩余时间说得清', deer.cooldownLeft('group:B', t0 + 5000) <= 60000, deer.cooldownLeft('group:B', t0 + 5000));
}

u.group('⑥ 数据文件读坏了：抛错，绝不拿空库回写（数据销毁红线）');
{
  const before = fs.readFileSync(deer.FILE, 'utf8');
  fs.writeFileSync(deer.FILE, '{ 这不是 JSON', 'utf8');
  deer._internals.reset();
  let threw = false;
  try { deer.add('group:A', 1); } catch { threw = true; }
  u.eq('读失败 → 抛错（不静默当空库）', threw, true);
  u.eq('坏文件原样保留（没被覆盖）', fs.readFileSync(deer.FILE, 'utf8'), '{ 这不是 JSON');
  fs.writeFileSync(deer.FILE, before, 'utf8');   // 复原，别影响后面
}

u.group('⑦ 渲染脚本：图里是纯文字「鹿」，不画 emoji');
{
  const py = fs.readFileSync(require('path').join(u.SERVER, 'tools', 'deercal.py'), 'utf8');
  u.has('脚本里用「鹿了 … 次」文案', py, '鹿了');
  // ⚠️ 注释里提一句 🦌 没问题（那是文档），要查的是**代码行**里有没有拿 emoji 去画。
  const codeOnly = py.split('\n').filter((ln) => !/^\s*#/.test(ln)).join('\n');
  u.ok('代码里没有 emoji 字符（用户要求图上纯文字）', !/\u{1F98C}/u.test(codeOnly));
  u.has('画勾是画线，不依赖字体字形', py, 'def draw_check');
  u.has('7 列表头写全了（一…日）', py, "'日'");
}

u.done();
