package com.quickbite

import android.content.pm.PackageManager
import android.hardware.biometrics.BiometricManager
import android.hardware.biometrics.BiometricPrompt
import android.os.Build
import android.os.CancellationSignal
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil

class BiometricModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "NativeBiometric"

  @ReactMethod
  fun isAvailable(promise: Promise) {
    val result = Arguments.createMap()
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) {
      result.putBoolean("available", false)
      result.putString("biometryType", "none")
      promise.resolve(result)
      return
    }

    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        val biometricManager = reactContext.getSystemService(BiometricManager::class.java)
        val canAuth =
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            biometricManager?.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_WEAK)
          } else {
            @Suppress("DEPRECATION")
            biometricManager?.canAuthenticate()
          }
        val available = canAuth == BiometricManager.BIOMETRIC_SUCCESS
        result.putBoolean("available", available)
        result.putString("biometryType", if (available) "Biometrics" else "none")
      } else {
        val hasFingerprint =
          reactContext.packageManager.hasSystemFeature(PackageManager.FEATURE_FINGERPRINT)
        result.putBoolean("available", hasFingerprint)
        result.putString("biometryType", if (hasFingerprint) "Fingerprint" else "none")
      }
      promise.resolve(result)
    } catch (e: Exception) {
      result.putBoolean("available", false)
      result.putString("biometryType", "none")
      promise.resolve(result)
    }
  }

  @ReactMethod
  fun authenticate(title: String, subtitle: String, promise: Promise) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) {
      promise.reject("UNSUPPORTED", "Biometric authentication requires Android 9 (API 28) or higher.")
      return
    }

    val activity = reactContext.currentActivity
    if (activity == null) {
      promise.reject("NO_ACTIVITY", "Unable to display biometric prompt without an active screen.")
      return
    }

    UiThreadUtil.runOnUiThread {
      try {
        val executor = activity.mainExecutor
        val cancellationSignal = CancellationSignal()

        val builder = BiometricPrompt.Builder(activity)
          .setTitle(title.ifBlank { "QuickBite Biometric Sign In" })
          .setSubtitle(subtitle.ifBlank { "Verify your fingerprint or face to continue" })
          .setNegativeButton("Cancel", executor) { _, _ ->
            promise.reject("USER_CANCELED", "Biometric authentication was cancelled.")
          }

        val prompt = builder.build()
        prompt.authenticate(
          cancellationSignal,
          executor,
          object : BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult?) {
              super.onAuthenticationSucceeded(result)
              promise.resolve(true)
            }

            override fun onAuthenticationError(errorCode: Int, errString: CharSequence?) {
              super.onAuthenticationError(errorCode, errString)
              val code =
                if (errorCode == BiometricPrompt.BIOMETRIC_ERROR_USER_CANCELED ||
                  errorCode == BiometricPrompt.BIOMETRIC_ERROR_CANCELED
                ) {
                  "USER_CANCELED"
                } else {
                  "BIOMETRIC_ERROR"
                }
              promise.reject(code, errString?.toString() ?: "Biometric authentication failed.")
            }
          }
        )
      } catch (e: Exception) {
        promise.reject("BIOMETRIC_ERROR", e.message ?: "Unable to start biometric prompt.")
      }
    }
  }
}
