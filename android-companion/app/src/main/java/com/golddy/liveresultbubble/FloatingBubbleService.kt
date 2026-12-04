package com.golddy.liveresultbubble

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.ClipboardManager
import android.webkit.JavascriptInterface
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.IBinder
import android.provider.Settings
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.view.Window
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView

class FloatingBubbleService : Service() {
    private var windowManager: WindowManager? = null
    private var bubble: View? = null
    private var bubbleParams: WindowManager.LayoutParams? = null
    private var quickPanel: View? = null
    private var panelWebView: WebView? = null
    private var panelParams: WindowManager.LayoutParams? = null
    private var removeTarget: View? = null
    private var startX = 0
    private var startY = 0
    private var touchX = 0f
    private var touchY = 0f
    private val channelId = "live_result_bubble"

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
        startAsForeground()
        if (Settings.canDrawOverlays(this)) showBubble() else stopSelf()
    }

    private fun startAsForeground() {
        val openApp = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val notification = Notification.Builder(this, channelId)
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle("LIVE RESULT bubble is active")
            .setContentText("Tap the red LIVE bubble to update a result")
            .setContentIntent(openApp).setOngoing(true).build()
        if (Build.VERSION.SDK_INT >= 34) startForeground(101, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        else startForeground(101, notification)
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            manager.createNotificationChannel(NotificationChannel(channelId, "LIVE RESULT floating bubble", NotificationManager.IMPORTANCE_LOW))
        }
    }

    private fun overlayType(): Int =
        if (Build.VERSION.SDK_INT >= 26) WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        else @Suppress("DEPRECATION") WindowManager.LayoutParams.TYPE_PHONE

    private fun showBubble() {
        if (bubble != null) return
        windowManager = getSystemService(WINDOW_SERVICE) as WindowManager
        val view = TextView(this).apply {
            text = "LIVE"; textSize = 13f; setTextColor(Color.WHITE)
            gravity = Gravity.CENTER; typeface = Typeface.DEFAULT_BOLD
            background = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(0xFFD71920.toInt()); setStroke(dp(2), Color.WHITE) }
            elevation = dp(8).toFloat(); contentDescription = "Open LIVE RESULT quick update"
        }
        val params = WindowManager.LayoutParams(dp(58), dp(58), overlayType(),
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT).apply { gravity = Gravity.TOP or Gravity.START; x = dp(14); y = dp(180) }
        view.setOnTouchListener { v, event ->
            when (event.action) {
                MotionEvent.ACTION_DOWN -> { startX=params.x; startY=params.y; touchX=event.rawX; touchY=event.rawY; true }
                MotionEvent.ACTION_MOVE -> {
                    params.x=startX+(event.rawX-touchX).toInt()
                    params.y=startY+(event.rawY-touchY).toInt()
                    windowManager?.updateViewLayout(v,params)
                    showRemoveTarget()
                    true
                }
                MotionEvent.ACTION_UP -> {
                    val moved = kotlin.math.abs(event.rawX-touchX)>dp(8) || kotlin.math.abs(event.rawY-touchY)>dp(8)
                    val droppedOnRemove = isOverRemoveTarget(event.rawX,event.rawY)
                    hideRemoveTarget()
                    if (droppedOnRemove) {
                        getSharedPreferences("bubble",Context.MODE_PRIVATE).edit().putBoolean("enabled",false).apply()
                        stopSelf()
                    } else if (!moved) showQuickPanel()
                    true
                }
                MotionEvent.ACTION_CANCEL -> { hideRemoveTarget(); true }
                else -> false
            }
        }
        bubble=view; bubbleParams=params
        windowManager?.addView(view,params)
    }

    private fun showRemoveTarget() {
        if (removeTarget != null) return
        val target = TextView(this).apply {
            text = "✕  REMOVE"
            textSize = 15f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
            background = GradientDrawable().apply {
                setColor(0xFFD71920.toInt())
                cornerRadius = dp(28).toFloat()
                setStroke(dp(2),Color.WHITE)
            }
            elevation = dp(12).toFloat()
        }
        val params = WindowManager.LayoutParams(dp(156),dp(54),overlayType(),
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT).apply {
            gravity = Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
            y = dp(28)
        }
        try {
            windowManager?.addView(target,params)
            removeTarget = target
        } catch (_:Exception) { removeTarget = null }
    }

    private fun isOverRemoveTarget(rawX:Float,rawY:Float):Boolean {
        val screenW = resources.displayMetrics.widthPixels
        val screenH = resources.displayMetrics.heightPixels
        return rawY >= screenH - dp(110) &&
            rawX >= (screenW / 2f - dp(100)) &&
            rawX <= (screenW / 2f + dp(100))
    }

    private fun hideRemoveTarget() {
        removeTarget?.let { try { windowManager?.removeView(it) } catch (_:Exception) {} }
        removeTarget = null
    }

    private fun showQuickPanel() {
        if (quickPanel != null) { removeQuickPanel(); return }
        val prefs=getSharedPreferences("floating_panel",Context.MODE_PRIVATE)
        val dm=resources.displayMetrics
        val screenW=dm.widthPixels; val screenH=dm.heightPixels
        val minW=dp(250); val minH=dp(270)
        val width=prefs.getInt("width",minOf(dp(340),screenW-dp(20))).coerceIn(minW,(screenW-dp(16)).coerceAtLeast(minW))
        val height=prefs.getInt("height",dp(390)).coerceIn(minH,(screenH-dp(70)).coerceAtLeast(minH))
        val bp=bubbleParams
        val initialX=(bp?.x ?: dp(14)).coerceIn(0,(screenW-width).coerceAtLeast(0))
        val initialY=((bp?.y ?: dp(180))+dp(68)).coerceIn(dp(24),(screenH-height-dp(24)).coerceAtLeast(dp(24)))
        val params=WindowManager.LayoutParams(width,height,overlayType(),
            WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
            PixelFormat.TRANSLUCENT).apply {
                gravity=Gravity.TOP or Gravity.START
                x=initialX; y=initialY
                softInputMode=WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE
            }

        val card=LinearLayout(this).apply {
            orientation=LinearLayout.VERTICAL
            background=GradientDrawable().apply { setColor(Color.WHITE); cornerRadius=dp(18).toFloat(); setStroke(dp(1),0xFFE5E7EB.toInt()) }
            clipToOutline=true
            elevation=dp(16).toFloat()
        }
        val header=LinearLayout(this).apply {
            orientation=LinearLayout.HORIZONTAL; gravity=Gravity.CENTER_VERTICAL
            setPadding(dp(14),0,dp(6),0)
            background=GradientDrawable().apply {
                setColor(0xFFD71920.toInt()); cornerRadii=floatArrayOf(dp(18).toFloat(),dp(18).toFloat(),dp(18).toFloat(),dp(18).toFloat(),0f,0f,0f,0f)
            }
        }
        val title=TextView(this).apply {
            text="LIVE RESULT"; setTextColor(Color.WHITE); textSize=16f; typeface=Typeface.DEFAULT_BOLD
            gravity=Gravity.CENTER_VERTICAL
        }
        header.addView(title,LinearLayout.LayoutParams(0,dp(48),1f))
        val close=TextView(this).apply {
            text="✕"; textSize=20f; typeface=Typeface.DEFAULT_BOLD; setTextColor(Color.WHITE); gravity=Gravity.CENTER
            contentDescription="Close quick update panel"
        }
        header.addView(close,LinearLayout.LayoutParams(dp(44),dp(48)))
        card.addView(header,LinearLayout.LayoutParams(-1,dp(48)))

        val web=WebView(this).apply {
            setBackgroundColor(Color.WHITE)
            settings.javaScriptEnabled=true; settings.domStorageEnabled=true; settings.databaseEnabled=true
            settings.cacheMode=WebSettings.LOAD_DEFAULT
            addJavascriptInterface(ClipboardBridge(this@FloatingBubbleService), "AndroidClipboard")
            webViewClient=WebViewClient()
            webChromeClient=WebChromeClient()
        }
        panelWebView=web
        card.addView(web,LinearLayout.LayoutParams(-1,0,1f))

        val root=FrameLayout(this).apply { clipChildren=false; clipToPadding=false }
        root.addView(card,FrameLayout.LayoutParams(-1,-1))
        val grip=TextView(this).apply {
            text="◢"; textSize=22f; gravity=Gravity.CENTER; setTextColor(Color.WHITE)
            background=GradientDrawable().apply { setColor(0xFFD71920.toInt()); cornerRadii=floatArrayOf(dp(10).toFloat(),0f,0f,0f,0f,0f,0f,0f) }
            contentDescription="Resize quick update panel"
        }
        root.addView(grip,FrameLayout.LayoutParams(dp(34),dp(34),Gravity.BOTTOM or Gravity.END))

        header.setOnTouchListener { _,e ->
            when(e.action) {
                MotionEvent.ACTION_DOWN -> { startX=params.x; startY=params.y; touchX=e.rawX; touchY=e.rawY; true }
                MotionEvent.ACTION_MOVE -> {
                    params.x=(startX+(e.rawX-touchX).toInt()).coerceIn(0,(screenW-params.width).coerceAtLeast(0))
                    params.y=(startY+(e.rawY-touchY).toInt()).coerceIn(0,(screenH-params.height).coerceAtLeast(0))
                    try { windowManager?.updateViewLayout(root,params) } catch (_:Exception) {}
                    true
                }
                else -> true
            }
        }
        close.setOnClickListener { removeQuickPanel() }

        var initialW=width; var initialH=height; var rawX=0f; var rawY=0f
        grip.setOnTouchListener { _,e ->
            when(e.action) {
                MotionEvent.ACTION_DOWN -> { initialW=params.width; initialH=params.height; rawX=e.rawX; rawY=e.rawY; true }
                MotionEvent.ACTION_MOVE -> {
                    params.width=(initialW+(e.rawX-rawX).toInt()).coerceIn(minW,(screenW-dp(16)).coerceAtLeast(minW))
                    params.height=(initialH+(e.rawY-rawY).toInt()).coerceIn(minH,(screenH-dp(70)).coerceAtLeast(minH))
                    try { windowManager?.updateViewLayout(root,params) } catch (_:Exception) {}
                    true
                }
                MotionEvent.ACTION_UP -> { prefs.edit().putInt("width",params.width).putInt("height",params.height).apply(); true }
                MotionEvent.ACTION_CANCEL -> true
                else -> false
            }
        }

        quickPanel=root; panelParams=params
        try {
            windowManager?.addView(root,params)
            web.loadUrl("https://liveresult.in/quick-update.html?panel=1&v=6")
        } catch (_:Exception) { removeQuickPanel() }
    }

    private class ClipboardBridge(private val context: Context) {
        @JavascriptInterface
        fun pasteText(): String {
            return try {
                val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                val clip = clipboard.primaryClip
                if (clip != null && clip.itemCount > 0) clip.getItemAt(0).coerceToText(context)?.toString().orEmpty() else ""
            } catch (_: Exception) { "" }
        }
    }

    private fun removeQuickPanel() {
        quickPanel?.let { try { windowManager?.removeView(it) } catch (_:Exception) {} }
        quickPanel=null; panelParams=null
        panelWebView?.apply { stopLoading(); loadUrl("about:blank"); removeAllViews(); destroy() }
        panelWebView=null
    }

    private fun dp(value:Int):Int=(value*resources.displayMetrics.density).toInt()

    override fun onDestroy() {
        hideRemoveTarget()
        removeQuickPanel()
        bubble?.let { try { windowManager?.removeView(it) } catch (_:Exception) {} }
        bubble=null; bubbleParams=null
        super.onDestroy()
    }

    override fun onBind(intent:Intent?):IBinder?=null
}
