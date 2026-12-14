package com.skyecqu.linkextractor.media

import android.app.Activity
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.widget.Button
import android.widget.ImageView
import android.widget.TextView
import android.widget.Toast
import coil3.load
import coil3.network.NetworkHeaders
import coil3.network.httpHeaders
import coil3.request.crossfade
import coil3.request.error
import com.skyecqu.linkextractor.R
import com.skyecqu.linkextractor.data.TaskRepository
import com.skyecqu.linkextractor.resolver.LinkResolver
import com.skyecqu.linkextractor.resolver.ResolvedImage
import java.util.concurrent.Executors

/** 图集预览：Coil 负责解码降采样、缓存和取消，避免一次加载全部原图 */
class ImagePreviewActivity : Activity() {
    private val executor = Executors.newSingleThreadExecutor()
    private val mainHandler = Handler(Looper.getMainLooper())
    private var images = emptyList<ResolvedImage>()
    private var position = 0

    private lateinit var titleView: TextView
    private lateinit var imageView: ImageView
    private lateinit var previous: Button
    private lateinit var next: Button

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_image_preview)
        titleView = findViewById(R.id.imagePreviewTitle)
        imageView = findViewById(R.id.imagePreview)
        previous = findViewById(R.id.imagePrevious)
        next = findViewById(R.id.imageNext)
        previous.setOnClickListener { show(position - 1) }
        next.setOnClickListener { show(position + 1) }
        loadImages()
    }

    private fun loadImages() {
        val taskId = intent.getStringExtra(EXTRA_TASK_ID).orEmpty()
        if (taskId.isBlank()) {
            toast("缺少任务编号")
            finish()
            return
        }
        val requested = intent.getIntArrayExtra(EXTRA_IMAGE_INDEXES)?.toList().orEmpty()
        executor.execute {
            try {
                val record = TaskRepository.getInstance(applicationContext).getTask(taskId)
                    ?: throw IllegalArgumentException("任务不存在")
                val all = LinkResolver().resolve(record.input).images
                val selected = if (requested.isEmpty()) {
                    all
                } else {
                    requested.distinct().sorted()
                        .mapNotNull { index -> all.getOrNull(index - 1) }
                }
                if (selected.isEmpty()) throw IllegalArgumentException("没有可预览的图片")
                images = selected
                mainHandler.post {
                    if (isDestroyed) return@post
                    show(0)
                }
            } catch (error: Exception) {
                mainHandler.post {
                    if (isDestroyed) return@post
                    toast(error.message ?: "图片加载失败，请重新识别")
                    finish()
                }
            }
        }
    }

    private fun show(index: Int) {
        if (images.isEmpty()) return
        position = index.coerceIn(images.indices)
        val image = images[position]
        titleView.text = "${position + 1} / ${images.size}"
        previous.isEnabled = position > 0
        next.isEnabled = position < images.lastIndex
        val headers = NetworkHeaders.Builder().apply {
            image.headers.forEach { (name, value) -> set(name, value) }
        }.build()
        imageView.load(image.url) {
            httpHeaders(headers)
            crossfade(true)
            error(android.R.drawable.ic_menu_report_image)
        }
    }

    private fun toast(message: String) {
        Toast.makeText(this, message, Toast.LENGTH_LONG).show()
    }

    override fun onDestroy() {
        executor.shutdownNow()
        super.onDestroy()
    }

    companion object {
        const val EXTRA_TASK_ID = "task_id"
        const val EXTRA_IMAGE_INDEXES = "image_indexes"
    }
}
