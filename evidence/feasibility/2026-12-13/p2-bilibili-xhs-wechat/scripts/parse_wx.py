"""Parse saved WeChat article HTML. Reads only as text. Run with -I, path as arg."""
import argparse, re, sys

def read_body(path):
    with open(path, 'r', encoding='utf-8', errors='replace') as f:
        t = f.read()
    m = t.split('=== BODY ===\n', 1)
    return m[1] if len(m) == 2 else ''

def trunc(s, n=80):
    s = (s or '').replace('\n', ' ')
    return s[:n]

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('path')
    a = ap.parse_args()
    t = read_body(a.path)

    tm = re.search(r'<title[^>]*>(.*?)</title>', t, re.S)
    print('html_title=%s' % (trunc(tm.group(1).strip(), 120) if tm else '(none)'))
    if re.search(r'环境异常|操作频繁|系统检测|安全验证|verify', t[:6000]):
        print('WARNING: verification/anomaly keywords in first 6000 bytes')

    og = re.search(r'<meta\s+property="og:title"\s+content="([^"]*)"', t)
    print('og:title=%s' % trunc(og.group(1)) if og else 'og:title=(none)')
    od = re.search(r'<meta\s+property="og:description"\s+content="([^"]*)"', t)
    print('og:description=%s' % trunc(od.group(1)) if od else 'og:description=(none)')
    oi = re.search(r'<meta\s+property="og:image"\s+content="([^"]*)"', t)
    print('og:image=%s' % trunc(oi.group(1), 110) if oi else 'og:image=(none)')
    nick = re.search(r'var\s+nickname\s*=\s*["\']([^"\']*)["\']', t)
    print('account=%s' % trunc(nick.group(1)) if nick else 'account=(none)')
    pt = re.search(r'<em[^>]*id="publish_time"[^>]*>(.*?)</em>', t, re.S)
    print('publish_time=%s' % trunc(pt.group(1).strip(), 40) if pt else 'publish_time=(none)')

    # main content text
    m = re.search(r'<div[^>]*id="js_content"[^>]*>(.*?)</div>\s*<script', t, re.S)
    if not m:
        m = re.search(r'<div[^>]*id="js_content"[^>]*>(.*)', t, re.S)
    if m:
        seg = m.group(1)
        seg = re.sub(r'<style.*?</style>', '', seg, flags=re.S)
        seg = re.sub(r'<[^>]+>', '\n', seg)
        seg = re.sub(r'&nbsp;', ' ', seg)
        seg = re.sub(r'&amp;', '&', seg)
        seg = re.sub(r'[ \t\r]+', ' ', seg)
        seg = re.sub(r'\n\s*\n+', '\n', seg).strip()
        print('content_chars=%d' % len(seg))
        print('content_head=%s' % trunc(seg, 150))
    else:
        print('js_content=NOT_FOUND')

    imgs = re.findall(r'data-src="(https://m(mbiz|mecoa)\.qpic\.cn/[^"]+)"', t)
    imgs = ['https://mm%s.qpic.cn%s' % (suf, rest) for suf, rest in []]  # placeholder
    raw = re.findall(r'data-src="(https://m(?:mbiz|mecoa)\.qpic\.cn/[^"]+)"', t)
    uniq = []
    for u in raw:
        u2 = u.replace('&amp;', '&')
        if u2 not in uniq:
            uniq.append(u2)
    print('image_count=%d' % len(uniq))
    for u in uniq[:4]:
        print('  img=%s' % trunc(u, 110))

    voices = re.findall(r'<mpvoice[^>]*>', t)
    print('mpvoice_tags=%d' % len(voices))
    for v in voices[:3]:
        fid = re.search(r'voice_encode_fileid="([^"]*)"', v)
        print('  voice_fileid=%s' % trunc(fid.group(1), 60) if fid else '  voice(no fileid)=%s' % trunc(v, 100))
    vids = re.findall(r'<mp-(?:video|commonvideo)[^>]*src="([^"]+)"', t)
    print('mpvideo_src_count=%d' % len(vids))
    for v in vids[:3]:
        print('  video=%s' % trunc(v, 110))
    tvids = re.findall(r'vid\s*[:=]\s*["\']([a-z0-9]{8,20})["\']', t, re.I)
    if tvids:
        print('txp_vids=%s' % ','.join(sorted(set(tvids))[:5]))
    return 0

if __name__ == '__main__':
    sys.exit(main())
