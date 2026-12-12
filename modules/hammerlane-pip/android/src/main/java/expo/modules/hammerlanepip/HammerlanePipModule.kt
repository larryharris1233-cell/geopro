package expo.modules.hammerlanepip

import android.app.Activity
import android.app.PictureInPictureParams
import android.content.pm.PackageManager
import android.graphics.Point
import android.os.Build
import android.util.Rational
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.lang.ref.WeakReference
import java.lang.reflect.InvocationHandler
import java.lang.reflect.Proxy

/**
 * Picture-in-picture for the navigation map (build #19).
 *
 * The manifest half (android:supportsPictureInPicture on the main
 * activity) lives in plugins/withPip.js — the android/ folder is
 * generated, so nothing native is edited by hand.
 *
 * JS arms PiP only while turn-by-turn navigation is running. When
 * the activity then leaves the foreground (Home, app switch), it
 * shrinks into the floating window instead of disappearing, and a
 * tap on the window brings the full app back.
 *
 * Build #33 (Austin, Nov 21, 2026): MANUAL ENTRY ONLY. In #32
 * the app kept dropping into the small floating window when he
 * merely touched things — the pause-hook entry below plus
 * Android 12+ auto-enter turned every transient pause (system
 * dialogs, gesture blips) into a shrink. Both automatic paths
 * are now OFF: the pause hook no longer enters PiP, and the
 * params always carry setAutoEnterEnabled(false). The window
 * shrinks only when JS calls enterPip() from the explicit PiP
 * button on the Map screen; tapping the floating window still
 * restores full screen.
 */
class HammerlanePipModule : Module() {
  @Volatile
  private var armed = false

  // Build #57: the activity the PiP-mode listener is registered
  // on (weak — a recreated activity registers afresh and the old
  // one is free to die), and the listener proxy itself, kept so
  // registration happens once per activity.
  private var pipListenerActivity: WeakReference<Activity>? = null
  private var pipListenerProxy: Any? = null

  private fun emitPipModeChanged(isInPip: Boolean) {
    try {
      sendEvent("onPipModeChanged", mapOf("isInPip" to isInPip))
    } catch (e: Exception) {
      // No JS observer yet — the state is still readable via
      // isInPip()/windowState() when JS comes up.
    }
  }

  /**
   * Build #57: register an AndroidX OnPictureInPictureModeChanged
   * listener on the activity and forward every flip as the
   * `onPipModeChanged` event — the system's own signal, delivered
   * at the moment of the transition.
   *
   * Why this is not a plain call: ReactActivity extends
   * AppCompatActivity (a ComponentActivity), so the listener API
   * EXISTS at runtime — but this module's compile classpath only
   * exposes androidx.core:core-ktx (expo-modules-core's own
   * build.gradle), which does not carry ComponentActivity, so a
   * direct reference does not compile. The registration therefore
   * goes through reflection: find the public
   * addOnPictureInPictureModeChangedListener method on the
   * activity's class, build the androidx.core.util.Consumer it
   * wants as a dynamic proxy, and invoke. Every step is guarded;
   * any failure leaves the JS poll as the (weaker) backstop,
   * exactly as before.
   */
  private fun ensurePipModeListener(activity: Activity) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    if (pipListenerActivity?.get() === activity && pipListenerProxy != null) {
      return
    }
    try {
      val activityRef = WeakReference(activity)
      val consumerClass = Class.forName("androidx.core.util.Consumer")
      var proxyRef: Any? = null
      val handler = InvocationHandler { _, method, args ->
        when (method.name) {
          "accept" -> {
            val info = args?.firstOrNull()
            var value: Boolean? = null
            if (info != null) {
              try {
                value = info.javaClass
                  .getMethod("isInPictureInPictureMode")
                  .invoke(info) as? Boolean
              } catch (e: Exception) {
                value = null
              }
            }
            if (value == null) {
              value = activityRef.get()?.isInPictureInPictureMode ?: false
            }
            emitPipModeChanged(value)
            null
          }
          "hashCode" -> System.identityHashCode(proxyRef)
          "equals" -> false
          "toString" -> "HammerlanePipModeListener"
          else -> null
        }
      }
      val proxy = Proxy.newProxyInstance(
        consumerClass.classLoader ?: activity.javaClass.classLoader,
        arrayOf(consumerClass),
        handler,
      )
      proxyRef = proxy
      val methods = activity.javaClass.methods.filter {
        it.name == "addOnPictureInPictureModeChangedListener"
      }
      val twoArg = methods.firstOrNull { it.parameterCount == 2 }
      val oneArg = methods.firstOrNull { it.parameterCount == 1 }
      when {
        twoArg != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P -> {
          twoArg.invoke(activity, activity.mainExecutor, proxy)
        }
        oneArg != null -> oneArg.invoke(activity, proxy)
        twoArg != null -> return
        else -> return
      }
      pipListenerActivity = activityRef
      pipListenerProxy = proxy
    } catch (e: Exception) {
      // Reflection path unavailable on this device/build — the
      // JS poll remains as the backstop. Never fail PiP over it.
    }
  }

  private fun pipParams(): PictureInPictureParams {
    // Build #32 (item 1): the aspect flips from landscape 16:10
    // to PORTRAIT 10:13. The app is a portrait app and the map
    // lives in its upper ~2/3; a landscape PiP window letterboxes
    // that portrait content and the slice Austin kept getting
    // was the BOTTOM strip (his Nov 20 report, after build #31's
    // source-rect attempt didn't fix it: "when I minimize the
    // screen it still just showing the bottom part"). A portrait
    // window frames the map stack the way the app actually lays
    // out. 10:13 sits inside Android's PiP aspect limits
    // (1:2.39 … 2.39:1).
    // Build #58: Austin loves the #57 PiP but asked for it "a
    // little bigger." Android gives an app no absolute PiP
    // size — the system derives the default window from the
    // aspect ratio — so the window grows by widening the
    // portrait aspect a notch: 10:13 → 10:12 (still well
    // inside the 1:2.39 … 2.39:1 limits). On API 31+ the
    // EXPANDED aspect ratio is set to the same value, so the
    // system's expanded-PiP affordance opens the same larger
    // framing instead of a different one.
    val builder = PictureInPictureParams.Builder()
      .setAspectRatio(Rational(10, 12))
    // Build #30 (item 13): aim the PiP transition at the MAP
    // area — the window minus its bottom strip, where the tab
    // bar lives. Austin's Nov 16 screenshot showed the floating
    // window framing the bottom tab-bar strip instead of the
    // map; the source-rect hint is the system's own mechanism
    // for naming which part of the window the mini window is
    // about, and the JS side now swaps to the map-only layout
    // for any shrunken window (see map.tsx). Best-effort: any
    // failure just leaves the hint unset.
    // Build #32: the hint is now measured from the activity's
    // CONTENT VIEW (its real global visible rect) instead of
    // raw display metrics — display pixels include the status
    // and navigation bars the app never draws in, which skewed
    // the #30/#31 hint off the map. The rect is the content's
    // top 82% (the map region above the tab-bar strip), in the
    // absolute screen coordinates setSourceRectHint expects.
    try {
      val activity = appContext.currentActivity
      if (activity != null) {
        val content = activity.window?.decorView?.findViewById<android.view.View>(
          android.R.id.content
        )
        val rect = android.graphics.Rect()
        val visible = content?.getGlobalVisibleRect(rect) ?: false
        if (visible && rect.width() > 0 && rect.height() > 0) {
          builder.setSourceRectHint(
            android.graphics.Rect(
              rect.left,
              rect.top,
              rect.right,
              rect.top + (rect.height() * 0.82).toInt()
            )
          )
        } else {
          val metrics = activity.resources.displayMetrics
          val w = metrics.widthPixels
          val h = metrics.heightPixels
          if (w > 0 && h > 0) {
            builder.setSourceRectHint(
              android.graphics.Rect(0, 0, w, (h * 0.82).toInt())
            )
          }
        }
      }
    } catch (e: Exception) {
      // Hint is a nicety — PiP itself must not fail over it.
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      // Build #33: auto-enter is OFF for good (see the class
      // note) — the system must never glide into PiP on its own;
      // only the explicit enterPip() call shrinks the window.
      builder.setAutoEnterEnabled(false)
      builder.setSeamlessResizeEnabled(true)
      // Build #58: expanded PiP (API 31+) at the same aspect
      // as the standard window (see the aspect note above).
      builder.setExpandedAspectRatio(Rational(10, 12))
    }
    return builder.build()
  }

  private fun tryEnterPip(): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return false
    val activity = appContext.currentActivity ?: return false
    if (activity.isFinishing || activity.isDestroyed) return false
    if (activity.isInPictureInPictureMode) return true
    return try {
      activity.enterPictureInPictureMode(pipParams())
    } catch (e: Exception) {
      false
    }
  }

  override fun definition() = ModuleDefinition {
    Name("HammerlanePip")

    // Build #57: the PiP-mode event (see ensurePipModeListener).
    Events("onPipModeChanged")

    OnStartObserving {
      appContext.currentActivity?.let { ensurePipModeListener(it) }
    }

    // Build #33: the OnActivityEntersBackground auto-entry that
    // used to live here is REMOVED — it fired on any transient
    // pause while navigating and shrank the app when Austin was
    // just touching things. PiP entry is manual only now, via
    // the enterPip function below (the Map screen's PiP button).

    // Build #32: every time the activity comes back to the
    // foreground while PiP is armed, re-apply the params — the
    // portrait aspect + content-measured source rect are then
    // always fresh when the next minimize gesture lands, instead
    // of depending on when JS last toggled the armed flag.
    OnActivityEntersForeground {
      // Build #57: every foreground return is a chance to make
      // sure the PiP-mode listener rides the CURRENT activity
      // (it may have been recreated since the last registration).
      appContext.currentActivity?.let { ensurePipModeListener(it) }
      if (armed && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        val activity = appContext.currentActivity
        if (activity != null && !activity.isFinishing) {
          try {
            activity.setPictureInPictureParams(pipParams())
          } catch (e: Exception) {
            // The pause-path entry in tryEnterPip still works
            // without pre-applied params.
          }
        }
      }
    }

    Function("isSupported") {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return@Function false
      val context = appContext.reactContext ?: return@Function false
      context.packageManager.hasSystemFeature(
        PackageManager.FEATURE_PICTURE_IN_PICTURE
      )
    }

    Function("setArmed") { next: Boolean ->
      armed = next
      appContext.currentActivity?.let { ensurePipModeListener(it) }
      // Pre-apply the params so Android 12+ auto-enter is ready
      // before the home gesture happens.
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        val activity = appContext.currentActivity
        if (activity != null && !activity.isFinishing) {
          try {
            activity.setPictureInPictureParams(pipParams())
          } catch (e: Exception) {
            // The pause-path entry in tryEnterPip still works
            // without pre-applied params.
          }
        }
      }
    }

    Function("enterPip") {
      appContext.currentActivity?.let { ensurePipModeListener(it) }
      tryEnterPip()
    }

    // Build #21: JS polls this while navigating to drive the
    // nav-only PiP layout (map + compact turn banner only).
    Function("isInPip") {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return@Function false
      val activity = appContext.currentActivity ?: return@Function false
      if (activity.isFinishing || activity.isDestroyed) return@Function false
      activity.isInPictureInPictureMode
    }

    // Build #23: Samsung (and a few other OEMs) DON'T use system
    // picture-in-picture when the driver shrinks the app — One UI
    // puts it in a freeform "pop-up view" window instead, where
    // isInPictureInPictureMode stays false forever (builds #21/#22
    // keyed their whole mini layout off it, so their swap never
    // fired on Larry's phone). Multi-window mode + a window notably
    // smaller than the physical screen is the reliable signal for
    // BOTH window kinds, so JS polls this too and treats either as
    // "minimized".
    Function("windowState") {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N) return@Function null
      val activity = appContext.currentActivity ?: return@Function null
      if (activity.isFinishing || activity.isDestroyed) return@Function null
      val inPipMode =
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
          activity.isInPictureInPictureMode
      val multi = activity.isInMultiWindowMode
      // Build #56: the SCREEN size must come from the physical
      // display, never activity.resources.displayMetrics — in a
      // Samsung freeform/pop-up window those metrics describe the
      // WINDOW, so screen and window compared equal and the JS
      // minimized detector never fired (the #55 PiP tab-bar bug).
      var screenW = activity.resources.displayMetrics.widthPixels
      var screenH = activity.resources.displayMetrics.heightPixels
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        try {
          // Build #57: maximumWindowMetrics read from the ACTIVITY
          // context is not a reliable physical-screen size — the
          // WindowManager docs define it as the largest POTENTIAL
          // window for that context, and in multi-window it can
          // track the activity's own window instead of the panel
          // (the CTS multi-window tests note exactly this). In a
          // Samsung pop-up window that made "screen" == window, so
          // the JS minimized test compared the window to itself
          // and the #56 fix never fired. Measure the DISPLAY
          // instead: a window context created on the display
          // context reports the real panel bounds.
          val display = activity.display
          if (display != null) {
            val windowContext = activity
              .createDisplayContext(display)
              .createWindowContext(
                android.view.WindowManager.LayoutParams.TYPE_APPLICATION,
                null,
              )
            // NOTE: a plain Context has no `windowManager`
            // property (that synthetic lives on Activity) —
            // the service must be fetched explicitly. The
            // first #57 EAS build died on exactly this line
            // (Unresolved reference 'windowManager', Kotlin
            // compile, build b387d65e).
            val wm = windowContext.getSystemService(
              android.view.WindowManager::class.java,
            )
            val bounds = wm?.maximumWindowMetrics?.bounds
            if (bounds != null) {
              screenW = bounds.width()
              screenH = bounds.height()
            }
          }
        } catch (e: Exception) {
          // Fall through with the metrics size.
        }
      } else {
        try {
          val realPoint = Point()
          @Suppress("DEPRECATION")
          activity.windowManager.defaultDisplay.getRealSize(realPoint)
          screenW = realPoint.x
          screenH = realPoint.y
        } catch (e: Exception) {
          // Fall through with the metrics size.
        }
      }
      var winW = screenW
      var winH = screenH
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        try {
          val bounds = activity.windowManager.currentWindowMetrics.bounds
          winW = bounds.width()
          winH = bounds.height()
        } catch (e: Exception) {
          // Fall through with the full-screen size.
        }
      } else {
        try {
          // Display.getSize wants android.graphics.Point, NOT
          // android.util.Size (different overloads) — passing Size
          // failed the release Kotlin compile on the first #23
          // submission. Point it is.
          val point = Point()
          @Suppress("DEPRECATION")
          activity.windowManager.defaultDisplay.getSize(point)
          winW = point.x
          winH = point.y
        } catch (e: Exception) {
          // Fall through with the full-screen size.
        }
      }
      mapOf<String, Any>(
        "inPip" to inPipMode,
        "multiWindow" to multi,
        "windowWidth" to winW,
        "windowHeight" to winH,
        "screenWidth" to screenW,
        "screenHeight" to screenH,
      )
    }
  }
}
