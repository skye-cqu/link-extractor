package com.skyecqu.linkextractor.data

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertFalse
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [29])
class ModelConfigStoreTest {
    private lateinit var context: Context
    private lateinit var store: ModelConfigStore

    @Before
    fun setUp() {
        context = ApplicationProvider.getApplicationContext()
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().commit()
        store = ModelConfigStore(context, FakeCrypto())
    }

    @After
    fun tearDown() {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().commit()
    }

    @Test
    fun `配置加密保存且共享偏好中不出现密钥`() {
        val config = JSONObject()
            .put("provider", "openai")
            .put("baseUrl", "https://api.openai.com/v1")
            .put("apiKey", "sk-test-secret")
            .put("transcribeModel", "whisper-1")

        store.save(config)
        val loaded = store.load()

        assertEquals("sk-test-secret", loaded?.getString("apiKey"))
        val raw = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("payload", "").orEmpty()
        assertFalse(raw.contains("sk-test-secret"))
        assertTrue(raw.isNotBlank())
    }

    @Test
    fun `损坏的配置返回空值`() {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putString("payload", "not-base64")
            .commit()

        assertNull(store.load())
    }

    private class FakeCrypto : ConfigCrypto {
        override fun encrypt(bytes: ByteArray): ByteArray = bytes.map { (it.toInt() xor 0x5a).toByte() }.toByteArray()
        override fun decrypt(bytes: ByteArray): ByteArray = bytes.map { (it.toInt() xor 0x5a).toByte() }.toByteArray()
    }

    companion object {
        private const val PREFS = "model_config_secure"
    }
}
