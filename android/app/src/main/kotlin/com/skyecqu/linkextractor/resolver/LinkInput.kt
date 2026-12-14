package com.skyecqu.linkextractor.resolver

import java.net.URI
import java.net.URLEncoder
import java.nio.charset.StandardCharsets

enum class Platform(val label: String, private vararg val hosts: String) {
    QISHUI("汽水音乐", "qishui.douyin.com", "music.douyin.com"),
    DOUYIN("抖音", "douyin.com", "iesdouyin.com"),
    KUAISHOU("快手", "kuaishou.com", "gifshow.com", "chenzhongtech.com"),
    BILIBILI("哔哩哔哩", "bilibili.com", "b23.tv"),
    HONGGUO("红果短剧", "novelquickapp.com", "hongguo.com", "hongguoduanju.com"),
    XIAOHONGSHU("小红书", "xiaohongshu.com", "xhslink.com"),
    WECHAT("微信公众号", "mp.weixin.qq.com"),
    XIAOYUZHOU("小宇宙", "xiaoyuzhoufm.com"),
    XIMALAYA("喜马拉雅", "ximalaya.com"),
    NETEASE("网易云音乐", "music.163.com", "163cn.tv");

    fun matches(host: String): Boolean = hosts.any { host == it || host.endsWith(".$it") }

    companion object {
        fun fromHost(host: String): Platform? = entries.firstOrNull { it.matches(host) }
    }
}

data class LinkInput(val url: String, val platform: Platform) {
    companion object {
        private val URL_IN_TEXT = Regex("""https?://[^\s<>"'，。；、！？（）【】]+""", RegexOption.IGNORE_CASE)
        private val TRAILING_PUNCTUATION = Regex("""[)\].,:;!?。，:;！？]+$""")

        fun fromText(text: String): LinkInput {
            val match = URL_IN_TEXT.find(text)
                ?: throw ResolveException("没有识别到链接，请检查后重试")
            val url = match.value.replace(TRAILING_PUNCTUATION, "")
            val uri = runCatching { URI(url) }.getOrNull()
                ?: throw ResolveException("链接格式不正确，请检查后重试")
            if (uri.scheme !in listOf("http", "https") || uri.host.isNullOrBlank()) {
                throw ResolveException("链接格式不正确，请检查后重试")
            }
            val host = uri.host.lowercase().trim('[', ']')
            if (isLocalAddress(host)) {
                throw ResolveException("不支持本机或内网地址，请使用公开分享链接")
            }
            val platform = Platform.fromHost(host)
                ?: throw ResolveException("暂不支持该平台，请使用支持的分享链接")
            return LinkInput(url, platform)
        }
    }
}

internal fun isLocalAddress(host: String): Boolean {
    if (host == "localhost" || host.endsWith(".local") || host.endsWith(".localhost")) return true
    if (!host.matches(Regex("""\d{1,3}(?:\.\d{1,3}){3}"""))) return false
    val parts = host.split(".").map(String::toInt)
    return parts.any { it !in 0..255 } ||
        parts[0] == 0 || parts[0] == 10 || parts[0] == 127 ||
        (parts[0] == 169 && parts[1] == 254) ||
        (parts[0] == 172 && parts[1] in 16..31) ||
        (parts[0] == 192 && parts[1] == 168)
}

internal fun urlEncode(value: String): String =
    URLEncoder.encode(value, StandardCharsets.UTF_8.toString())
