#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Feasibility probe: plain HTTP GET only, no login, no signature forging.
Usage: python -I probe.py <task.json> <raw_dir>
Task JSON schema:
{
  "platform": "...", "max_requests": 12,
  "steps": [
    {"name": "...", "type": "get"|"range", "url": "...{var}...",
     "headers": {...}, "max_hops": 5, "extract": {"var": {"regex": "...", "on": "body"|"final_url"}}}
  ]
}
Writes one file per step into raw_dir and a _log.json with every request.
"""
import sys, os, json, re, time, ssl, http.client, urllib.parse, socket

CAP_BODY = 2_000_000          # max bytes read into memory per response
CAP_SAVE = 300_000            # evidence file cap per instructions
CAPTCHA_MARKERS = ("验证码", "captcha", "Captcha", "滑动验证", "verify the captcha", "安全验证")

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

def decode_json_string(s):
    """Best-effort unescape of a JSON-encoded string value (e.g. \\u0026)."""
    try:
        return json.loads('"' + s.replace("\\/", "/") + '"')
    except Exception:
        return s.replace("\\u0026", "&").replace("\\/", "/")

class Probe:
    def __init__(self, raw_dir, max_requests):
        self.raw_dir = raw_dir
        self.budget = max_requests
        self.count = 0
        self.stop = False
        self.log = []
        self.vars = {}

    def record(self, step, url, final_url, status, elapsed_ms, saved, note, hops):
        self.log.append({"step": step, "url": url, "final_url": final_url,
                         "status": status, "elapsed_ms": elapsed_ms,
                         "saved_file": saved, "note": note, "hops": hops,
                         "request_no": self.count})

    def one_request(self, method, url, headers, timeout=20):
        p = urllib.parse.urlsplit(url)
        host = p.hostname
        if not host:
            raise ValueError("bad url: " + url)
        port = p.port or (443 if p.scheme == "https" else 80)
        path = p.path or "/"
        if p.query:
            path += "?" + p.query
        conn_cls = http.client.HTTPSConnection if p.scheme == "https" else http.client.HTTPConnection
        conn = conn_cls(host, port, timeout=timeout)
        try:
            conn.request(method, path, headers=headers)
            resp = conn.getresponse()
            body = resp.read(CAP_BODY)
            return resp, body
        finally:
            try:
                conn.close()
            except Exception:
                pass

    def request_follow(self, method, url, headers, max_hops, range_mode=False):
        cur = url
        hops = 0
        for i in range(max_hops + 1):
            hops = i + 1
            self.count += 1
            resp, body = self.one_request(method, cur, headers)
            if resp.status in (301, 302, 303, 307, 308) and i < max_hops:
                loc = resp.getheader("Location")
                if not loc:
                    return resp, body, cur, hops
                cur = urllib.parse.urljoin(cur, loc)
                continue
            return resp, body, cur, hops
        return resp, body, cur, hops

    def save_text(self, fname, data_bytes, status_line, headers):
        path = os.path.join(self.raw_dir, fname)
        text = data_bytes.decode("utf-8", "replace")
        truncated = len(data_bytes) > CAP_SAVE
        with open(path, "w", encoding="utf-8") as f:
            f.write(status_line + "\n")
            for k, v in headers.items():
                f.write(f"{k}: {v}\n")
            if truncated:
                f.write(f"[TRUNCATED] original {len(data_bytes)} bytes, saved first {CAP_SAVE} bytes\n")
            f.write("\n")
            f.write(text[:CAP_SAVE])
        return path

    def run_step(self, task):
        if self.stop:
            return {"step": task["name"], "skipped": "platform_stopped"}
        if self.count >= self.budget:
            return {"step": task["name"], "skipped": "budget_exhausted"}
        try:
            url = task["url"].format(**self.vars)
        except KeyError as e:
            return {"step": task["name"], "skipped": f"missing_var {e}"}
        headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
                   "Accept": "*/*", "Accept-Language": "zh-CN,zh;q=0.9",
                   "Accept-Encoding": "identity"}
        headers.update(task.get("headers", {}))
        range_mode = task.get("type") == "range"
        if range_mode:
            headers["Range"] = "bytes=0-1023"
        max_hops = task.get("max_hops", 5)
        attempt = 0
        t0 = time.time()
        while True:
            try:
                resp, body, final_url, hops = self.request_follow("GET", url, headers, max_hops, range_mode)
                status = resp.status
                break
            except Exception as e:
                attempt += 1
                if attempt > 1 or self.count >= self.budget:
                    self.record(task["name"], url, "", 0, int((time.time() - t0) * 1000), "", f"error: {type(e).__name__}: {e}", 0)
                    return {"step": task["name"], "error": str(e)}
                time.sleep(2)
        elapsed = int((time.time() - t0) * 1000)
        body_text = body.decode("utf-8", "replace")
        hit_captcha = any(m in body_text[:20000] for m in CAPTCHA_MARKERS)
        note = ""
        if hit_captcha:
            note = "captcha/verify page detected"
        fname = task["name"] + ".txt"
        saved = self.save_text(fname, body, f"HTTP {status} {resp.reason} | final: {final_url}", dict(resp.getheaders()))
        self.record(task["name"], url, final_url, status, elapsed, saved, note, hops)
        # extraction
        for var, spec in task.get("extract", {}).items():
            src = final_url if spec.get("on") == "final_url" else body_text
            m = re.search(spec["regex"], src)
            if m:
                self.vars[var] = decode_json_string(m.group(1) if m.groups() else m.group(0))
        out = {"step": task["name"], "status": status, "final_url": final_url,
               "elapsed_ms": elapsed, "hops": hops, "vars": {k: (v[:120] if isinstance(v, str) else v) for k, v in self.vars.items()}}
        if note:
            out["note"] = note
            if any(m in note for m in ("captcha", "verify")):
                self.stop = True
        if status in (403, 429):
            # one retry allowed for transient; if retry also 403/429 we stop via caller seeing statuses
            out["note"] = (out.get("note", "") + " http-%d" % status).strip()
        return out

def main():
    task_path, raw_dir = sys.argv[1], sys.argv[2]
    os.makedirs(raw_dir, exist_ok=True)
    with open(task_path, encoding="utf-8") as f:
        task = json.load(f)
    probe = Probe(raw_dir, task.get("max_requests", 12))
    # seed vars from previously saved raw files (no network)
    for var, spec in task.get("seed_vars_from", {}).items():
        with open(spec["file"], encoding="utf-8") as f:
            text = f.read()
        m = re.search(spec["regex"], text)
        if m:
            probe.vars[var] = decode_json_string(m.group(1) if m.groups() else m.group(0))
    results = []
    for step in task["steps"]:
        r = probe.run_step(step)
        results.append(r)
        print(json.dumps(r, ensure_ascii=False))
    with open(os.path.join(raw_dir, "_log.json"), "w", encoding="utf-8") as f:
        json.dump({"platform": task["platform"], "requests": probe.count,
                   "budget": probe.budget, "stopped": probe.stop, "log": probe.log}, f, ensure_ascii=False, indent=1)
    print(f"== {task['platform']}: {probe.count}/{probe.budget} requests, stopped={probe.stop}")

if __name__ == "__main__":
    main()
