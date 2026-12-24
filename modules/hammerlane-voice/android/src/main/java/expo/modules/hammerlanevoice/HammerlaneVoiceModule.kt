package expo.modules.hammerlanevoice

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.Locale

/**
 * Audio focus for spoken navigation prompts (build #27, item 10).
 *
 * Larry's road-test complaint: turn prompts were too quiet over the
 * cab's Bluetooth — the app pinned utterance volume to 1.0 and it
 * still lost to whatever else was playing. The platform fix is
 * audio focus: while a prompt speaks, the app holds a TRANSIENT
 * MAY_DUCK focus grant tagged with the navigation-guidance usage,
 * so the system ducks (or pauses) other audio — music, podcasts —
 * for exactly the length of the prompt, Google Maps style, then
 * hands the audio back when JS abandons the grant on utterance end.
 *
 * What this is NOT: phone-call (SCO/HFP) routing. Android does not
 * let a TTS utterance commandeer the call path, and expo-speech
 * exposes no stream selection — focus + full utterance volume +
 * the in-app volume slider is the loudest honest combination this
 * stack supports.
 */
class HammerlaneVoiceModule : Module() {
  private var focusRequest: AudioFocusRequest? = null

  private fun audioManager(): AudioManager? {
    val context = appContext.reactContext ?: return null
    return context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
  }

  // Build #58: a focus-change listener, which this module
  // never had. Truck head units yank audio focus for their
  // own announcements (and Bluetooth renegotiation can drop
  // it) and do not always hand it back — one of the ways the
  // GPS voice "sometimes stops working" over Bluetooth while
  // the radio keeps playing (Austin, Dec 11, 2026). On a
  // TRANSIENT loss while a prompt's duck is active, re-assert
  // the same request once the loss lands; on a permanent LOSS
  // stop fighting and drop the request so the next prompt
  // starts clean.
  private val focusChangeListener = AudioManager.OnAudioFocusChangeListener { change ->
    try {
      val req = focusRequest ?: return@OnAudioFocusChangeListener
      val am = audioManager() ?: return@OnAudioFocusChangeListener
      when (change) {
        AudioManager.AUDIOFOCUS_LOSS -> focusRequest = null
        AudioManager.AUDIOFOCUS_LOSS_TRANSIENT,
        AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK -> {
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            am.requestAudioFocus(req)
          }
        }
      }
    } catch (e: Exception) {
      // Focus recovery must never take the app down.
    }
  }

  private fun requestDuck(): Boolean {
    val am = audioManager() ?: return false
    return try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        // Build #88 (item 2, Austin, Dec 19, 2026): NEVER two
        // live focus requests. Through #87 this function built
        // a BRAND-NEW AudioFocusRequest on every speak() and
        // overwrote focusRequest without abandoning the
        // previous one — every prompt leaked a MAY_DUCK request
        // for the life of the process, and abandonDuck() only
        // ever released the latest. Android's focus stack then
        // handed focus back to OUR OWN leaked request when a
        // prompt ended, so the truck radio never resumed and
        // Austin had to restart it by hand after prompts. Now
        // a held request is RE-REQUESTED as-is (the same object
        // the #58 listener re-asserts), and a fresh one is
        // built only when none is held — so the single
        // abandonDuck() on utterance end releases the one and
        // only request, and focus returns to whatever was
        // playing before the prompt.
        val held = focusRequest
        if (held != null) {
          val again = am.requestAudioFocus(held)
          again == AudioManager.AUDIOFOCUS_REQUEST_GRANTED ||
            again == AudioManager.AUDIOFOCUS_REQUEST_DELAYED
        } else {
          val attrs = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE)
            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
            .build()
          val req = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
            .setAudioAttributes(attrs)
            // Build #58: delayed focus gain is now ACCEPTED.
            // Through #57 a momentarily busy audio path (the
            // head unit mid-announcement, a call winding down)
            // was a hard REQUEST_FAILED for that prompt — the
            // utterance played unducked or, on head units that
            // gate nav prompts on focus, not at all. With
            // delayed gain the system queues the request and
            // grants it the moment the path frees; a DELAYED
            // result therefore counts as granted here (the
            // grant lands, and abandoning on utterance end
            // cancels a still-pending request correctly).
            .setAcceptsDelayedFocusGain(true)
            .setOnAudioFocusChangeListener(
              focusChangeListener,
              android.os.Handler(android.os.Looper.getMainLooper())
            )
            .build()
          focusRequest = req
          val result = am.requestAudioFocus(req)
          result == AudioManager.AUDIOFOCUS_REQUEST_GRANTED ||
            result == AudioManager.AUDIOFOCUS_REQUEST_DELAYED
        }
      } else {
        @Suppress("DEPRECATION")
        am.requestAudioFocus(
          null,
          AudioManager.STREAM_MUSIC,
          AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK
        ) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
      }
    } catch (e: Exception) {
      false
    }
  }

  private fun abandonDuck() {
    val am = audioManager() ?: return
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        focusRequest?.let { am.abandonAudioFocusRequest(it) }
        focusRequest = null
      } else {
        @Suppress("DEPRECATION")
        am.abandonAudioFocus(null)
      }
    } catch (e: Exception) {
      // Releasing focus must never take the app down.
    }
  }

  // ----------------------------------------------------------------
  // Build #83 (item 1): OUR OWN TextToSpeech engine — the voice
  // recovery's new last resort. The field history: expo-speech's
  // engine kept dying in ways no JS call could undo (its
  // getVoices probe REJECTS against the corpse — Austin's
  // diagnostics, Dec 18, 2026: 'engine-restart · watchdog ·
  // restart-failed · probe-rejected'), and the patched native
  // restart method is not present in the shipped Android build
  // (ERR_UNAVAILABLE since #79). Every recovery through #82
  // therefore asked the SAME dead engine to revive itself.
  //
  // This engine is a separate android.speech.tts.TextToSpeech
  // instance owned by THIS module. A fresh TextToSpeech
  // construction always makes a NEW service binding, so it
  // cannot inherit expo-speech's orphaned instance; and
  // shutdown + reconstruct here is a TRUE engine restart —
  // the exact move a reinstall gave Austin, in-session. JS
  // (constants/voiceRecovery) warms it up only when the
  // expo-speech probe has failed, routes speak() through it
  // while it is the live engine, and reads voices from it for
  // the picker. Nothing here touches expo-speech's state.
  private var ownTts: TextToSpeech? = null
  private var ownTtsState: String = "none" // none|pending|ready|failed
  private var ownTtsSpeaking: Boolean = false
  private var ownTtsGen: Int = 0

  private val ownUtteranceListener = object : UtteranceProgressListener() {
    override fun onStart(utteranceId: String?) {
      ownTtsSpeaking = true
    }

    override fun onDone(utteranceId: String?) {
      ownTtsSpeaking = false
    }

    @Deprecated("Deprecated in API 21; the two-arg onError supersedes it")
    override fun onError(utteranceId: String?) {
      ownTtsSpeaking = false
    }

    override fun onError(utteranceId: String?, errorCode: Int) {
      ownTtsSpeaking = false
    }
  }

  private fun createOwnTts() {
    if (ownTts != null) return
    val context = appContext.reactContext?.applicationContext
    if (context == null) {
      ownTtsState = "failed"
      return
    }
    ownTtsState = "pending"
    val gen = ++ownTtsGen
    // TextToSpeech binds cleanest from the main thread; the
    // init callback also lands there.
    Handler(Looper.getMainLooper()).post {
      if (gen != ownTtsGen) return@post
      try {
        var created: TextToSpeech? = null
        created = TextToSpeech(context) { status ->
          // A shutdown/recreate since this instance was made
          // makes this callback stale — its engine is not ours
          // anymore; shut it down and stand down.
          val stale = gen != ownTtsGen || ownTts !== created
          if (stale) {
            try {
              created?.shutdown()
            } catch (e: Exception) {
            }
          } else if (status == TextToSpeech.SUCCESS) {
            try {
              created?.setOnUtteranceProgressListener(ownUtteranceListener)
            } catch (e: Exception) {
            }
            ownTtsState = "ready"
          } else {
            ownTtsState = "failed"
          }
        }
        ownTts = created
      } catch (e: Exception) {
        ownTtsState = "failed"
      }
    }
  }

  private fun shutdownOwnTts() {
    ownTtsGen++
    try {
      ownTts?.stop()
    } catch (e: Exception) {
    }
    try {
      ownTts?.shutdown()
    } catch (e: Exception) {
    }
    ownTts = null
    ownTtsSpeaking = false
    ownTtsState = "none"
  }

  private fun ownTtsStatusString(): String {
    val tts = ownTts
    var count = -1
    var engine = ""
    if (ownTtsState == "ready" && tts != null) {
      try {
        count = tts.voices?.size ?: -1
      } catch (e: Exception) {
        count = -1
      }
      try {
        engine = tts.defaultEngine ?: ""
      } catch (e: Exception) {
        engine = ""
      }
    }
    return "$ownTtsState|$count|$engine"
  }

  private fun ownTtsVoiceList(): List<String> {
    val tts = ownTts ?: return emptyList()
    if (ownTtsState != "ready") return emptyList()
    return try {
      val voices = tts.voices ?: return emptyList()
      voices.map { v ->
        val tag = try {
          v.locale?.toLanguageTag() ?: ""
        } catch (e: Exception) {
          ""
        }
        "${v.name}$tag"
      }
    } catch (e: Exception) {
      emptyList()
    }
  }

  private fun ownTtsSpeak(
    text: String,
    voiceName: String?,
    languageTag: String?,
    volume: Double,
    rate: Double,
    pitch: Double
  ): Boolean {
    val tts = ownTts ?: return false
    if (ownTtsState != "ready") return false
    return try {
      // Build #106 (item 1): per-utterance rate/pitch — the
      // sarcastic overspeed sign-off reads slower and flatter.
      // Every utterance sets both, so nothing leaks between
      // prompts (plain prompts pass 1.0/1.0).
      try {
        tts.setSpeechRate(rate.toFloat().coerceIn(0.5f, 2.0f))
        tts.setPitch(pitch.toFloat().coerceIn(0.5f, 2.0f))
      } catch (e: Exception) {
      }
      if (!voiceName.isNullOrEmpty()) {
        try {
          val match = tts.voices?.firstOrNull { it.name == voiceName }
          if (match != null) {
            tts.voice = match
          }
        } catch (e: Exception) {
        }
      } else if (!languageTag.isNullOrEmpty()) {
        try {
          tts.setLanguage(Locale.forLanguageTag(languageTag))
        } catch (e: Exception) {
        }
      }
      val params = Bundle()
      params.putFloat(
        TextToSpeech.Engine.KEY_PARAM_VOLUME,
        volume.toFloat().coerceIn(0.05f, 1.0f)
      )
      ownTtsSpeaking = true
      val result = tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, "hl-own-tts")
      if (result != TextToSpeech.SUCCESS) {
        ownTtsSpeaking = false
      }
      result == TextToSpeech.SUCCESS
    } catch (e: Exception) {
      ownTtsSpeaking = false
      false
    }
  }

  override fun definition() = ModuleDefinition {
    Name("HammerlaneVoice")

    /** Hold ducking focus while a prompt speaks. Returns granted. */
    Function("requestDuckFocus") {
      requestDuck()
    }

    /** Hand the audio back when the prompt finishes. */
    Function("abandonDuckFocus") {
      abandonDuck()
    }

    /** Build #83: construct our own TTS engine (fresh service
     * bind) if none exists. Init completes asynchronously —
     * poll nativeTtsStatus. Returns true when an engine exists
     * or is on its way. */
    Function("nativeTtsWarmup") {
      createOwnTts()
      ownTts != null || ownTtsState == "pending"
    }

    /** Build #83: "state|voiceCount|defaultEngine" for our own
     * TTS engine — state is none|pending|ready|failed. */
    Function("nativeTtsStatus") {
      ownTtsStatusString()
    }

    /** Build #83: our own engine's voices, "name<TAB>localeTag"
     * per entry (empty until the engine is ready). */
    Function("nativeTtsVoices") {
      ownTtsVoiceList()
    }

    /** Build #83: speak on our own engine. voiceName matches a
     * voice's exact name (the same names expo-speech reports
     * as identifiers); languageTag (BCP-47) is used when no
     * voiceName is given. Returns true when the utterance was
     * accepted by the engine. */
    Function("nativeTtsSpeak") { text: String, voiceName: String?, languageTag: String?, volume: Double, rate: Double, pitch: Double ->
      ownTtsSpeak(text, voiceName, languageTag, volume, rate, pitch)
    }

    /** Build #83: is our own engine mid-utterance? */
    Function("nativeTtsIsSpeaking") {
      ownTtsSpeaking || (try {
        ownTts?.isSpeaking == true
      } catch (e: Exception) {
        false
      })
    }

    /** Build #83: stop our own engine's current utterance. */
    Function("nativeTtsStop") {
      try {
        ownTts?.stop()
      } catch (e: Exception) {
      }
      ownTtsSpeaking = false
    }

    /** Build #83: tear our own engine fully down — the next
     * warmup binds a brand-new one (a true in-session restart). */
    Function("nativeTtsShutdown") {
      shutdownOwnTts()
    }
  }
}
