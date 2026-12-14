package com.skyecqu.linkextractor.resolver

import org.json.JSONObject

class KuaishouParser(private val fetcher: HttpFetcher = HttpFetcher()) {
    fun resolve(input: String): ResolvedWork {
        val first = fetcher.get(input)
        val pageUrl = first.finalUrl
        val id = Regex("""/(?:short-video|fw/photo)/([A-Za-z0-9_-]+)""").find(pageUrl)?.groupValues?.get(1)
        val page = if (id != null && pageUrl.contains("www.kuaishou.com")) {
            fetcher.get("https://v.m.chenzhongtech.com/fw/photo/$id").body
        } else {
            first.body
        }
        return parsePage(page)
    }

    fun parsePage(body: String): ResolvedWork {
        val root = runCatching { EmbeddedJson.firstObject(body, "window.INIT_STATE", "INIT_STATE") }
            .getOrElse { throw ResolveException("快手作品暂时无法读取，可能已被删除或需要验证") }
        val photo = root.keys().asSequence()
            .mapNotNull { root.optJSONObject(it) }
            .firstOrNull { it.optJSONObject("photo") != null }
            ?.optJSONObject("photo")
            ?: throw ResolveException("快手作品暂时无法读取，可能已被删除或需要验证")
        val caption = photo.optString("caption")
        val title = caption.lineSequence().firstOrNull()?.trim().orEmpty().ifEmpty { "快手作品" }
        val durationMs = photo.optLong("duration").takeIf { it > 0 }
        val cover = photo.firstString("coverUrls")

        val atlas = photo.optJSONObject("ext_params")?.optJSONObject("atlas")
        val cdn = atlas?.optString("cdn").orEmpty()
        val images = atlas?.optJSONArray("list").orEmptyStrings().mapIndexedNotNull { index, path ->
            if (path.isBlank()) null else ResolvedImage(
                id = "kuaishou-image-$index",
                url = if (path.startsWith("http")) path else "https://$cdn/$path",
            )
        }
        val assets = if (images.isEmpty()) {
            val url = photo.firstString("mainMvUrls")
            if (url.isBlank()) emptyList() else listOf(
                ResolvedAsset(
                    id = "kuaishou-video",
                    kind = "video",
                    title = title,
                    url = url,
                    headers = emptyMap(),
                    mime = "video/mp4",
                    quality = "原画",
                    durationMs = durationMs,
                )
            )
        } else emptyList()

        if (assets.isEmpty() && images.isEmpty()) {
            throw ResolveException("快手作品暂时无法读取，可能已被删除或需要验证")
        }
        return ResolvedWork(
            platform = Platform.KUAISHOU.label,
            title = title,
            description = caption,
            tags = emptyList(),
            assets = assets,
            images = images,
            durationMs = durationMs,
            coverUrl = cover,
        )
    }
}
