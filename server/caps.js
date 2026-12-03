// ============================================================
//  caps.js —— 「每个功能需要什么能力」的唯一真源（2026-12-04 用户要求）
//
//  用户原话：「记得给每个功能先标记一个需要的权限，当收到相关命令权限却不足时
//            自动返回缺失的权限提示（15s 撤回）」
//  ⚠️ 这里说的"权限"**不是"谁能用这个命令"**，而是**机器人自己缺什么平台能力/依赖**：
//     · 群全量消息（群主在手机群里开，没开就只能看到 @ 它的消息）
//     · 群管理员身份（群主把机器人设成管理员）
//     · 「移除群成员」开关（群内开关 40103012 / 开放平台 WEB 端 40103011，**是两个开关**）
//     · 后端服务/接口配置（#st 的 mema-api、#查Q 的接口 key）
//     · 主人身份（记账这类"个人级"功能，只有主人能用 —— 这条才是"谁能用"）
//
//  三类能力（别混，混了就又要写一遍"到底是缺身份还是缺开关"）：
//    platform : 靠接口能主动问的（bot_state）或只能按错误码定性的
//    service  : 外部服务/配置就绪吗（私有模块自己注册探测函数）
//    actor    : 操作者身份（主人 / 群管理员 / 普通成员）
//
//  ⚠️ 三条设计约束：
//    ① **查不到 ≠ 没有**：bot_state 挂了就 fail-open（先试，失败再按错误码定性），
//       否则接口抖一下整个功能就"永久缺权"了；
//    ② 提示语**必须说清缺哪个、去哪开**；把 40103011/40103012 混成一句
//       "请先授权群管理权限"是错的（那条 2026-11-27 就踩过）；
//    ③ 提示本身要节流：同一群同一能力 60 秒内只提示一次，否则被反复 @ 会刷屏。
// ============================================================
const qqapi = require('./qqapi');

// ---------- 能力字典（文案都在这里，别散落到各模块） ----------
const CAPS = {
  recvAll: {
    kind: 'platform',
    name: '群全量消息',
    how: '群主在手机 QQ「群设置 → 机器人 → 获取群内全部消息」打开',
    why: '没开的话机器人只看得到 @ 它的消息，插话/链接解析/识图这些"不用 @ 也干活"的功能全废',
  },
  gmRole: {
    kind: 'platform',
    name: '群管理员身份',
    how: '群主在群设置里把机器人设为管理员',
    why: '禁言 / 解禁 / 查禁言列表要它',
  },
  kickMember: {
    kind: 'platform',
    name: '「移除群成员」开关',
    how: '群主在群内的机器人设置里打开（code 40103012）；若提示 WEB 端未开，去开放平台管理端打开（code 40103011）',
    why: '踢人需要它；这两个开关是分开的，别当成"机器人没有管理员身份"',
  },
};

// 服务类能力：私有模块启动时用 register() 注册探测函数（仓库版没有这些模块，保持空即可）
const SERVICES = new Map();   // key -> { name, why, how, detect() }

// ---------- 功能 → 需要的能力（新功能上线时必须在这里补一行） ----------
//
// ⚠️ 这张表就是"每个功能先标记需要什么"的地方。仓库版只有公开功能；
//    私有功能（#st / #查Q / #禁 / #踢 / 记账）在线上由各自模块声明（见各模块的 caps 声明）。
const FEATURES = {
  '#cd':          [],                                  // 功能菜单：谁都能看
  '链接解析':      ['recvAll'],                         // 不 @ 也要收得到消息
  '插话/闲聊':     ['recvAll'],                         // 同上
  '识图':          ['recvAll'],
  '#st 表情包':    ['stBackend'],                       // 线上私有：要后端服务
  '#查Q':          ['qqinfoApi'],                       // 线上私有：要接口配置
  '记账':          ['owner'],                           // 个人级：只有主人
  '#禁 / #解':     ['gmRole'],
  '#踢':           ['gmRole', 'kickMember'],
};

// ---------- bot_state 探测 + 缓存（10 分钟/群；失败不缓存） ----------
const TTL_MS = 10 * 60 * 1000;
const cache = new Map();      // groupOpenid -> { at, recvAll, gmRole }

async function probe(groupOpenid) {
  if (!groupOpenid) return { ok: false, why: '没有群 openid' };
  const hit = cache.get(groupOpenid);
  if (hit && Date.now() - hit.at < TTL_MS) return { ok: true, cached: true, ...hit };

  const r = await qqapi.getBotState(groupOpenid);
  if (!r || !r.ok) {
    // ⚠️ 不缓存失败：接口抖一下不该让功能"永久缺权"
    console.log('[caps] bot_state 查不到（按 fail-open 处理）:', (r && (r.detail || r.code)) || '未知');
    return { ok: false, why: (r && (r.detail || String(r.code))) || '查不到' };
  }
  const state = {
    at: Date.now(),
    recvAll: String(r.recvMsgSetting || '').toLowerCase() === 'all',
    gmRole: r.memberRole === 'admin' || r.memberRole === 'owner',
    raw: { member_role: r.memberRole, recv_msg_setting: r.recvMsgSetting },
  };
  cache.set(groupOpenid, state);
  return { ok: true, cached: false, ...state };
}

// ---------- 判定 ----------
// needList: CAPS 的 key 数组（FEATURES 里那些）
// ctx: { groupOpenid, isOwner }
// 返回 { ok, missing:[key], unknown:[key] }
async function check(needList, ctx = {}) {
  const need = Array.isArray(needList) ? needList : [];
  const missing = [];
  const unknown = [];
  if (!need.length) return { ok: true, missing, unknown };

  const needPlatform = need.filter((k) => CAPS[k] && CAPS[k].kind === 'platform' && k !== 'kickMember');
  let st = null;
  if (needPlatform.length) {
    st = await probe(ctx.groupOpenid);
    if (!st.ok) {
      // 查不到 ⇒ 这些都算 unknown（fail-open，不拦功能）
      for (const k of needPlatform) unknown.push(k);
    } else {
      if (needPlatform.includes('recvAll') && !st.recvAll) missing.push('recvAll');
      if (needPlatform.includes('gmRole') && !st.gmRole) missing.push('gmRole');
    }
  }
  // 踢人：没有主动查询接口 ⇒ 永远算 unknown，真被拒时由 fromCode() 精确定性
  if (need.includes('kickMember')) unknown.push('kickMember');

  // 服务类
  for (const k of need) {
    const svc = SERVICES.get(k);
    if (!svc) { if (!CAPS[k]) unknown.push(k); continue; }
    let ok = false;
    try { ok = await svc.detect(ctx); } catch { ok = false; }
    if (!ok) missing.push(k);
  }

  // 操作者身份（这条才是"谁能用"）
  if (need.includes('owner') && !ctx.isOwner) missing.push('owner');

  return { ok: missing.length === 0, missing, unknown };
}

// ---------- 错误码 → 缺哪个能力（只能事后定性时用） ----------
// 40103012 = 群主没在**群里**开「移除群成员」；40103011 = 需要去**开放平台 WEB 端**开。
// 11253 / 40103010 才是"没有群管理员身份"。混成一句就是 2026-11-27 那个错。
function fromCode(code) {
  const n = Number(code);
  if (n === 40103012) return { cap: 'kickMember', text: '【缺能力】群主没在**群里**开「移除群成员」' };
  if (n === 40103011) return { cap: 'kickMember', text: '【缺能力】要去**开放平台 WEB 管理端**开「移除群成员」' };
  if (n === 11253 || n === 40103010) return { cap: 'gmRole', text: '【缺能力】机器人不是本群管理员' };
  return null;
}

// ---------- 文案 ----------
function label(key) {
  if (key === 'owner') return { name: '主人身份', how: '这功能只有主人（BOT_OWNER_OPENID）能用', why: '' };
  const c = CAPS[key];
  if (c) return c;
  const s = SERVICES.get(key);
  if (s) return { name: s.name, how: s.how, why: s.why };
  return { name: key, how: '未登记的能力（去 caps.js 的 FEATURES 里补一行）', why: '' };
}

// 一条多行的"缺什么、去哪开"
function explain(missing = [], unknown = []) {
  const lines = [];
  for (const k of missing) {
    const c = label(k);
    lines.push(`· 缺「${c.name}」—— ${c.how}`);
  }
  if (!lines.length && unknown.length) {
    // 只查不出来、没有确定的缺失：别吓人
    lines.push('· 能力状态查不到（接口暂时不通），功能可能失败，失败时会说清原因');
  }
  return lines.join('\n');
}

// ---------- 15 秒撤回 ----------
const RECALL_MS = 15000;
const recallTimers = new Set();

function scheduleRecall(groupOpenid, msgId, delayMs = RECALL_MS) {
  if (!groupOpenid || !msgId) return false;
  const t = setTimeout(async () => {
    recallTimers.delete(t);
    try {
      const r = await qqapi.recallGroupMessage(groupOpenid, msgId);
      console.log('[caps] 🧹 能力提示自动撤回（' + Math.round(delayMs / 1000) + ' 秒）：'
        + (r.ok ? '✓ 成功' : '✗ 失败 ' + (r.detail || r.status || '')));
    } catch (e) {
      console.error('[caps] 撤回异常:', e && e.message);
    }
  }, delayMs);
  if (typeof t.unref === 'function') t.unref();
  recallTimers.add(t);
  return true;
}

// 提示节流：同群同能力 60 秒内只发一次（否则被反复 @ 会刷屏）
const lastHintAt = new Map();
function shouldHint(key, groupOpenid) {
  const k = String(groupOpenid || '-') + '|' + key;
  const now = Date.now();
  if (now - (lastHintAt.get(k) || 0) < 60000) return false;
  lastHintAt.set(k, now);
  return true;
}

// 发"缺能力"提示 + 15 秒后撤回。返回 true=发出去了
// ⚠️ 只是**提示**，不改变业务结果；调用方该失败还是失败、该继续还是继续。
async function hint(groupOpenid, d, missing, opts = {}) {
  const groups = (missing || []).filter((k) => shouldHint(k, groupOpenid));
  if (!groups.length) return false;
  const body = explain(groups, []);
  if (!body) return false;
  const head = opts.title || '这个功能现在用不了，缺的是：';
  const text = head + '\n' + body;
  try {
    const r = await qqapi.sendGroupMessage(groupOpenid, text, d && d.id);
    if (r && r.id) scheduleRecall(groupOpenid, String(r.id), opts.recallMs || RECALL_MS);
    return !!r;
  } catch (e) {
    console.error('[caps] 提示发送失败:', e && e.message);
    return false;
  }
}

// ---------- 给私有模块注册服务类能力 ----------
function registerService(key, def) {
  SERVICES.set(key, {
    name: String(def && def.name || key),
    why: String(def && def.why || ''),
    how: String(def && def.how || '（未写怎么开）'),
    detect: typeof (def && def.detect) === 'function' ? def.detect : async () => false,
  });
}

// 单测用
const _internals = {
  clearCache: () => cache.clear(),
  clearHints: () => lastHintAt.clear(),
  setRecallMs: () => {},
  RECALL_MS,
};

module.exports = {
  CAPS, FEATURES, SERVICES,
  probe, check, fromCode, label, explain,
  hint, scheduleRecall, registerService,
  _internals,
};
