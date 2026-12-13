package com.anonymous.intelface.facerecognition

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Bitmap
import android.util.AttributeSet
import android.view.ViewGroup
import android.widget.FrameLayout
import androidx.camera.view.PreviewView
import androidx.lifecycle.LifecycleOwner
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.events.RCTEventEmitter

class FaceCameraView(context: Context) : FrameLayout(context) {
    private val previewView: PreviewView = PreviewView(context)
    private var faceProcessor: FaceProcessor? = null
    private var torchPatternController: TorchPatternController? = null
    private var isCameraStarted = false
    private var mode = "recognize" // "enroll" or "recognize"
    private var flashMode = "off" // "on" or "off"

    init {
        val layoutParams = LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        )
        previewView.layoutParams = layoutParams
        // TextureView (COMPATIBLE) is much more robust for Z-ordering in React Native
        previewView.implementationMode = PreviewView.ImplementationMode.COMPATIBLE
        previewView.scaleType = PreviewView.ScaleType.FILL_CENTER
        
        // DEBUG: Bright colors to see which layer is missing
        // setBackgroundColor(android.graphics.Color.MAGENTA) // Container
        // previewView.setBackgroundColor(android.graphics.Color.YELLOW) // Preview Layer
        
        addView(previewView)
    }

    override fun requestLayout() {
        super.requestLayout()
        post(measureAndLayout)
    }

    private val measureAndLayout = Runnable {
        android.util.Log.d("IntelFace", "FaceCameraView: measureAndLayout run. Width=$width, Height=$height")
        measure(
            MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY),
            MeasureSpec.makeMeasureSpec(height, MeasureSpec.EXACTLY)
        )
        layout(left, top, right, bottom)
    }

    fun setMode(newMode: String) {
        if (mode != newMode) {
            android.util.Log.d("IntelFace", "FaceCameraView: Mode changed from $mode to $newMode")
            mode = newMode
            faceProcessor?.mode = newMode
            if (isCameraStarted) {
                updateTorchPattern()
            }
        }
    }

    fun setFlashMode(newFlashMode: String) {
        if (flashMode != newFlashMode) {
            android.util.Log.d("IntelFace", "FaceCameraView: flashMode changed from $flashMode to $newFlashMode")
            flashMode = newFlashMode
            if (isCameraStarted) {
                updateTorchPattern()
            }
        }
    }

    fun setCameraFacing(facing: String) {
        faceProcessor?.switchCamera(facing)
    }

    private fun updateTorchPattern() {
        torchPatternController?.let { controller ->
            if (flashMode == "off") {
                controller.stop()
            } else {
                if (mode == "enroll") {
                    controller.startEnrollmentPattern()
                } else if (mode == "recognize" || mode == "group") {
                    controller.startAttendanceScanning()
                } else {
                    controller.stop()
                }
            }
        }
    }

    private fun setupCamera() {
        if (isCameraStarted) {
            android.util.Log.d("IntelFace", "FaceCameraView: Camera already started")
            return
        }
        
        val reactContext = context as? ReactContext
        val activity = reactContext?.currentActivity
        
        android.util.Log.d("IntelFace", "FaceCameraView: setupCamera called. Context: $context, Activity: $activity")

        if (activity == null) {
            android.util.Log.e("IntelFace", "FaceCameraView: Activity is null, cannot start camera. Retrying in 500ms...")
            postDelayed({ setupCamera() }, 500)
            return
        }
        
        if (activity is LifecycleOwner) {
            android.util.Log.d("IntelFace", "FaceCameraView: Activity is LifecycleOwner. Initializing FaceProcessor.")
            try {
                faceProcessor = FaceProcessor(reactContext)
                
                // Configure callbacks
                faceProcessor?.onFacesDetected = { faces ->
                    if (faces.isNotEmpty()) {
                        val event = Arguments.createMap()
                        event.putInt("faceCount", faces.size)
                        sendEvent("onFaceDetected", event)
                    } else {
                        sendEvent("onFaceNotDetected", Arguments.createMap())
                    }
                }

                faceProcessor?.onEmbeddingGenerated = { embedding ->
                    val event = Arguments.createMap()
                    val array = Arguments.createArray()
                    embedding.forEach { array.pushDouble(it.toDouble()) }
                    event.putArray("embedding", array)
                    sendEvent("onEmbeddingGenerated", event)
                }

                faceProcessor?.onGroupEmbeddingsGenerated = { results, imageWidth, imageHeight ->
                    val event = Arguments.createMap()
                    val embeddingsArray = Arguments.createArray()
                    val boundsArray = Arguments.createArray()
                    
                    results.forEach { result ->
                        val embArray = Arguments.createArray()
                        result.first.forEach { embArray.pushDouble(it.toDouble()) }
                        embeddingsArray.pushArray(embArray)
                        
                        val boundsMap = Arguments.createMap()
                        boundsMap.putInt("x", result.second.left)
                        boundsMap.putInt("y", result.second.top)
                        boundsMap.putInt("width", result.second.width())
                        boundsMap.putInt("height", result.second.height())
                        boundsArray.pushMap(boundsMap)
                    }
                    event.putArray("embeddings", embeddingsArray)
                    event.putArray("bounds", boundsArray)
                    event.putInt("imageWidth", imageWidth)
                    event.putInt("imageHeight", imageHeight)
                    sendEvent("onGroupEmbeddingsGenerated", event)
                }

                faceProcessor?.onCameraReady = { camera ->
                    android.util.Log.d("IntelFace", "FaceCameraView: Camera is ready, initializing TorchPatternController")
                    torchPatternController = TorchPatternController(camera)
                    updateTorchPattern()
                }

                // Start
                android.util.Log.d("IntelFace", "FaceCameraView: Calling FaceProcessor.setup")
                faceProcessor?.setup(
                    context,
                    activity,
                    previewView
                )
                isCameraStarted = true
                
                // FORCE VISIBILITY
                previewView.visibility = android.view.View.VISIBLE
                previewView.alpha = 1.0f
                requestLayout()
                
            } catch (e: Exception) {
                android.util.Log.e("IntelFace", "FaceCameraView: Error processing camera setup", e)
            }
        } else {
            android.util.Log.e("IntelFace", "FaceCameraView: Activity is NOT LifecycleOwner")
        }
    }

    private fun sendEvent(eventName: String, params: WritableMap) {
        val reactContext = context as ReactContext
        reactContext.getJSModule(RCTEventEmitter::class.java).receiveEvent(
            id,
            eventName,
            params
        )
    }

    override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
        super.onLayout(changed, left, top, right, bottom)
        val width = right - left
        val height = bottom - top
        
        android.util.Log.d("IntelFace", "FaceCameraView: onLayout. Width=$width, Height=$height, Changed=$changed")
        
        if (width > 0 && height > 0) {
            previewView.measure(
                MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY),
                MeasureSpec.makeMeasureSpec(height, MeasureSpec.EXACTLY)
            )
            previewView.layout(0, 0, width, height)
        }
    }

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        android.util.Log.d("IntelFace", "FaceCameraView: onAttachedToWindow")
        setupCamera()
    }

    override fun onDetachedFromWindow() {
        super.onDetachedFromWindow()
        android.util.Log.d("IntelFace", "FaceCameraView: onDetachedFromWindow")
        torchPatternController?.stop()
        isCameraStarted = false
    }

    fun startEnrollmentPattern() {
        torchPatternController?.startEnrollmentPattern()
    }

    fun startAttendanceScanning() {
        torchPatternController?.startAttendanceScanning()
    }

    fun onFaceRecognized() {
        torchPatternController?.onFaceRecognized(mode == "recognize")
    }

    fun stopTorch() {
        torchPatternController?.stop()
    }

    fun scanCurrentFrame() {
        faceProcessor?.scanCurrentFrame()
    }
}
