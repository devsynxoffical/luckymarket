package com.lakkimarket.app

import android.os.Build
import android.view.WindowManager
import androidx.core.view.WindowCompat
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(
            flutterEngine.dartExecutor.binaryMessenger,
            "com.lakkimarket.app/system_bars",
        ).setMethodCallHandler { call, result ->
            if (call.method == "setSystemBars") {
                val statusBarColor = (call.argument<Number>("statusBarColor"))?.toInt()
                val navBarColor = (call.argument<Number>("navBarColor"))?.toInt()
                val lightStatusIcons = call.argument<Boolean>("lightStatusIcons") ?: false
                val lightNavIcons = call.argument<Boolean>("lightNavIcons") ?: false

                runOnUiThread {
                    val w = window
                    w.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS)
                    @Suppress("DEPRECATION")
                    if (statusBarColor != null) {
                        w.statusBarColor = statusBarColor
                    }
                    @Suppress("DEPRECATION")
                    if (navBarColor != null) {
                        w.navigationBarColor = navBarColor
                    }
                    val controller = WindowCompat.getInsetsController(w, w.decorView)
                    // lightStatusIcons = true means white icons -> lightStatusBars = false
                    controller.isAppearanceLightStatusBars = !lightStatusIcons
                    controller.isAppearanceLightNavigationBars = !lightNavIcons
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        w.isNavigationBarContrastEnforced = false
                    }
                }
                result.success(null)
            } else {
                result.notImplemented()
            }
        }
    }
}
