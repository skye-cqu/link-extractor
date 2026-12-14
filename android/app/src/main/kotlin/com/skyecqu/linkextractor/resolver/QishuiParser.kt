package com.skyecqu.linkextractor.resolver

import org.json.JSONObject

class QishuiParser(private val fetcher: HttpFetcher = HttpFetcher()) {
    fun resolve(input: String): ResolvedWork = parsePage(fetcher.get(input).body)

    fun parsePage(body: String): ResolvedWork {
        val root = runCatching { EmbeddedJson.firstObject(body, "_ROUTER_DATA") }.getOrElse {
            throw ResolveException("汽水音乐页面暂时无法解析")
        }
        val track = root.optJSONObject("loaderData")?.optJSONObject("track_page")
            ?.optJSONObject("audioWithLyricsOption")
            ?: throw ResolveException("汽水音乐歌曲暂时无法读取，可能已被删除或限制访问")
        if (track.optInt("status_code") != 0) {
            throw ResolveException("汽水音乐歌曲暂时无法读取，可能已被删除或限制访问")
        }
        val info = track.optJSONObject("trackInfo")
        val artist = track.optString("artistName")
        val album = info?.optJSONObject("album")?.optString("name").orEmpty()
        val lyrics = track.optJSONObject("lyrics")?.optJSONArray("sentences").orEmptyObjects()
            .map { it.optString("text") }
            .filter(String::isNotBlank)
            .joinToString("\n")
        val description = buildString {
            if (artist.isNotBlank()) append(artist)
            if (album.isNotBlank()) {
                if (isNotEmpty()) append(" · ")
                append(album)
            }
            if (lyrics.isNotBlank()) {
                if (isNotEmpty()) append('\n')
                append(lyrics)
            }
        }
        val tags = info?.optJSONArray("tags").orEmptyObjects()
            .mapNotNull { it.optJSONObject("first_level_tag")?.optString("tag_name") }
            .filter(String::isNotBlank)
            .distinct()
        val durationMs = info?.optLong("duration")?.takeIf { it > 0 }
            ?: (track.optDouble("duration") * 1000).toLong().takeIf { it > 0 }
        return ResolvedWork(
            platform = Platform.QISHUI.label,
            title = track.optString("trackName"),
            description = description,
            tags = tags,
            assets = emptyList(),
            durationMs = durationMs,
            coverUrl = track.optString("coverURL"),
            notice = "该歌曲匿名仅开放试听片段，当前不提供整曲下载",
        )
    }
}

private fun org.json.JSONArray?.orEmptyObjects(): List<JSONObject> {
    if (this == null) return emptyList()
    return (0 until length()).mapNotNull { optJSONObject(it) }
}
