package com.skyecqu.linkextractor.resolver

data class ResolvedAsset(
    val id: String,
    val kind: String,
    val title: String,
    val url: String,
    val headers: Map<String, String>,
    val mime: String,
    val quality: String,
    val size: Long? = null,
    val durationMs: Long? = null,
    val width: Int? = null,
    val height: Int? = null,
    val expiresAt: Long? = null,
)

data class ResolvedImage(
    val id: String,
    val url: String,
    val headers: Map<String, String> = emptyMap(),
    val width: Int? = null,
    val height: Int? = null,
)

data class ResolvedWork(
    val platform: String,
    val title: String,
    val description: String,
    val tags: List<String>,
    val assets: List<ResolvedAsset>,
    val images: List<ResolvedImage> = emptyList(),
    val durationMs: Long? = null,
    val coverUrl: String? = null,
    val notice: String? = null,
)

class ResolveException(message: String, cause: Throwable? = null) : Exception(message, cause)
