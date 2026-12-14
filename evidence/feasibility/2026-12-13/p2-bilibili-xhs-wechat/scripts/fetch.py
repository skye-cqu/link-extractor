"""Feasibility probe fetcher. Python stdlib only. Saves raw response evidence files."""
import argparse, datetime, gzip, io, ssl, sys, time, urllib.request, urllib.error, zlib

UA_DESKTOP = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
              "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--url', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--ua', default=UA_DESKTOP)
    ap.add_argument('--method', default='GET')
    ap.add_argument('--range', dest='rng', default=None)
    ap.add_argument('--referer', default=None)
    ap.add_argument('--header', action='append', default=[])
    ap.add_argument('--no-ua', action='store_true')
    ap.add_argument('--max-bytes', type=int, default=300000)
    ap.add_argument('--timeout', type=int, default=20)
    ap.add_argument('--note', default='')
    a = ap.parse_args()

    headers = {}
    if not a.no_ua:
        headers['User-Agent'] = a.ua
    headers['Accept-Encoding'] = 'gzip'
    if a.referer:
        headers['Referer'] = a.referer
    for h in a.header:
        k, v = h.split(':', 1)
        headers[k.strip()] = v.strip()
    if a.rng:
        headers['Range'] = a.rng

    req = urllib.request.Request(a.url, headers=headers, method=a.method)
    ctx = ssl.create_default_context()
    t0 = time.time()
    err = None
    try:
        resp = urllib.request.urlopen(req, timeout=a.timeout, context=ctx)
    except urllib.error.HTTPError as e:
        resp = e
    except Exception as e:
        err = e
        resp = None

    if resp is None:
        with open(a.out, 'w', encoding='utf-8', newline='') as f:
            f.write('=== REQUEST ===\n')
            f.write('method: %s\nurl: %s\nua: %s\nnote: %s\n' % (a.method, a.url, headers.get('User-Agent', '(none)'), a.note))
            f.write('=== RESPONSE ===\n')
            f.write('error: %s: %s\nelapsed_s: %.2f\n' % (type(err).__name__, err, time.time() - t0))
        print('ERROR %s: %s' % (type(err).__name__, err))
        return 1

    body = resp.read()
    enc = (resp.headers.get('Content-Encoding') or '').lower()
    if 'gzip' in enc:
        try:
            body = gzip.GzipFile(fileobj=io.BytesIO(body)).read()
        except Exception:
            pass
    elif 'deflate' in enc:
        try:
            body = zlib.decompress(body, -zlib.MAX_WBITS)
        except Exception:
            pass
    elapsed = time.time() - t0
    status = getattr(resp, 'status', None) or resp.code
    final_url = getattr(resp, 'url', '')
    hdrs = sorted(resp.headers.items())
    original_len = len(body)
    truncated = original_len > a.max_bytes
    if truncated:
        body = body[:a.max_bytes]
    with open(a.out, 'w', encoding='utf-8', newline='') as f:
        f.write('=== REQUEST ===\n')
        f.write('method: %s\n' % a.method)
        f.write('url: %s\n' % a.url)
        f.write('ua: %s\n' % headers.get('User-Agent', '(none)'))
        for h in a.header:
            f.write('extra_header: %s\n' % h)
        if a.rng:
            f.write('range: %s\n' % a.rng)
        if a.referer:
            f.write('referer: %s\n' % a.referer)
        f.write('note: %s\n' % a.note)
        f.write('fetched_at: %s\n' % datetime.datetime.now().isoformat())
        f.write('=== RESPONSE ===\n')
        f.write('status: %s\n' % status)
        f.write('elapsed_s: %.2f\n' % elapsed)
        f.write('final_url: %s\n' % final_url)
        for k, v in hdrs:
            f.write('%s: %s\n' % (k, v))
        f.write('=== BODY ===\n')
        if truncated:
            f.write('[TRUNCATED: saved %d of %d bytes]\n' % (a.max_bytes, original_len))
        f.write(body.decode('utf-8', errors='replace'))
    print('OK status=%s elapsed=%.2fs original=%dB truncated=%s final_url=%s out=%s'
          % (status, elapsed, original_len, truncated, final_url, a.out))
    return 0

if __name__ == '__main__':
    sys.exit(main())
