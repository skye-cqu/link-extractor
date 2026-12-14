"""Parse saved xiaohongshu note page HTML. Reads only as text/JSON. Run with -I, path as arg."""
import argparse, json, re, sys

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
    ap.add_argument('--save-state', default=None, help='also write parsed note object JSON to this path')
    a = ap.parse_args()
    t = read_body(a.path)

    if '环境异常' in t[:3000] or '安全验证' in t[:3000] or '登录' in t[:800] and 'INITIAL_STATE' not in t:
        print('WARNING: possible login-wall/verification page (check title below)')
    tm = re.search(r'<title[^>]*>(.*?)</title>', t, re.S)
    print('html_title=%s' % (trunc(tm.group(1).strip(), 100) if tm else '(none)'))

    if 'window.__INITIAL_STATE__' not in t:
        print('NO_INITIAL_STATE')
        return 1
    seg = t.split('window.__INITIAL_STATE__=', 1)[1]
    seg = seg.split('</script>', 1)[0]
    seg = seg.replace('undefined', 'null')
    try:
        st = json.loads(seg)
    except Exception as e:
        print('state_json_error=%s' % e)
        return 1
    note_map = {}
    for k in ('note', 'noteDetailMap'):
        pass
    root = st.get('note') or {}
    ndm = root.get('noteDetailMap') or {}
    if not ndm:
        print('NO_noteDetailMap keys=%s' % list(st.keys())[:15])
        return 1
    for nid, wrap in ndm.items():
        note = (wrap or {}).get('note') or {}
        print('--- noteId=%s type=%s' % (nid, note.get('type')))
        print('title=%s' % trunc(note.get('title')))
        print('desc=%s' % trunc(note.get('desc'), 120))
        tags = [x.get('name') for x in (note.get('tagList') or [])]
        print('tags=%s' % ','.join(str(x) for x in tags[:12]))
        il = note.get('imageList') or []
        print('image_count=%s' % len(il))
        for im in il[:6]:
            print('  img url=%s w=%s h=%s livePhoto=%s' % (trunc(im.get('urlDefault') or im.get('url'), 100), im.get('width'), im.get('height'), im.get('livePhoto')))
        video = note.get('video') or {}
        consumer = (video.get('consumer') or {})
        stream = (consumer.get('media') or {}).get('stream') or {}
        for quality, arr in stream.items():
            for s in (arr or [])[:1]:
                print('  video_stream q=%s masterUrl=%s vfmt=%s' % (quality, trunc(s.get('masterUrl'), 110), s.get('videoFormat')))
        # cover
        cover = note.get('cover') or {}
        print('cover=%s' % trunc(cover.get('urlDefault') or cover.get('url'), 100))
        print('time=%s ip_location=%s' % (trunc(note.get('time'), 30), note.get('ipLocation')))
        if a.save_state:
            with open(a.save_state, 'w', encoding='utf-8') as f:
                json.dump(note, f, ensure_ascii=False, indent=1)
            print('state_saved=%s' % a.save_state)
    return 0

if __name__ == '__main__':
    sys.exit(main())
