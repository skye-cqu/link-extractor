package com.skyecqu.linkextractor.media

import android.app.Activity
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.View
import android.widget.Button
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.annotation.OptIn
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.ResolvingDataSource
import androidx.media3.datasource.okhttp.OkHttpDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.transformer.Composition
import androidx.media3.transformer.EditedMediaItem
import androidx.media3.transformer.ExportException
import androidx.media3.transformer.ExportResult
import androidx.media3.transformer.ProgressHolder
import androidx.media3.transformer.Transformer
import androidx.media3.ui.PlayerView
import com.skyecqu.linkextractor.data.MediaDownloader
import com.skyecqu.linkextractor.data.MediaStoreExporter
import com.skyecqu.linkextractor.data.SerialTaskGate
import com.skyecqu.linkextractor.data.TaskRepository
import com.skyecqu.linkextractor.data.TrimRange
import com.skyecqu.linkextractor.resolver.HttpFetcher
import com.skyecqu.linkextractor.resolver.LinkResolver
import com.skyecqu.linkextractor.resolver.ResolvedAsset
import com.skyecqu.linkextractor.R
import java.io.File
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import okhttp3.OkHttpClient

/** 原生预览与片段裁剪：ExoPlayer 播放，Transformer 导出，MediaStore 发布 */
@OptIn(UnstableApi::class)
class MediaPreviewActivity : Activity() {
    private val executor = Executors.newSingleThreadExecutor()
    private val mainHandler = Handler(Looper.getMainLooper())
    private var player: ExoPlayer? = null
    private var transformer: Transformer? = null
    private var asset: ResolvedAsset? = null
    private var taskId = ""
    private var clipMode = false
    private var range = TrimRange(0, 1)
    private var saving = false
    private var destroyed = false
    private var progressCheck: Runnable? = null
    @Volatile private var gateHeld = false

    private lateinit var playerView: PlayerView
    private lateinit var loading: ProgressBar
    private lateinit var titleView: TextView
    private lateinit var trimControls: View
    private lateinit var rangeLabel: TextView
    private lateinit var timeline: TrimTimelineView
    private lateinit var playClip: Button
    private lateinit var saveClip: Button
    private lateinit var saveProgress: ProgressBar

    private val ticker = object : Runnable {
        override fun run() {
            val current = player?.currentPosition?.toInt() ?: 0
            timeline.setPosition(current)
            if (clipMode && current >= range.endMs) {
                player?.pause()
                player?.seekTo(range.endMs.toLong())
            }
            mainHandler.postDelayed(this, 100)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_media_preview)
        playerView = findViewById(R.id.playerView)
        loading = findViewById(R.id.loading)
        titleView = findViewById(R.id.previewTitle)
        trimControls = findViewById(R.id.trimControls)
        rangeLabel = findViewById(R.id.rangeLabel)
        timeline = findViewById(R.id.timeline)
        playClip = findViewById(R.id.playClip)
        saveClip = findViewById(R.id.saveClip)
        saveProgress = findViewById(R.id.saveProgress)

        taskId = intent.getStringExtra(EXTRA_TASK_ID).orEmpty()
        clipMode = intent.getStringExtra(EXTRA_MODE) == MODE_CLIP
        trimControls.visibility = if (clipMode) View.VISIBLE else View.GONE
        titleView.text = if (clipMode) "选择视频片段" else "作品预览"

        timeline.onRangeChanged = { updated ->
            range = updated
            updateRangeLabel()
        }
        timeline.onSeek = { position -> player?.seekTo(position.toLong()) }
        playClip.setOnClickListener { toggleClipPlayback() }
        saveClip.setOnClickListener { saveClip() }
        loadMedia()
    }

    private fun loadMedia() {
        if (taskId.isBlank()) {
            toast("缺少任务编号")
            finish()
            return
        }
        executor.execute {
            try {
                val record = TaskRepository.getInstance(applicationContext).getTask(taskId)
                    ?: throw IllegalArgumentException("任务不存在")
                val work = LinkResolver().resolve(record.input)
                val selected = work.assets.firstOrNull { it.id == intent.getStringExtra(EXTRA_ASSET_ID) }
                    ?: work.assets.firstOrNull()
                    ?: throw IllegalArgumentException("作品中没有可预览的视频或音频")
                asset = selected
                mainHandler.post {
                    if (isDestroyed) return@post
                    titleView.text = selected.title.ifBlank { work.title }
                    setupPlayer(selected)
                }
            } catch (error: Exception) {
                mainHandler.post {
                    if (isDestroyed) return@post
                    toast(error.message ?: "媒体加载失败，请重新识别")
                    finish()
                }
            }
        }
    }

    private fun setupPlayer(selected: ResolvedAsset) {
        val client = OkHttpClient.Builder()
            .followRedirects(true)
            .followSslRedirects(true)
            .connectTimeout(20, TimeUnit.SECONDS)
            .readTimeout(60, TimeUnit.SECONDS)
            .build()
        val httpFactory = OkHttpDataSource.Factory(client).setUserAgent(HttpFetcher.UA_MOBILE)
        val dataSourceFactory = ResolvingDataSource.Factory(httpFactory) { spec ->
            spec.withRequestHeaders(selected.headers)
        }
        val mediaSourceFactory = DefaultMediaSourceFactory(this).setDataSourceFactory(dataSourceFactory)
        val exoPlayer = ExoPlayer.Builder(this)
            .setMediaSourceFactory(mediaSourceFactory)
            .build()
        player = exoPlayer
        playerView.player = exoPlayer
        exoPlayer.addListener(object : Player.Listener {
            override fun onPlaybackStateChanged(playbackState: Int) {
                if (playbackState == Player.STATE_READY) {
                    loading.visibility = View.GONE
                    if (clipMode && range.endMs <= 1) {
                        val duration = exoPlayer.duration.takeIf { it > 0 }?.toInt()
                            ?: selected.durationMs?.toInt()
                            ?: 0
                        if (duration > 0) {
                            range = TrimRange(0, duration)
                            timeline.setDuration(duration)
                            updateRangeLabel()
                        }
                    }
                }
            }
        })
        exoPlayer.setMediaItem(MediaItem.fromUri(selected.url))
        exoPlayer.prepare()
        mainHandler.post(ticker)
    }

    private fun updateRangeLabel() {
        rangeLabel.text = "入点 ${formatMs(range.startMs)} · 出点 ${formatMs(range.endMs)}"
    }

    private fun toggleClipPlayback() {
        val exoPlayer = player ?: return
        if (exoPlayer.isPlaying) {
            exoPlayer.pause()
            playClip.text = "播放片段"
            return
        }
        val position = exoPlayer.currentPosition
        if (position < range.startMs || position >= range.endMs) {
            exoPlayer.seekTo(range.startMs.toLong())
        }
        exoPlayer.play()
        playClip.text = "暂停"
    }

    private fun saveClip() {
        if (saving) return
        val selected = asset ?: return
        if (range.endMs <= range.startMs) {
            toast("请选择至少 0.1 秒的片段")
            return
        }
        saving = true
        saveClip.isEnabled = false
        playClip.isEnabled = false
        saveProgress.visibility = View.VISIBLE
        saveProgress.progress = 0
        player?.pause()
        val source = File(cacheDir, "clip-source-${taskId}-${System.currentTimeMillis()}.mp4")
        executor.execute {
            synchronized(this) {
                SerialTaskGate.lock.lock()
                gateHeld = true
            }
            try {
                MediaDownloader().download(selected.url, selected.headers, source) { percent ->
                    mainHandler.post {
                        if (!isDestroyed && saving) saveProgress.progress = (percent * 0.6).toInt()
                    }
                }
                val output = File(cacheDir, "clip-${System.currentTimeMillis()}.mp4")
                mainHandler.post {
                    if (!isDestroyed && saving) startTransformer(source, output, selected)
                    else source.delete()
                }
            } catch (error: Exception) {
                source.delete()
                releaseGate()
                mainHandler.post {
                    if (isDestroyed) return@post
                    saving = false
                    saveClip.isEnabled = true
                    playClip.isEnabled = true
                    saveProgress.visibility = View.GONE
                    toast(error.message ?: "片段保存失败")
                }
            }
        }
    }

    private fun startTransformer(source: File, output: File, selected: ResolvedAsset) {
        output.delete()
        val clipping = MediaItem.ClippingConfiguration.Builder()
            .setStartPositionMs(range.startMs.toLong())
            .setEndPositionMs(range.endMs.toLong())
            .build()
        val input = MediaItem.Builder()
            .setUri(source.toURI().toString())
            .setClippingConfiguration(clipping)
            .build()
        val edited = EditedMediaItem.Builder(input).build()
        val exportTransformer = Transformer.Builder(this)
            .addListener(object : Transformer.Listener {
                override fun onCompleted(composition: Composition, result: ExportResult) {
                    releaseGate()
                    if (isDestroyed) {
                        source.delete()
                        output.delete()
                        return
                    }
                    executor.execute {
                        try {
                            val uri = MediaStoreExporter(applicationContext).export(
                                output,
                                "video",
                                selected.title,
                                "video/mp4",
                            )
                            source.delete()
                            output.delete()
                            mainHandler.post {
                                resetSaving()
                                toast("片段已保存到 Movies/链接提取/")
                                setResult(RESULT_OK, intent.putExtra(EXTRA_SAVED_URI, uri.toString()))
                            }
                        } catch (error: Exception) {
                            mainHandler.post {
                                resetSaving()
                                toast(error.message ?: "片段发布失败")
                            }
                        }
                    }
                }

                override fun onError(composition: Composition, result: ExportResult, exception: ExportException) {
                    source.delete()
                    output.delete()
                    releaseGate()
                    mainHandler.post {
                        if (isDestroyed) return@post
                        resetSaving()
                        toast(exception.message ?: "视频裁剪失败")
                    }
                }
            })
            .build()
        transformer = exportTransformer
        exportTransformer.start(edited, output.absolutePath)
        val check = object : Runnable {
            override fun run() {
                if (isDestroyed || !saving) return
                val holder = ProgressHolder()
                if (exportTransformer.getProgress(holder) == Transformer.PROGRESS_STATE_AVAILABLE) {
                    saveProgress.progress = 60 + (holder.progress * 0.4).toInt()
                }
                mainHandler.postDelayed(this, 150)
            }
        }
        progressCheck = check
        mainHandler.post(check)
    }

    @Synchronized
    private fun releaseGate() {
        if (gateHeld) {
            SerialTaskGate.lock.unlock()
            gateHeld = false
        }
    }

    private fun resetSaving() {
        saving = false
        progressCheck?.let(mainHandler::removeCallbacks)
        progressCheck = null
        saveClip.isEnabled = true
        playClip.isEnabled = true
        saveProgress.visibility = View.GONE
    }

    private fun toast(message: String) {
        Toast.makeText(this, message, Toast.LENGTH_LONG).show()
    }

    override fun onPause() {
        super.onPause()
        player?.pause()
        playClip.text = "播放片段"
    }

    override fun onDestroy() {
        destroyed = true
        mainHandler.removeCallbacks(ticker)
        progressCheck?.let(mainHandler::removeCallbacks)
        transformer?.cancel()
        releaseGate()
        player?.release()
        executor.shutdownNow()
        super.onDestroy()
    }

    companion object {
        const val EXTRA_TASK_ID = "task_id"
        const val EXTRA_ASSET_ID = "asset_id"
        const val EXTRA_MODE = "mode"
        const val EXTRA_SAVED_URI = "saved_uri"
        const val MODE_PREVIEW = "preview"
        const val MODE_CLIP = "clip"
    }
}

private fun formatMs(value: Int): String {
    val safe = value.coerceAtLeast(0)
    val minutes = safe / 60_000
    val seconds = (safe % 60_000) / 1_000
    val tenths = (safe % 1_000) / 100
    return "%02d:%02d.%d".format(minutes, seconds, tenths)
}
