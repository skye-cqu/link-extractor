package com.skyecqu.linkextractor.resolver

import org.json.JSONObject
import org.jsoup.Jsoup

class XiaoyuzhouParser(private val fetcher: HttpFetcher = HttpFetcher()) {
    fun resolve(input: String): ResolvedWork = parsePage(fetcher.get(input).body)

    fun parsePage(body: String): ResolvedWork {
        val script = Jsoup.parse(body).selectFirst("script#__NEXT_DATA__")?.data()
            ?: throw ResolveException("小宇宙单集暂时无法读取，可能已被删除或需要验证")
        val root = runCatching { JSONObject(script) }.getOrElse {
            throw ResolveException("小宇宙单集数据无法解析")
        }
        val episode = root.optJSONObject("props")?.optJSONObject("pageProps")?.optJSONObject("episode")
            ?: throw ResolveException("小宇宙单集暂时无法读取，可能已被删除或需要验证")
        if (episode.optBoolean("isPrivateMedia") || episode.optString("payType") != "FREE") {
            throw ResolveException("这个单集需要付费或登录，当前只支持公开免费单集")
        }
        val url = episode.optJSONObject("enclosure")?.optString("url").orEmpty()
        if (url.isBlank()) throw ResolveException("小宇宙单集没有可用的公开音频")
        val shownotes = episode.optString("shownotes")
        val description = if (shownotes.isNotBlank()) {
            Jsoup.parse(shownotes).text()
        } else {
            episode.optString("description")
        }
        val durationMs = episode.optLong("duration").takeIf { it > 0 }?.times(1000)
        return ResolvedWork(
            platform = Platform.XIAOYUZHOU.label,
            title = episode.optString("title"),
            description = description,
            tags = emptyList(),
            assets = listOf(
                ResolvedAsset(
                    id = "xiaoyuzhou-${episode.optString("eid")}",
                    kind = "audio",
                    title = episode.optString("title"),
                    url = url,
                    headers = emptyMap(),
                    mime = "audio/mp4",
                    quality = "原音",
                    durationMs = durationMs,
                )
            ),
            durationMs = durationMs,
            coverUrl = episode.optJSONObject("image")?.optString("picUrl"),
        )
    }
}
