package com.skyecqu.linkextractor.data

import com.skyecqu.linkextractor.resolver.HttpFetcher
import com.skyecqu.linkextractor.resolver.ResolveException
import com.skyecqu.linkextractor.resolver.isLocalAddress
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.TimeUnit
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.OkHttpClient
import okhttp3.Request

data class MediaDownloadResult(
    val file: File,
    val totalBytes: Long,
    val resumed: Boolean,
)

/** 流式下载到应用缓存；失败时保留 .part，下次可续传 */
class MediaDownloader(private val client: OkHttpClient = defaultClient()) {
    fun download(
        url: String,
        headers: Map<String, String>,
        destination: File,
        onProgress: (Int) -> Unit = {},
    ): MediaDownloadResult {
        var current = url.toHttpUrlOrNull()
            ?: throw ResolveException("媒体链接格式不正确")
        if (isLocalAddress(current.host)) {
            throw ResolveException("不支持本机或内网媒体地址")
        }
        var redirects = 0
        destination.parentFile?.mkdirs()
        val existing = if (destination.exists()) destination.length() else 0L
        var append = existing > 0L

        while (true) {
            val builder = Request.Builder()
                .url(current)
                .header("User-Agent", HttpFetcher.UA_MOBILE)
                .header("Accept-Language", "zh-CN,zh;q=0.9")
                .header("Accept", "*/*")
            if (append) builder.header("Range", "bytes=$existing-")
            headers.forEach { (name, value) -> builder.header(name, value) }
            val response = client.newCall(builder.build()).execute()
            response.use {
                if (response.isRedirect) {
                    if (++redirects > MAX_REDIRECTS) {
                        throw ResolveException("媒体链接跳转次数过多，请稍后重试")
                    }
                    val location = response.header("Location")
                        ?: throw ResolveException("媒体链接跳转地址缺失")
                    val next = current.resolve(location)
                        ?: throw ResolveException("媒体链接跳转地址无效")
                    if (isLocalAddress(next.host)) {
                        throw ResolveException("媒体链接跳转到了不允许的地址")
                    }
                    current = next
                    continue
                }
                if (response.code == 429) {
                    throw ResolveException("下载请求过于频繁，请稍后重试（HTTP 429）")
                }
                if (response.code == 416 && append) {
                    destination.delete()
                    return download(url, headers, destination, onProgress)
                }
                if (response.code !in listOf(200, 206)) {
                    throw ResolveException("媒体下载失败（HTTP ${response.code}），请稍后重试")
                }
                val contentType = response.header("Content-Type")?.substringBefore(';')?.lowercase()
                if (contentType == "text/html" || contentType == "application/xhtml+xml") {
                    throw ResolveException("媒体地址返回了网页，可能已失效，请重新识别")
                }
                if (response.code == 200) append = false
                if (response.code == 206 && !append) {
                    throw ResolveException("服务器返回了无效的分段响应")
                }

                val body = response.body ?: throw ResolveException("媒体内容为空")
                val contentRange = response.header("Content-Range")
                val total = contentRange?.substringAfter('/', "")?.toLongOrNull()
                    ?: response.header("Content-Length")?.toLongOrNull()
                    ?: 0L
                val base = if (append) existing else 0L
                var copied = 0L
                var lastPercent = -1
                FileOutputStream(destination, append).use { output ->
                    body.byteStream().use { input ->
                        val buffer = ByteArray(DEFAULT_BUFFER_SIZE)
                        while (true) {
                            val read = input.read(buffer)
                            if (read < 0) break
                            output.write(buffer, 0, read)
                            copied += read
                            if (total > 0L) {
                                val percent = (((base + copied) * 100L) / total).toInt().coerceIn(0, 100)
                                if (percent != lastPercent) {
                                    lastPercent = percent
                                    onProgress(percent)
                                }
                            }
                        }
                    }
                }
                if (total > 0L && base + copied != total) {
                    throw ResolveException("媒体下载不完整，请重试")
                }
                onProgress(100)
                return MediaDownloadResult(destination, total, append)
            }
        }
    }

    companion object {
        private const val MAX_REDIRECTS = 5

        private fun defaultClient(): OkHttpClient = OkHttpClient.Builder()
            .followRedirects(false)
            .followSslRedirects(false)
            .connectTimeout(20, TimeUnit.SECONDS)
            .readTimeout(60, TimeUnit.SECONDS)
            .build()
    }
}
