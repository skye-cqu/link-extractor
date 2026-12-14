"""Fetch one WeChat article, extract js_content text, images, voices; save derived evidence.
Python stdlib only. Parses network body as text only. Run with -I.
"""
import argparse, datetime, gzip, io, re, ssl, sys, time, urllib.request, urllib.error

UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--url', required=True)
    ap.add_argument('--out', required=True, help='derived evidence file (extracted content)')
    a = ap.parse_args()
    req = urllib.request.Request(a.url, headers={'User-Agent': UA, 'Accept-Encoding': 'gzip'})
    t0 = time.time()
    try:
        resp = urllib.request.urlopen(req, timeout=20, context=ssl.create_default_context())
    except urllib.error.HTTPError as e:
        resp = e
    body = resp.read()
    enc = (resp.headers.get('Content-Encoding') or '').lower()
    if 'gzip' in enc:
        try:
            body = gzip.GzipFile(fileobj=io.BytesIO(body)).read()
        except Exception:
            pass
    t = body.decode('utf-8', errors='replace')
    elapsed = time.time() - t0
    status = getattr(resp, 'status', None) or resp.code

    og = re.search(r'<meta\s+property="og:title"\s+content="([^"]*)"', t)
    nick = re.search(r'var\s+nickname\s*=\s*["\']([^"\']*)["\']', t)
    pt = re.search(r'<em[^>]*id="publish_time"[^>]*>(.*?)</em>', t, re.S)
    m = re.search(r'<div[^>]*id="js_content"[^>]*>(.*?)(?:<script|</div>\s*</div>\s*<div class="rich_media_tool)', t, re.S)
    lines = []
    lines.append('=== DERIVED EVIDENCE (extracted from live fetch) ===')
    lines.append('src_url: %s' % a.url)
    lines.append('final_url: %s' % getattr(resp, 'url', ''))
    lines.append('fetched_at: %s  status: %s  elapsed_s: %.2f  body_bytes: %d' % (datetime.datetime.now().isoformat(), status, elapsed, len(body)))
    lines.append('og_title: %s' % (og.group(1) if og else '(none)'))
    lines.append('account: %s' % (nick.group(1) if nick else '(none)'))
    lines.append('publish_time: %s' % (pt.group(1).strip() if pt else '(none)'))
    if m:
        seg = m.group(1)
        seg = re.sub(r'<[^>]+>', '\n', seg)
        seg = seg.replace('&nbsp;', ' ').replace('&amp;', '&').replace('&lt;', '<').replace('&gt;', '>').replace('&quot;', '"')
        seg = re.sub(r'[ \t\r]+', ' ', seg)
        seg = re.sub(r'\n\s*\n+', '\n', seg).strip()
        lines.append('content_chars: %d' % len(seg))
        lines.append('content_first_200: %s' % seg[:200])
        lines.append('=== content text (full) ===')
        lines.append(seg)
    else:
        lines.append('js_content: NOT_FOUND')
    raw = re.findall(r'data-src="(https://m(?:mbiz|mecoa)\.qpic\.cn/[^"]+)"', t)
    uniq = []
    for u in raw:
        u2 = u.replace('&amp;', '&')
        if u2 not in uniq:
            uniq.append(u2)
    lines.append('=== images (data-src, %d found) ===' % len(uniq))
    for u in uniq[:10]:
        lines.append('IMG %s' % u)
    voices = re.findall(r'<mpvoice[^>]*>', t)
    lines.append('=== mpvoice tags: %d ===' % len(voices))
    for v in voices[:5]:
        lines.append('VOICE %s' % v[:200])
    vids = re.findall(r'<mp-(?:video|commonvideo)[^>]*>', t)
    lines.append('=== mpvideo tags: %d ===' % len(vids))
    for v in vids[:5]:
        lines.append('VIDEO %s' % v[:200])
    with open(a.out, 'w', encoding='utf-8', newline='') as f:
        f.write('\n'.join(lines))
    nchars = 0
    for ln in lines:
        if ln.startswith('content_chars: '):
            nchars = ln.split(': ', 1)[1]
    print('status=' + str(status), 'elapsed=' + format(elapsed, '.2f'), 'body=' + str(len(body)),
          'content_found=' + str(bool(m)), 'content_chars=' + str(nchars),
          'images=' + str(len(uniq)), 'voices=' + str(len(voices)), 'videos=' + str(len(vids)), 'out=' + a.out)

if __name__ == '__main__':
    main()
