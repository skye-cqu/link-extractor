package com.skyecqu.linkextractor.resolver

import org.json.JSONObject

class BilibiliParser(
    private val fetcher: HttpFetcher = HttpFetcher(),
    private val viewUrl: (String) -> String = { bvid ->
        "https://api.bilibili.com/x/web-interface/view?bvid=${urlEncode(bvid)}"
    },
    private val tagsUrl: (String) -> String = { bvid ->
        "https://api.bilibili.com/x/tag/archive/tags?bvid=${urlEncode(bvid)}"
    },
    private val playUrl: (String, Long) -> String = { bvid, cid ->
        "https://api.bilibili.com/x/player/playurl?bvid=${urlEncode(bvid)}&cid=$cid&qn=64&fnval=16&fourk=1"
    },
) {
    fun resolve(input: String): ResolvedWork {
        val page = fetcher.get(input, userAgent = HttpFetcher.UA_PC)
        val bvid = Regex("""BV[0-9A-Za-z]{10}""").find(page.finalUrl)?.value
            ?: throw ResolveException("没有识别到哔哩哔哩作品编号，请使用视频分享链接")
        val view = fetcher.get(viewUrl(bvid), userAgent = HttpFetcher.UA_PC).body
        val viewData = JSONObject(view).optJSONObject("data")
            ?: throw ResolveException("哔哩哔哩作品暂时无法读取，可能已被删除或限制访问")
        val cid = viewData.optLong("cid")
        val tags = fetcher.get(tagsUrl(bvid), userAgent = HttpFetcher.UA_PC).body
        val play = fetcher.get(playUrl(bvid, cid), userAgent = HttpFetcher.UA_PC).body
        return parse(view, tags, play)
    }

    fun parse(viewBody: String, tagsBody: String, playBody: String): ResolvedWork {
        val viewRoot = JSONObject(viewBody)
        if (viewRoot.optInt("code") != 0) {
            throw ResolveException("哔哩哔哩作品暂时无法读取，可能已被删除或限制访问")
        }
        val view = viewRoot.optJSONObject("data")
            ?: throw ResolveException("哔哩哔哩作品暂时无法读取，可能已被删除或限制访问")
        val playRoot = JSONObject(playBody)
        if (playRoot.optInt("code") != 0) {
            throw ResolveException("哔哩哔哩播放地址暂时不可用，请稍后重试")
        }
        val dash = playRoot.optJSONObject("data")?.optJSONObject("dash")
            ?: throw ResolveException("哔哩哔哩没有返回可用的公开播放地址")
        val title = view.optString("title")
        val durationMs = view.optLong("duration").takeIf { it > 0 }?.times(1000)
        val video = dash.arrayObjects("video").maxByOrNull { it.optInt("height") }
        val audio = dash.arrayObjects("audio").maxByOrNull { it.optInt("bandwidth") }
        val assets = buildList {
            video?.optString("baseUrl")?.takeIf(String::isNotBlank)?.let { url ->
                add(
                    ResolvedAsset(
                        id = "${view.optString("bvid")}-video",
                        kind = "video",
                        title = title,
                        url = url,
                        headers = mapOf("Referer" to "https://www.bilibili.com/"),
                        mime = "video/mp4",
                        quality = "${video.optInt("height")}p",
                        durationMs = durationMs,
                        width = video.optInt("width").takeIf { it > 0 },
                        height = video.optInt("height").takeIf { it > 0 },
                    )
                )
            }
            audio?.optString("baseUrl")?.takeIf(String::isNotBlank)?.let { url ->
                add(
                    ResolvedAsset(
                        id = "${view.optString("bvid")}-audio",
                        kind = "audio",
                        title = title,
                        url = url,
                        headers = mapOf("Referer" to "https://www.bilibili.com/"),
                        mime = "audio/mp4",
                        quality = "${audio.optInt("bandwidth") / 1000}kbps",
                        durationMs = durationMs,
                    )
                )
            }
        }
        if (assets.isEmpty()) throw ResolveException("哔哩哔哩没有返回可用的公开播放地址")
        val tagRoot = JSONObject(tagsBody)
        val tags = tagRoot.optJSONArray("data").orEmptyObjects()
            .map { it.optString("tag_name") }
            .filter(String::isNotBlank)
        return ResolvedWork(
            platform = Platform.BILIBILI.label,
            title = title,
            description = view.optString("desc"),
            tags = tags,
            assets = assets,
            durationMs = durationMs,
            coverUrl = view.optString("pic").replace("http://", "https://"),
        )
    }
}

private fun org.json.JSONArray?.orEmptyObjects(): List<JSONObject> {
    if (this == null) return emptyList()
    return (0 until length()).mapNotNull { optJSONObject(it) }
}
