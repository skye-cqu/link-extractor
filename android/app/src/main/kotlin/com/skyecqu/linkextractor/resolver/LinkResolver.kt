package com.skyecqu.linkextractor.resolver

class LinkResolver(
    private val douyin: (String) -> ResolvedWork = DouyinParser()::resolve,
    private val kuaishou: (String) -> ResolvedWork = KuaishouParser()::resolve,
    private val bilibili: (String) -> ResolvedWork = BilibiliParser()::resolve,
    private val hongguo: (String) -> ResolvedWork = HongguoParser()::resolve,
    private val netease: (String) -> ResolvedWork = NeteaseParser()::resolve,
    private val qishui: (String) -> ResolvedWork = QishuiParser()::resolve,
    private val xiaoyuzhou: (String) -> ResolvedWork = XiaoyuzhouParser()::resolve,
    private val ximalaya: (String) -> ResolvedWork = XimalayaParser()::resolve,
    private val wechat: (String) -> ResolvedWork = WechatParser()::resolve,
) {
    fun resolve(input: String): ResolvedWork {
        val link = LinkInput.fromText(input)
        return when (link.platform) {
            Platform.DOUYIN -> douyin(link.url)
            Platform.KUAISHOU -> kuaishou(link.url)
            Platform.BILIBILI -> bilibili(link.url)
            Platform.HONGGUO -> hongguo(link.url)
            Platform.NETEASE -> netease(link.url)
            Platform.QISHUI -> qishui(link.url)
            Platform.XIAOYUZHOU -> xiaoyuzhou(link.url)
            Platform.XIMALAYA -> ximalaya(link.url)
            Platform.WECHAT -> wechat(link.url)
            Platform.XIAOHONGSHU -> throw ResolveException("小红书链接需要 App 分享 token，当前匿名无法解析")
        }
    }
}
