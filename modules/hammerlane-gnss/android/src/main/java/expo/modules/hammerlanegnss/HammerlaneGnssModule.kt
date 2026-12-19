package expo.modules.hammerlanegnss

import android.content.Context
import android.location.GnssStatus
import android.location.LocationManager
import android.os.Handler
import android.os.Looper
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * GNSS satellite status for the Map screen's SAT chip (build #33).
 *
 * Austin's other GPS shows how many satellites it's using ("28")
 * and he wants the same readout in Hammer Lane Co. expo-location
 * does not expose satellite data, so this tiny module wraps
 * Android's GnssStatus: while JS is subscribed, a GnssStatus
 * callback counts the satellites with usedInFix() == true on
 * every status update and forwards { used, visible } as an event.
 *
 * Fail-soft by design: no GPS hardware, no location permission,
 * or any platform error leaves the module silent (lastUsed stays
 * -1) and the JS side simply never shows the chip — it never
 * invents a number.
 */
class HammerlaneGnssModule : Module() {
  private var locationManager: LocationManager? = null
  private var callback: GnssStatus.Callback? = null

  @Volatile
  private var lastUsed: Int = -1

  @Volatile
  private var lastVisible: Int = -1

  private fun startStatus() {
    if (callback != null) return
    val context = appContext.reactContext ?: return
    val lm = context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager ?: return
    val cb = object : GnssStatus.Callback() {
      override fun onSatelliteStatusChanged(status: GnssStatus) {
        var used = 0
        val total = status.satelliteCount
        for (i in 0 until total) {
          if (status.usedInFix(i)) used++
        }
        lastUsed = used
        lastVisible = total
        sendEvent("onSatelliteStatus", mapOf("used" to used, "visible" to total))
      }
    }
    try {
      if (lm.registerGnssStatusCallback(cb, Handler(Looper.getMainLooper()))) {
        locationManager = lm
        callback = cb
      }
    } catch (e: Exception) {
      // SecurityException (no permission yet) or a device quirk —
      // stay silent; the chip just never appears.
    }
  }

  private fun stopStatus() {
    val cb = callback ?: return
    try {
      locationManager?.unregisterGnssStatusCallback(cb)
    } catch (e: Exception) {
      // Unregistering must never take the app down.
    }
    callback = null
    locationManager = null
  }

  override fun definition() = ModuleDefinition {
    Name("HammerlaneGnss")

    Events("onSatelliteStatus")

    OnStartObserving {
      startStatus()
    }

    OnStopObserving {
      stopStatus()
    }

    /** Last known satellites-used count, or -1 if never reported. */
    Function("getSatelliteUsedCount") {
      lastUsed
    }
  }
}
