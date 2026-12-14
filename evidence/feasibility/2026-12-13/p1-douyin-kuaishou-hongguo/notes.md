# P1 可行性实测记录:抖音 / 快手 / 红果短剧(匿名、不登录、不伪造签名)

日期:2026-12-13。执行环境:Windows 10.0.26300,Python `D:/Projects/视频语音转文字/.venv/Scripts/python.exe`(仅标准库)。
脚本:`scripts/probe.py`(解析探测)、`scripts/media_probe.py`(媒体直连验证,读 raw 文件时以 `python -I` 运行)。
硬约束遵守情况:全程未登录、未使用任何账号 cookie、未生成 a_bogus/X-Bogus/x-s/msToken 等签名、未解验证码、未绕 DRM;
下载的网页/JSON 仅作文本解析,未执行任何外部代码;未改动专属目录以外的任何文件。

## 一、链接样本来源(全部为公开网页可查的真实分享链接/口令)

- 抖音视频1 `https://v.douyin.com/TLZTzXm2Gas/`:GitHub issue yzj2019/DouyinParsing#69(2026-12-12,issue 标题即该链接)。
- 抖音视频2 `https://v.douyin.com/hJn-VHG6-us/`:GitHub issue wlj980903/free-video-downloader-java#3(2026-12-07,完整分享口令"2.02 复制打开抖音,看看【沈涛Thomas的作品】…")。
- 抖音图集 `https://v.douyin.com/9fGB4FbpYj0/`:GitHub issue Chener/muse-invite#436(2026-12-07,图文作品分享口令,含邀请码 L4DXTY)。
- 快手 `https://v.m.chenzhongtech.com/fw/photo/3xaqufpe7jcdr9u`:GitHub issue JoeanAmier/KS-Downloader#84(2026-11-02)中的取证样例链接。注意:这是"手机分享页域名"链接,不是 v.kuaishou.com 短码。唯一找到的 v.kuaishou.com 短码样本 `https://v.kuaishou.com/JHDxAtNN`(wzgrx/PureLive#150,2026-11-01)经实测是直播间链接,不是作品。
- 红果短剧 `https://novelquickapp.com/s/m416hx3H3LI/`:GitHub issue ShanGuoP/QMQ-SGLXQ#245(2026-11-17,《诱桃》剧集投稿,附海报)。
  红果分享口令标准格式(GitHub 多个 issue 可见,如 beilunyang/openhongguo#11):`漫剧《…》 - 免费好剧,尽在红果\n点击链接打开👉https://novelquickapp.com/s/<码>/\n复制本条消息后,打开「红果短剧App」后免费看全集~`

## 二、逐平台请求台账(解析探测计数)

### 抖音(解析探测 13 次,超出 12 次上限 1 次,多出的 1 次是一次填错 aweme_id 的调用;另媒体验证 6 次)

| # | 请求 | 结果 |
|---|---|---|
| 1 | v1 短链(禁跟随) | 302 → `https://www.iesdouyin.com/share/video/7717680352180866358/?…`(带 share_sign 等参数) |
| 2 | v1 分享页 `www.iesdouyin.com/share/video/{id}/`(iPhone UA,无 ttwid) | 200,`window._ROUTER_DATA` 存在,`loaderData["video_(id)/page"]` **只有壳**(无 videoInfoRes/item_list,filter_list 为空字符串),页面 69KB |
| 3 | ttwid 注册 POST ttwid.bytedance.com(自拼 payload aid=6383/service=www.douyin.com/mss_info) | 200 但 `status_code:1001 "parse params fail"` |
| 4 | v1 分享页重试(仍无 ttwid) | 同 #2,壳 |
| 5 | ttwid 注册(照抄 Zhalstar/astrbot_plugin_parser main 分支 parser.py 的 payload: aid=1768, service=www.iesdouyin.com, union=true, needFid=false, fid="") | 同样 `1001 parse params fail`,未获得 ttwid(该插件 2026-12-11 实测可用,差异可能在请求头集合,未能复现) |
| 6 | v1 分享页改用 iPhone OS 26_0 UA(parse-video 同款) | 仍为壳 |
| 7 | **v1 详情接口** `https://www.douyin.com/aweme/v1/web/aweme/detail/?device_platform=webapp&aid=6383&…&aweme_id=…`,头 `Origin: https://open.douyin.com` + `Referer: https://open.douyin.com/` + 桌面 Chrome UA,无 cookie 无签名 | **200,status_code=0,完整 aweme_detail**:desc、作者、时长 223902ms、封面、17 档 bit_rate(带文件大小)、bgm mp3、标签 5 个。配方来源:astrbot_plugin_parser#22(2026-12-11) |
| 8 | v2 短链 | 302 → id 7714628048619900195 |
| 9 | v2 分享页 | 壳(同 #2) |
| 10 | **v2 详情接口**(同 #7 配方) | 200 完整(desc/封面/16 档 bit_rate/标签/bgm) |
| 11 | 图集短链 `v.douyin.com/9fGB4FbpYj0/` | 302 → `www.iesdouyin.com/share/note/7716584581584361427/`(note 类型可直接从 302 路径识别) |
| 12 | 图集详情接口——**填错 id**(7717135589565606713,转录笔误) | 200 但 `aweme_detail:null, filter_reason:"core_dep"`(证据:本记录文字,raw 文件随后被 #13 覆盖) |
| 13 | **图集详情接口,正确 id 7716584581584361427** | 200 完整:aweme_type=68,desc,封面,music mp3,标签,images 数组(本样本实际只有 1 张图,见"不确定") |

媒体直连验证(media_probe.py,Range: bytes=0-1):
- v1 `play_addr` playwm→play 后直链,PC UA 无 Referer:**403 Forbidden(openresty)**;
  加 `Referer: https://www.douyin.com/` → **206 video/mp4,总长 6635003 字节**;仅换手机 UA 无 Referer → 仍 403。
- v2 play 直链,PC UA 无 Referer:206 video/mp4,总长 27311678 字节。
- 图集 images[0](webp,带 x-signature/x-expires):206 image/webp,总长 30298 字节。
- 图集 music(douyinstatic mp3):206 audio/mpeg,总长 390424 字节,无任何头要求。

### 快手(解析探测 7 次;媒体验证 2 次)

| # | 请求 | 结果 |
|---|---|---|
| 1 | `v.kuaishou.com/JHDxAtNN/`(PC UA) | 302 → `klsg24an.m.chenzhongtech.com/fw/live/…`(直播间短码,只验证了短链 302 行为) |
| 2-3 | 跟随 2 跳 | → `live.kuaishou.com/u/…` |
| 4 | 直播页 GET | 200,无 INIT_STATE(直播页,无作品数据,预期内) |
| 5 | `v.m.chenzhongtech.com/fw/photo/3xaqufpe7jcdr9u`(PC UA) | **302 → `www.kuaishou.com/short-video/3xaqufpe7jcdr9u?utm_source=app_share…`**:PC UA 会被送去看 PC 版页面 |
| 6 | `www.kuaishou.com/short-video/…`(PC UA) | 200 但正文 0 字节(空响应,未再重试;与 KS-Downloader#84"PC 页 __APOLLO_STATE__ 已无作品数据"一致,本次更糟——直接空 body) |
| 7 | **`v.m.chenzhongtech.com/fw/photo/3xaqufpe7jcdr9u`(手机 UA)** | **200,161913 字节,`window.INIT_STATE` 完整**:photo.caption="#赚钱小游戏 #热门小游戏 #左下角玩游戏 真的可以!",userName,timestamp,duration 39879ms,photoType=VIDEO,mainMvUrls 2 条(txmov2/tymov2.a.kwimgs.com mp4),coverUrls 2 条;服务端仅下发匿名 cookie `ssr_usehead` |

媒体直连验证:
- mainMvUrls[0] mp4,手机 UA 无 Referer:**206 video/mp4,总长 3701829 字节**;
- 同 URL,PC 桌面 UA 无 Referer:同样 206(该 CDN 不挑 UA,不需要 Referer)。

### 红果短剧(解析探测 5 次;媒体验证 1 次)

| # | 请求 | 结果 |
|---|---|---|
| 1 | `novelquickapp.com/s/m416hx3H3LI/` | 302 → `novelquickapp.com/hongguo/ug/pages/video-detail-share?…video_series_id=7704216043958324249…`(series_id 直接从 302 Location 拿到) |
| 2 | 落地页 GET(97KB) | SPA 壳;`_ROUTER_DATA` 只有 rpcRequestParams(series_id、aid=8662、encrypt_did 等)与 req 上下文,**无剧集数据** |
| 3 | **`hongguoduanju.com/detail?series_id=7704216043958324249`**(212KB) | **SSR 直出全部剧信息**:`seriesDetail{episode_cnt:75, accessible_episode_cnt:3, pay_type:0, series_id, series_name:"诱桃", series_cover, series_intro, tags[5], celebrities[]}`;meta description 含主演与剧情梗概;og:image 封面 |
| 4 | **`hongguoduanju.com/player/7704216043958324249`**(142KB) | **SSR 直出第 1 集 JSON-LD VideoObject**:`name:"诱桃 第1集"`,description,genre,thumbnailUrl,`contentUrl:"https://hongguoduanju.com/video/public/v1_YgufT0jK00-xmZ3BbuW7fYwC7WQ/360p.mp4"`,duration PT2M25S,width 360;另有 itemListElement 列出第2/3集播放页 URL(`/player/<sid>/v1_<episode token>`),seriesDetail 同 #3 |
| 5 | `hongguoduanju.com/player/<sid>/v1_1-eL75WpU5qFRfv1pR4ML5tGGEI`(第2集页,139KB) | 200,有剧信息,但**无 contentUrl/VideoObject**:第 2 集起的播放地址不由页面直出,由客户端 XHR 获取 |

媒体直连验证:
- 第1集 `contentUrl` mp4,PC UA 无 Referer:**206 video/mp4,总长 669282 字节**。360p 一档,URL 无签名参数。

## 三、yt-dlp 对照(每链接 1 次,`-m yt_dlp -J --no-warnings --skip-download`,不传 cookie)

| 链接 | 结果 |
|---|---|
| 抖音 v1 / v2 短链 | 失败:`Fresh cookies (not necessarily logged in) are needed` |
| 抖音图集短链 | 失败:302 落到 `/note/` 后 `Unsupported URL`(yt-dlp 无 note 提取器;本测试的自写链路可拿到) |
| 快手 m 域名作品链接 | 失败:302 到 `www.kuaishou.com/short-video/…` 后 `Unsupported URL` |
| hongguoduanju.com/player/<sid> | **通过**(exit=0,从页面 JSON-LD 解出标题与 mp4 直链) |

## 四、关键结论(事实)

1. **抖音:通**。分享短链 302 取 id 正常;作品全量元数据+多档视频直链可用"详情接口 + Origin/Referer open.douyin.com + 桌面 Chrome UA"匿名拿到,**不需要 cookie、不需要签名**。分享页 `_ROUTER_DATA` 内嵌数据路线在本网络环境下匿名拿不到 item_list(壳),与参考项目"带 ttwid 再请求一次"的做法未能复现(ttwid 注册接口对非浏览器请求回 1001)。视频直链需 `Referer: https://www.douyin.com/` 才稳(v1 无 Referer 403,v2 无 Referer 也通,因 CDN 主机不同)。
2. **快手:通(样本为 m 域名解析后链接)**。手机 UA 请求 `v.m.chenzhongtech.com/fw/photo/<id>` 一发即中,`window.INIT_STATE` 含标题/作者/时长/封面/2 条无签名 mp4 直链;CDN 直链不挑 UA、不需要 Referer。PC 版页面(`www.kuaishou.com/short-video`)匿名已拿不到数据。未拿到含有效视频作品的 v.kuaishou.com 短码样本,短码→302 行为本身已验证(直播间样本)。
3. **红果:部分通**。分享短链 → series_id 无需任何凭据;`hongguoduanju.com` 的 detail/player 页面 SSR 直出剧名、封面、简介、标签、主演、总集数、可免费看集数,以及**第 1 集的 360p mp4 公开直链**(Range 206 验证通过,无需任何头)。**第 2 集起的播放地址页面不直出**,需客户端接口;旁证(jackotom/hongguo-drama#95/#102"旧接口:播放接口空响应,可能是签名或设备鉴权问题"、beilunyang/openhongguo 源码 internal/protocol/sign/ 下 gorgon/helios/medusa/f13 签名模块、其 README"使用匿名设备发送所有请求"+可选外部 signer 服务)表明该接口需要设备注册+请求签名。按硬约束第 8 条,到签名门槛即停,未尝试伪造。

## 五、证据文件清单(均在 p1-douyin-kuaishou-hongguo/ 下)

- scripts/probe.py、scripts/media_probe.py(自写,Python 标准库)
- raw/douyin/:v1_01_shortlink.txt、v1_02_share.txt、v1_share2.txt、v1_open_detail.txt、v1_parsed.json、v2_01_shortlink.txt、v2_02_share.txt、v2_open_detail.txt、v2_parsed.json、g1_01_shortlink.txt、g1_open_detail.txt、g1_parsed.json、ttwid_register.txt(1001 响应)、ttwid_value.txt(空)
- raw/kuaishou/:ks_live_01_shortlink.txt、ks_live_01x_hop0.txt、ks_live_01x_hop1.txt、ks_live_02_page.txt、ks_photo_01_shortlink.txt、ks_photo_02_page.txt、ks_photo_mobile_photo.txt(INIT_STATE 全文)、ks_photo_parsed.json
- raw/hongguo/:hg1_01_shortlink.txt、hg1_02_hop.txt、hg1_router.json、hg_detail_01_shortlink.txt、hg_detail_02_hop.txt、hg_detail_router.json(seriesDetail 全文)、hg_player_01_shortlink.txt、hg_player_02_hop.txt、hg_player_router.json、hg_ep2_01_shortlink.txt、hg_ep2_02_hop.txt、hg_player_ldjson.json
- 所有 raw 文件头部为请求/响应元信息注释,正文截断上限 300KB,实际均未超限。

## 六、未验证 / 不确定

1. 抖音分享页 `_ROUTER_DATA` 壳化的根因(IP 风控 or UA or 缺 ttwid)未定位;astrbot_plugin_parser(2026-12-11)与 parse-video 均报告该路线配 ttwid 可用,本环境两次注册 ttwid 均 1001 失败,差异未查清(对方用 aiohttp + 完整 iOS 头组)。
2. 抖音图集样本 `9fGB4FbpYj0` 的 images 数组只有 1 张(该样本来自"多图只返回一张"的 bug 报告,但无法确认原帖实际张数),多图提取的完整性未用真正的多图帖验证。
3. 抖音 `bit_rate` 直链与图集图片 URL 带时效签名(x-expires 等),未测有效期长短;`/aweme/v1/play/?video_id=` 旧播放端点未测(参考项目 #22 报告对广告类作品为死链)。
4. 快手未测:v.kuaishou.com 短码落在**视频作品**(非直播)时的最终落地域名;图集类作品(atlas)提取路径在参考项目里有,本次样本为视频类未覆盖。
5. 红果第 2/3 免费(免费额度 accessible_episode_cnt=3)集的播放地址未通过任何匿名 HTTP 途径拿到;未分析其 JS bundle 寻找网页 XHR 端点(预算与约束考虑)。
6. 全部样本均来自 GitHub issue(2026-11 ~ 2026-12 的公开分享口令),非本机 App 现场分享;如需"用户从 App 分享→复制"的原始口令样本,需用户提供。

## 七、主线程复核更正(2026-12-13 21:10)

1. 第四节第 3 点和第五节文件清单里,把红果第 1 集播放地址的出处写成了 `hg_player_ldjson.json`。该文件实际只有 2 字节,是空的。真实出处是第 1 集页面的原始 HTML:`raw/hongguo/hg_player_02_hop.txt`,其中内嵌的 JSON-LD `VideoObject` 带 `contentUrl:"https://hongguoduanju.com/video/public/v1_YgufT0jK00-xmZ3BbuW7fYwC7WQ/360p.mp4"`。结论不变。
2. 本记录里的媒体直连验证(抖音 6 次、快手 2 次、红果 1 次)当时没有保存原始输出。主线程已重测抖音视频直链(无 Referer 403,带 Referer 206,总长 6635003)、快手视频直链(206,总长 3701829)、抖音图片(206)、红果第 1 集(206,总长 669282),原始输出见上级目录 `main-thread-recheck/media-recheck.log`,结果与本记录一致。
3. 抖音详情接口由主线程另请求了两次,均 HTTP 200、`status_code: 0`;原始返回见 `main-thread-recheck/douyin-detail-raw.json`。
