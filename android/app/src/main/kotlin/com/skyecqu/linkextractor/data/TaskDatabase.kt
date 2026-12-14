package com.skyecqu.linkextractor.data

import android.content.Context
import androidx.sqlite.db.SupportSQLiteDatabase
import androidx.sqlite.db.SupportSQLiteOpenHelper
import androidx.sqlite.db.framework.FrameworkSQLiteOpenHelperFactory

object TaskDatabase {
    private const val NAME = "link_extractor.db"

    fun create(context: Context): SupportSQLiteOpenHelper = create(context, NAME)

    fun createInMemory(context: Context): SupportSQLiteOpenHelper = create(context, null)

    private fun create(context: Context, name: String?): SupportSQLiteOpenHelper {
        val configuration = SupportSQLiteOpenHelper.Configuration.builder(context)
            .name(name)
            .callback(callback)
            .build()
        return FrameworkSQLiteOpenHelperFactory().create(configuration)
    }

    private val callback = object : SupportSQLiteOpenHelper.Callback(1) {
        override fun onCreate(db: SupportSQLiteDatabase) {
            db.execSQL(
                """
                CREATE TABLE tasks (
                    id TEXT PRIMARY KEY NOT NULL,
                    status TEXT NOT NULL,
                    created_at INTEGER NOT NULL,
                    updated_at INTEGER NOT NULL,
                    json TEXT NOT NULL
                )
                """.trimIndent()
            )
            db.execSQL("CREATE INDEX index_tasks_created_at ON tasks(created_at DESC)")
            db.execSQL("CREATE INDEX index_tasks_status ON tasks(status)")
            db.execSQL(
                """
                CREATE TABLE transcript_segments (
                    task_id TEXT NOT NULL,
                    segment_index INTEGER NOT NULL,
                    start_ms INTEGER,
                    end_ms INTEGER,
                    speaker TEXT,
                    text TEXT NOT NULL,
                    PRIMARY KEY(task_id, segment_index),
                    FOREIGN KEY(task_id) REFERENCES tasks(id) ON DELETE CASCADE
                )
                """.trimIndent()
            )
        }

        override fun onUpgrade(db: SupportSQLiteDatabase, oldVersion: Int, newVersion: Int) {
            db.execSQL("DROP TABLE IF EXISTS transcript_segments")
            db.execSQL("DROP TABLE IF EXISTS tasks")
            onCreate(db)
        }

        override fun onOpen(db: SupportSQLiteDatabase) {
            super.onOpen(db)
            db.execSQL("PRAGMA foreign_keys=ON")
        }
    }
}
