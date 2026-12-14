#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Parse saved raw evidence files (offline, no network) and print a per-link summary."""
import sys, os, json, re, base64

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
BASE = sys.argv[1]

def load(name, platform):
    p = os.path.join(BASE, platform, name)
    return open(p, encoding="utf-8", errors="replace").read() if os.path.exists(p) else ""

def body(t):
    return t.split("\n\n", 1)[1] if "\n\n" in t else t

def hdr(t, key):
    for line in t.split("\n"):
        if line.lower().startswith(key.lower() + ":"):
            return line.split(":", 1)[1].strip()
    return ""

def clip(s, n=80):
    s = s or ""
    return s[:n].replace("\n", " ")

print("=" * 30, "NETEASE", "=" * 30)
for tag, sid, short in (("link1", "480262973", "bm8gPfsA"), ("link2", "751242", "bmFfmuzW")):
    d = body(load(f"{tag}_song_detail.txt", "netease"))
    try:
        j = json.loads(d)
        s = j["songs"][0]
        print(f"[{tag}] code={j.get('code')} title={s.get('name')} | artists={','.join(a['name'] for a in s.get('artists', []))} | album={s.get('album', {}).get('name')}")
        print(f"  fee={s.get('fee')} (0=free,1=vip,8=non-vip-playable) | duration={s.get('duration')}ms | cover={s.get('album', {}).get('picUrl', '')[:90]}")
    except Exception as e:
        print(f"[{tag}] detail parse fail: {e} | head: {clip(d, 200)}")
    l = body(load(f"{tag}_lyric.txt", "netease"))
    try:
        lj = json.loads(l)
        lrc = lj.get("lrc", {}).get("lyric", "")
        print(f"  lyric: code={lj.get('code')} lrc_len={len(lrc)} head={clip(lrc, 80)}")
    except Exception as e:
        print(f"  lyric parse fail: {e} | head: {clip(l, 150)}")
    o = load(f"{tag}_outer_url_range.txt", "netease")
    print(f"  outer/url: {hdr(o, 'HTTP')} | content-range={hdr(o, 'Content-Range')} | content-type={hdr(o, 'Content-Type')}")

print("=" * 30, "QISHUI", "=" * 30)
for tag, fname in (("link1", "link1_short_iQfNnBfJ.txt"), ("link2", "link2_short_imQw1YUw.txt")):
    t = load(fname, "qishui")
    seg = t[t.find("_ROUTER_DATA") + len("_ROUTER_DATA = "):]
    try:
        d = json.JSONDecoder().raw_decode(seg)[0]
        a = d["loaderData"]["track_page"]["audioWithLyricsOption"]
        print(f"[{tag}] trackName={a.get('trackName')} | artistName={a.get('artistName')} | album={a.get('trackInfo', {}).get('album', {}).get('name')}")
        print(f"  duration={a.get('trackInfo', {}).get('duration')}ms | hasCopyright={a.get('hasCopyright')} | playable_range={a.get('trackInfo', {}).get('playable_range')} | group_playable_level={a.get('group_playable_level')}")
        print(f"  coverURL={a.get('coverURL', '')[:90]}")
        ly = a.get("lyrics") or {}
        sent = ly.get("sentences") or []
        texts = "".join(s.get("text", "") for s in sent)
        print(f"  lyrics: type={ly.get('lyricType')} sentences={len(sent)} chars={len(texts)} head={clip(texts)}")
        print(f"  media url host={a.get('url', '')[:60]}")
    except Exception as e:
        print(f"[{tag}] parse fail: {e}")
    r = load(f"{tag}_range_sharepage_audio.txt", "qishui")
    print(f"  range: {hdr(r, 'HTTP')} | content-range={hdr(r, 'Content-Range')} | content-type={hdr(r, 'Content-Type')}")
    # seo_track extra fields
    seo = body(load("link1_seo_track.txt" if tag == "link1" else "link2_seo_track.txt", "qishui"))
    try:
        sj = json.loads(seo)
        tr = sj.get("seo_track", {}).get("track", {})
        print(f"  seo_track: is_vip={tr.get('is_vip')} label={json.dumps(tr.get('label_info', {}), ensure_ascii=False)[:120]}")
        lc = sj.get("seo_track", {}).get("lyric", {}).get("content", "")
        print(f"  seo lyric content len={len(lc)} head={clip(lc)}")
    except Exception:
        pass

print("=" * 30, "XIAOYUZHOU", "=" * 30)
for tag, eid, fname in (("ep1", "6888a0148e06fe8de74811af", "ep1_page_6888a014.txt"),
                        ("ep2", "672b81326c53cd405a74f3b0", "ep2_page_672b8132.txt")):
    t = load(fname, "xiaoyuzhou")
    m = re.search(r'<script id="NEXT_DATA" type="application/json"[^>]*>(.*?)</script>', body(t), re.S)
    if not m:
        m = re.search(r'__NEXT_DATA__[^>]*>(.*?)</script>', body(t), re.S)
    print(f"[{tag}] NEXT_DATA found: {bool(m)}")
    og_t = re.search(r'property="og:title" content="([^"]*)"', body(t))
    og_a = re.search(r'property="og:audio" content="([^"]*)"', body(t))
    og_i = re.search(r'property="og:image" content="([^"]*)"', body(t))
    og_d = re.search(r'property="og:description" content="([^"]*)"', body(t))
    print(f"  og:title={clip(og_t.group(1)) if og_t else None}")
    print(f"  og:audio={og_a.group(1)[:90] if og_a else None}")
    print(f"  og:image={og_i.group(1)[:80] if og_i else None}")
    print(f"  og:description={clip(og_d.group(1)) if og_d else None}")
    if m:
        try:
            j = json.loads(m.group(1))
            ep = j["props"]["pageProps"]["episode"]
            print(f"  episode.title={ep.get('title')}")
            print(f"  podcast={ep.get('podcast', {}).get('title')} | duration={ep.get('duration')}s | pubDate={ep.get('pubDate')}")
            sn = ep.get("shownotes") or ""
            print(f"  shownotes len={len(sn)} head={clip(re.sub('<[^>]+>', ' ', sn))}")
            print(f"  enclosure={ep.get('enclosure', {}).get('url', '')[:90]}")
            print(f"  chapters={len(ep.get('chapters') or [])} | has_transcript_key={'transcript' in json.dumps(list(ep.keys()))}")
            print(f"  keys={list(ep.keys())[:30]}")
        except Exception as e:
            print(f"  NEXT_DATA parse fail: {e}")
    r = load(f"{tag}_range_audio.txt", "xiaoyuzhou")
    print(f"  range: {hdr(r, 'HTTP')} | content-range={hdr(r, 'Content-Range')} | content-type={hdr(r, 'Content-Type')}")

print("=" * 30, "XIMALAYA", "=" * 30)
for tag, tid in (("tr1", "47740352"), ("tr2", "211393643")):
    t = body(load(f"{tag}_tracks_json_{tid}.txt", "ximalaya"))
    try:
        j = json.loads(t)
        print(f"[{tag}] title={j.get('title')} | is_paid={j.get('is_paid')} | category={j.get('category_name')} | duration={j.get('duration')}s | nickname={j.get('nickname')}")
        print(f"  intro={clip(j.get('intro'))}")
        print(f"  cover={j.get('cover_url', '')[:90]}")
        print(f"  play_path_64={j.get('play_path_64', '')[:90]}")
        print(f"  play_path_32={bool(j.get('play_path_32'))} | play_path_AACR_64={bool(j.get('play_path_AACR_64'))}")
    except Exception as e:
        print(f"[{tag}] parse fail: {e} head={clip(t, 200)}")
    r = load(f"{tag}_range_audio.txt", "ximalaya")
    print(f"  range: {hdr(r, 'HTTP')} | content-range={hdr(r, 'Content-Range')} | content-type={hdr(r, 'Content-Type')}")
