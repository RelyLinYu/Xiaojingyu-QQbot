// ============================================================
//  probe-caps.cjs —— 「功能需要什么能力」这套机制（server/caps.js）
//
//  用户 2026-12-04 的两条要求，逐条验：
//    ① 每个功能先标记需要的能力（FEATURES 表 + check() 判定）
//    ② 缺能力时自动回提示、**15 秒后撤回**
//
//  纪律：不联网（fetch 全打桩）、不碰生产数据（APP_DIR 临时目录）。
// ============================================================
const u = require('./_util.cjs');

u.makeAppDir('caps');
process.env.BOT_OWNER_OPENID = 'OWNER_TEST_OPENID';

// ---- 打桩：一个极小的假 QQ API ----
const calls = [];            // { method, url, body }
let botState = { member_role: 'admin', recv_msg_setting: 'all', allow_proactive_msg: true };
let botStateBroken = false;

const restore = u.stubFetch(async (url, opts) => {
  const method = String((opts && opts.method) || 'GET');
  const body = String((opts && opts.body) || '');
  calls.push({ method, url: String(url), body });

  if (String(url).includes('getAppAccessToken')) {
    return u.fakeResponse({ access_token: 'FAKE', expires_in: 7200 });
  }
  if (String(url).includes('/bot_state')) {
    if (botStateBroken) return u.fakeResponse({ code: 500, message: 'boom' }, 500);
    return u.fakeResponse(botState);
  }
  if (String(url).includes('/messages')) {
    if (method === 'DELETE') return u.fakeResponse({ ok: true });
    return u.fakeResponse({ id: 'ROBOT1.0_FAKE_MSG_ID' });
  }
  throw new Error('探针不该请求：' + url);
});

const caps = u.req('caps.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  // ============================================================
  u.group('① 能力字典：三类能力都要登记，文案要写清"去哪开"');
  // ============================================================
  {
    u.ok('platform 类：群全量消息', !!caps.CAPS.recvAll && caps.CAPS.recvAll.kind === 'platform');
    u.ok('platform 类：群管理员身份', !!caps.CAPS.gmRole);
    u.ok('platform 类：移除群成员开关', !!caps.CAPS.kickMember);
    u.has('「群全量消息」写清去哪开', caps.CAPS.recvAll.how, '群设置');
    u.has('「移除群成员」写明是两个开关', caps.CAPS.kickMember.how, 'WEB');
    // 功能表：用户点名的几条都在
    u.ok('#cd 不要求任何能力（谁都能看）', Array.isArray(caps.FEATURES['#cd']) && caps.FEATURES['#cd'].length === 0);
    u.ok('链接解析要求「群全量消息」', caps.FEATURES['链接解析'].includes('recvAll'));
    u.ok('记账要求「主人」', caps.FEATURES['记账'].includes('owner'));
    u.ok('#禁/#解 要求群管理员身份', caps.FEATURES['#禁 / #解'].includes('gmRole'));
    u.ok('#踢 要求 管理员 + 移除开关', caps.FEATURES['#踢'].includes('gmRole') && caps.FEATURES['#踢'].includes('kickMember'));
  }

  // ============================================================
  u.group('② 判定：bot_state 说全开 ⇒ 不缺；关了哪项就报哪项');
  // ============================================================
  {
    caps._internals.clearCache();
    botState = { member_role: 'admin', recv_msg_setting: 'all' };
    const r1 = await caps.check(['recvAll', 'gmRole'], { groupOpenid: 'G1' });
    u.eq('群全量 + 管理员都在 → 通过', r1.ok, true);

    caps._internals.clearCache();
    botState = { member_role: 'member', recv_msg_setting: 'at_only' };
    const r2 = await caps.check(['recvAll', 'gmRole'], { groupOpenid: 'G2' });
    u.eq('两项都缺 → 不通过', r2.ok, false);
    u.eq('缺的正是 recvAll', r2.missing.includes('recvAll'), true);
    u.eq('缺的正是 gmRole', r2.missing.includes('gmRole'), true);

    caps._internals.clearCache();
    u.eq('kickMember 没得查 → 算 unknown（fail-open，不拦功能）',
      (await caps.check(['kickMember'], { groupOpenid: 'G3' })).unknown.includes('kickMember'), true);

    // 查不到 ≠ 没有：接口挂了要放行
    caps._internals.clearCache();
    botStateBroken = true;
    const r4 = await caps.check(['recvAll'], { groupOpenid: 'G4' });
    u.eq('bot_state 挂了 → 不拦（fail-open）', r4.ok, true);
    u.ok('但要记成 unknown 好排查', r4.unknown.includes('recvAll'), JSON.stringify(r4));
    botStateBroken = false;

    // 缓存：10 分钟内不重复打接口
    caps._internals.clearCache();
    const before = calls.filter((c) => c.url.includes('/bot_state')).length;
    await caps.probe('G5');
    await caps.probe('G5');
    const after = calls.filter((c) => c.url.includes('/bot_state')).length;
    u.eq('同一个群只查一次（有缓存）', after - before, 1);
  }

  // ============================================================
  u.group('③ 操作者身份：记账这类「个人级」只认主人');
  // ============================================================
  {
    const owner = await caps.check(['owner'], { groupOpenid: 'G1', isOwner: true });
    const other = await caps.check(['owner'], { groupOpenid: 'G1', isOwner: false });
    u.eq('主人 → 放行', owner.ok, true);
    u.eq('非主人 → 缺 owner', other.missing.includes('owner'), true);
  }

  // ============================================================
  u.group('④ 错误码 → 缺哪个能力（40103011 / 40103012 绝不能混）');
  // ============================================================
  {
    const a = caps.fromCode(40103012);
    const b = caps.fromCode(40103011);
    const c = caps.fromCode(11253);
    u.eq('40103012 → 移除群成员开关', a && a.cap, 'kickMember');
    u.has('40103012 说的是"群里"的开关', a && a.text, '群里');
    u.eq('40103011 → 也是移除群成员开关', b && b.cap, 'kickMember');
    u.has('40103011 明确指向 WEB 管理端', b && b.text, 'WEB');
    u.ok('两条文案不一样（不许混成一句）', a.text !== b.text);
    u.eq('11253 → 群管理员身份', c && c.cap, 'gmRole');
    u.eq('未知错误码 → null（别乱猜）', caps.fromCode(999), null);
  }

  // ============================================================
  u.group('⑤ 缺能力提示：发一条 + 15 秒后撤回 + 节流');
  // ============================================================
  {
    caps._internals.clearHints();
    calls.length = 0;
    const okSent = await caps.hint('GH', { id: 'MSG1' }, ['gmRole'], { recallMs: 60 });
    u.eq('提示发出去了', okSent, true);

    const post = calls.find((c) => c.method === 'POST' && c.url.includes('/messages'));
    u.ok('确实发了一条群消息', !!post, post ? 'ok' : '没发');
    const payload = post ? JSON.parse(post.body) : {};
    u.has('文案说清缺什么', String(payload.content || ''), '群管理员身份');
    u.has('文案说清去哪开', String(payload.content || ''), '群主');
    u.has('文案不是那句笼统的"请先授权"', String(payload.content || ''), '缺');

    // 撤回没取消：等够时间应该真的调 DELETE
    await sleep(140);
    const del = calls.find((c) => c.method === 'DELETE' && c.url.includes('/messages/'));
    u.ok('到点自动撤回（DELETE 调到了）', !!del, del ? 'ok' : '没撤回');
    u.has('撤回的是刚发那条的 id', del ? del.url : '', 'ROBOT1.0_FAKE_MSG_ID');

    // 节流：同一个能力 60 秒内不重复提示
    const again = await caps.hint('GH', { id: 'MSG2' }, ['gmRole'], { recallMs: 60 });
    u.eq('同一能力 60 秒内不重复提示（防刷屏）', again, false);

    // 换一个能力就该提示
    caps._internals.clearHints();
    const other = await caps.hint('GH', { id: 'MSG3' }, ['recvAll'], { recallMs: 60 });
    u.eq('换成另一项缺能力 → 照常提示', other, true);
  }

  // ============================================================
  u.group('⑥ 私有模块可注册服务类能力（#st / #查Q 那种）');
  // ============================================================
  {
    caps.registerService('stBackend', {
      name: '#st 后端服务', why: '生图要它', how: '启动 meme-api 服务',
      detect: async () => false,
    });
    const r = await caps.check(['stBackend'], {});
    u.eq('服务没就绪 → 不通', r.ok, false);
    u.eq('缺的正是 stBackend', r.missing.includes('stBackend'), true);
    const txt = caps.explain(r.missing, []);
    u.has('文案带上怎么开', txt, '启动 meme-api');
    u.eq('未登记的能力不瞎猜（记账老 key）', caps.explain([], []), '');
  }

  restore();
  u.done();
})().catch((e) => {
  u.ok('探针本身没崩', false, (e && e.stack) || String(e));
  restore();
  u.done();
});
