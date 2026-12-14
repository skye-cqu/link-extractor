# -*- coding: utf-8 -*-
"""Direct-download check: one GET with Range: bytes=0-1 on a media URL.
Usage: python -I media_probe.py <parsed.json> <selector> [referer] [mobile]
Selectors: play | image0 | imageN | music | mv0 | atlas0"""
import sys, json, time, urllib.request, urllib.error

UA_PC = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
         "(KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36")
UA_MOBILE = ("Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 "
             "(KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1")

def main():
    path, sel = sys.argv[1], sys.argv[2]
    referer = sys.argv[3] if len(sys.argv) > 3 and sys.argv[3] != "-" else None
    ua = UA_MOBILE if (len(sys.argv) > 4 and sys.argv[4] == "mobile") else UA_PC
    j = json.load(open(path, encoding="utf-8"))
    url = None
    if sel == "play":
        url = j.get("play_url")
    elif sel.startswith("image"):
        idx = int(sel[5:]) if len(sel) > 5 else 0
        imgs = j.get("images") or []
        url = imgs[idx] if idx < len(imgs) else None
    elif sel == "music":
        url = j.get("music")
    elif sel == "mv0":
        mv = j.get("mainMvUrls") or []
        url = mv[0] if mv else None
    elif sel == "atlas0":
        imgs = j.get("images") or []
        url = imgs[0] if imgs else None
    if not url:
        print(json.dumps({"selector": sel, "ok": False, "error": "no url (missing field or media absent)"})); return
    headers = {"User-Agent": ua, "Range": "bytes=0-1", "Accept": "*/*"}
    if referer:
        headers["Referer"] = referer
    t0 = time.time()
    try:
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req, timeout=25) as resp:
            body = resp.read(16)
            print(json.dumps({"selector": sel, "status": resp.status, "ok": True,
                              "content_type": resp.headers.get("Content-Type"),
                              "content_range_total": resp.headers.get("Content-Range"),
                              "accept_ranges": resp.headers.get("Accept-Ranges"),
                              "ms": int((time.time() - t0) * 1000),
                              "url_head": url[:90], "ua_head": ua[:24], "referer": referer,
                              "first_bytes_hex": body[:8].hex()}, ensure_ascii=False))
    except urllib.error.HTTPError as e:
        print(json.dumps({"selector": sel, "status": e.code, "ok": False,
                          "server_msg": e.read()[:120].decode("utf-8", "replace"),
                          "url_head": url[:90], "ua_head": ua[:24], "referer": referer,
                          "ms": int((time.time() - t0) * 1000)}, ensure_ascii=False))
    except Exception as e:
        print(json.dumps({"selector": sel, "ok": False, "error": f"{type(e).__name__}: {e}",
                          "url_head": url[:90]}, ensure_ascii=False))

if __name__ == "__main__":
    main()
