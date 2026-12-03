// ============================================================
//  probe-config.cjs —— 配置与额度
//
//  四块：
//    ① 凭证只从环境变量来（config.js 里不许有写死的 AppID / Secret / Key）
//    ② .gitignore 挡住真凭证和运行数据（仓库是要公开分享的）
//    ③ 额度对账：面板改完的值，**消费方**（budget / brain）读到的必须是同一个数
//       —— 当年就是这里对不上（面板显示 12/100，机器人日志一直打 3/50）
//    ④ 开关机：全局关掉后，群里 @ 它说「开机」仍能把**那一个群**单独打开
// ============================================================
const u = require('./_util.cjs');

u.makeAppDir('config');
// 假凭证：只为了验证"值确实来自环境变量"，不是真密钥
process.env.QQ_BOT_APPID = 'PROBE_FAKE_APPID';
process.env.QQ_BOT_SECRET = 'PROBE_FAKE_SECRET';
process.env.BOT_OWNER_OPENID = 'OWNER_TEST_OPENID';

const fs = require('fs');
const path = require('path');
const cfg = u.req('config.js');
const settings = u.req('settings.js');
const budget = u.req('budget.js');
const brain = u.req('brain.js');
const power = u.req('power.js');

const src = fs.readFileSync(path.join(u.SERVER, 'config.js'), 'utf8');
const gitignore = fs.readFileSync(path.join(u.ROOT, '.gitignore'), 'utf8');

function setSettings(obj) {
  fs.writeFileSync(path.join(process.env.APP_DIR, 'data', 'settings.json'), JSON.stringify(obj || {}, null, 2), 'utf8');
}

u.group('① 凭证只从环境变量来（源码里不许有明文）');
u.eq('appId 来自环境变量', cfg.appId, 'PROBE_FAKE_APPID');
u.eq('secret 来自环境变量', cfg.secret, 'PROBE_FAKE_SECRET');
u.eq('主人 openid 来自环境变量', cfg.ownerOpenid, 'OWNER_TEST_OPENID');
u.eq('AI 密钥也来自环境变量（config 里没有第二份）',
  /apiKey:\s*process\.env\.AI_API_KEY/.test(src), true);
u.eq('源码里没有任何 sk- 开头的明文密钥', /sk-[A-Za-z0-9]{10,}/.test(src), false);
u.eq('源码里没有把 AppID 写成数字字面量', /appId:\s*\d/.test(src), false);
u.eq('源码里没有把 Secret 写成字符串字面量', /secret:\s*['"][^'"]/.test(src), false);
u.eq('源码里没有 32 位十六进制密钥', /['"][0-9a-fA-F]{32}['"]/.test(src), false);

u.group('② 仓库是公开的：真凭证与运行数据必须被挡住');
u.eq('.gitignore 挡住 .env', /^\.env$/m.test(gitignore), true);
u.eq('.gitignore 挡住 private/（服务器 IP、密钥、真实 openid）', /^private\//m.test(gitignore), true);
u.eq('.gitignore 挡住 server/data/（真实聊天记录）', /^server\/data\//m.test(gitignore), true);
u.eq('.gitignore 挡住配置备份（内含历史密钥）', /config\.js\.bak-\*/m.test(gitignore), true);
u.eq('工作区里只有 .env.example，没有真 .env（真机部署另有布局）',
  fs.existsSync(path.join(u.ROOT, '.env')), false);

u.group('③ 额度对账：面板改的值 = 消费方读到的值');
// 先记下"没存过面板值"时的回落值（= config 默认）
setSettings({});
const d0 = budget.status();
u.eq('没存过面板值 → 日额度回落到 config 默认', d0.dailyLimit, cfg.budget.dailyLimitYuan);
u.eq('没存过面板值 → 总额度回落到 config 默认', d0.totalLimit, cfg.budget.totalLimitYuan);

// 面板上"改了"（settings.json 就是面板的落盘位置）
setSettings({ budgetDailyYuan: 12, budgetTotalYuan: 100, dailyCallLimit: 1234 });
const d1 = budget.status();
u.eq('面板改完，账本读到的日额度立刻是 12', d1.dailyLimit, 12);
u.eq('面板改完，账本读到的总额度立刻是 100', d1.totalLimit, 100);
u.eq('面板改完，今日调用上限立刻是 1234', d1.dailyCallLimit, 1234);
u.eq('brain 判额度时读到的也是 1234（同一个数）', brain.stats().limit, 1234);
u.eq('settings.num 自己读到的也是 1234',
  settings.num('dailyCalls', cfg.policy.dailyCallLimit), 1234);
u.eq('剩余额度按 12 算（不是按 3 算）', d1.dayLeft, Number(Math.max(0, 12 - d1.daySpent).toFixed(6)));

u.group('④ 面板区间自洽：默认值必须落在可改区间里');
{
  const S = settings.SPEC;
  for (const k of ['budgetDaily', 'budgetTotal', 'dailyCalls']) {
    const sp = S[k];
    u.ok(k + ' 在面板白名单里', !!sp, sp ? 'ok' : '缺这个键');
  }
  u.ok('日额度默认值落在面板允许区间内',
    cfg.budget.dailyLimitYuan >= S.budgetDaily.min && cfg.budget.dailyLimitYuan <= S.budgetDaily.max,
    cfg.budget.dailyLimitYuan);
  u.ok('总额度默认值落在面板允许区间内',
    cfg.budget.totalLimitYuan >= S.budgetTotal.min && cfg.budget.totalLimitYuan <= S.budgetTotal.max,
    cfg.budget.totalLimitYuan);
  u.ok('调用上限默认值落在面板允许区间内',
    cfg.policy.dailyCallLimit >= S.dailyCalls.min && cfg.policy.dailyCallLimit <= S.dailyCalls.max,
    cfg.policy.dailyCallLimit);
  // 越界的值必须被拒（不能让面板写进一个 999999 把账本打穿）
  setSettings({ budgetDailyYuan: 0.01 });
  u.eq('低于下限的值被忽略（回落默认）',
    budget.status().dailyLimit, cfg.budget.dailyLimitYuan);
}

u.group('⑤ 开关机：全局关掉后，单个群仍然能被单独打开');
{
  setSettings({});
  power.setOn(false, 'probe');                       // 面板：全局关机（批量覆盖所有群）
  u.eq('全局关了 → 任意群都是关', power.isOn('grp_a'), false);

  const changed = power.setGroup('grp_a', true, 'OWNER_TEST_OPENID');   // 群里 @ 它说「开机」
  u.eq('单独开一个群：状态确实变了', changed, true);
  u.eq('这个群单独开着（哪怕全局是关的）', power.isOn('grp_a'), true);
  u.eq('别的群仍然关着', power.isOn('grp_b'), false);
  u.eq('全局状态没有被偷偷改掉', power.status().on, false);
  u.eq('群状态区分"单独设过"和"跟全局"', power.groupStatus('grp_a').explicit, true);
  u.eq('没单独设过的群 explicit=false', power.groupStatus('grp_b').explicit, false);

  // 面板再按"开机" = 统一控制：清掉所有群级覆盖，全部回到开
  power.setOn(true, 'probe');
  u.eq('面板统一开机 → 群级覆盖被清空（全部回到开）', power.status().groups && Object.keys(power.status().groups).length, 0);
  u.eq('清空后 grp_b 也开着', power.isOn('grp_b'), true);

  // 群里的开关机命令：只认主人，且群里必须 @ 它
  const owner = (content, isPrivate) => ({ content, author: { member_openid: 'OWNER_TEST_OPENID' } });
  const someone = (content) => ({ content, author: { member_openid: 'NOT_OWNER' } });
  u.eq('主人 @ 它说「关机」→ 识别成 off', power.matchCommand(owner('<@BOT> 关机'), false), 'off');
  u.eq('主人 @ 它说「开机」→ 识别成 on', power.matchCommand(owner('<@BOT> 开机'), false), 'on');
  u.eq('群里没 @ 就不算命令', power.matchCommand(owner('关机'), false), null);
  u.eq('非主人说「关机」→ 不理', power.matchCommand(someone('<@BOT> 关机'), false), null);
  u.eq('私聊里主人不用 @ 也算', power.matchCommand(owner('关机'), true), 'off');
  u.eq('结尾标点被忽略', power.matchCommand(owner('<@BOT> 关机！！！'), false), 'off');
}

u.done();
