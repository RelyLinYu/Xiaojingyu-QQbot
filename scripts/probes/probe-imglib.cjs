// ============================================================
//  probe-imglib.cjs —— 图库（server/imglib.js + imgcompress.js）
//
//  三态、默认入库状态、发送闸门（白名单 / 同群冷却 / 概率签 / 主人免冷却）、
//  入库去重、压缩（大图要压、非 PNG 一律不碰）。
//  纪律：模型调用打桩（global.fetch 换成假的），不联网、不花钱，数据目录是临时目录。
//
//  📌 交接文档里写着"发送闸门：同群冷却、每日上限、白名单"，**每日上限已经按用户要求取消**
//     （2026-10 用户原话："同群 5 分钟一张、不设每日上限"）⇒ 本探针不测它，测的是现值。
// ============================================================
const u = require('./_util.cjs');

u.makeAppDir('imglib');
const fs = require('fs');
const path = require('path');

// 模型打桩：识图一律返回一句固定描述（不联网）
const restoreFetch = u.stubFetch(async (url) => {
  if (String(url).includes('/chat/completions')) {
    return u.fakeResponse({
      choices: [{ message: { content: '一只蓝色的鲸鱼娘，适合卖萌时发' } }],
      usage: { prompt_tokens: 10, completion_tokens: 8 },
    });
  }
  throw new Error('探针不该请求：' + url);
});

const cfg = u.req('config.js');
const imglib = u.req('imglib.js');
const imgcompress = u.req('imgcompress.js');
const settings = u.req('settings.js');

function setSettings(obj) {
  fs.writeFileSync(path.join(process.env.APP_DIR, 'data', 'settings.json'), JSON.stringify(obj || {}, null, 2), 'utf8');
}

// 用项目自己的编码器造真 PNG（不引第三方库、也不是假字节）
// noisy=true 时用随机像素 —— 必须真随机，否则 zlib 能压到几十 KB，
// 「大图要压」那条用例会变成假通过/假失败（我第一版用规律像素，压完只剩 22KB）
function makePng(w, h, noisy) {
  const px = noisy ? require('crypto').randomBytes(w * h * 3) : (() => {
    const b = Buffer.alloc(w * h * 3);
    for (let i = 0; i < b.length; i++) b[i] = i % 3 === 0 ? 200 : 60;
    return b;
  })();
  return imgcompress._encodePng(px, w, h, 2);
}

(async () => {
  settings.update({});                        // 干净起点
  setSettings({ imglibChance: 1 });           // 闸门测试先关掉概率抽签

  // ============================================================
  u.group('① 入库：新增就是「使用中」，不再有审核流程');
  // ============================================================
  const small = makePng(40, 40, false);
  const a1 = await imglib.add(small, { name: '测试图一' }, () => {});
  u.eq('新增成功', a1.ok, true);
  u.eq('新增默认状态 = approved（使用中）', a1.item.status, 'approved');
  u.ok('磁盘上真的有这张图', fs.existsSync(path.join(imglib._DIR, a1.item.filename)), a1.item.filename);
  u.ok('描述来自打桩的模型', String(a1.item.desc).includes('鲸鱼娘'), a1.item.desc);

  const dup = await imglib.add(small, { name: '又是这张' }, () => {});
  u.eq('同一张图重复上传 → 不重复存', dup.dup, true);
  u.eq('重复上传返回原来那条', dup.item.id, a1.item.id);
  u.eq('库里的张数没变', imglib.list().length, 1);

  const bad = await imglib.add(Buffer.from('这不是一张图片'), {}, () => {});
  u.eq('不是图片 → 拒绝', bad.ok, false);
  u.eq('不是图片 → 标 silent（QQ 侧不回复）', bad.silent, true);

  const empty = await imglib.add(Buffer.alloc(0), {}, () => {});
  u.eq('空文件 → 拒绝', empty.ok, false);
  u.eq('空文件也标 silent', empty.silent, true);

  // ============================================================
  u.group('② 三态：使用中 / 已禁用 / 待确认');
  // ============================================================
  const a2 = await imglib.add(makePng(41, 41, false), { name: '测试图二' }, () => {});
  u.eq('第二张也入库了', a2.ok, true);

  u.eq('禁用一张', imglib.setStatus(a2.item.id, 'rejected').ok, true);
  u.eq('approved() 里没有它了', imglib.approved().some((x) => x.id === a2.item.id), false);
  u.eq('list("rejected") 里有它', imglib.list('rejected').some((x) => x.id === a2.item.id), true);
  u.eq('list() 总数不变（只是状态变了）', imglib.list().length, 2);
  u.eq('未知状态被拒绝', imglib.setStatus(a2.item.id, 'whatever').ok, false);

  u.eq('重新启用', imglib.setStatus(a2.item.id, 'approved').ok, true);
  u.eq('启用后回到 approved()', imglib.approved().some((x) => x.id === a2.item.id), true);

  u.eq('统计里三态分开数', (() => { const s = imglib.status(); return s.approved === 2 && s.rejected === 0; })(), true);
  u.eq('统计 total 对得上', imglib.status().total, 2);

  u.group('③ 删除：连文件一起删');
  const f2 = path.join(imglib._DIR, a2.item.filename);
  u.eq('删除成功', imglib.remove(a2.item.id).ok, true);
  u.eq('索引里没了', imglib.list().some((x) => x.id === a2.item.id), false);
  u.eq('磁盘文件也没了', fs.existsSync(f2), false);
  u.eq('删不存在的 id → 明确失败', imglib.remove('il_nope').ok, false);

  // ============================================================
  u.group('④ 发送闸门：图库没开 / 白名单');
  // ============================================================
  const keepAllow = cfg.policy.imglib.testGroups;
  const keepEnabled = cfg.policy.imglib.enabled;
  const keepChance = cfg.policy.imglib.sendChance;

  cfg.policy.imglib.enabled = false;
  u.ok('图库总开关关掉 → 哪儿都不能发', imglib.sendGate({ scope: 'g1', groupId: 'G1' }).ok === false);

  cfg.policy.imglib.enabled = true;
  cfg.policy.imglib.testGroups = ['G_YES'];
  imglib._resetSent();
  const gateNo = imglib.sendGate({ scope: 'g_no', groupId: 'G_NO' });
  u.eq('不在白名单的群 → 不发', gateNo.ok, false);
  u.eq('不在白名单时标 notHere（别让模型知道有图库）', gateNo.notHere, true);

  imglib._resetSent();
  const gateYes = imglib.sendGate({ scope: 'g_yes', groupId: 'G_YES' });
  u.eq('在白名单的群 → 放行', gateYes.ok, true);

  // 两种字段写法都要认（踩过的坑：传了 group_openid 但代码只读 camelCase → 静默判成不在名单）
  imglib._resetSent();
  u.eq('QQ 原样事件字段 group_openid 也认',
    imglib.sendGate({ scope: 'g_yes2', group_openid: 'G_YES' }).ok, true);

  cfg.policy.imglib.testGroups = keepAllow;
  cfg.policy.imglib.enabled = keepEnabled;

  // ============================================================
  u.group('⑤ 发送闸门：同群冷却 / 主人免冷却 / 面板可改冷却');
  // ============================================================
  setSettings({ imglibChance: 1, imgCooldownSec: 0 });    // 0 = 不限冷却
  imglib._resetSent();
  const s1 = 'scope_cd';
  u.eq('冷却 0 → 第一张能发', imglib.sendGate({ scope: s1, groupId: 'G' }).ok, true);

  setSettings({ imglibChance: 1, imgCooldownSec: 60 });
  imglib._resetSent();
  u.eq('设冷却 60 秒 → 第一张能发', imglib.sendGate({ scope: s1, groupId: 'G' }).ok, true);
  imglib.noteSent(s1);
  const blocked = imglib.sendGate({ scope: s1, groupId: 'G' });
  u.eq('刚发过 → 第二张被拦', blocked.ok, false);
  u.ok('拦的时候说清还要等几秒', /还要等 \d+ 秒/.test(blocked.why), blocked.why);

  u.eq('主人不受冷却限制',
    imglib.sendGate({ scope: 'scope_cd', groupId: 'G', isOwner: true }).ok, true);

  // 机器人自己配的图不占群冷却（用户 2026-10-19 明确要求）
  imglib._resetSent();
  imglib.noteSent('scope_self', { explicit: false });
  u.eq('机器人自配的图不占群友冷却', imglib.lastSent('scope_self'), 0);

  // ============================================================
  u.group('⑥ 发送闸门：概率签（生成前抽签 / 发送前验签，不重抽）');
  // ============================================================
  setSettings({ imglibChance: 0.5, imgCooldownSec: 0 });
  imglib._resetSent();
  const miss = imglib.sendGate({ scope: 's_prob', groupId: 'G', rand: () => 0.9 });
  u.eq('没抽中 → 这轮不配图', miss.ok, false);
  u.eq('没抽中标 drawn=miss', miss.drawn, 'miss');

  imglib._resetSent();
  const hit = imglib.sendGate({ scope: 's_prob', groupId: 'G', rand: () => 0.1 });
  u.eq('抽中 → 放行', hit.ok, true);
  u.eq('发送前验签（不重抽）→ 仍然放行',
    imglib.sendGate({ scope: 's_prob', groupId: 'G', consume: true }).ok, true);

  imglib._resetSent();
  u.eq('没抽过签就验签 → 不发',
    imglib.sendGate({ scope: 's_prob2', groupId: 'G', consume: true }).ok, false);

  imglib._resetSent();
  u.eq('有人明确要图 → 免抽签直接给',
    imglib.sendGate({ scope: 's_prob3', groupId: 'G', explicit: true, rand: () => 0.99 }).ok, true);
  u.eq('明确要图的签在发送端也认',
    imglib.sendGate({ scope: 's_prob3', groupId: 'G', consume: true }).ok, true);

  setSettings({ imglibChance: 1, imgCooldownSec: 0 });     // 1 = 不抽签，永远放行
  imglib._resetSent();
  u.eq('概率设 1 → 不抽签、每次都能发', imglib.sendGate({ scope: 's_always', groupId: 'G' }).ok, true);

  cfg.policy.imglib.sendChance = keepChance;

  // ============================================================
  u.group('⑦ 压缩：大图要压到 maxEdge，非 PNG 一律不碰');
  // ============================================================
  const big = makePng(800, 700, true);
  u.ok('造出来的测试大图确实够大（>300KB）', big.length > 300 * 1024, (big.length / 1024).toFixed(0) + 'KB');
  const rBig = imgcompress.shrink(big, { maxEdge: 400 });
  u.eq('大图被压了', rBig.changed, true);
  u.ok('压完长边不超过 maxEdge', rBig.to <= 400, `${rBig.from} → ${rBig.to}`);
  u.ok('压完确实更小', rBig.buf.length < big.length, (rBig.buf.length / 1024).toFixed(0) + 'KB');
  u.eq('压完还是合法 PNG', imgcompress.pngInfo(rBig.buf) !== null, true);
  u.eq('压完长边确实缩到了 400', Math.max(imgcompress.pngInfo(rBig.buf).w, imgcompress.pngInfo(rBig.buf).h), 400);

  const tiny = makePng(20, 20, false);
  const rTiny = imgcompress.shrink(tiny, { maxEdge: 600 });
  u.eq('小图不动（没必要压）', rTiny.changed, false);
  u.eq('小图原样返回', rTiny.buf === tiny, true);

  // GIF 绝不能被压成静态帧：imgcompress 只认 PNG，别的格式原样还回去
  const fakeGif = Buffer.concat([Buffer.from('GIF89a'), Buffer.alloc(600 * 1024, 7)]);
  const rGif = imgcompress.shrink(fakeGif, { maxEdge: 600 });
  u.eq('GIF 不被这个引擎碰', rGif.changed, false);
  u.eq('GIF 原样返回（没被压成静态 PNG）', rGif.buf === fakeGif, true);
  u.has('并且说明了原因', rGif.why, '不是 PNG');

  restoreFetch();
  u.done();
})().catch((e) => {
  u.ok('探针本身没崩', false, (e && e.stack) || String(e));
  restoreFetch();
  u.done();
});
