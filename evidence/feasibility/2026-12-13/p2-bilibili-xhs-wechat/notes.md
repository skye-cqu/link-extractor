# 可行性探测记录：B站 / 小红书 / 微信公众号（匿名、不登录、不伪造签名）

日期：2026-12-13　测试机：Windows 10 x64，Git Bash
解释器：`D:/Projects/视频语音转文字/.venv/Scripts/python.exe`（3.15.0），脚本只用标准库（urllib/zlib/gzip/json/re）
对照工具：同解释器 `-m yt_dlp`（2026.12.06），不传任何 cookie

硬性原则执行情况：全程未登录、未携带任何账号 cookie、未实现/伪造 wbi、x-s、x-s-common 等签名、未解验证码、未下载整文件（媒体只做 Range 探测）。
链接来源说明（无手机 App 环境）：
- B站：非分享短链。BV 号取自 B站官方公开接口 `/x/web-interface/popular`（无需签名）；另测了 `b23.tv/BV…` 形式短链的跳转行为。
- 小红书：拿不到链接。无 App 分享短链（xhslink.com），匿名首页/用户主页全部登录墙，无法获得带 xsec_token 的真实笔记链接，按规则如实记录并停止。
- 公众号：非分享短链。2 条 `mp.weixin.qq.com/s/…` 来自搜索引擎收录结果。

---

## 一、哔哩哔哩（2 条，HTTP 请求 11/12，成功 10）

链接来源：`GET https://api.bilibili.com/x/web-interface/popular`（请求1，code=0，无需签名）→ 取真实 BV 号：
- BV1qTyMz1EKj《被嫌弃的番茄的一生：它到底背过多少黑锅？》（大圆镜科普，415s）
- BV1vzCtzaECm《如何造假一件国宝？》（南翔，547s）

### 各项结果（两条均适用）
| 项目 | 结果 |
|---|---|
| 标题 | `view` 接口拿到，如"被嫌弃的番茄的一生：它到底背过多少黑锅？" |
| 简介 | 拿到（desc 前 80 字见 raw/02；第二条作者填的是"-"） |
| 标签 | `x/tag/archive/tags?bvid=` 拿到，如：披萨,新疆,番茄,茄科植物,狼桃,食物驯化,防腐剂,熊蜂,鲜味… |
| 封面 | 拿到（`data.pic` = `http://i1.hdslb.com/bfs/archive/ab71164….jpg`；未测直下） |
| 媒体地址 | `x/player/playurl?bvid=&cid=&qn=64&fnval=16&fourk=1` **不带 wbi 签名直接 code=0**，返回 dash：视频 id32(480p)/id16(360p)，音频 id30216/30232/30280（两条视频均验证） |
| 可否直接下载 | **可以，但必须带 `Referer: https://www.bilibili.com/`**。无 Referer → 403；带 Referer + `Range: bytes=0-1023` → 206 拿到 1024 字节。无需 cookie |
| 时长/cid | `view` 接口 `duration`、`cid` 均拿到 |

### 视频页 HTML（桌面 UA，匿名）
- 200，243KB，标题正常，含 `window.__INITIAL_STATE__`（`videoData` 里有 bvid/aid/title/desc/pic/duration 等完整元数据）。
- **匿名页面不内嵌 `window.__playinfo__` 播放数据**——正文中出现的两处 `__playinfo__` 只是播放器的空值判断代码（`if (window.__playinfo__)`），无 dash 地址。
- 另观察到页面匿名下发 `Set-Cookie: buvid3=…`（本次所有 API 未带任何 cookie 也全部成功）。

### b23.tv 短链
`https://b23.tv/BV1qTyMz1EKj` → 302 跳转到 `https://www.bilibili.com/video/BV1qTyMz1EKj/`，最终 200 拿到完整页面。随机码形式（App 分享）未测，无真实样本。

### 清晰度边界
- 本次无签名调用（qn=64, fnval=16）最高只回 480p（id32）。
- yt-dlp 匿名（无 cookie；其内部走 wbi 签名的 /x/player/wbi/playurl）拿到 15 格式，最高 1080p（30080）+ 3 条独立音频，说明匿名可得的实际上限更高，但需要签名接口。产品按"不伪造签名"原则应按 480p 预期，或后续实测无签名参数组合（未测）。

### 请求清单（11 次，均记录于 raw/bilibili/）
01 popular；02 view BV1q…；03 view BV1vz…；04 tags；05 playurl(无wbi)；06 page 第一次（**脚本未处理服务器强制 gzip，正文损坏，已改名保留 .gz-broken-first-attempt**）；06 page 重抓成功；07 音频 Range 无 Referer（403）；08 音频 Range 带 Referer（206）；09 playurl 第二条（无wbi，code=0）；10 b23.tv 跳转。
yt-dlp 对照：2/2 通过（raw/bilibili/ytdlp_bv1.json、ytdlp_bv2.json，各 15 formats）。

---

## 二、小红书（0 条有效，HTTP 请求 3/12，可用 0）

### 结果：拿不到链接 + 匿名登录墙（如实记录，按规则停止）
1. `GET https://www.xiaohongshu.com/`（桌面 UA）→ **302 跳转 `https://www.xiaohongshu.com/login?redirectPath=…`**，匿名首页无任何笔记数据。
2. `GET https://www.xiaohongshu.com/user/profile/6424320d0000000012011962`（桌面 UA，真实用户主页 ID，取自 App Store 开发者页公开信息）→ **同样 302 跳登录页**。
3. `GET https://www.xiaohongshu.com/explore`（iPhone 移动 UA）→ 200 但返回 27KB 空壳页：`__INITIAL_STATE__` 存在，`home.notes` 长度 **0**、`isOver=true`，无 noteDetailMap。

### 结论
- 匿名（无论桌面/移动 UA）访问首页、频道页、用户主页均拿不到笔记 ID 与 xsec_token；任务背景已说明"新链接必须带 xsec_token"，而 token 只能从 App 分享链接或已登录会话获得。
- 未伪造链接、未使用第三方解析服务。**需要用户从手机 App 里分享 2 条笔记（复制 `xhslink.com` 短链或带 `xsec_token` 的完整链接）才能继续验证。**
- yt-dlp 对照：无链接可跑（xiaohongshu 提取器本身也需可访问的带 token 页面）。

---

## 三、微信公众号文章（2 条样本，HTTP 请求 5/12，成功 3）

链接来源：搜索引擎收录（非分享短链，已注明）。
- 文章1：`https://mp.weixin.qq.com/s/dsBTFuuSaRnXcxjG85rQmw`《解放军报评论员：强化政治忠诚 永葆初心本色》
- 文章2：`https://mp.weixin.qq.com/s/VAhnyQoS-6lAV9sBUcOGig`

### 文章1：通（匿名，无需任何 cookie/签名/Referer）
- 200，正文页 3.89MB（证据文件按规则截断到 300KB）；og:title、og:image 在前 300KB 内即可提取。
- 标题：解放军报评论员：强化政治忠诚 永葆初心本色（og:title）。
- 正文：`js_content` div 提取 **988 字**全文（含编辑署名等），见 raw/weixin/03_article1_extract.txt。
- 图片：4 个 `mmbiz.qpic.cn` 直链（`data-src`，`wx_fmt=gif/png&from=appmsg`）。
- 音频/视频：本篇无 `mpvoice`、无 `mpvideo`（纯文字+图样本）。
- 图片直下：`Range: bytes=0-2047` GET，**无 Referer、无 Cookie → 206**，媒体 CDN 无防盗链。
- 公众号文章无"标签/封面"概念；og:image 可当封面用。

### 文章2：被安全验证拦截（按规则重试 1 次后停止）
- 首次请求 200 但 302 到 `https://mp.weixin.qq.com/mp/secitptpagepub?action=getpage&scene=41`（19KB 拦截页，正文无 og 元数据、无 js_content）。
- 按规则等待后重试 1 次 → 仍是同一验证跳转。**停止该链接探测，未做任何变通。**
- 判断：链接来自搜索引擎收录（非 App 分享），被微信风控按来源/环境拦截；不能据此断定所有 /s/ 链接都被拦——文章1 同为收录链接却完全可读。

### yt-dlp 对照
- 两条均为 `ERROR: Unsupported URL`（yt-dlp 没有公众号文章提取器）→ 公众号解析必须自研，无现成提取器可抄。

---

## 请求计数汇总（解析探测，不含 yt-dlp 对照）
- B站：成功 10 / 总 11（唯一失败是第 1 次抓页因脚本 gzip 处理缺陷导致正文不可解析，HTTP 本身 200）
- 小红书：HTTP 全部 200/302 完成 3/3，但**可用 0/3**（登录墙/空数据）
- 公众号：成功 3 / 总 5（文章2 两次都被验证页拦截）
- yt-dlp 对照：4 次运行（B站 2 通过，公众号 2 不支持，小红书无链接未跑）
