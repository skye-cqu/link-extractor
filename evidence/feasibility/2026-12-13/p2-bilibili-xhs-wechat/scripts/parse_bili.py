"""Parse saved bilibili evidence files. Reads only as text/JSON. Run with -I, path as arg."""
import argparse, json, re, sys

def read_body(path):
    with open(path, 'r', encoding='utf-8', errors='replace') as f:
        t = f.read()
    m = t.split('=== BODY ===\n', 1)
    return m[1] if len(m) == 2 else ''

def trunc(s, n=80):
    s = (s or '').replace('\n', ' ')
    return s[:n]

def mode_popular(t):
    d = json.loads(t)
    print('code=%s message=%s' % (d.get('code'), d.get('message')))
    items = (d.get('data') or {}).get('list') or []
    for it in items[:8]:
        print('bvid=%s | %s | up=%s | dur=%s' % (it.get('bvid'), trunc(it.get('title'), 60), it.get('owner', {}).get('name'), it.get('duration')))

def mode_view(t):
    d = json.loads(t)
    print('code=%s message=%s' % (d.get('code'), d.get('message')))
    data = d.get('data') or {}
    print('title=%s' % trunc(data.get('title')))
    print('desc=%s' % trunc(data.get('desc')))
    print('duration=%s cid=%s pic=%s' % (data.get('duration'), data.get('cid'), trunc(data.get('pic'))))
    print('owner=%s videos=%s' % (data.get('owner', {}).get('name'), data.get('videos')))
    print('share_url=%s' % trunc(data.get('short_link_v2') or data.get('short_link')))

def mode_tags(t):
    d = json.loads(t)
    print('code=%s message=%s' % (d.get('code'), d.get('message')))
    tags = [x.get('tag_name') for x in (d.get('data') or [])]
    print('tags=%s' % ','.join(str(x) for x in tags[:15]))

def mode_playurl(t):
    d = json.loads(t)
    print('code=%s message=%s' % (d.get('code'), d.get('message')))
    data = d.get('data') or {}
    print('quality=%s format=%s accept_qn=%s' % (data.get('quality'), data.get('format'), data.get('accept_quality')))
    dash = data.get('dash') or {}
    vids = dash.get('video') or []
    auds = dash.get('audio') or []
    for v in vids:
        print('dash_video id=%s bandwidth=%s baseUrl=%s' % (v.get('id'), v.get('bandwidth'), trunc((v.get('baseUrl') or v.get('base_url') or ''), 100)))
    for au in auds:
        print('dash_audio id=%s bandwidth=%s baseUrl=%s' % (au.get('id'), au.get('bandwidth'), trunc((au.get('baseUrl') or au.get('base_url') or ''), 100)))
    for du in (data.get('durl') or []):
        print('durl size=%s url=%s' % (du.get('size'), trunc(du.get('url'), 100)))

def mode_page(t):
    m = re.search(r'window\.__playinfo__\s*=\s*(\{.*?\})\s*</script>', t, re.S)
    print('has_playinfo=%s' % bool(m))
    if not m:
        print('has__INITIAL_STATE_like__=%s' % ('window.__INITIAL_STATE__' in t))
        tm = re.search(r'<title[^>]*>(.*?)</title>', t, re.S)
        print('html_title=%s' % trunc(tm.group(1).strip(), 100) if tm else '')
        print('risk_control_keywords=%s' % (bool(re.search(r'验证|安全中心|412|滑块', t[:5000]))))
        return
    try:
        pi = json.loads(m.group(1))
    except Exception as e:
        print('playinfo_json_error=%s' % e)
        return
    dash = ((pi.get('data') or {}).get('dash')) or (pi.get('dash') or {})
    vids = dash.get('video') or []
    auds = dash.get('audio') or []
    print('dash_video_count=%s dash_audio_count=%s' % (len(vids), len(auds)))
    for v in vids[:3]:
        print('video id=%s baseUrl=%s' % (v.get('id'), trunc((v.get('baseUrl') or v.get('base_url') or ''), 100)))
    for au in auds[:2]:
        print('audio id=%s baseUrl=%s' % (au.get('id'), trunc((au.get('baseUrl') or au.get('base_url') or ''), 100)))
    bm = re.search(r'<title[^>]*>(.*?)</title>', t, re.S)
    print('html_title=%s' % trunc(bm.group(1).strip(), 100) if bm else '')

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('path')
    ap.add_argument('--mode', required=True, choices=['popular', 'view', 'tags', 'playurl', 'page'])
    a = ap.parse_args()
    t = read_body(a.path)
    if not t:
        print('NO_BODY')
        return 1
    globals()['mode_%s' % a.mode](t)
    return 0

if __name__ == '__main__':
    sys.exit(main())
