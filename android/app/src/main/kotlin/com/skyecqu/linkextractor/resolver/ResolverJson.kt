package com.skyecqu.linkextractor.resolver

import org.json.JSONArray
import org.json.JSONObject

fun ResolvedWork.toJsonObject(): JSONObject = JSONObject().apply {
    put("platform", platform)
    put("title", title)
    put("description", description)
    put("tags", JSONArray(tags))
    put("assets", JSONArray().apply {
        assets.forEach { asset ->
            put(JSONObject().apply {
                put("id", asset.id)
                put("kind", asset.kind)
                put("title", asset.title)
                put("url", asset.url)
                put("headers", JSONObject(asset.headers))
                put("mime", asset.mime)
                put("quality", asset.quality)
                asset.size?.let { put("size", it) }
                asset.durationMs?.let { put("durationMs", it) }
                asset.width?.let { put("width", it) }
                asset.height?.let { put("height", it) }
                asset.expiresAt?.let { put("expiresAt", it) }
            })
        }
    })
    put("images", JSONArray().apply {
        images.forEach { image ->
            put(JSONObject().apply {
                put("id", image.id)
                put("url", image.url)
                put("headers", JSONObject(image.headers))
                image.width?.let { put("width", it) }
                image.height?.let { put("height", it) }
            })
        }
    })
    durationMs?.let { put("durationMs", it) }
    coverUrl?.let { put("coverUrl", it) }
    notice?.let { put("notice", it) }
}
