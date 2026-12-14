package com.skyecqu.linkextractor

import android.os.Bundle
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(LinkExtractorPlugin::class.java)
        super.onCreate(savedInstanceState)
    }
}
