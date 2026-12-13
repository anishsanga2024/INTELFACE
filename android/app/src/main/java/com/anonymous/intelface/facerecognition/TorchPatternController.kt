package com.anonymous.intelface.facerecognition

import android.os.Handler
import android.os.Looper
import androidx.camera.core.Camera

/**
 * Controls the torch (flashlight) pulsing patterns for different face recognition modes.
 */
class TorchPatternController(
    private val camera: Camera
) {
    private val handler = Handler(Looper.getMainLooper())
    private var running = false

    // Timing constants based on "EXACT TIMINGS (PREMIUM TUNED)"
    private companion object {
        const val FAST_ON = 120L
        const val FAST_OFF = 300L
        const val SLOW_ON = 480L
        const val SLOW_OFF = 800L
    }

    fun stop() {
        android.util.Log.d("IntelFace", "TorchPatternController: Stopping pattern")
        running = false
        handler.removeCallbacksAndMessages(null)
        try {
            camera.cameraControl.enableTorch(false)
        } catch (e: Exception) {
            android.util.Log.e("IntelFace", "TorchPatternController: Failed to disable torch", e)
        }
    }

    /* ---------------- ENROLLMENT Pattern (1 1 1 2) ---------------- */

    fun startEnrollmentPattern() {
        android.util.Log.d("IntelFace", "TorchPatternController: Starting Enrollment pattern (1 1 1 2)")
        stop()
        running = true
        enrollmentLoop()
    }

    private fun enrollmentLoop() {
        if (!running) return

        // 1 1 1 (3 Fast pulses) followed by 2 (1 Slow pulse)
        pulseFast(3) {
            pulseSlow {
                enrollmentLoop()
            }
        }
    }

    /* ---------------- ATTENDANCE Pattern (1 1 1 1 continuous) ---------------- */

    fun startAttendanceScanning() {
        android.util.Log.d("IntelFace", "TorchPatternController: Starting Attendance scanning pattern (1 1 1 1)")
        stop()
        running = true
        attendanceLoop()
    }

    private fun attendanceLoop() {
        if (!running) return

        pulseFast(1) {
            attendanceLoop()
        }
    }

    fun onFaceRecognized(resume: Boolean = false) {
        if (!running) return
        android.util.Log.d("IntelFace", "TorchPatternController: Face recognized, playing confirmation pulse. Resume=$resume")

        handler.removeCallbacksAndMessages(null)
        // confirmation sequence: Slow pulse then one final fast blink
        pulseSlow {
            pulseFast(1) {
                if (resume && running) {
                    android.util.Log.d("IntelFace", "TorchPatternController: Waiting 2s to resume attendance scanning...")
                    // Wait 2 seconds before resuming the attendance loop
                    handler.postDelayed({
                        if (running) attendanceLoop()
                    }, 2000)
                } else if (!resume) {
                    stop()
                }
            }
        }
    }

    /* ---------------- PULSE PRIMITIVES ---------------- */

    private fun pulseFast(count: Int, done: () -> Unit) {
        if (!running || count <= 0) {
            done()
            return
        }

        if (!hasFlash()) {
            android.util.Log.w("IntelFace", "TorchPatternController: Fast pulse - Hardware has no flash unit")
            done()
            return
        }

        try {
            camera.cameraControl.enableTorch(true)
            handler.postDelayed({
                camera.cameraControl.enableTorch(false)
                handler.postDelayed({
                    pulseFast(count - 1, done)
                }, FAST_OFF)
            }, FAST_ON)
        } catch (e: Exception) {
            android.util.Log.e("IntelFace", "TorchPatternController: Failed to toggle torch", e)
            done()
        }
    }

    private fun pulseSlow(done: () -> Unit) {
        if (!running) {
            done()
            return
        }

        if (!hasFlash()) {
            android.util.Log.w("IntelFace", "TorchPatternController: Slow pulse - Hardware has no flash unit")
            done()
            return
        }

        try {
            camera.cameraControl.enableTorch(true)
            handler.postDelayed({
                camera.cameraControl.enableTorch(false)
                handler.postDelayed({
                    done()
                }, SLOW_OFF)
            }, SLOW_ON)
        } catch (e: Exception) {
            android.util.Log.e("IntelFace", "TorchPatternController: Failed to toggle torch", e)
            done()
        }
    }

    private fun hasFlash(): Boolean {
        return try {
            camera.cameraInfo.hasFlashUnit()
        } catch (e: Exception) {
            false
        }
    }
}
