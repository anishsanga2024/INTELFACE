package com.anonymous.intelface.facerecognition

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageFormat
import android.graphics.Rect
import android.graphics.YuvImage
import android.media.Image
import androidx.camera.core.*
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.lifecycle.LifecycleOwner
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.face.Face
import com.google.mlkit.vision.face.FaceDetection
import com.google.mlkit.vision.face.FaceDetectorOptions
import java.io.ByteArrayOutputStream
import java.nio.ByteBuffer
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

/**
 * Face detection processor using CameraX and ML Kit
 * Handles camera setup, frame analysis, detection, and embedding generation
 */
class FaceProcessor(private val context: Context) {
    
    // Callbacks
    var onFacesDetected: ((List<Face>) -> Unit)? = null
    var onEmbeddingGenerated: ((FloatArray) -> Unit)? = null
    var onGroupEmbeddingsGenerated: ((List<Pair<FloatArray, android.graphics.Rect>>, Int, Int) -> Unit)? = null
    var onCameraReady: ((Camera) -> Unit)? = null

    private var cameraProvider: ProcessCameraProvider? = null
    private var imageAnalyzer: ImageAnalysis? = null
    private var preview: Preview? = null
    private var camera: Camera? = null
    private val cameraExecutor: ExecutorService = Executors.newSingleThreadExecutor()

    fun getCamera(): Camera? = camera
    
    // Helpers
    private var mobileFaceNetHelper: MobileFaceNetHelper? = null
    
    // State
    private var isProcessing = false
    private var lastEmbeddingTime = 0L
    var mode = "recognize" // "enroll", "recognize", "group"
    
    @Volatile
    private var forceScanNextFrame = false

    fun scanCurrentFrame() {
        forceScanNextFrame = true
    }
    
    private var currentFacing = CameraSelector.DEFAULT_FRONT_CAMERA
    private var lifecycleOwner: LifecycleOwner? = null
    private var previewView: PreviewView? = null

    // 1. Live Stream Detector (Fast, Tracking)
    private val faceDetectorOptions = FaceDetectorOptions.Builder()
        .setPerformanceMode(FaceDetectorOptions.PERFORMANCE_MODE_ACCURATE) // Retain accuracy
        .setLandmarkMode(FaceDetectorOptions.LANDMARK_MODE_ALL)
        .setClassificationMode(FaceDetectorOptions.CLASSIFICATION_MODE_NONE)
        .setMinFaceSize(0.15f)
        .enableTracking()
        .build()
    
    private val faceDetector = FaceDetection.getClient(faceDetectorOptions)

    // 2. Static Image Detector (Permissive) - Exposed for Module usage
    private val staticDetectorOptions = FaceDetectorOptions.Builder()
        .setPerformanceMode(FaceDetectorOptions.PERFORMANCE_MODE_ACCURATE)
        .setLandmarkMode(FaceDetectorOptions.LANDMARK_MODE_ALL)
        .setClassificationMode(FaceDetectorOptions.CLASSIFICATION_MODE_NONE)
        .setMinFaceSize(0.05f)
        .build()
        
    private val staticFaceDetector = FaceDetection.getClient(staticDetectorOptions)

    init {
        try {
            mobileFaceNetHelper = MobileFaceNetHelper(context)
            android.util.Log.d("IntelFace", "FaceProcessor: MobileFaceNetHelper initialized")
        } catch (e: Exception) {
            android.util.Log.e("IntelFace", "FaceProcessor: Failed to initialize MobileFaceNetHelper", e)
        }
    }

    /**
     * Setup the Live Camera (used by FaceCameraView)
     */
    fun setup(context: Context, lifecycleOwner: LifecycleOwner, previewView: PreviewView) {
        android.util.Log.d("IntelFace", "FaceProcessor: setup called")
        this.lifecycleOwner = lifecycleOwner
        this.previewView = previewView
        
        val cameraProviderFuture = ProcessCameraProvider.getInstance(context)
        cameraProviderFuture.addListener({
            try {
                cameraProvider = cameraProviderFuture.get()
                android.util.Log.d("IntelFace", "FaceProcessor: CameraProvider obtained")
                bindCamera()
            } catch (e: Exception) {
                android.util.Log.e("IntelFace", "FaceProcessor: Failed to get CameraProvider", e)
                e.printStackTrace()
            }
        }, ContextCompat.getMainExecutor(context))
    }

    fun switchCamera(facing: String) {
        val newFacing = if (facing == "back") CameraSelector.DEFAULT_BACK_CAMERA else CameraSelector.DEFAULT_FRONT_CAMERA
        if (currentFacing != newFacing) {
            currentFacing = newFacing
            bindCamera()
        }
    }

    private fun bindCamera() {
        val owner = lifecycleOwner ?: return
        val view = previewView ?: return
        
        android.util.Log.d("IntelFace", "FaceProcessor: Binding camera. PreviewView attached? ${view.isAttachedToWindow}")
        // Preview
        preview = Preview.Builder()
            .build()
        
        // Use the proper surface provider directly
        preview?.setSurfaceProvider(view.surfaceProvider)
        android.util.Log.d("IntelFace", "FaceProcessor: Surface provider set to PreviewView")

        // Analysis
        imageAnalyzer = ImageAnalysis.Builder()
            .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
            .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_YUV_420_888)
            .build()
            .also {
                it.setAnalyzer(cameraExecutor) { imageProxy ->
                    processImageProxy(imageProxy)
                }
            }

        try {
            cameraProvider?.unbindAll()
            
            val hasFront = cameraProvider?.hasCamera(CameraSelector.DEFAULT_FRONT_CAMERA) == true
            val hasBack = cameraProvider?.hasCamera(CameraSelector.DEFAULT_BACK_CAMERA) == true
            
            // Fallback if requested camera is not available
            if (currentFacing == CameraSelector.DEFAULT_FRONT_CAMERA && !hasFront && hasBack) {
                currentFacing = CameraSelector.DEFAULT_BACK_CAMERA
            } else if (currentFacing == CameraSelector.DEFAULT_BACK_CAMERA && !hasBack && hasFront) {
                currentFacing = CameraSelector.DEFAULT_FRONT_CAMERA
            }
            
            android.util.Log.d("IntelFace", "FaceProcessor: Binding to camera: ${if (currentFacing == CameraSelector.DEFAULT_FRONT_CAMERA) "FRONT" else "BACK"}")
            
            camera = cameraProvider?.bindToLifecycle(
                owner,
                currentFacing,
                preview,
                imageAnalyzer
            )
            android.util.Log.d("IntelFace", "FaceProcessor: Camera bound successfully to lifecycle")
            
            camera?.let { 
                android.util.Log.d("IntelFace", "FaceProcessor: Triggering onCameraReady callback")
                onCameraReady?.invoke(it) 
            }
            
            // Force visibility and placement
            view.post {
                view.visibility = android.view.View.VISIBLE
                view.alpha = 1.0f
                view.invalidate()
                android.util.Log.d("IntelFace", "FaceProcessor: Forced PreviewView visibility/alpha. Dim: ${view.width}x${view.height}")
            }
            
        } catch (e: Exception) {
            android.util.Log.e("IntelFace", "FaceProcessor: Failed to bind camera", e)
        }
    }

    /**
     * Process each frame from CameraX
     */
    @SuppressLint("UnsafeOptInUsageError")
    private fun processImageProxy(imageProxy: ImageProxy) {
        val mediaImage = imageProxy.image
        if (mediaImage == null) {
            imageProxy.close()
            return
        }

        // Check throttle for embedding generation (don't burn CPU)
        if (isProcessing) {
            imageProxy.close()
            return
        }
        isProcessing = true

        val inputImage = InputImage.fromMediaImage(mediaImage, imageProxy.imageInfo.rotationDegrees)
        
        // Detect faces
        faceDetector.process(inputImage)
            .addOnSuccessListener { faces ->
                if (faces.isNotEmpty()) {
                    onFacesDetected?.invoke(faces)
                    
                    val now = System.currentTimeMillis()
                    
                    if (mode == "group") {
                        // Group mode: process multiple faces
                        if (forceScanNextFrame || now - lastEmbeddingTime > 2000) { // Limit batch processing to every 2 seconds
                            forceScanNextFrame = false
                            lastEmbeddingTime = now
                            generateGroupEmbeddingsFromFrame(imageProxy, faces)
                        }
                    } else {
                        // Single face mode
                        if (forceScanNextFrame || now - lastEmbeddingTime > 2000) {
                            forceScanNextFrame = false
                            lastEmbeddingTime = now
                            generateEmbeddingFromFrame(imageProxy, faces[0])
                        }
                    }
                } else {
                    onFacesDetected?.invoke(emptyList())
                }
            }
            .addOnFailureListener { e ->
                e.printStackTrace()
            }
            .addOnCompleteListener {
                isProcessing = false
                imageProxy.close()
            }
    }

    private fun generateEmbeddingFromFrame(imageProxy: ImageProxy, face: Face) {
        try {
            // Convert YUV to Bitmap (Costly!)
            // MobileFaceNet requires Bitmap
            val bitmap = imageProxyToBitmap(imageProxy) ?: return
            
            val rotation = imageProxy.imageInfo.rotationDegrees
            val matrix = android.graphics.Matrix()
            matrix.postRotate(rotation.toFloat())
            
            val rotatedBitmap = Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true)
            
            val embedding = mobileFaceNetHelper?.generateEmbedding(rotatedBitmap, face)
            if (embedding != null) {
                onEmbeddingGenerated?.invoke(embedding)
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    private fun generateGroupEmbeddingsFromFrame(imageProxy: ImageProxy, faces: List<Face>) {
        try {
            val bitmap = imageProxyToBitmap(imageProxy) ?: return
            
            val rotation = imageProxy.imageInfo.rotationDegrees
            val matrix = android.graphics.Matrix()
            matrix.postRotate(rotation.toFloat())
            
            val rotatedBitmap = Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true)
            
            // Limit to max 40 faces to prevent OOM / freezing
            val limitedFaces = faces.take(40)
            
            val embeddingsList = mobileFaceNetHelper?.generateEmbeddings(rotatedBitmap, limitedFaces)
            if (embeddingsList != null) {
                val validResults = mutableListOf<Pair<FloatArray, android.graphics.Rect>>()
                for (i in embeddingsList.indices) {
                    val emb = embeddingsList[i]
                    if (emb != null) {
                        validResults.add(Pair(emb, limitedFaces[i].boundingBox))
                    }
                }
                if (validResults.isNotEmpty()) {
                    onGroupEmbeddingsGenerated?.invoke(validResults, rotatedBitmap.width, rotatedBitmap.height)
                }
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    // --- Helpers ---
    
    /**
     * Convert ImageProxy to Bitmap
     * (Simplified YUV to NV21 to JPEG to Bitmap pipeline)
     */
    private fun imageProxyToBitmap(image: ImageProxy): Bitmap? {
        return try {
            val yBuffer = image.planes[0].buffer // Y
            val uBuffer = image.planes[1].buffer // U
            val vBuffer = image.planes[2].buffer // V

            val ySize = yBuffer.remaining()
            val uSize = uBuffer.remaining()
            val vSize = vBuffer.remaining()

            val nv21 = ByteArray(ySize + uSize + vSize)

            // U and V are swapped
            yBuffer.get(nv21, 0, ySize)
            vBuffer.get(nv21, ySize, vSize)
            uBuffer.get(nv21, ySize + vSize, uSize)

            val yuvImage = YuvImage(nv21, ImageFormat.NV21, image.width, image.height, null)
            val out = ByteArrayOutputStream()
            yuvImage.compressToJpeg(Rect(0, 0, image.width, image.height), 100, out)
            val imageBytes = out.toByteArray()
            return BitmapFactory.decodeByteArray(imageBytes, 0, imageBytes.size)
        } catch (e: Exception) {
            e.printStackTrace()
            null
        }
    }

    /**
     * Detect faces from a static bitmap (used for single-shot recognition)
     */
    fun detectFaces(bitmap: Bitmap): List<Face> {
        val faces = mutableListOf<Face>()
        // System.out.println("FaceProcessor: Detecting faces in bitmap ${bitmap.width}x${bitmap.height}")
        
        try {
            val inputImage = InputImage.fromBitmap(bitmap, 0)
            // Use static detector (no tracking) for single images
            val task = staticFaceDetector.process(inputImage)
            
            // Synchronous wait
            val result = com.google.android.gms.tasks.Tasks.await(task)
            if (result != null) {
                android.util.Log.d("IntelFace", "FaceProcessor: Detected ${result.size} faces")
                faces.addAll(result)
            } else {
                 android.util.Log.w("IntelFace", "FaceProcessor: Task returned null result")
            }
        } catch (e: Exception) {
            android.util.Log.e("IntelFace", "FaceProcessor: Face detection failed: ${e.message}")
            e.printStackTrace()
        }
        
        return faces
    }

    /**
     * Release resources
     */
    fun stop() {
        try {
            cameraProvider?.unbindAll()
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    fun release() {
        stop()
        faceDetector.close()
        staticFaceDetector.close()
        cameraExecutor.shutdown()
    }
}
