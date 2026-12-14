package com.skyecqu.linkextractor.resolver

import org.jsoup.Jsoup
import org.jsoup.nodes.Document

class WechatParser(private val fetcher: HttpFetcher = HttpFetcher()) {
    fun resolve(input: String): ResolvedWork = parsePage(fetcher.get(input).body)

    fun parsePage(body: String): ResolvedWork {
        val document = Jsoup.parse(body)
        val content = document.selectFirst("#js_content")
        if (content == null) {
            val text = document.title() + document.body().text()
            if (text.contains("安全验证") || text.contains("请完成验证")) {
                throw ResolveException("公众号文章触发了安全验证，已停止解析")
            }
            throw ResolveException("公众号文章正文不可读，可能已被删除或限制访问")
        }
        val title = document.selectFirst("meta[property=og:title]")?.attr("content")
            ?.ifBlank { document.title() }
            ?: "公众号文章"
        val paragraphs = content.select("p").joinToString("\n") { it.text() }.trim()
        val description = paragraphs.ifBlank { content.text() }
        val images = content.select("img[data-src]").mapIndexedNotNull { index, image ->
            val url = image.attr("data-src")
            if (url.isBlank()) null else ResolvedImage(
                id = "wechat-image-$index",
                url = url,
            )
        }
        return ResolvedWork(
            platform = Platform.WECHAT.label,
            title = title,
            description = description,
            tags = emptyList(),
            assets = emptyList(),
            images = images,
            coverUrl = document.selectFirst("meta[property=og:image]")?.attr("content"),
        )
    }
}
