// ============================================================
//  probe-brain.cjs —— 触发判定 / 上下文 / 分段 / 复读（server/brain.js + repeat.js）
//
//  纪律：**不联网、不花钱**。凡是会打模型的路径（L1 判断、L2 生成）都绕开：
//    · 走的是「@ 了」或「命中关键词」这两条**根本不进模型**的短路分支
//    · 必须进模型才能验的那条（L1 判"@别人别抢答"）也在进模型前就 return 了
//  数据目录：临时目录（_util.makeAppDir），绝不动仓库里的 data/。
// ============================================================
const u = require('./_util.cjs');

u.makeAppDir('brain');

// ⚠️ 主人 openid 必须在 require config **之前**设好（config 在 require 时读进常量）
process.env.BOT_OWNER_OPENID = 'OWNER_TEST_OPENID';

const fs = require('fs');
const path = require('path');
const cfg = u.req('config.js');
const brain = u.req('brain.js');
const repeat = u.req('repeat.js');
const settings = u.req('settings.js');

const BOT = 'BOT_TEST_OPENID';
let seq = 0;
const sc = () => 'grp_test_' + (++seq);
const uid = () => 'user_' + (++seq);

// 写一份 settings.json（模拟"用户在面板上改过"）—— 这是 runtime 参数的唯一真源
function setSettings(obj) {
  const file = path.join(process.env.APP_DIR, 'data', 'settings.json');
  fs.writeFileSync(file, JSON.stringify(obj || {}, null, 2), 'utf8');
}
const clearSettings = () => setSettings({});

// 造一条"@ 了机器人"的消息
function atMsg(text, author) {
  return u.mkMsg({
    content: '<@' + BOT + '> ' + text,
    mentions: [{ member_openid: BOT, id: BOT, username: '大肥鱼', is_you: true }],
    author,
  });
}

(async () => {
  // ============================================================
  u.group('① 被 @ 才回 / 群友互 @ 不抢答');
  // ============================================================
  {
    const g = sc();
    const m = atMsg('在吗', { username: '群友甲', member_openid: uid(), bot: false });
    const r = brain.passHardRules(g, m, 'GROUP_MESSAGE_CREATE', false, { botOpenid: BOT });
    u.ok('@ 了机器人 → 放行', r.ok === true, r.why || '');
    u.ok('@ 了机器人 → isAt 标记正确', r.isAt === true);

    // 群里最常干的事：@ 群友，不是 @ 机器人
    const other = u.mkMsg({
      content: '<@U_OTHER> 晚上吃什么',
      mentions: [{ member_openid: 'U_OTHER', is_you: false }],
    });
    u.eq('群友互 @ 不算 @ 机器人', brain.isAtRobot('GROUP_MESSAGE_CREATE', other, BOT), false);
    u.eq('mentionedOthers 认得群友互 @', brain.mentionedOthers(other), true);

    // 命中关键词也不行 —— 那是"在跟别人说话"，抢答就是事故
    const v = await brain.shouldReply(sc(), other, true, false);
    u.eq('@ 了别人 + 命中关键词 → 不抢答', v.reply, false);
    u.has('否决理由说得清', v.reason, '别人');

    // 手打的「@机器人名」在协议层不是 @，但也得认（用户报过"艾特了不回复"）
    const typed = u.mkMsg({ content: '@' + String(cfg.persona.name) + ' 在吗在吗' });
    u.eq('手打的 @机器人名 → 也算被 @', brain.isAtRobot('GROUP_MESSAGE_CREATE', typed, BOT), true);
  }

  // ============================================================
  u.group('② 机器人自己的 / 别的 bot 的消息一律忽略');
  // ============================================================
  {
    const self = atMsg('我自己说的话', { username: '大肥鱼', member_openid: uid(), bot: true });
    const r1 = brain.passHardRules(sc(), self, 'GROUP_MESSAGE_CREATE', false, { botOpenid: BOT });
    u.eq('自己发的（哪怕带 @）→ 不回', r1.ok, false);

    const otherBot = u.mkMsg({ content: '别的机器人推送的卡片', author: { username: '别的bot', member_openid: uid(), bot: true } });
    const r2 = brain.passHardRules(sc(), otherBot, 'GROUP_MESSAGE_CREATE', false, { botOpenid: BOT });
    u.eq('别的 bot 发的 → 不回', r2.ok, false);
    u.has('理由是"发送者是机器人"', r2.why, '机器人');
  }

  // ============================================================
  u.group('③ 关键词命中才回；只认本条自己说的话');
  // ============================================================
  {
    clearSettings();                       // 让设置回到 config 默认
    const hit = u.mkMsg({ content: '蓝色大肥鱼今天又在摸鱼吗', author: { username: '群友乙', member_openid: uid(), bot: false } });
    const r1 = brain.passHardRules(sc(), hit, 'GROUP_MESSAGE_CREATE', false, { botOpenid: BOT });
    u.eq('命中关键词 → 放行', r1.ok, true);
    u.eq('命中关键词 → hitKeyword=true', r1.hitKeyword, true);

    // 🔴 真实事故：关键词出现在**引用**里，自己说的没有关键词 → 不该回
    const quoted = u.mkMsg({
      message_type: 103,
      content: '<@' + BOT + '> 这个怎么弄',
      mentions: [{ member_openid: BOT, is_you: true }],
      msg_elements: [{ content: '蓝色大肥鱼到底是谁啊' }],
    });
    u.eq('关键词只在引用里 → ownText 不算命中', brain.ownText(quoted).includes('蓝色大肥鱼'), false);
    setSettings({ interjectChance: 0 });    // 关掉抽样，排除概率干扰
    const r2 = brain.passHardRules(sc(), quoted, 'GROUP_MESSAGE_CREATE', false, { botOpenid: BOT });
    u.eq('关键词只在引用里 → 不放行（按没命中处理）', r2.hitKeyword === true, false);
    clearSettings();
  }

  // ============================================================
  u.group('④ 插嘴开关 / 插嘴概率（面板 runtime 参数）');
  // ============================================================
  {
    const plain = () => u.mkMsg({ content: '今天的天气还不错呢', author: { username: '群友丙', member_openid: uid(), bot: false } });

    setSettings({ interjectEnabled: 0 });
    const r1 = brain.passHardRules(sc(), plain(), 'GROUP_MESSAGE_CREATE', false, { botOpenid: BOT });
    u.eq('插嘴开关关闭 + 没 @ → 不接话', r1.ok, false);
    u.has('理由点名插嘴开关', r1.why, '插嘴开关');

    const r2 = brain.passHardRules(sc(), atMsg('今天天气不错呢'), 'GROUP_MESSAGE_CREATE', false, { botOpenid: BOT });
    u.eq('插嘴开关关闭 + @ 了 → 仍然回（@ 优先）', r2.ok, true);

    setSettings({ interjectChance: 0 });
    const r3 = brain.passHardRules(sc(), plain(), 'GROUP_MESSAGE_CREATE', false, { botOpenid: BOT });
    u.eq('插嘴概率 0 → 不接话', r3.ok, false);

    setSettings({ interjectChance: 1 });
    const r4 = brain.passHardRules(sc(), plain(), 'GROUP_MESSAGE_CREATE', false, { botOpenid: BOT });
    u.eq('插嘴概率 1 → 一定接话', r4.ok, true);
    clearSettings();
  }

  // ============================================================
  u.group('⑤ 上下文三重约束（条数 / 时效 / 长度）');
  // ============================================================
  {
    const keepAge = cfg.policy.contextMaxAgeMs;
    const keepTotal = cfg.policy.contextMaxChars;
    const keepPer = cfg.policy.contextMsgMaxChars;
    const keepMin = cfg.policy.contextMinKeep;

    const g = sc();
    for (let i = 0; i < 40; i++) brain.pushContext(g, '群友' + i, '第' + i + '句话在这里', 'mid' + i);
    u.eq('条数上限：推进 40 条只留 ' + cfg.policy.contextSize + ' 条',
      brain.recentContext(g).length, cfg.policy.contextSize);

    cfg.policy.contextMaxAgeMs = 0;         // 0 = 不过滤时效
    u.eq('时效设 0 → 不过滤（全部返回）', brain.recentContext(g).length, cfg.policy.contextSize);

    cfg.policy.contextMaxAgeMs = 1;         // 1ms 之后全都"过期"
    await new Promise((r) => setTimeout(r, 10));
    u.eq('超过时效的消息 → 全丢', brain.recentContext(g).length, 0);

    cfg.policy.contextMaxAgeMs = 0;
    cfg.policy.contextMaxChars = 60;        // 总长度收口
    cfg.policy.contextMinKeep = 2;
    const trimmed = brain.recentContext(g);
    u.ok('总长度超了 → 从最旧的丢', trimmed.length < cfg.policy.contextSize, trimmed.length + ' 条');
    u.ok('至少留 contextMinKeep 条最近的', trimmed.length >= 2, trimmed.length + ' 条');
    u.ok('留下的是最近那几条', String(trimmed[trimmed.length - 1].content).includes('第39句'));

    // 单条截断
    cfg.policy.contextMaxChars = 0;
    cfg.policy.contextMsgMaxChars = 10;
    const g2 = sc();
    brain.pushContext(g2, '啰嗦的人', '一'.repeat(500));
    const one = brain.recentContext(g2)[0];
    u.ok('单条超长被截断（带省略号）', one.content.length <= 11 && one.content.endsWith('…'), one.content.length);

    // contextText：当前这条不能被送两遍
    const g3 = sc();
    brain.pushContext(g3, '甲', '前面那句', 'ID_A');
    brain.pushContext(g3, '乙', '当前这句', 'ID_B');
    const ctxText = brain.contextText(g3, { id: 'ID_A' });
    u.notHas('contextText 排除当前这条（不重复送）', ctxText, '前面那句');
    u.has('contextText 保留其它上下文', ctxText, '当前这句');

    cfg.policy.contextMaxAgeMs = keepAge;
    cfg.policy.contextMaxChars = keepTotal;
    cfg.policy.contextMsgMaxChars = keepPer;
    cfg.policy.contextMinKeep = keepMin;
  }

  // ============================================================
  u.group('⑥ 截断按码点（半个 emoji 不能进请求体）');
  // ============================================================
  {
    // 曾导致 HTTP 400：截断把 emoji 的代理对切了一半
    u.eq('按码点截断：😀 不会被切成半个', brain._safeText('😀😀😀', 2), '😀😀');
    u.eq('孤立代理项直接丢掉', brain._safeText('\uD800abc', 0), 'abc');
    u.eq('中文按字算', brain._safeText('一二三四五', 3), '一二三');
  }

  // ============================================================
  u.group('⑦ 时间/日期走代码直答（不交给模型瞎猜）');
  // ============================================================
  {
    const a = brain.dateAnswer('今天几号');
    u.ok('「今天几号」→ 直接给日期', /今天是 \d+ 月 \d+ 日，星期/.test(a), a);
    u.ok('「今晚星期几」→ 直接给星期', /^今天是星期/.test(brain.dateAnswer('现在周几')), brain.dateAnswer('现在周几'));
    u.eq('问发布日期的历史问题 → 不抢答', brain.dateAnswer('2026年几月几号发布的'), '');
    u.eq('普通闲聊 → 不答', brain.dateAnswer('你好呀'), '');
  }

  // ============================================================
  u.group('⑧ 分段回复');
  // ============================================================
  {
    const o = cfg.splitReply;
    const keep = { enabled: o.enabled, minChars: o.minChars, maxSegments: o.maxSegments };
    o.enabled = true; o.minChars = 40; o.maxSegments = 4;

    u.eq('短回复不拆（一条说完）', brain.splitForChat('在的，这就来').length, 1);
    const longOne = '这句话故意写得很长但是没有句末标点'.repeat(5);
    u.eq('长但没句末标点 → 不拆', brain.splitForChat(longOne).length, 1);

    const sents = '这是第一句话内容。这是第二句话内容。这是第三句话内容。这是第四句话内容。这是第五句话内容。这是第六句话内容。';
    const segs = brain.splitForChat(sents);
    u.eq('按句末标点拆，且不超过 maxSegments', segs.length, 4);
    u.eq('拆完不丢内容（拼回去等于原文）', segs.join(''), sents);
    u.ok('每段都不是空串', segs.every((x) => x.trim().length > 0));

    const delay = brain.nextSendDelay();
    u.ok('分段之间有人味延迟（不是固定值）',
      delay >= o.delayMinMs && delay <= o.delayMaxMs, delay + 'ms');

    o.enabled = keep.enabled; o.minChars = keep.minChars; o.maxSegments = keep.maxSegments;
  }

  // ============================================================
  u.group('⑨ 复读（连着两条一模一样才读，且只读一次）');
  // ============================================================
  {
    const t = 1000000;
    const same = repeat._judge({ text: '哈哈哈哈', ts: t }, { text: '哈哈哈哈', now: t + 1000 }, {});
    u.eq('连续两条一样 → 复读', same.echo, true);

    u.eq('两条不一样 → 不复读',
      repeat._judge({ text: '哈哈哈', ts: t }, { text: '呵呵呵', now: t + 1000 }, {}).echo, false);
    u.eq('引用语境不同 → 不算复读',
      repeat._judge({ text: '啊？', ts: t, quoted: 'A' }, { text: '啊？', now: t + 1000, quoted: '' }, {}).echo, false);
    u.eq('隔太久（超窗口）→ 不算连着说的',
      repeat._judge({ text: '啊？', ts: t }, { text: '啊？', now: t + 400000 }, {}).echo, false);
    u.eq('太短（「嗯」）不读',
      repeat._judge({ text: '嗯', ts: t }, { text: '嗯', now: t + 1000 }, {}).echo, false);

    // note()：去重表 —— 同一句话只复读一次（3 个人连刷同一句，只读第 2 条）
    repeat._reset();
    const g = sc();
    const now = Date.now();
    u.eq('第 1 条：没上一条可比 → 不读', repeat.note(g, { text: '康神开播了', now }), null);
    const second = repeat.note(g, { text: '康神开播了', now: now + 1000 });
    u.ok('第 2 条：命中复读', !!(second && second.text), JSON.stringify(second));
    u.eq('第 3 条：刚复读过 → 静默', repeat.note(g, { text: '康神开播了', now: now + 2000 }), null);

    // 机器人自己发的只记不读（否则会自己接自己，无限循环）
    const g2 = sc();
    repeat.note(g2, { text: '哈哈哈', now });
    u.eq('机器人自己的话不触发复读', repeat.note(g2, { text: '哈哈哈', now: now + 1000, isBot: true }), null);

    // 关掉开关就彻底闭嘴
    const rp = cfg.policy.repeat;
    const keepEnabled = rp.enabled;
    rp.enabled = false;
    const g3 = sc();
    repeat.note(g3, { text: '嘿嘿嘿', now });
    u.eq('repeat.enabled=false → 一句话都不读', repeat.note(g3, { text: '嘿嘿嘿', now: now + 1000 }), null);
    rp.enabled = keepEnabled;
  }

  // ============================================================
  u.group('⑩ 纯寒暄 / 只 @ 没内容（零成本固定应答，别乱回）');
  // ============================================================
  {
    // 「早安肥鱼」这种点名寒暄 → 零成本固定应答（它返回的是对象，不是布尔）
    const g1 = brain.isPureGreeting(u.mkMsg({ content: '早安肥鱼' }));
    u.eq('「早安肥鱼」被判成纯寒暄', g1.greeting, true);
    const g2 = brain.isPureGreeting(u.mkMsg({ content: '肥鱼今天天气不错吧' }));
    u.eq('带话题的「肥鱼…」不算纯寒暄', g2.greeting, false);
    const g3 = brain.isPureGreeting(u.mkMsg({ content: '早上好' }));
    u.eq('没点名（也没 @）→ 不算纯寒暄', g3.greeting, false);

    // 只有 @ 没有内容 → 是 mentionOnly，不是"空消息"
    const only = u.mkMsg({ content: '<@' + BOT + '>', mentions: [{ member_openid: BOT, is_you: true }] });
    u.eq('纯 @ 机器人 → isMentionOnly', brain.isMentionOnly('GROUP_MESSAGE_CREATE', only), true);
    // 群友 @ 别人且没说话 → 不能误判成纯 @ 机器人（线上回过"咋了"）
    const onlyOther = u.mkMsg({ content: '<@U_OTHER>', mentions: [{ member_openid: 'U_OTHER', is_you: false }] });
    u.eq('纯 @ 群友 → 不算 mentionOnly', brain.isMentionOnly('GROUP_MESSAGE_CREATE', onlyOther), false);
  }

  // ============================================================
  u.group('⑪ 已取消的功能不能再冒出来（交接文档里写着要测，实际已删）');
  // ============================================================
  {
    // 用户 2026-10-23 拍板：「取消 ovo 这个助手模式，毁人设了」
    u.ok('ovo 助手模式确实已删（config 里没有相关开关）',
      !JSON.stringify(cfg.policy).includes('assistantMode') && !JSON.stringify(cfg.policy).includes('ovo'));
  }

  // ============================================================
  u.group('⑫ ASCII 自家指令不能被当"别人的指令"静默（2026-12-04 真 bug）');
  // ============================================================
  {
    // 用户报「#op 无消息返回」：`looksForeign` 把 /^[#＃][A-Za-z0-9_-]/ 一律当外站指令
    // ⇒ 纯 ASCII 的自家指令必须登记，否则"发了没反应、日志里只留一行别人的指令"。
    const cmds = u.req('commands.js');
    u.eq('#op 是我们自己的指令', cmds.looksForeign('#op'), '');
    u.eq('#st all 也是', cmds.looksForeign('#st all'), '');
    u.eq('#js 视频链接 也是', cmds.looksForeign('#js https://b23.tv/x'), '');
    u.eq('#cd 菜单 也是', cmds.looksForeign('#cd'), '');
    u.eq('中文指令 #禁 不受影响', cmds.looksForeign('#禁 @某人 1h'), '');
    u.ok('没登记的外部指令仍算别人的（#ban）',
      cmds.looksForeign('#ban 123') !== '', cmds.looksForeign('#ban 123'));
  }

  u.done();
})().catch((e) => {
  u.ok('探针本身没崩', false, (e && e.stack) || String(e));
  u.done();
});
