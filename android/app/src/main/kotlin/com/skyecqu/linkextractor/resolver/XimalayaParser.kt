package com.skyecqu.linkextractor.resolver

import org.json.JSONObject

class XimalayaParser(
    private val fetcher: HttpFetcher = HttpFetcher(),
    private val trackUrl: (Long) -> String = { id -> "https://m.ximalaya.com/tracks/$id.json" },
) {
    fun resolve(input: String): ResolvedWork {
        val page = fetcher.get(input)
        val id = Regex("""/sound/(\d+)""").find(page.finalUrl)?.groupValues?.get(1)?.toLongOrNull()
            ?: throw ResolveException("没有识别到喜马拉雅声音编号，请使用声音分享链接")
        return parse(fetcher.get(trackUrl(id)).body)
    }

    fun parse(body: String): ResolvedWork {
        val track = JSONObject(body)
        if (track.optBoolean("is_paid")) {
            throw ResolveException("这个声音需要付费，当前只支持公开免费声音")
        }
        val url = track.optString("play_path_64").ifBlank { track.optString("play_path") }
        if (url.isBlank()) throw ResolveException("喜马拉雅声音没有可用的公开音频")
        val durationMs = track.optLong("duration").takeIf { it > 0 }?.times(1000)
        return ResolvedWork(
            platform = Platform.XIMALAYA.label,
            title = track.optString("title"),
            description = track.optString("intro"),
            tags = emptyList(),
            assets = listOf(
                ResolvedAsset(
                    id = "ximalaya-${track.optLong("id")}",
                    kind = "audio",
                    title = track.optString("title"),
                    url = url,
                    headers = emptyMap(),
                    mime = "audio/mp4",
                    quality = "64kbps",
                    durationMs = durationMs,
                )
            ),
            durationMs = durationMs,
            coverUrl = track.optString("cover_url"),
        )
    }
}
