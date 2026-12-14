package com.skyecqu.linkextractor.resolver

import java.time.Duration
import org.json.JSONObject
import org.jsoup.Jsoup

internal fun hongguoSeriesId(value: String): String? =
    Regex("""[?&](?:video_)?series_id=(\d+)""").find(value)?.groupValues?.get(1)
        ?: Regex("""/player/(\d+)""").find(value)?.groupValues?.get(1)

class HongguoParser(
    private val fetcher: HttpFetcher = HttpFetcher(),
    private val playerUrl: (String) -> String = { id -> "https://hongguoduanju.com/player/$id" },
) {
    fun resolve(input: String): ResolvedWork {
        val page = fetcher.get(input)
        val seriesId = hongguoSeriesId(page.finalUrl)
            ?: throw ResolveException("没有识别到红果剧集编号，请使用剧集分享链接")
        val target = if (page.finalUrl.contains("/player/")) page.finalUrl else playerUrl(seriesId)
        return parsePage(fetcher.get(target).body)
    }

    fun parsePage(body: String): ResolvedWork {
        val document = Jsoup.parse(body)
        val video = document.select("script[type=application/ld+json]").mapNotNull { script ->
            val json = runCatching { JSONObject(script.data()) }.getOrNull() ?: return@mapNotNull null
            val type = json.optString("@type")
            if (type.contains("VideoObject")) json else null
        }.firstOrNull()
            ?: throw ResolveException("该剧集页面未公开播放地址，当前仅支持 SSR 直出的第 1 集")
        val mediaUrl = video.optString("contentUrl")
        if (mediaUrl.isBlank()) {
            throw ResolveException("该剧集页面未公开播放地址，当前仅支持 SSR 直出的第 1 集")
        }
        val router = runCatching { EmbeddedJson.firstObject(body, "_ROUTER_DATA") }.getOrNull()
        val series = router?.let(::findSeriesDetail)
        val title = series?.optString("series_name").orEmpty()
            .ifBlank { video.optString("name").substringBefore(' ') }
        val tags = series?.optJSONArray("tags").orEmptyStrings()
        val durationMs = runCatching { Duration.parse(video.optString("duration")).toMillis() }.getOrNull()
        val width = video.optInt("width").takeIf { it > 0 }
        return ResolvedWork(
            platform = Platform.HONGGUO.label,
            title = title,
            description = series?.optString("series_intro").orEmpty()
                .ifBlank { video.optString("description") },
            tags = tags,
            assets = listOf(
                ResolvedAsset(
                    id = "hongguo-${series?.optString("series_id").orEmpty()}-ep1",
                    kind = "video",
                    title = video.optString("name"),
                    url = mediaUrl,
                    headers = emptyMap(),
                    mime = "video/mp4",
                    quality = "${width ?: 360}p",
                    durationMs = durationMs,
                    width = width,
                )
            ),
            durationMs = durationMs,
            coverUrl = series?.optString("series_cover").orEmpty()
                .ifBlank { video.optString("thumbnailUrl") },
        )
    }

    private fun findSeriesDetail(value: JSONObject): JSONObject? {
        value.optJSONObject("seriesDetail")?.let { return it }
        value.keys().forEach { key ->
            val child = value.optJSONObject(key) ?: return@forEach
            findSeriesDetail(child)?.let { return it }
        }
        return null
    }
}
