"""Main-thread re-check of the anonymous Douyin detail endpoint (one GET).

No cookie, no signature, no login. The response body is saved as evidence and a
short summary is printed. Run with `python -I -X utf8`; nothing is imported from
the evidence directory.

Usage: douyin_detail_recheck.py <aweme_id> <out_raw.json>
"""
import json
import sys
import time
import urllib.parse
import urllib.request

PARAMS = {
    "device_platform": "webapp", "aid": "6383", "channel": "channel_pc_web",
    "pc_client_type": "1", "version_code": "290100", "version_name": "29.1.0",
    "cookie_enabled": "true", "screen_width": "1920", "screen_height": "1080",
    "browser_language": "zh-CN", "browser_platform": "Win32", "browser_name": "Chrome",
    "browser_version": "130.0.0.0", "browser_online": "true", "engine_name": "Blink",
    "engine_version": "130.0.0.0", "os_name": "Windows", "os_version": "10",
    "cpu_core_num": "12", "device_memory": "8", "platform": "PC",
    "downlink": "10", "effective_type": "4g", "round_trip_time": "50",
}


def main() -> int:
    aweme_id, out_path = sys.argv[1], sys.argv[2]
    params = dict(PARAMS)
    params["aweme_id"] = aweme_id
    url = "https://www.douyin.com/aweme/v1/web/aweme/detail/?" + urllib.parse.urlencode(params)
    headers = {
        "User-Agent": ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                       "(KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36"),
        "Origin": "https://open.douyin.com",
        "Referer": "https://open.douyin.com/",
        "Accept": "application/json, text/plain, */*",
    }
    started = time.time()
    request = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(request, timeout=25) as response:
        body = response.read()
        status = response.status
    with open(out_path, "wb") as handle:
        handle.write(body)

    data = json.loads(body.decode("utf-8", errors="replace"))
    detail = data.get("aweme_detail") or {}
    video = detail.get("video") or {}
    summary = {
        "http_status": status,
        "bytes": len(body),
        "ms": int((time.time() - started) * 1000),
        "status_code": data.get("status_code"),
        "has_aweme_detail": bool(detail),
        "aweme_type": detail.get("aweme_type"),
        "desc_head": (detail.get("desc") or "")[:60],
        "author": (detail.get("author") or {}).get("nickname"),
        "duration_ms": video.get("duration"),
        "video_width": video.get("width"),
        "video_height": video.get("height"),
        "bit_rate_gears": len(video.get("bit_rate") or []),
        "play_addr_urls": len((video.get("play_addr") or {}).get("url_list") or []),
        "play_addr_has_watermark_path": "playwm" in (((video.get("play_addr") or {}).get("url_list") or [""])[0]),
        "images_count": len(detail.get("images") or []),
        "tags": [item.get("hashtag_name") for item in (detail.get("text_extra") or []) if item.get("hashtag_name")],
        "has_cover": bool(((video.get("cover") or {}).get("url_list") or [None])[0]),
        "create_time": detail.get("create_time"),
    }
    print(json.dumps(summary, ensure_ascii=False, indent=1))
    return 0


if __name__ == "__main__":
    sys.exit(main())
