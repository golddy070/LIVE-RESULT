package com.golddy.liveresultbubble

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

class MainActivity : Activity() {
    private val requestOverlay = 4102
    private val prefs by lazy { getSharedPreferences("bubble", MODE_PRIVATE) }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val layout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(28, 36, 28, 36)
        }
        layout.addView(TextView(this).apply {
            text = "LIVE RESULT"
            textSize = 26f
            setTextColor(0xFFD71920.toInt())
            gravity = Gravity.CENTER
            setPadding(0, 0, 0, 18)
            typeface = android.graphics.Typeface.DEFAULT_BOLD
        })
        layout.addView(TextView(this).apply {
            text = "Enable the floating bubble. It stays above other apps and opens the Quick Result page in Chrome when tapped. Sign in to the admin website in Chrome first."
            textSize = 16f
            gravity = Gravity.CENTER
            setPadding(0, 0, 0, 28)
        })
        layout.addView(Button(this).apply {
            text = "ENABLE FLOATING BUBBLE"
            setOnClickListener { enableBubble() }
        })
        layout.addView(Button(this).apply {
            text = "STOP FLOATING BUBBLE"
            setOnClickListener {
                prefs.edit().putBoolean("enabled", false).apply()
                stopService(Intent(this@MainActivity, FloatingBubbleService::class.java))
            }
        })
        setContentView(layout)
        if (prefs.getBoolean("enabled", false) && Settings.canDrawOverlays(this)) startBubbleService()
    }

    private fun enableBubble() {
        if (!Settings.canDrawOverlays(this)) {
            val intent = Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName"))
            startActivityForResult(intent, requestOverlay)
            return
        }
        if (Build.VERSION.SDK_INT >= 33) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 4103)
        }
        prefs.edit().putBoolean("enabled", true).apply()
        startBubbleService()
    }

    private fun startBubbleService() {
        val intent = Intent(this, FloatingBubbleService::class.java)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) startForegroundService(intent) else startService(intent)
    }

    @Deprecated("Deprecated in Android API, retained for compatibility")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == requestOverlay && Settings.canDrawOverlays(this)) {
            prefs.edit().putBoolean("enabled", true).apply()
            startBubbleService()
        }
    }
}