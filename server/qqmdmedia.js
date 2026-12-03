// ============================================================
//  qqmdmedia.js —— 把本地图片上传成 **markdown 可引用的素材**（qqbot-media://）
//
//  ── 为什么需要 ──
//  2026-12-02 用户：「我是说把做好的美化图转md塞进去」
//    ⇒ 想在同一条 markdown 消息里同时有**美化卡片图**和**按钮**。
//      但 markdown 里的图片必须是可访问的资源，而我们画的 PNG 在 /tmp，公网抓不到。
//    ⇒ 官方「素材管理」正是干这个的：
//        ① POST /v2/media-images/prepare  {file_name,file_size,content_type,md5,sha1}
//           → upload_id + presigned_url（预签名直传地址，有效期见 expires_in）
//        ② PUT <presigned_url>  直传二进制（Content-Type 必须和 prepare 一致，否则 403）
//        ③ POST /v2/media-images/complete {upload_id, md5=ETag}
//           → { image_id, url: 'qqbot-media://image/v1/<token>', ttl }
//        ④ markdown 里写 `![说明 #宽px #高px](qqbot-media://image/v1/<token>)`
//
//  ── 三条限制（官方文档原文）──
//   · 单机器人最多 **100 张** 图片（40035007 超限）
//   · 图片滑动过期：**90 天**未被引用才失效
//   · 引用链接与机器人绑定，别的机器人用会 40035010
//  ⇒ 所以调用方必须**按内容 md5 复用**已上传的图，并定期删旧的（见 qqinfo.js 的缓存）。
// ============================================================
const crypto = require('node:crypto');

const BASE = 'https://api.bot.qq.com';

const md5hex = (b) => crypto.createHash('md5').update(b).digest('hex');
const sha1hex = (b) => crypto.createHash('sha1').update(b).digest('hex');

async function api(pathname, { method = 'GET', body, raw } = {}) {
  const { getAccessToken } = require('./auth');
  const token = await getAccessToken();
  if (!token) return { ok: false, why: '拿不到 token' };
  const res = await fetch(BASE + pathname, {
    method,
    headers: {
      Authorization: `QQBot ${token}`,
      'Content-Type': 'application/json; charset=utf-8',
    },
    body: body ? Buffer.from(JSON.stringify(body), 'utf8') : undefined,
  });
  const text = await res.text();
  let j = {};
  try { j = text ? JSON.parse(text) : {}; } catch { /* 非 JSON */ }
  const ok = res.ok && !(j && j.code);
  return { ok, status: res.status, code: j && j.code, data: j, text: raw ? text : undefined };
}

/**
 * 上传一张 PNG 成为 markdown 素材
 * @returns {{ok:true,url:string,imageId:string,ttl:number}|{ok:false,why:string,code?:number}}
 */
async function uploadImage(buf, fileName, log = () => {}) {
  const md5 = md5hex(buf);
  const prep = await api('/v2/media-images/prepare', {
    method: 'POST',
    body: {
      file_name: fileName,
      file_size: buf.length,
      content_type: 'image/png',
      md5,
      sha1: sha1hex(buf),
    },
  });
  if (!prep.ok || !prep.data.presigned_url) {
    return { ok: false, code: prep.code, why: `prepare 失败（${prep.code || prep.status}）` };
  }
  log(`素材已申请，直传中（${Math.round(buf.length / 1024)}KB）`);

  const put = await fetch(prep.data.presigned_url, {
    method: 'PUT',
    headers: { 'Content-Type': 'image/png' },     // 🔴 必须与 prepare 的 content_type 完全一致
    body: buf,
  });
  if (!put.ok) return { ok: false, status: put.status, why: `直传失败 HTTP ${put.status}` };

  // COS 返回的 ETag 就是文件 MD5（去掉引号）—— complete 会拿它跟对象实际 ETag 比对
  const etag = String(put.headers.get('etag') || md5).replace(/"/g, '');
  const done = await api('/v2/media-images/complete', {
    method: 'POST',
    body: { upload_id: prep.data.upload_id, md5: etag },
  });
  if (!done.ok || !done.data.url) {
    return { ok: false, code: done.code, why: `complete 失败（${done.code || done.status}）` };
  }
  return { ok: true, url: done.data.url, imageId: done.data.image_id, ttl: done.data.ttl };
}

/** 列出当前有效素材（用于兜底清理，首页 cursor 不传） */
async function listImages(limitPages = 3) {
  const out = [];
  let cursor = '';
  for (let i = 0; i < limitPages; i++) {
    const q = cursor ? `?cursor=${encodeURIComponent(cursor)}` : '';
    const r = await api(`/v2/media-images${q}`);
    if (!r.ok) return { ok: false, images: out, code: r.code, total: out.length };
    const imgs = (r.data && r.data.images) || [];
    out.push(...imgs);
    cursor = (r.data && r.data.next_cursor) || '';
    if (!cursor) break;
  }
  return { ok: true, images: out };
}

async function deleteImage(imageId) {
  const r = await api(`/v2/media-images/${encodeURIComponent(imageId)}/delete`, { method: 'DELETE' });
  return r.ok;
}

module.exports = { uploadImage, listImages, deleteImage, _md5hex: md5hex };
