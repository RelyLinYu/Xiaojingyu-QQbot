// ============================================================
//  probe-memes.cjs —— 群内梗库（server/memes.js）
//
//  验的是「增删改查 + 命中注入的语气 + 停用后不再命中」：
//    · 只有释义、没有接法的词条 ⇒ 注入必须是「背景知识」语气，
//      **绝不能渲染出「可以接：」后面空着**（2026-11-19 导入 6791 条词库后实测抓到的 bug）
//    · 面板要按 `id` 操作条目 ⇒ list() 出来的每条都必须有 id
//  不联网、不花钱（梗库整个模块是纯本地比对）。
// ============================================================
const u = require('./_util.cjs');

u.makeAppDir('memes');
const memes = u.req('memes.js');

memes._reset();

u.group('① 触发词拆分');
u.eq('竖线/顿号/逗号/斜杠都能分隔', memes.splitTriggers('甲|乙、丙，丁/戊').join(','), '甲,乙,丙,丁,戊');
u.eq('空项被清掉（只剩真触发词）', memes.splitTriggers(' 甲 |  |丙 ').join(','), '甲,丙');
u.eq('一条最多 6 个触发词', memes.splitTriggers('1|2|3|4|5|6|7|8').length, 6);

u.group('② 新增（addEntry：接法可以为空，触发词必填）');
u.eq('触发词为空 → 拒绝', memes.addEntry({ trigger: '', meaning: '随便' }).ok, false);
u.eq('释义和接法都没有 → 拒绝', memes.addEntry({ trigger: '测试词', meaning: '', reply: '' }).ok, false);

const a1 = memes.addEntry({ trigger: '康神开播了', reply: '真的假的', when: '有人提康神时' });
u.ok('有接法的新增成功', a1.ok === true, a1.why || '');
u.ok('新增的条目带 id（面板靠它操作）', !!a1.item && /^m/.test(a1.item.id), a1.item && a1.item.id);
u.eq('新增默认是启用的', a1.item.enabled, true);

const a2 = memes.addEntry({ trigger: '哈基米', meaning: '一种对可爱小动物的称呼' });
u.ok('只有释义（没有接法）也能新增', a2.ok === true, a2.why || '');

u.eq('同一个触发词不能加两次', memes.addEntry({ trigger: '哈基米', meaning: '重复' }).ok, false);

u.group('③ 列表');
const list = memes.list();
u.eq('两条都在库里', list.length, 2);
u.ok('每条都有 id', list.every((x) => !!x.id));
u.ok('每条都有 triggers 数组', list.every((x) => Array.isArray(x.triggers) && x.triggers.length > 0));

u.group('④ 命中注入的语气（最容易回归的地方）');
// 有接法 → 「可以接：」
const h1 = memes.hint('刚才康神开播了');
u.has('命中带接法的词条 → 给出「可以接」', h1, '可以接：');
u.has('接法原样出现在提示里', h1, '真的假的');
u.has('适用语境被带上', h1, '有人提康神时');

// 只有释义 → 背景知识，绝不能出现「可以接：」
const h2 = memes.hint('这只哈基米好可爱');
u.ok('命中只有释义的词条 → 有提示', h2.length > 0, h2);
u.has('只有释义 → 说明它的意思', h2, '一种对可爱小动物的称呼');
u.notHas('只有释义 → 绝不出现「可以接：」（会渲染成空接法）', h2, '可以接：');
u.has('只有释义 → 明确要求"别解释梗"', h2, '别解释');

// 没命中 → 空串（这才是 0 成本的关键）
u.eq('没命中任何词条 → 返回空串（0 注入）', memes.hint('今天下午开会'), '');

u.group('⑤ 修改 / 停用 / 删除');
u.eq('改释义成功', memes.update(a2.item.id, { meaning: '可爱小动物的统称' }).ok, true);
u.eq('改完立刻能读到新释义', memes.list().find((x) => x.id === a2.item.id).meaning, '可爱小动物的统称');
u.has('改完命中提示用的是新释义', memes.hint('哈基米'), '可爱小动物的统称');

u.eq('停用成功', memes.toggle(a1.item.id, false).ok, true);
u.eq('停用后不再命中', memes.hint('刚才康神开播了'), '');
u.eq('重新启用后又能命中', (memes.toggle(a1.item.id, true), memes.hint('康神开播了') !== ''), true);

u.eq('删除成功', memes.remove(a2.item.id).ok, true);
u.eq('删除后库里只剩 1 条', memes.list().length, 1);
u.eq('删除不存在的 id → 明确失败', memes.remove('m_not_exist').ok, false);

u.group('⑥ 固定暗号 / 镜像替换（都是 0 模型调用，代码直接接）');
const fixed = memes.addEntry({ trigger: '芝麻开门', reply: '开了开了', when: '' });
memes.update(fixed.item.id, { enabled: true });
// 固定暗号要单独打标记：走旧接口 add() 的 fixed:true
memes._reset();
const f2 = memes.add({ trigger: '芝麻开门', reply: '开了开了', fixed: true });
u.eq('固定暗号新增成功', f2.ok, true);
u.has('固定暗号注入时要求原样接', memes.hint('芝麻开门吧'), '必须原样接「开了开了」');

const e1 = memes.add({ trigger: '来', reply: '来→回', echo: true });
u.eq('镜像模式新增成功', e1.ok, true);
const echo = memes.echoReply('来啊来啊，快来');
u.ok('镜像命中 → 把原话里的字换掉', !!echo && echo.text === '回啊回啊，快回', echo && echo.text);
u.eq('镜像原话里没有那个字 → 不当成镜像', memes.echoReply('你好呀'), null);

u.group('⑦ 写盘是原子的（tmp→rename），读失败不能把库清空');
const before = memes.list().length;
const fs = require('fs');
const path = require('path');
u.ok('磁盘上确实有 memes.json', fs.existsSync(memes.FILE), memes.FILE);
const raw = fs.readFileSync(memes.FILE, 'utf8');
u.ok('文件内容是合法 JSON 且有 items 数组', (() => { try { return Array.isArray(JSON.parse(raw).items); } catch { return false; } })());
// 故意写坏文件 → 读失败时应该退回"上一次的成功缓存"，而不是把库当成空后再回写
fs.writeFileSync(memes.FILE, '{ 坏掉的 JSON', 'utf8');
u.eq('文件坏了 → 库里还是之前那些（不静默清空）', memes.list().length, before);

u.done();
