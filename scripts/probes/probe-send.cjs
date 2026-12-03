// ============================================================
//  probe-send.cjs —— 发送队列 / 频控 / outbox 落盘
//
//  三块：
//    ① sendqueue.js：按会话串行（同群不交叉刷屏）、不同群并行、返回值不被吞
//    ② 频控：@ 专属限流（重复闸 + 频率兜底）、同人冷却、同群连发上限、主人免闸
//    ③ qqapi 的 outbox：成功才记、四种消息类型都覆盖、记录失败不能影响发送
//  纪律：所有对外请求打桩（global.fetch），不联网、不花钱；数据目录是临时目录。
// ============================================================
const u = require('./_util.cjs');

u.makeAppDir('send');
process.env.BOT_OWNER_OPENID = 'OWNER_TEST_OPENID';

const fs = require('fs');
const path = require('path');
const cfg = u.req('config.js');
const sendqueue = u.req('sendqueue.js');
const brain = u.req('brain.js');
const OUTBOX = path.join(process.env.APP_DIR, 'data', 'outbox.jsonl');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const readOutbox = () => {
  try {
    return fs.readFileSync(OUTBOX, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  } catch { return []; }
};

(async () => {
  // ============================================================
  u.group('① 发送队列：同群串行，不同群并行');
  // ============================================================
  {
    sendqueue.reset();
    const trace = [];
    const mkTask = (tag, ms) => async () => {
      trace.push(tag + ':start');
      await sleep(ms);
      trace.push(tag + ':end');
      return tag;
    };
    // 同一个群排两串：第二串必须在第一串**整串发完**之后才开始
    const a = sendqueue.enqueue('grp_A', {}, mkTask('A', 60));
    const b = sendqueue.enqueue('grp_A', {}, mkTask('B', 10));
    await Promise.all([a, b]);
    u.eq('同群：第二串等第一串整串发完（不交叉）', trace.join(' → '), 'A:start → A:end → B:start → B:end');

    // 不同群互不影响（并行）
    sendqueue.reset();
    const trace2 = [];
    const mk2 = (tag, ms) => async () => {
      trace2.push(tag + ':start');
      await sleep(ms);
      trace2.push(tag + ':end');
    };
    await Promise.all([
      sendqueue.enqueue('grp_X', {}, mk2('X', 40)),
      sendqueue.enqueue('grp_Y', {}, mk2('Y', 40)),
    ]);
    u.ok('不同群并行（不会互相排队）',
      trace2[0].endsWith(':start') && trace2[1].endsWith(':start'), trace2.join(' → '));
  }

  {
    // 「排在别人后面」要打标 —— 调用方靠它给这串加引用，否则连着刷几串分不清在回谁
    sendqueue.reset();
    const m1 = {};
    const m2 = {};
    const p1 = sendqueue.enqueue('grp_Q', m1, async () => { await sleep(30); return 1; });
    const p2 = sendqueue.enqueue('grp_Q', m2, async () => 2);
    await Promise.all([p1, p2]);
    u.eq('第一串不需要引用', m1.queuedBehind, false);
    u.eq('排在后面的那串要标 queuedBehind', m2.queuedBehind, true);
  }

  {
    // 踩过的坑：清理段把 fn 的返回值吃掉 ⇒ okCount 永远 undefined ⇒"发失败却标记成已回复"
    sendqueue.reset();
    const n = await sendqueue.enqueue('grp_R', {}, async () => 3);
    u.eq('任务返回值原样传出来（不能被清理逻辑吞掉）', n, 3);

    // 任务抛异常不能拖垮整条队列
    sendqueue.reset();
    const bad = await sendqueue.enqueue('grp_S', {}, async () => { throw new Error('模拟崩溃'); });
    u.eq('任务崩了 → 这一串返回 undefined，不抛出去', bad, undefined);
    const after = await sendqueue.enqueue('grp_S', {}, async () => 'still works');
    u.eq('崩过一次之后队列仍然能用', after, 'still works');
  }

  // ============================================================
  u.group('② 频控：@ 专属限流（重复闸 + 频率兜底）');
  // ============================================================
  {
    brain._resetAtLimits();
    const BOT = 'BOT_X';
    const user = 'u_flood';
    const mk = (text) => u.mkMsg({
      content: '<@' + BOT + '> ' + text,
      mentions: [{ member_openid: BOT, is_you: true }],
      author: { username: '刷屏的人', member_openid: user, bot: false },
    });

    const r1 = brain.passHardRules('grp_flood', mk('第一句话'), 'GROUP_MESSAGE_CREATE', false, { botOpenid: BOT });
    u.eq('第 1 次 @ → 放行', r1.ok, true);

    const r2 = brain.passHardRules('grp_flood', mk('第二句话'), 'GROUP_MESSAGE_CREATE', false, { botOpenid: BOT });
    u.eq('紧接着第 2 次 @（不同内容）→ 被频率兜底挡', r2.ok, false);
    u.has('拦的理由说得清是"太快"', r2.why, '太快');

    // 重复闸：同一句话发到第 3 次才挡（第 2 次算手滑）
    brain._resetAtLimits();
    const same = mk('同一句话反复发');
    const s1 = brain.passHardRules('grp_rep', same, 'GROUP_MESSAGE_CREATE', false, { botOpenid: BOT });
    u.eq('同一句第 1 次 → 放行', s1.ok, true);
    brain.passHardRules('grp_rep', same, 'GROUP_MESSAGE_CREATE', false, { botOpenid: BOT });   // 第 2 次（会被"太快"挡）
    const s3 = brain.passHardRules('grp_rep', same, 'GROUP_MESSAGE_CREATE', false, { botOpenid: BOT });
    u.eq('同一句第 3 次 → 被重复闸挡', s3.ok, false);
    u.has('拦的理由是"同一内容"（不是频率）', s3.why, '同一内容');

    // 主人的话免闸（调试要方便）
    brain._resetAtLimits();
    const ownerMsg = (text) => u.mkMsg({
      content: '<@' + BOT + '> ' + text,
      mentions: [{ member_openid: BOT, is_you: true }],
      author: { username: '主人', member_openid: 'OWNER_TEST_OPENID', bot: false },
    });
    const o1 = brain.passHardRules('grp_owner', ownerMsg('第一句'), 'GROUP_MESSAGE_CREATE', false, { botOpenid: BOT });
    const o2 = brain.passHardRules('grp_owner', ownerMsg('第二句'), 'GROUP_MESSAGE_CREATE', false, { botOpenid: BOT });
    u.ok('主人的 @ 不受限流（连着两次也放行）', o1.ok && o2.ok, `${o1.ok}/${o2.ok}`);
  }

  // ============================================================
  u.group('③ 频控：同人冷却 / 同群连发上限（非 @ 的插话路径）');
  // ============================================================
  {
    const mkPlain = (openid) => u.mkMsg({
      content: '蓝色大肥鱼今天怎么不说话呢',        // 命中关键词，绕过抽样
      author: { username: '群友', member_openid: openid, bot: false },
    });
    // 连发上限：maxConsecutive 次之后同群不再回
    const lim = cfg.policy.maxConsecutive;
    for (let i = 0; i < lim; i++) brain.markScopeReplied('grp_lim');
    const rLim = brain.passHardRules('grp_lim', mkPlain('u_lim'), 'GROUP_MESSAGE_CREATE', false, {});
    u.eq('同群连发到上限 → 不再插话', rLim.ok, false);
    u.has('理由是连发上限', String(rLim.why || ''), '连续发言已达上限');

    // 同人冷却：刚回过这个人，60 秒内不再回
    brain.markReplied('grp_cd', 'u_cd');
    const rCd = brain.passHardRules('grp_cd', mkPlain('u_cd'), 'GROUP_MESSAGE_CREATE', false, {});
    u.eq('同一个人刚被回过 → 冷却中（不插话）', rCd.ok, false);
    u.has('理由是成员冷却', String(rCd.why || ''), '冷却');

    // 但 @ 他 = 明确点名，不该被这两道闸装死
    const at = u.mkMsg({
      content: '<@BOT_X> 蓝色大肥鱼你在吗',
      mentions: [{ member_openid: 'BOT_X', is_you: true }],
      author: { username: '群友', member_openid: 'u_cd', bot: false },
    });
    const rAt = brain.passHardRules('grp_cd', at, 'GROUP_MESSAGE_CREATE', false, { botOpenid: 'BOT_X' });
    u.eq('@ 了它 → 免掉同人冷却和连发上限', rAt.ok, true);
  }

  // ============================================================
  u.group('④ outbox：成功发出去的消息都要记下来（官机客户端靠它）');
  // ============================================================
  {
    let sent = 0;
    const restore = u.stubFetch(async (url, opts) => {
      const body = String(opts && opts.body ? opts.body : '');
      if (String(url).includes('getAppAccessToken')) {
        return u.fakeResponse({ access_token: 'FAKE_TOKEN', expires_in: 7200 });
      }
      if (String(url).includes('/messages')) {
        sent += 1;
        if (body.includes('FAILME')) {
          return u.fakeResponse({ err_code: 40054005, message: 'msgseq 重复' }, 400);
        }
        return u.fakeResponse({ id: 'ROBOT1.0_sent_' + sent, timestamp: '2026-12-04T10:00:00Z' });
      }
      throw new Error('探针不该请求：' + url);
    });

    const qqapi = u.req('qqapi.js');
    try { fs.unlinkSync(OUTBOX); } catch { /* 还没有 */ }

    // 群聊文本
    const r1 = await qqapi.sendGroupMessage('GROUP_A', '这是群聊文本');
    u.ok('群聊文本发送成功', !!r1, JSON.stringify(r1));
    let items = readOutbox();
    u.eq('outbox 记了 1 条', items.length, 1);
    u.eq('会话键是 group:<openid>', items[0] && items[0].conversationKey, 'group:GROUP_A');
    u.eq('文本内容对得上', items[0] && items[0].text, '这是群聊文本');
    u.ok('时间戳是毫秒（客户端按毫秒算 since）',
      typeof items[0].at === 'number' && items[0].at > 1e12, items[0].at);

    // 私聊文本
    await qqapi.sendPrivateMessage('USER_B', '这是私聊文本');
    items = readOutbox();
    u.eq('私聊落到 c2c:<openid>', items[1] && items[1].conversationKey, 'c2c:USER_B');

    // markdown 卡片
    await qqapi.sendGroupMarkdown('GROUP_A', '# 标题\n正文', null, { content: { rows: [] } });
    items = readOutbox();
    u.has('markdown 记的是卡片正文', items[2] && items[2].text, '# 标题');

    // 富媒体
    await qqapi.sendGroupMedia('GROUP_A', 'FILE_INFO_XXX');
    items = readOutbox();
    u.eq('富媒体记成占位文案', items[3] && items[3].text, '[媒体消息]');

    // 失败不记（假成功是最难查的那种 bug）
    const before = readOutbox().length;
    const bad = await qqapi.sendGroupMessage('GROUP_A', 'FAILME');
    u.eq('发送失败 → 返回 null', bad, null);
    u.eq('发送失败 → 不往 outbox 里记', readOutbox().length, before);

    // 空内容直接不发（QQ 会报 40011000，本地先拦住更清楚）
    const empty = await qqapi.sendGroupMessage('GROUP_A', '   ');
    u.eq('空内容 → 不发、返回 null', empty, null);
    u.eq('空内容 → 也不记 outbox', readOutbox().length, before);

    // 记录失败绝不能影响"消息已经发出去了"这个事实
    const bak = OUTBOX + '.bak';
    try { fs.renameSync(OUTBOX, bak); } catch { /* 忽略 */ }
    fs.mkdirSync(OUTBOX, { recursive: true });       // 把它变成目录 → 写文件必然失败
    const rOk = await qqapi.sendGroupMessage('GROUP_A', '写入会失败但消息该照发');
    u.ok('outbox 写失败时，消息本身仍然算发送成功', !!rOk, JSON.stringify(rOk));
    try { fs.rmdirSync(OUTBOX); } catch { /* 忽略 */ }
    try { fs.renameSync(bak, OUTBOX); } catch { /* 忽略 */ }

    restore();
  }

  u.done();
})().catch((e) => {
  u.ok('探针本身没崩', false, (e && e.stack) || String(e));
  u.done();
});
