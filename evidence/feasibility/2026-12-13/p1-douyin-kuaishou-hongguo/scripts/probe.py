# -*- coding: utf-8 -*-
"""Feasibility probe: douyin / kuaishou / hongguo share-link parsing, anonymous, no signatures.

Python stdlib only. Raw responses saved under raw/<platform>/ as text (headers + body head).
Usage: python -I probe.py <platform> <command> ...
Commands are per-platform; see main(). Request budgeting is controlled by the caller (notes).
"""
import sys, os, re, json, time, urllib.request, urllib.response, urllib.parse, urllib.error, html

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(BASE, "raw")

UA_MOBILE = ("Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 "
             "(KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1")
UA_ANDROID = ("Mozilla/5.0 (Linux; Android 13; M2102K1AC Build/TP1A.220624.014; wv) "
              "AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/116.0.0.0 Mobile Safari/537.36")
UA_PC = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
         "(KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36")

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

OPENER = urllib.request.build_opener(NoRedirect)

def fetch(url, *, ua=UA_MOBILE, headers=None, method="GET", timeout=20, max_redirects=0,
          cookie_jar=None, save_as=None, referer=None, note=""):
    """One HTTP request, redirects never auto-followed. Saves response to raw file, returns dict."""
    headers = dict(headers or {})
    headers.setdefault("User-Agent", ua)
    headers.setdefault("Accept-Language", "zh-CN,zh;q=0.9")
    headers.setdefault("Accept", "*/*")
    if referer:
        headers["Referer"] = referer
    if cookie_jar:
        headers["Cookie"] = "; ".join(f"{k}={v}" for k, v in sorted(cookie_jar.items()))
    r = urllib.request.Request(url, headers=headers, method=method)
    t0 = time.time()
    try:
        resp = OPENER.open(r, timeout=timeout)
        status = resp.status
        rh = dict(resp.headers)
        body = resp.read()
    except urllib.error.HTTPError as e:
        status = e.code
        rh = dict(e.headers or {})
        body = e.read()
    except Exception as e:
        return {"error": f"{type(e).__name__}: {e}", "ms": int((time.time()-t0)*1000), "url": url}
    ms = int((time.time() - t0) * 1000)
    # cookie collection
    setcookies = rh.get("Set-Cookie")
    if cookie_jar is not None and setcookies:
        for part in setcookies.split(","):
            kv = part.split(";")[0].strip()
            if "=" in kv:
                k, v = kv.split("=", 1)
                if k not in ("Path", "Domain", "Expires", "Max-Age", "SameSite"):
                    cookie_jar[k.strip()] = v.strip()
    rec = {"status": status, "headers": {k.lower(): v for k, v in rh.items()},
           "ms": ms, "url": url, "method": method, "note": note}
    # save raw
    path = None
    if save_as:
        path = os.path.join(RAW, save_as)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "wb") as f:
            f.write(f"# REQUEST {method} {url}\n# UA: {ua}\n# Referer: {referer}\n# NOTE: {note}\n"
                    f"# STATUS: {status}\n# RESPONSE HEADERS:\n".encode("utf-8"))
            for k, v in rh.items():
                f.write(f"# {k}: {v}\n".encode("utf-8"))
            f.write(b"# BODY (first 300KB):\n")
            f.write(body[:300 * 1024])
        rec["saved"] = path
        rec["body_len"] = len(body)
    rec["_body"] = body
    return rec

def txt(b):
    for enc in ("utf-8", "gbk"):
        try:
            return b.decode(enc)
        except UnicodeDecodeError:
            continue
    return b.decode("utf-8", "replace")

# ---------------- douyin ----------------

def douyin_parse(short_url, save_prefix):
    """v.douyin.com -> 302 id -> share page _ROUTER_DATA. Returns summary dict."""
    out = {"short_url": short_url, "requests": []}
    jar = {}
    # 1. short link, no redirect follow
    r1 = fetch(short_url, ua=UA_ANDROID, max_redirects=0, cookie_jar=jar,
               save_as=f"douyin/{save_prefix}_01_shortlink.txt", note="short link, redirects disabled")
    out["requests"].append("shortlink")
    if "error" in r1:
        out["error"] = r1["error"]; return out
    loc = r1["headers"].get("location", "")
    out["redirect"] = loc
    m = re.search(r"/share/(?:video|note|slides)/(\d+)", loc) or re.search(r"modal_id=(\d+)", loc) \
        or re.search(r"/(\d{15,25})", loc)
    if not m:
        out["error"] = "no id in redirect: " + loc[:120]; return out
    aweme_id = m.group(1)
    out["aweme_id"] = aweme_id
    is_note = "/note/" in loc or "/slides" in loc
    out["is_note"] = is_note
    page_path = f"note/{aweme_id}/" if is_note else f"video/{aweme_id}/"
    url2 = "https://www.iesdouyin.com/share/" + page_path
    # 2. share page with cookies from first response
    r2 = fetch(url2, ua=UA_MOBILE, cookie_jar=jar,
               save_as=f"douyin/{save_prefix}_02_share.txt", note="share page (mobile UA, cookies from 1st)")
    out["requests"].append("share_page")
    if "error" in r2:
        out["error"] = r2["error"]; return out
    page = txt(r2["_body"])
    m = re.search(r"window\._ROUTER_DATA\s*=\s*(.*?)</script>", page, re.S)
    if not m:
        out["error"] = "no _ROUTER_DATA; len=%d; head=%s" % (len(page), page[:200])
        # retry once with returned cookies (same budget counted below by caller)
        return out
    try:
        data = json.loads(m.group(1))
    except Exception as e:
        out["error"] = f"json parse: {e}"; return out
    loader = data.get("loaderData", {})
    vk = None
    for k in loader:
        if k.startswith("video_(") or k.startswith("note_(") or "/page" in k:
            vk = k; break
    if not vk:
        out["error"] = "loaderData keys: " + ",".join(loader.keys()[:10]); return out
    vir = loader[vk].get("videoInfoRes") or {}
    items = vir.get("item_list") or []
    fl = (vir.get("filter_list") or "")
    if not items:
        out["error"] = "item_list empty; filter=" + json.dumps(fl, ensure_ascii=False)[:200]; return out
    it = items[0]
    out["desc"] = (it.get("desc") or "")[:100]
    out["duration_ms"] = (it.get("video") or {}).get("duration")
    va = it.get("video") or {}
    out["cover"] = ((va.get("cover") or {}).get("url_list") or [""])[0]
    out["play_addr_raw"] = ((va.get("play_addr") or {}).get("url_list") or [""])[0]
    out["play_url"] = out["play_addr_raw"].replace("playwm", "play")
    out["duration_ms"] = va.get("duration")
    imgs = it.get("images") or []
    out["images_count"] = len(imgs)
    out["images"] = [((im.get("url_list") or [""])[0]) for im in imgs[:3]]
    tags = [te.get("hashtag_name") for te in (it.get("text_extra") or []) if te.get("hashtag_name")]
    out["tags"] = tags[:10]
    out["author"] = (it.get("author") or {}).get("nickname")
    out["create_time"] = it.get("create_time")
    out["aweme_type"] = it.get("aweme_type")
    out["ok"] = True
    with open(os.path.join(RAW, "douyin", save_prefix + "_03_parsed.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    return out

# ---------------- kuaishou ----------------

def kuaishou_parse(short_url, save_prefix):
    out = {"short_url": short_url, "requests": []}
    # 1. short link, follow only to /short-video/<id> or stop
    r1 = fetch(short_url, ua=UA_PC, max_redirects=0,
               save_as=f"kuaishou/{save_prefix}_01_shortlink.txt", note="short link, no redirect")
    out["requests"].append("shortlink")
    if "error" in r1:
        out["error"] = r1["error"]; return out
    loc = r1["headers"].get("location", "")
    out["redirect"] = loc
    cur = loc or short_url
    hops = 0
    while not re.search(r"/(short-video|fw/photo|fw/long-video)/", cur) and hops < 4 and loc:
        r = fetch(cur, ua=UA_PC, max_redirects=0,
                  save_as=f"kuaishou/{save_prefix}_01x_hop{hops}.txt", note=f"redirect hop {hops}")
        out["requests"].append(f"hop{hops}")
        if "error" in r:
            out["error"] = r["error"]; return out
        loc = r["headers"].get("location", "")
        if not loc:
            break
        cur = loc if loc.startswith("http") else urllib.parse.urljoin(cur, loc)
        hops += 1
    out["resolved"] = cur
    cur = cur.replace("/fw/long-video/", "/fw/photo/").replace("/short-video/", "/fw/photo/")
    m = re.search(r"/fw/photo/([A-Za-z0-9_-]+)", cur) or re.search(r"/short-video/([A-Za-z0-9_-]+)", out["resolved"])
    if m:
        out["photo_id"] = m.group(1)
    # 2. page
    r2 = fetch(cur, ua=UA_PC, referer="https://www.kuaishou.com/",
               save_as=f"kuaishou/{save_prefix}_02_page.txt", note="photo page, PC UA")
    out["requests"].append("photo_page")
    if "error" in r2:
        out["error"] = r2["error"]; return out
    page = txt(r2["_body"])
    m = re.search(r"window\.INIT_STATE\s*=\s*(.*?)</script>", page, re.S)
    if not m:
        out["error"] = "no INIT_STATE; len=%d; title=%s" % (len(page), re.findall(r"<title>(.*?)</title>", page)[:1])
        return out
    try:
        st = json.loads(m.group(1))
    except Exception as e:
        out["error"] = f"INIT_STATE json: {e}"; return out
    photo = None
    for k, v in st.items():
        if isinstance(v, dict) and "photo" in v and v.get("result") in (1, "1", None):
            photo = v["photo"]
            break
    if not isinstance(photo, dict):
        # report any result != 1
        msgs = [f"{k}:{v.get('result')}" for k, v in st.items() if isinstance(v, dict) and "result" in v]
        out["error"] = "no photo obj; results=" + ",".join(msgs[:6]) + " keys=" + ",".join(list(st.keys())[:8])
        return out
    out["caption"] = (photo.get("caption") or "")[:100]
    out["mainMvUrls"] = [u.get("url") for u in (photo.get("mainMvUrls") or [])[:3]]
    out["coverUrls"] = [u.get("url") for u in (photo.get("coverUrls") or [])[:2]]
    out["userName"] = photo.get("userName")
    atlas = (photo.get("ext_params") or {}).get("atlas")
    if atlas:
        cdn = (atlas.get("cdn") or [""])[0]
        out["images"] = [f"https://{cdn}/{p}" for p in (atlas.get("list") or [])[:5]]
        out["images_count"] = len(atlas.get("list") or [])
    manifest = photo.get("manifest")
    if isinstance(manifest, dict):
        out["manifest_video_types"] = {d.get("videoType"): [u.get("url") for u in (d.get("urls") or [])[:1]]
                                       for d in (manifest.get("adaptationSet") or [])[:4]}
    out["ok"] = True
    with open(os.path.join(RAW, "kuaishou", save_prefix + "_03_parsed.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    return out

# ---------------- hongguo ----------------

def hongguo_parse(short_url, save_prefix):
    out = {"short_url": short_url, "requests": []}
    r1 = fetch(short_url, ua=UA_MOBILE, max_redirects=0,
               save_as=f"hongguo/{save_prefix}_01_shortlink.txt", note="share link, no redirect")
    out["requests"].append("share_link")
    if "error" in r1:
        out["error"] = r1["error"]; return out
    loc = r1["headers"].get("location", "")
    out["redirect"] = loc
    cur = loc if loc else short_url
    hops = 0
    while hops < 3:
        if not cur.startswith("http"):
            cur = urllib.parse.urljoin(out.get("redirect") or short_url, cur)
        r = fetch(cur, ua=UA_MOBILE, max_redirects=0,
                  save_as=f"hongguo/{save_prefix}_0{hops+2}_hop.txt", note=f"hop {hops}")
        out["requests"].append(f"hop{hops}")
        if "error" in r:
            out["error"] = r["error"]; return out
        if r["status"] in (301, 302, 303, 307, 308):
            loc = r["headers"].get("location", "")
            if not loc:
                break
            cur = loc if loc.startswith("http") else urllib.parse.urljoin(cur, loc)
            hops += 1
            continue
        break
    out["final_url"] = cur
    m = re.search(r"series_id=(\d+)", cur) or re.search(r"/player/(\d+)", cur) or re.search(r"/(\d{10,25})", cur)
    out["series_id"] = m.group(1) if m else None
    page = txt(r["_body"])
    out["page_len"] = len(page)
    # look for embedded json
    for pat in (r"window\._ROUTER_DATA\s*=\s*(.*?)</script>", r"window\.INIT_STATE\s*=\s*(.*?)</script>",
                r"__NEXT_DATA__[^>]*>\s*(\{.*?\})\s*</script>", r"window\.__NUXT__\s*=\s*(.*?)</script>"):
        mm = re.search(pat, page, re.S)
        if mm:
            out["embedded_json"] = pat[:40]
            try:
                jd = json.loads(mm.group(1))
                out["json_keys"] = list(jd.keys())[:10]
                with open(os.path.join(RAW, "hongguo", save_prefix + "_embedded.json"), "w", encoding="utf-8") as f:
                    f.write(json.dumps(jd, ensure_ascii=False)[:300000])
            except Exception as e:
                out["json_err"] = str(e)
            break
    title = re.findall(r"<title>(.*?)</title>", page)
    out["title"] = html.unescape(title[0])[:120] if title else None
    out["ok"] = bool(out.get("series_id") or out.get("title"))
    return out

def douyin_ttwid():
    """Register anonymous visitor ttwid (standard visitor-cookie mechanism, no login)."""
    payload = {
        "region": "cn", "aid": 1768, "needFid": False,
        "service": "www.iesdouyin.com", "union": True, "fid": "",
    }
    url = "https://ttwid.bytedance.com/ttwid/union/register/"
    r = fetch(url, ua=UA_MOBILE, method="POST",
              headers={"Content-Type": "application/json"},
              referer="https://www.iesdouyin.com/",
              save_as="douyin/ttwid_register.txt", note="anonymous visitor ttwid register")
    if "error" in r:
        print(json.dumps({"error": r["error"]}, ensure_ascii=False)); return
    body = txt(r["_body"])
    sc = r["headers"].get("set-cookie", "")
    ttwid = None
    m = re.search(r"ttwid=([^;]+)", sc)
    if m:
        ttwid = m.group(1)
    cb = None
    try:
        cb = json.loads(body).get("redirect_url")
    except Exception:
        pass
    cb_status = None
    if cb and not ttwid:
        r2 = fetch(cb, ua=UA_MOBILE, referer="https://www.iesdouyin.com/",
                   save_as="douyin/ttwid_callback.txt", note="ttwid callback")
        if "error" not in r2:
            cb_status = r2["status"]
            m = re.search(r"ttwid=([^;]+)", r2["headers"].get("set-cookie", ""))
            if m:
                ttwid = m.group(1)
    with open(os.path.join(RAW, "douyin", "ttwid_value.txt"), "w", encoding="utf-8") as f:
        f.write(ttwid or "")
    print(json.dumps({"status": r["status"], "callback": cb_status or (cb[:60] if cb else None),
                      "ttwid": (ttwid[:16] + "...") if ttwid else None,
                      "body_head": body[:100]}, ensure_ascii=False))

def douyin_share2(aweme_id, prefix, use_ttwid=True, ua=None):
    jar = {}
    tpath = os.path.join(RAW, "douyin", "ttwid_value.txt")
    if use_ttwid and os.path.exists(tpath):
        t = open(tpath, encoding="utf-8").read().strip()
        if t:
            jar["ttwid"] = t
    r = fetch(f"https://www.iesdouyin.com/share/video/{aweme_id}/", ua=ua or UA_MOBILE, cookie_jar=jar,
              save_as=f"douyin/{prefix}_share2.txt", note=f"share page retry, ttwid={'yes' if 'ttwid' in jar else 'no'}")
    page = txt(r.get("_body", b""))
    m = re.search(r"window\._ROUTER_DATA\s*=\s*(.*?)</script>", page, re.S)
    res = {"status": r.get("status"), "has_router_data": bool(m), "body_len": r.get("body_len"),
           "saved": r.get("saved")}
    if m:
        try:
            data = json.loads(m.group(1))
            loader = data.get("loaderData", {})
            key = next((k for k in loader if k.startswith(("video_(", "note_("))), None)
            vir = (loader.get(key) or {}).get("videoInfoRes") or {}
            items = vir.get("item_list") or []
            res["items"] = len(items)
            res["filter"] = json.dumps(vir.get("filter_list"), ensure_ascii=False)[:200]
            if items:
                it = items[0]
                va = it.get("video") or {}
                res["desc"] = (it.get("desc") or "")[:80]
                res["author"] = (it.get("author") or {}).get("nickname")
                res["duration_ms"] = va.get("duration")
                res["cover"] = ((va.get("cover") or {}).get("url_list") or [""])[0]
                res["play_raw"] = ((va.get("play_addr") or {}).get("url_list") or [""])[0]
                res["play_url"] = res["play_raw"].replace("playwm", "play")
                imgs = it.get("images") or []
                res["images_count"] = len(imgs)
                res["images"] = [((im.get("url_list") or [""])[0]) for im in imgs[:3]]
                res["tags"] = [te.get("hashtag_name") for te in (it.get("text_extra") or []) if te.get("hashtag_name")][:10]
                res["create_time"] = it.get("create_time")
                res["aweme_type"] = it.get("aweme_type")
                with open(os.path.join(RAW, "douyin", prefix + "_parsed.json"), "w", encoding="utf-8") as f:
                    json.dump({"aweme_id": aweme_id, **{k: v for k, v in res.items() if k != "saved"}},
                              f, ensure_ascii=False, indent=1)
        except Exception as e:
            res["json_err"] = str(e)
    print(json.dumps(res, ensure_ascii=False))

OPEN_PARAMS = {
    "device_platform": "webapp", "aid": "6383", "channel": "channel_pc_web",
    "pc_client_type": "1", "version_code": "290100", "version_name": "29.1.0",
    "cookie_enabled": "true", "screen_width": "1920", "screen_height": "1080",
    "browser_language": "zh-CN", "browser_platform": "Win32", "browser_name": "Chrome",
    "browser_version": "130.0.0.0", "browser_online": "true", "engine_name": "Blink",
    "engine_version": "130.0.0.0", "os_name": "Windows", "os_version": "10",
    "cpu_core_num": "12", "device_memory": "8", "platform": "PC",
    "downlink": "10", "effective_type": "4g", "round_trip_time": "50",
}

def douyin_open_detail(aweme_id, prefix):
    """Detail API with open.douyin.com Origin/Referer - anonymous, no signature."""
    params = dict(OPEN_PARAMS)
    params["aweme_id"] = aweme_id
    url = "https://www.douyin.com/aweme/v1/web/aweme/detail/?" + urllib.parse.urlencode(params)
    r = fetch(url, ua=UA_PC,
              headers={"Origin": "https://open.douyin.com", "Referer": "https://open.douyin.com/",
                       "Accept": "application/json, text/plain, */*"},
              save_as=f"douyin/{prefix}_open_detail.txt", note="web detail API, open.douyin.com origin, no sig")
    if "error" in r:
        print(json.dumps({"error": r["error"]}, ensure_ascii=False)); return
    body = txt(r["_body"])
    res = {"status": r["status"], "len": len(body)}
    try:
        data = json.loads(body)
        detail = data.get("aweme_detail") or {}
        res["status_code"] = data.get("status_code")
        if not detail:
            res["body_head"] = body[:150]
        else:
            va = detail.get("video") or {}
            res["desc"] = (detail.get("desc") or "")[:80]
            res["author"] = (detail.get("author") or {}).get("nickname")
            res["create_time"] = detail.get("create_time")
            res["duration_ms"] = va.get("duration")
            res["cover"] = ((va.get("cover") or {}).get("url_list") or [""])[0]
            res["play_raw"] = ((va.get("play_addr") or {}).get("url_list") or [""])[0]
            res["play_url"] = res["play_raw"].replace("playwm", "play")
            res["video_id_uri"] = va.get("play_addr", {}).get("uri")
            res["bit_rate_gears"] = [
                {"gear": b.get("gear_name"), "br": b.get("bit_rate"),
                 "size": ((b.get("play_addr") or {}).get("data_size")),
                 "url": ((b.get("play_addr") or {}).get("url_list") or [""])[0][:160]}
                for b in (va.get("bit_rate") or [])[:20]
            ]
            imgs = detail.get("images") or []
            res["images_count"] = len(imgs)
            res["images"] = [((im.get("url_list") or [""])[0]) for im in imgs[:3]]
            res["tags"] = [te.get("hashtag_name") for te in (detail.get("text_extra") or []) if te.get("hashtag_name")][:10]
            res["music"] = ((detail.get("music") or {}).get("play_url", {}) or {}).get("uri")
            res["aweme_type"] = detail.get("aweme_type")
            with open(os.path.join(RAW, "douyin", prefix + "_parsed.json"), "w", encoding="utf-8") as f:
                json.dump({"aweme_id": aweme_id, "source": "open_detail_api", **res}, f, ensure_ascii=False, indent=1)
    except Exception as e:
        res["json_err"] = str(e)
        res["body_head"] = body[:150]
    print(json.dumps(res, ensure_ascii=False))

def douyin_short(short_url, prefix):
    r1 = fetch(short_url, ua=UA_ANDROID, save_as=f"douyin/{prefix}_01_shortlink.txt",
               note="short link, redirects disabled")
    if "error" in r1:
        print(json.dumps({"error": r1["error"]}, ensure_ascii=False)); return
    loc = r1["headers"].get("location", "")
    m = re.search(r"/share/(video|note|slides)/(\d+)", loc) or re.search(r"modal_id=(\d+)", loc)
    print(json.dumps({"status": r1["status"], "redirect_path": loc.split("?")[0],
                      "type": m.group(1) if m else "?", "id": m.group(2) if m else None,
                      "ms": r1["ms"]}, ensure_ascii=False))

def kuaishou_photo(m_url, prefix):
    """GET an m-domain fw/photo page with mobile UA, parse window.INIT_STATE."""
    jar = {}
    r = fetch(m_url, ua=UA_MOBILE, cookie_jar=jar,
              save_as=f"kuaishou/{prefix}_mobile_photo.txt", note="m-domain photo page, mobile UA")
    if "error" in r:
        print(json.dumps({"error": r["error"]}, ensure_ascii=False)); return
    page = txt(r["_body"])
    res = {"status": r["status"], "body_len": r.get("body_len"), "saved": r.get("saved"),
           "cookies_set": list(jar.keys())}
    m = re.search(r"window\.INIT_STATE\s*=\s*(.*?)</script>", page, re.S)
    if not m:
        res["error"] = "no INIT_STATE; title=" + str(re.findall(r"<title>(.*?)</title>", page)[:1])
        ap = re.search(r"__APOLLO_STATE__", page)
        res["has_apollo"] = bool(ap)
        print(json.dumps(res, ensure_ascii=False)); return
    try:
        st = json.loads(m.group(1))
    except Exception as e:
        res["error"] = f"INIT_STATE json: {e}"; print(json.dumps(res, ensure_ascii=False)); return
    photo = None
    for k, v in st.items():
        if isinstance(v, dict) and isinstance(v.get("photo"), dict):
            photo = v["photo"]
            break
    if not isinstance(photo, dict):
        res["error"] = "INIT_STATE ok but no photo object; keys=" + ",".join(list(st.keys())[:10])
        print(json.dumps(res, ensure_ascii=False)); return
    res["ok"] = True
    res["caption"] = (photo.get("caption") or "")[:100]
    res["userName"] = photo.get("userName")
    res["timestamp"] = photo.get("timestamp")
    res["duration_ms"] = photo.get("duration")
    res["mainMvUrls"] = [u.get("url") for u in (photo.get("mainMvUrls") or [])[:3]]
    res["coverUrls"] = [u.get("url") for u in (photo.get("coverUrls") or [])[:2]]
    res["photoType"] = photo.get("photoType")
    atlas = (photo.get("ext_params") or {}).get("atlas")
    if atlas:
        cdn = (atlas.get("cdn") or [""])[0]
        res["images"] = [f"https://{cdn}/{p}" for p in (atlas.get("list") or [])[:5]]
        res["images_count"] = len(atlas.get("list") or [])
    manifest = photo.get("manifest")
    if isinstance(manifest, dict):
        res["manifest_types"] = [d.get("videoType") for d in (manifest.get("adaptationSet") or [])]
    with open(os.path.join(RAW, "kuaishou", prefix + "_parsed.json"), "w", encoding="utf-8") as f:
        json.dump(res, f, ensure_ascii=False, indent=1)
    res.pop("saved", None)
    print(json.dumps(res, ensure_ascii=False))

def main():
    platform, command = sys.argv[1], sys.argv[2]
    if platform == "douyin" and command == "parse":
        r = douyin_parse(sys.argv[3], sys.argv[4])
        print(json.dumps(r, ensure_ascii=False))
    elif platform == "douyin" and command == "retry_share":
        # second share-page attempt with cookies (used only if first had no ROUTER_DATA)
        aweme_id, prefix = sys.argv[3], sys.argv[4]
        jar = {}
        r = fetch(f"https://www.iesdouyin.com/share/video/{aweme_id}/", ua=UA_MOBILE, cookie_jar=jar,
                  save_as=f"douyin/{prefix}_02b_share_retry.txt", note="share page retry with cookies")
        page = txt(r.get("_body", b""))
        m = re.search(r"window\._ROUTER_DATA\s*=\s*(.*?)</script>", page, re.S)
        print(json.dumps({"status": r.get("status"), "has_router_data": bool(m),
                          "body_len": r.get("body_len"), "saved": r.get("saved")}, ensure_ascii=False))
    elif platform == "douyin" and command == "short":
        douyin_short(sys.argv[3], sys.argv[4])
    elif platform == "douyin" and command == "open":
        douyin_open_detail(sys.argv[3], sys.argv[4])
    elif platform == "douyin" and command == "ttwid":
        douyin_ttwid()
    elif platform == "douyin" and command == "share2":
        douyin_share2(sys.argv[3], sys.argv[4],
                      use_ttwid=(len(sys.argv) < 6 or sys.argv[5] != "nottwid"),
                      ua=sys.argv[6] if len(sys.argv) > 6 else None)
    elif platform == "kuaishou" and command == "parse":
        r = kuaishou_parse(sys.argv[3], sys.argv[4])
        print(json.dumps(r, ensure_ascii=False))
    elif platform == "kuaishou" and command == "photo":
        kuaishou_photo(sys.argv[3], sys.argv[4])
    elif platform == "hongguo" and command == "parse":
        r = hongguo_parse(sys.argv[3], sys.argv[4])
        print(json.dumps(r, ensure_ascii=False))
    else:
        print("unknown command", file=sys.stderr); sys.exit(2)

if __name__ == "__main__":
    main()
