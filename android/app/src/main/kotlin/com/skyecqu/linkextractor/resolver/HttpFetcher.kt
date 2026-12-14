package com.skyecqu.linkextractor.resolver

import java.io.ByteArrayOutputStream
import java.io.InputStream
import java.nio.charset.Charset
import java.util.concurrent.TimeUnit
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.OkHttpClient
import okhttp3.Request

data class HttpResult(
    val statusCode: Int,
    val body: String,
    val finalUrl: String,
)

data class MediaProbe(
    val statusCode: Int,
    val contentType: String?,
    val contentLength: Long,
    val finalUrl: String,
)

internal fun readBounded(source: InputStream, maxBytes: Int): ByteArray {
    require(maxBytes >= 0)
    val output = ByteArrayOutputStream()
    val buffer = ByteArray(8 * 1024)
    while (output.size() <= maxBytes) {
        val remaining = maxBytes + 1 - output.size()
        val count = source.read(buffer, 0, minOf(buffer.size, remaining))
        if (count == -1) break
        output.write(buffer, 0, count)
    }
    return output.toByteArray()
}

class HttpFetcher(private val client: OkHttpClient = defaultClient()) {
    fun get(
        url: String,
        headers: Map<String, String> = emptyMap(),
        userAgent: String = UA_MOBILE,
    ): HttpResult {
        var current = url.toHttpUrlOrNull()
            ?: throw ResolveException("链接格式不正确，请检查后重试")
        val originalHost = current.host
        var redirects = 0
        while (true) {
            val builder = Request.Builder()
                .url(current)
                .header("User-Agent", userAgent)
                .header("Accept-Language", "zh-CN,zh;q=0.9")
                .header("Accept", "*/*")
            headers.forEach { (name, value) -> builder.header(name, value) }
            val response = client.newCall(builder.build()).execute()
            response.use {
                if (response.isRedirect) {
                    if (++redirects > MAX_REDIRECTS) {
                        throw ResolveException("链接跳转次数过多，请检查后重试")
                    }
                    val location = response.header("Location")
                        ?: throw ResolveException("链接跳转地址缺失，请检查后重试")
                    val next = current.resolve(location)
                        ?: throw ResolveException("链接跳转地址无效，请检查后重试")
                    if (next.host != originalHost && isLocalAddress(next.host)) {
                        throw ResolveException("链接跳转到了不允许的地址")
                    }
                    current = next
                    continue
                }
                if (response.code == 429) {
                    throw ResolveException("请求过于频繁，请稍后重试（HTTP 429）")
                }
                if (!response.isSuccessful) {
                    throw ResolveException("链接请求失败（HTTP ${response.code}），请稍后重试")
                }
                val source = response.body?.byteStream()
                    ?: return HttpResult(response.code, "", current.toString())
                val bytes = readBounded(source, MAX_BODY_BYTES)
                if (bytes.size > MAX_BODY_BYTES) {
                    throw ResolveException("页面内容过大，暂时无法解析")
                }
                val charset: Charset = response.body?.contentType()?.charset(Charsets.UTF_8)
                    ?: Charsets.UTF_8
                return HttpResult(response.code, String(bytes, charset), current.toString())
            }
        }
    }

    fun resolveFinalUrl(
        url: String,
        headers: Map<String, String> = emptyMap(),
        userAgent: String = UA_MOBILE,
    ): String = probeMedia(url, headers, userAgent).finalUrl

    fun probeMedia(
        url: String,
        headers: Map<String, String> = emptyMap(),
        userAgent: String = UA_MOBILE,
    ): MediaProbe {
        var current = url.toHttpUrlOrNull()
            ?: throw ResolveException("链接格式不正确，请检查后重试")
        val originalHost = current.host
        var redirects = 0
        while (true) {
            val builder = Request.Builder()
                .url(current)
                .header("User-Agent", userAgent)
                .header("Accept-Language", "zh-CN,zh;q=0.9")
                .header("Accept", "*/*")
                .header("Range", "bytes=0-0")
            headers.forEach { (name, value) -> builder.header(name, value) }
            val response = client.newCall(builder.build()).execute()
            response.use {
                if (response.isRedirect) {
                    if (++redirects > MAX_REDIRECTS) {
                        throw ResolveException("链接跳转次数过多，请检查后重试")
                    }
                    val location = response.header("Location")
                        ?: throw ResolveException("链接跳转地址缺失，请检查后重试")
                    val next = current.resolve(location)
                        ?: throw ResolveException("链接跳转地址无效，请检查后重试")
                    if (next.host != originalHost && isLocalAddress(next.host)) {
                        throw ResolveException("链接跳转到了不允许的地址")
                    }
                    current = next
                    continue
                }
                if (response.code == 429) {
                    throw ResolveException("请求过于频繁，请稍后重试（HTTP 429）")
                }
                if (!response.isSuccessful) {
                    throw ResolveException("链接请求失败（HTTP ${response.code}），请稍后重试")
                }
                val contentRange = response.header("Content-Range")
                val total = contentRange?.substringAfter('/', "")?.toLongOrNull()
                    ?: response.header("Content-Length")?.toLongOrNull()
                    ?: 0L
                return MediaProbe(
                    statusCode = response.code,
                    contentType = response.header("Content-Type")?.substringBefore(';'),
                    contentLength = total,
                    finalUrl = current.toString(),
                )
            }
        }
    }

    companion object {
        const val UA_MOBILE =
            "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 " +
                "(KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1"
        const val UA_PC =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
                "(KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36"
        const val MAX_BODY_BYTES = 8 * 1024 * 1024
        private const val MAX_REDIRECTS = 5

        private fun defaultClient(): OkHttpClient = OkHttpClient.Builder()
            .followRedirects(false)
            .followSslRedirects(false)
            .connectTimeout(20, TimeUnit.SECONDS)
            .readTimeout(30, TimeUnit.SECONDS)
            .callTimeout(45, TimeUnit.SECONDS)
            .build()
    }
}
