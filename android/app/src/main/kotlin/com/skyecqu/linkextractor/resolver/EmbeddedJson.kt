package com.skyecqu.linkextractor.resolver

import org.json.JSONObject
import org.json.JSONTokener

internal object EmbeddedJson {
    fun firstObject(text: String, vararg markers: String): JSONObject {
        markers.forEach { marker ->
            val index = text.indexOf(marker)
            if (index < 0) return@forEach
            val start = index + marker.length
            val payload = text.substring(start).trimStart().removePrefix("=").trimStart()
            val value = runCatching { JSONTokener(payload).nextValue() }.getOrNull()
            if (value is JSONObject) return value
        }
        throw ResolveException("页面里没有可解析的作品数据")
    }
}

internal fun JSONObject.arrayObjects(name: String): List<JSONObject> {
    val array = optJSONArray(name) ?: return emptyList()
    return (0 until array.length()).mapNotNull(array::optJSONObject)
}

internal fun JSONObject.firstString(name: String): String =
    arrayObjects(name).firstOrNull()?.optString("url").orEmpty()

internal fun org.json.JSONArray?.orEmptyStrings(): List<String> {
    if (this == null) return emptyList()
    return (0 until length()).mapNotNull { optString(it).takeIf(String::isNotBlank) }
}
