# 可行性测试原始记录：网易云 / 汽水 / 小宇宙 / 喜马拉雅（匿名、不登录、不伪造签名）

日期：2026-12-13。测试机位置：本机直连（中国网络环境）。所有请求只用 Python 标准库 http.client 手写脚本（scripts/probe.py），默认请求头：桌面 Chrome UA + `Accept-Language: zh-CN` + `Accept-Encoding: identity`（不压缩），Range 探测加 `Range: bytes=0-1023`；未带任何 Cookie、未带 Referer（除网易云 API 显式加 `Referer: http://music.163.com/api/`）、未伪造任何签名。解释器：`D:/Projects/视频语音转文字/.venv/Scripts/python.exe -I`。

## 链接来源

| 平台 | 链接 | 来源 |
| --- | --- | --- |
| 汽水 | https://qishui.douyin.com/s/iQfNnBfJ/ | GitHub 开源项目 Soda_music_crawler v2.0 README 中的真实 App 分享文案示例（2025-05 项目），格式 `《歌名》@汽水音乐 https://qishui.douyin.com/s/xxx/` |
| 汽水 | https://qishui.douyin.com/s/imQw1YUw/ | GitHub 开源项目 RinKokawa/MusicLyrics README 的运行示例（真实分享短链） |
| 网易云 | https://163cn.tv/bm8gPfsA | nmbxd.com 音乐版真实用户分享帖（2026-12-13 帖），文案「分享Multi-Ego 猫踢狗 乐队的单曲《1937》…(来自@网易云音乐)」 |
| 网易云 | https://163cn.tv/bmFfmuzW | nmbxd.com 音乐版真实用户分享帖（2026-12-08 帖），イツエ《青い鳥》 |
| 小宇宙 | https://www.xiaoyuzhoufm.com/episode/6888a0148e06fe8de74811af | 开源项目 shiquda/xyz-dl README 的免登录示例单集（网页公开单集链接，与 App 分享复制链接同格式同域名，非新鲜 App 分享） |
| 小宇宙 | https://www.xiaoyuzhoufm.com/episode/672b81326c53cd405a74f3b0 | okdata.online 小宇宙 API 文档示例单集（同上，网页公开链接） |
| 喜马拉雅 | https://www.ximalaya.com/sound/47740352/ | yt-dlp 官方测试用例（网页版声音页，非分享短链） |
| 喜马拉雅 | https://www.ximalaya.com/sound/211393643/ | GitHub smallmuou/xmlyfetcher README 示例曲目（网页版声音页，非分享短链） |

未在本机 15 分钟内拿到 App 实时分享的汽水/小宇宙/喜马拉雅链接，故以上述公开渠道的真实分享文案/公开页代替；网易云两条是真实的 App 分享短链（163cn.tv）。

## 每链接实测结果

### 汽水音乐（qishui.douyin.com）
实际请求数：本平台共 10 次（≤12）。其中每条链接完整链路 5 次：短链跳转 2 跳 + seo_track 1 + 一次因脚本 URL 截断 bug 触发的 player_info 400（1，非平台拦截）+ Range 1。**最小可用链路每条仅 3 次请求**：短链(2 跳) → 分享页 HTML 内 `_ROUTER_DATA` → 直链 Range(1)。

- link1 iQfNnBfJ → 302 → `https://music.douyin.com/qishui/share/track?track_id=7430806374525323280&...`（HTTP 200）
  - 分享页 HTML 内嵌 `window._ROUTER_DATA.loaderData.track_page.audioWithLyricsOption`：trackName「One Of The Girls x After Hours (slowed to perfection)」、artistName「Luke Muzzic」、专辑、时长 138423ms、coverURL（p3-luna.douyinpic.com 375x375 jpg）、KRC 歌词 33 句 978 字（含逐句时间戳，`lyrics.sentences`）
  - 同一 JSON 内 `"url":"https:\u002F\u002Fv5-luna.douyinvod.com\u002F..."`（`\u002F` 为转义的 `/`，需反转义）→ 直链 Range 请求 **206**，`Content-Range: bytes 0-1023/2240470`，`Content-Type: audio/mp4`。总长 2.24MB ≈ 138s × 130kbps，为整曲而非 30s 试听（试听 vid 另有 `preview.vid`）
  - 页面同时给 `trackInfo.playable_range={start:28224,duration:18816}`（匿名网页播放器只让播 18.8s 片段）与 `label_info.quality_only_vip_can_download:[highest,lossless]`：即元数据标明"网页匿名仅试听"，但内嵌直链文件是整曲长度，实测可匿名断点取流
- link2 imQw1YUw → track_id=7234461922476853250，歌名「矛盾」/ z²，KRC 歌词 33 句，coverURL 有；直链（v26-luna.douyinvod.com）Range **206**，`bytes 0-1023/2549432`，audio/mp4；同上 playable_range 只标 70.8s 但文件为 157s 整曲长度
- 备用免签名接口 `https://beta-luna.douyin.com/luna/h5/seo_track?track_id=<id>&device_platform=web`（libresoda 项目证实无需签名）：匿名 GET 200，返回歌名/歌手/封面 uri/歌词字段（lyric.content 为空）/`url_player_info`（服务端预签名 VOD GetPlayInfo URL）。本次未用该链路完成下载（两条 player_info 因脚本截断 bug 均返回 HTTP 400，非平台拒绝）
- 未遇到验证码/滑块/403/429

### 网易云音乐（music.163.com）
实际请求数：12 次（两链接 × 6：短链 2 跳 + detail 1 + lyric 1 + outer/url 2 跳含 CDN）。最小链路同此（无可再省，短链与 outer/url 各有 1 跳）。

- link1 163cn.tv/bm8gPfsA → 302 → `https://y.music.163.com/m/song?id=480262973&...`（200）
  - `https://music.163.com/api/song/detail?id=480262973&ids=%5B480262973%5D`（Referer: http://music.163.com/api/）→ 200：name「1937」，artists「Multi-Ego 猫踢狗 乐队」，album「Pieces of A Dream」，fee=0（免费），cover picUrl（p1.music.126.net jpg），duration 318406ms
  - `https://music.163.com/api/song/lyric?id=480262973&lv=-1&tv=-1` → 200：LRC 歌词 2964 字（带时间轴）
  - `https://music.163.com/song/media/outer/url?id=480262973.mp3` → 302 → `http://m10.music.126.net/.../....mp3?vuutv=...` → Range **206**，`Content-Range: bytes 0-1023/5094966`，audio/mpeg。CDN URL 为服务端签发（vuutv 参数），无 Referer/Cookie 也可取流
- link2 163cn.tv/bmFfmuzW → id=751242 イツエ《青い鳥》，fee=8（可匿名播的免费曲），LRC 歌词 304 字，cover 有；outer/url 302 → m801 CDN → **206**，`bytes 0-1023/3706506`
- 未遇到验证码/风控。本次两条样本均免费可播；VIP 曲（fee=1）的 outer/url 行为未测（原则：不测会员内容）

### 小宇宙（xiaoyuzhoufm.com）
实际请求数：4 次（每条 2：单集页 1 + 直链 Range 1）。

- ep1 `/episode/6888a0148e06fe8de74811af` → 200。HTML 头部 og:title/og:audio/og:image/og:description 直接给全；`<script id="NEXT_DATA">` JSON `props.pageProps.episode` 含 title「E139 大国兴衰和世界霸权更迭…」、podcast「投资实战派」、duration 8300s、shownotes 3857 字（HTML）、enclosure.url=`https://media.xyzcdn.net/.../lnDIwA02jDrljdtFsR8k3lsiq29i.m4a`；Range **206**，`bytes 0-1023/200649831`（约 191MB，2.3 小时单集）
- ep2 `/episode/672b81326c53cd405a74f3b0` → 200：「2024.11.07 | AI 新闻速递」/ AIContext 播客，shownotes 1401 字，enclosure 直链 Range **206**，`bytes 0-1023/3849401`
- 匿名页面无官方逐字稿（episode keys 里有 mediaKey/media 字段但无 transcript 内容）；付费单集（payType 非 free / isPrivateMedia）未测

### 喜马拉雅（ximalaya.com）
实际请求数：4 次（每条 2：tracks.json 1 + 直链 Range 1）。

- `https://m.ximalaya.com/tracks/47740352.json` → 200：title「261.唐诗三百首.卷八.送孟浩然之广陵.李白」，is_paid=false，category「其他」，intro 简介、cover_url（fdfs.xmcdn.com jpg）、`play_path_64`（aod.cos.tx.xmcdn.com m4a，64kbps）与 `play_path_32` 均为明文 URL；Range **206**，`bytes 0-1023/762063`，audio/mp4
- `https://m.ximalaya.com/tracks/211393643.json` → 200：宝宝巴士《鼠小弟的超级大泡泡 -2》，is_paid=false，intro 有，play_path_64 明文；Range **206**，`bytes 0-1023/789080`
- 免费声音此接口无需任何解密。付费声音 is_paid=true 时需走 mpay 接口并解 sign/token（yt-dlp ximalaya.py 佐证）——按原则未触碰

## yt-dlp 对照（每链接 1 次，未传 cookie）

| 链接 | 结果 |
| --- | --- |
| music.163.com/song?id=480262973 | 通过（eapi 链路，exit 0，拿到 mp3 直链） |
| music.163.com/song?id=751242 | 通过 |
| ximalaya.com/sound/47740352/ | 通过 |
| ximalaya.com/sound/211393643/ | 通过 |
| xiaoyuzhoufm.com/episode/6888a014… | 通过（通用 og:audio 提取） |
| qishui.douyin.com/s/iQfNnBfJ/ | 失败：Unsupported URL（yt-dlp 无汽水解析器） |

## 请求头结论

- 全部媒体直链（126.net / douyinvod.com / xyzcdn.net / xmcdn.com）匿名 Range 206 均只需普通桌面 Chrome UA，不需要 Referer、Cookie 或签名。
- 网易云 api 接口需 `Referer: http://music.163.com/api/`（其余站点无此要求）。

## 证据文件清单

见最终报告第 4 节。原始响应均在 raw/<平台>/ 下（>300KB 文件已在文件头注明截断：qishui 分享页 HTML 147KB 未超限；无文件被截断——link1_seo_track.txt 194KB、link1_short 147KB 均低于 300KB 上限）。

## 未能验证/不确定

1. 汽水内嵌直链仅做了 1KB Range 取流验证（206 + 总长与整曲吻合），未下载整曲核对时长/内容；"内嵌 URL 是否对任何歌曲都是整曲"需更多样本。
2. 网易云 VIP（fee=1）曲目匿名 outer/url 的失败表现未测（按原则不碰会员内容）；网易云 `api/song/enhance/player/url` 未测（yt-dlp 走 eapi 加密，本测试用 outer/url 免签名替代）。
3. 小宇宙付费/私密单集匿名页表现未测；官方逐字稿接口需登录（xyz-dl 文档证实），未验证。
4. 喜马拉雅 is_paid=true 曲目、以及 m.ximalaya.com/tracks.json 对新曲目（老接口长期有效性）未测；网页 v3 baseInfo 接口（返回需 AES 解密的 playUrlList）未测，因其需要响应端解密逻辑。
5. 汽水 seo_track 的 `url_player_info` 正确传参后的返回结构未验证（脚本截断 bug 导致两次 400，预算用尽停止）；两条汽水样本 `playable_range` 与内嵌整曲直链的关系（片段限制是播放器行为还是 CDN 行为）未下结论。
6. 小宇宙两条链接为网页公开单集（非新鲜 App 分享）；喜马拉雅两条为网页版声音页（非分享短链），App 分享短链格式未实测。
