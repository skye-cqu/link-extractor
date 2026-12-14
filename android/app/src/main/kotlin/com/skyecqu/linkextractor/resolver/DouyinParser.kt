package com.skyecqu.linkextractor.resolver

import org.json.JSONObject

class DouyinParser(
    private val fetcher: HttpFetcher = HttpFetcher(),
    private val detailUrlBuilder: (String) -> String = ::defaultDetailUrl,
) {
    fun resolve(input: String): ResolvedWork {
        val id = awemeId(input) ?: run {
            val page = fetcher.get(input).finalUrl
            awemeId(page) ?: throw ResolveException("没有识别到抖音作品编号，请使用作品分享链接")
        }
        val detail = fetcher.get(
            detailUrlBuilder(id),
            headers = mapOf(
                "Origin" to "https://open.douyin.com",
                "Referer" to "https://open.douyin.com/",
            ),
            userAgent = HttpFetcher.UA_PC,
        )
        return parseDetail(detail.body)
    }

    fun parseDetail(body: String): ResolvedWork {
        val root = runCatching { JSONObject(body) }.getOrElse {
            throw ResolveException("抖音返回的数据无法解析")
        }
        if (root.optInt("status_code") != 0) {
            throw ResolveException("抖音作品暂时无法读取，可能已被删除或限制访问")
        }
        val detail = root.optJSONObject("aweme_detail")
            ?: throw ResolveException("抖音作品暂时无法读取，可能已被删除或限制访问")
        val id = detail.optString("aweme_id")
        val description = detail.optString("desc")
        val firstLine = description.lineSequence().firstOrNull().orEmpty().trim()
        val title = when {
            firstLine.contains('？') -> firstLine.substringBefore('？') + "？"
            firstLine.contains('?') -> firstLine.substringBefore('?') + "?"
            firstLine.contains('。') -> firstLine.substringBefore('。') + "。"
            else -> firstLine
        }.ifEmpty { "抖音作品" }
        val tags = detail.optJSONArray("text_extra").orEmpty()
            .mapNotNull { it.optString("hashtag_name").takeIf(String::isNotBlank) }
            .distinct()
        val video = detail.optJSONObject("video")
        val durationMs = video?.optLong("duration")?.takeIf { it > 0 }
            ?: detail.optLong("duration").takeIf { it > 0 }

        val images = detail.optJSONArray("images").orEmpty().mapIndexedNotNull { index, item ->
            val url = item.optJSONArray("url_list").orEmpty().firstString()
            if (url.isBlank()) null else ResolvedImage(
                id = "$id-image-$index",
                url = url,
                width = item.optInt("width").takeIf { it > 0 },
                height = item.optInt("height").takeIf { it > 0 },
            )
        }

        val assets = buildList {
            if (images.isEmpty()) {
                val best = video?.optJSONArray("bit_rate").orEmpty()
                    .mapNotNull { it }
                    .maxByOrNull { it.optLong("bit_rate") }
                val address = best?.optJSONObject("play_addr")
                val mediaUrl = address?.optJSONArray("url_list").orEmpty().firstString()
                if (mediaUrl.isNotBlank()) {
                    add(
                        ResolvedAsset(
                            id = "$id-video-${best?.optString("gear_name").orEmpty()}",
                            kind = "video",
                            title = title,
                            url = mediaUrl.replace("playwm", "play"),
                            headers = mapOf("Referer" to "https://www.douyin.com/"),
                            mime = "video/mp4",
                            quality = best?.optString("gear_name").orEmpty()
                                .ifBlank { "${address?.optInt("height") ?: 0}p" },
                            size = address?.optLong("data_size")?.takeIf { it > 0 },
                            durationMs = durationMs,
                            width = address?.optInt("width")?.takeIf { it > 0 },
                            height = address?.optInt("height")?.takeIf { it > 0 },
                        )
                    )
                }
            }
            val musicUrl = detail.optJSONObject("music")
                ?.optJSONObject("play_addr")
                ?.optJSONArray("url_list").orEmpty().firstString()
            if (musicUrl.isNotBlank()) {
                add(
                    ResolvedAsset(
                        id = "$id-audio",
                        kind = "audio",
                        title = title,
                        url = musicUrl,
                        headers = emptyMap(),
                        mime = "audio/mpeg",
                        quality = "原音",
                        durationMs = durationMs,
                    )
                )
            }
        }

        if (assets.isEmpty() && images.isEmpty()) {
            throw ResolveException("抖音作品没有可用的公开媒体，可能仅自己可见")
        }
        val cover = video?.optJSONObject("cover")?.optJSONArray("url_list").orEmpty().firstString()
        return ResolvedWork(
            platform = Platform.DOUYIN.label,
            title = title,
            description = description,
            tags = tags,
            assets = assets,
            images = images,
            durationMs = durationMs,
            coverUrl = cover,
        )
    }
}

private fun awemeId(value: String): String? {
    val path = Regex("""/share/(?:video|note|slides)/(\d{15,25})""").find(value)?.groupValues?.get(1)
    val query = Regex("""[?&](?:modal_id|aweme_id)=(\d{15,25})""").find(value)?.groupValues?.get(1)
    return path ?: query
}

private fun defaultDetailUrl(id: String): String =
    "https://www.douyin.com/aweme/v1/web/aweme/detail/" +
        "?device_platform=webapp&aid=6383&channel=channel_pc_web&pc_client_type=1" +
        "&version_code=170400&browser_language=zh-CN&browser_platform=Win32" +
        "&browser_name=Chrome&browser_version=130.0.0.0&aweme_id=${urlEncode(id)}"

private fun org.json.JSONArray?.orEmpty(): org.json.JSONArray = this ?: org.json.JSONArray()

private fun org.json.JSONArray?.firstString(): String =
    if (this != null && length() > 0) optString(0) else ""

private fun <T> org.json.JSONArray.mapIndexedNotNull(transform: (Int, org.json.JSONObject) -> T?): List<T> {
    val result = mutableListOf<T>()
    for (index in 0 until length()) {
        val item = optJSONObject(index) ?: continue
        transform(index, item)?.let(result::add)
    }
    return result
}

private fun <T> org.json.JSONArray.mapNotNull(transform: (org.json.JSONObject) -> T?): List<T> {
    val result = mutableListOf<T>()
    for (index in 0 until length()) {
        val item = optJSONObject(index) ?: continue
        transform(item)?.let(result::add)
    }
    return result
}
