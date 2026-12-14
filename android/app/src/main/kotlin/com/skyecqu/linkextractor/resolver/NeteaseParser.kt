package com.skyecqu.linkextractor.resolver

import org.json.JSONObject

class NeteaseParser(
    private val fetcher: HttpFetcher = HttpFetcher(),
    private val detailUrl: (Long) -> String = { id ->
        "https://music.163.com/api/song/detail?id=$id&ids=%5B$id%5D"
    },
    private val lyricUrl: (Long) -> String = { id ->
        "https://music.163.com/api/song/lyric?id=$id&lv=-1&tv=-1"
    },
    private val outerUrl: (Long) -> String = { id ->
        "https://music.163.com/song/media/outer/url?id=$id.mp3"
    },
) {
    fun resolve(input: String): ResolvedWork {
        val id = songId(input) ?: run {
            val page = fetcher.get(input).finalUrl
            songId(page) ?: throw ResolveException("没有识别到网易云歌曲编号，请使用歌曲分享链接")
        }
        val referer = mapOf("Referer" to "http://music.163.com/api/")
        val detail = fetcher.get(detailUrl(id), headers = referer).body
        ensureFree(JSONObject(detail))
        val lyric = fetcher.get(lyricUrl(id), headers = referer).body
        val media = fetcher.resolveFinalUrl(outerUrl(id), headers = referer)
        return parse(detail, lyric, media)
    }

    fun parse(detailBody: String, lyricBody: String, mediaUrl: String): ResolvedWork {
        val song = song(JSONObject(detailBody))
        ensureFree(JSONObject(detailBody))
        val artists = song.arrayObjects("artists").joinToString(" / ") { it.optString("name") }
        val album = song.optJSONObject("album")?.optString("name").orEmpty()
        val lyric = JSONObject(lyricBody).optJSONObject("lrc")?.optString("lyric").orEmpty()
        val description = buildString {
            if (artists.isNotBlank()) append(artists)
            if (album.isNotBlank()) {
                if (isNotEmpty()) append(" · ")
                append(album)
            }
            if (lyric.isNotBlank()) {
                if (isNotEmpty()) append('\n')
                append(lyric)
            }
        }
        return ResolvedWork(
            platform = Platform.NETEASE.label,
            title = song.optString("name"),
            description = description,
            tags = emptyList(),
            assets = listOf(
                ResolvedAsset(
                    id = "netease-${song.optLong("id")}",
                    kind = "audio",
                    title = song.optString("name"),
                    url = mediaUrl,
                    headers = emptyMap(),
                    mime = "audio/mpeg",
                    quality = "标准",
                    durationMs = song.optLong("duration").takeIf { it > 0 },
                )
            ),
            durationMs = song.optLong("duration").takeIf { it > 0 },
            coverUrl = song.optJSONObject("album")?.optString("picUrl"),
        )
    }

    private fun song(root: JSONObject): JSONObject =
        root.optJSONArray("songs")?.optJSONObject(0)
            ?: throw ResolveException("网易云歌曲暂时无法读取，可能已被删除或限制访问")

    private fun ensureFree(root: JSONObject) {
        val fee = song(root).optInt("fee")
        if (fee !in setOf(0, 8)) {
            throw ResolveException("这首歌需要会员，当前只支持匿名可播放的免费歌曲")
        }
    }

    private fun songId(value: String): Long? {
        val direct = Regex("""[?&]id=(\d+)""").find(value)?.groupValues?.get(1)
        val path = Regex("""/song/(\d+)""").find(value)?.groupValues?.get(1)
        return (direct ?: path)?.toLongOrNull()
    }
}
