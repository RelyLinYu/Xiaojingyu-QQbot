#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""qqcard.py —— 把 QQ 资料画成一张卡片图（给 msg_type=7 富媒体用）

为什么要有这个（2026-12-02 用户原话）：
  「我说官方卡片不是图标md显示出来，是输出格式，应该有的，机器人才能发的格式，
    普通用户发不出来，你现在不还是文字吗」
  ⇒ 官方文档核实过：发送侧只有 msg_type=0/2/3/7，且**结构化卡片在群聊里发 ❌**
    （只有频道能发 embed；ark 卡片群聊只能收不能发）。
    所以"真卡片"在官方 bot 上只能靠自己画一张图 —— 这就是本脚本。

用法：
  python3 qqcard.py --json '<data JSON>' --out /tmp/card.png [--avatar /tmp/a.jpg]

设计（对齐用户界面口味：无渐变、白底、细边框、单强调色 #0071E3、圆角 24）：
  头像(圆) / 昵称 / 号码 / 分隔线 / 键值列表 / 右下角抓取时间
  · 中文用 Noto Sans CJK（服务器自带）；等级图标用 NotoColorEmoji 渲成彩色位图再缩放
  · 卡片宽度固定 720，高度按内容算（不裁切、不留白）
"""
import argparse
import json
import os
import sys
from PIL import Image, ImageDraw, ImageFont, ImageOps

# ---------- 字体 ----------
CJK_BOLD = '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
CJK_REG = '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
EMOJI = '/opt/meme-api/.meme_home/resources/fonts/NotoColorEmoji.ttf'

# ---------- 设计令牌（和面板一套）----------
W = 720
PAD = 36
RADIUS = 24
BG = (255, 255, 255)
FG = (29, 29, 31)          # 主文字
MUTED = (138, 143, 152)    # 次要文字
HAIR = (240, 241, 243)     # 分隔线
BORDER = (229, 231, 235)   # 卡片边框
ACCENT = (0, 113, 227)     # 强调色 #0071E3


def font(size, bold=False):
    path = CJK_BOLD if bold else CJK_REG
    for idx in (2, 1, 0):          # 2=SC，缺了退回其它字面
        try:
            return ImageFont.truetype(path, size, index=idx)
        except Exception:
            continue
    return ImageFont.load_default()


def emoji_font():
    if not os.path.exists(EMOJI):
        return None
    try:
        return ImageFont.truetype(EMOJI, 109)   # CBDT 位图字体只有 109 这一档
    except Exception:
        return None


def emoji_image(text, height):
    """把一串 emoji 渲成彩色位图，返回高度为 height 的 RGBA 图（可能为 None）

    🔴 2026-12-02 用户截图报「这等级两个星星怎么被遮挡了」（78 级 = 👑🌙🌙🌙⭐⭐）
      根因：NotoColorEmoji 的**字符步进约 128px**，而我原来按每字符 120px 算画布宽度
      ⇒ 6 个图标时画布 720px，最后一个星星被**右边裁掉一半**（看起来像个"1"）。
      修法：宽度按每字符 150px + 60 余量；并检查 bbox 是否顶到右边界（顶到=被裁）。
    """
    f = emoji_font()
    if not f:
        return None
    try:
        w = max(len(text) * 150 + 60, 220)
        tmp = Image.new('RGBA', (w, 140), (0, 0, 0, 0))
        d = ImageDraw.Draw(tmp)
        d.text((6, 6), text, font=f, embedded_color=True)
        bbox = tmp.getbbox()
        if not bbox:
            return None
        if bbox[2] >= w - 2:                      # 顶到右边界 ⇒ 可能被裁
            print(f'[qqcard] ⚠ emoji 画布偏窄（{text!r} bbox={bbox} w={w}），已按最宽重绘')
            w2 = w + len(text) * 40 + 80
            tmp = Image.new('RGBA', (w2, 140), (0, 0, 0, 0))
            d = ImageDraw.Draw(tmp)
            d.text((6, 6), text, font=f, embedded_color=True)
            bbox = tmp.getbbox() or (0, 0, w2, 140)
        tmp = tmp.crop(bbox)
        ratio = height / tmp.height
        return tmp.resize((max(1, int(tmp.width * ratio)), height), Image.LANCZOS)
    except Exception:
        return None


def text_w(draw, s, f):
    return draw.textlength(s, font=f)


def load_avatar(path):
    if not path or not os.path.exists(path):
        return None
    try:
        im = Image.open(path).convert('RGB')
        return ImageOps.fit(im, (92, 92), Image.LANCZOS)
    except Exception:
        return None


def wrap(draw, s, f, maxw):
    """按宽度折行（中文按字符折，英文按词尽量不拆）"""
    out, cur = [], ''
    for ch in str(s):
        if text_w(draw, cur + ch, f) <= maxw:
            cur += ch
        else:
            out.append(cur)
            cur = ch
    if cur:
        out.append(cur)
    return out or ['']


def fmt_age_span(s):
    s = (s or '').strip()
    if not s:
        return ''
    i = s.find('天')
    return s[:i + 1].strip() if i >= 0 else s[:12]


def fmt_reg(s):
    s = (s or '').strip()
    return s[:-3] if len(s) > 5 and s[-3] == ':' else s


BIZ_SHORT = [('超级QQ', '超级'), ('QQ', '')]


def short_biz(name):
    for a, b in BIZ_SHORT:
        if name.startswith(a):
            return b + name[len(a):]
    return name


def fmt_business(items):
    out = []
    for it in (items or []):
        nm = str(it.get('name') or '')
        if not nm or '未知' in nm:
            continue
        nm = short_biz(nm)
        lv = int(it.get('level') or 0)
        out.append(f'{nm}{lv}' if lv > 0 else nm)
        if len(out) >= 6:
            break
    return '、'.join(out)


def level_icons(level):
    n = max(0, int(level or 0))
    if not n:
        return ''
    return ('👑' * (n // 64)) + ('☀️' * ((n % 64) // 16)) + \
           ('🌙' * ((n % 16) // 4)) + ('⭐' * (n % 4))


def render(data, avatar_path=None, out_path='/tmp/qqcard.png'):
    uin = str(data.get('uin') or '')
    name = str(data.get('name') or '')
    lv = int(data.get('level') or 0)

    rows = []
    if lv > 0:
        rows.append(('QQ 等级', f'{lv} 级', None))
        rows.append(('等级图标', '', level_icons(lv)))
    if data.get('register'):
        rows.append(('注册时间', fmt_reg(data['register']), None))
    if data.get('registerTimerString'):
        rows.append(('账号年龄', fmt_age_span(data['registerTimerString']), None))
    if data.get('status'):
        rows.append(('状态', str(data['status']), None))
    sex = {'male': '男', 'female': '女'}.get(str(data.get('sex') or '').lower(), '')
    age = '' if str(data.get('age')) in ('未知', 'None', '0') else str(data.get('age') or '')
    sa = ' · '.join([x for x in (sex, age) if x])
    if sa:
        rows.append(('性别/年龄', sa, None))
    biz = fmt_business(data.get('business'))
    if biz:
        rows.append(('会员', biz, None))
    sign = ' '.join(str(data.get('sign') or '').split())
    if sign:
        rows.append(('签名', sign[:40], None))

    # ---- 先量出高度（两遍布局：先算再画）----
    probe = ImageDraw.Draw(Image.new('RGB', (10, 10)))
    f_lab = font(18)
    f_val = font(20)
    f_name = font(28, bold=True)
    f_num = font(17)
    f_foot = font(14)
    LABEL_W = 104
    VALUE_W = W - PAD * 2 - LABEL_W
    ROW_H = 40
    laid = []
    for label, value, icons in rows:
        if icons:
            laid.append((label, None, icons, ROW_H))
            continue
        lines = wrap(probe, value, f_val, VALUE_W)
        laid.append((label, lines, None, max(ROW_H, 30 * len(lines) + 10)))
    body_h = sum(x[3] for x in laid)
    head_h = 128
    H = PAD + head_h + 12 + body_h + 44 + PAD

    img = Image.new('RGB', (W, H), BG)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([(0, 0), (W - 1, H - 1)], radius=RADIUS, outline=BORDER, width=1)

    # 头像（圆）
    y = PAD
    av = load_avatar(avatar_path)
    if av:
        mask = Image.new('L', av.size, 0)
        ImageDraw.Draw(mask).ellipse((0, 0, av.size[0], av.size[1]), fill=255)
        img.paste(av, (PAD, y), mask)
    else:
        d.ellipse([(PAD, y), (PAD + 92, y + 92)], fill=(243, 244, 246))
    tx = PAD + 92 + 24
    d.text((tx, y + 6), name or uin, font=f_name, fill=FG)
    d.text((tx, y + 50), uin, font=f_num, fill=MUTED)
    # 右上角标记
    tag = font(15)
    tw = text_w(d, 'QQ 资料', tag)
    d.rounded_rectangle([(W - PAD - tw - 24, y + 8), (W - PAD, y + 40)], radius=16,
                        outline=BORDER, width=1)
    d.text((W - PAD - tw - 12, y + 14), 'QQ 资料', font=tag, fill=MUTED)

    # 分隔线
    y = PAD + head_h
    d.line([(PAD, y), (W - PAD, y)], fill=HAIR, width=1)
    y += 12

    # 键值行
    for label, lines, icons, h in laid:
        d.text((PAD, y + 8), label, font=f_lab, fill=MUTED)
        if icons:
            e = emoji_image(icons, 26)
            if e:
                img.paste(e, (PAD + LABEL_W, y + 6), e)
            else:
                d.text((PAD + LABEL_W, y + 8), icons, font=f_val, fill=FG)
        else:
            for i, ln in enumerate(lines):
                d.text((PAD + LABEL_W, y + 6 + i * 30), ln, font=f_val, fill=FG)
        y += h

    # 底部时间
    foot = '数据来自第三方接口 · 仅供参考'
    d.text((PAD, H - PAD - 14), foot, font=f_foot, fill=(192, 196, 204))

    img.save(out_path, 'PNG', optimize=True)
    return out_path, (W, H)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--json', required=True, help='data 字段的 JSON（字符串或文件路径）')
    ap.add_argument('--avatar', default=None)
    ap.add_argument('--out', default='/tmp/qqcard.png')
    a = ap.parse_args()
    raw = a.json
    if os.path.exists(raw):
        with open(raw, encoding='utf-8') as fp:
            data = json.load(fp)
    else:
        data = json.loads(raw)
    data = data.get('data', data)
    path, size = render(data, a.avatar, a.out)
    print(json.dumps({'ok': True, 'path': path, 'w': size[0], 'h': size[1]}))


if __name__ == '__main__':
    try:
        main()
    except Exception as e:
        print(json.dumps({'ok': False, 'error': f'{type(e).__name__}: {e}'}))
        sys.exit(1)
