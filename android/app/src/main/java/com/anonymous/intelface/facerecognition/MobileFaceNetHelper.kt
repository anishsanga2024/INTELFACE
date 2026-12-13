package com.anonymous.intelface.facerecognition

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Matrix
import com.google.mlkit.vision.face.Face
import com.google.mlkit.vision.face.FaceLandmark
import org.tensorflow.lite.Interpreter
import org.tensorflow.lite.support.common.FileUtil
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * TensorFlow Lite helper for MobileFaceNet face recognition model
 * Handles loading the model, preprocessing images, and generating embeddings
 */
class MobileFaceNetHelper(private val context: Context) {
    
    private var interpreter: Interpreter? = null
    private val inputSize = 160 // FaceNet input size: 160x160
    private val embeddingSize = 512 // FaceNet output size: 512-dimensional
    
    init {
        loadModel()
    }

    /**
     * Load FaceNet TFLite model from assets
     */
    private fun loadModel() {
        try {
            val modelBuffer = FileUtil.loadMappedFile(context, "facenet_512.tflite")
            val options = Interpreter.Options().apply {
                setNumThreads(4) // Use 4 threads for better performance
                setUseNNAPI(true) // Use Android Neural Networks API if available
            }
            interpreter = Interpreter(modelBuffer, options)
        } catch (e: Exception) {
            e.printStackTrace()
            throw RuntimeException("Failed to load MobileFaceNet model: ${e.message}")
        }
    }

    /**
     * Generate face embedding from a detected face
     * @param bitmap Original image bitmap
     * @param face Detected face from ML Kit
     * @return 512-dimensional face embedding
     */
    fun generateEmbedding(bitmap: Bitmap, face: Face): FloatArray? {
        try {
            // Step 1: Crop face from bounding box
            val croppedFace = cropFace(bitmap, face) ?: return null
            
            // Step 2: Align face (rotate based on eye positions)
            val alignedFace = alignFace(croppedFace, face)
            
            // Step 3: Resize to 112x112
            val resizedFace = Bitmap.createScaledBitmap(alignedFace, inputSize, inputSize, true)
            
            // Step 4: Preprocess to float array
            val inputBuffer = preprocessBitmap(resizedFace)
            
            // Step 5: Run inference
            val outputArray = Array(1) { FloatArray(embeddingSize) }
            interpreter?.run(inputBuffer, outputArray)
            
            // Step 6: Normalize embedding (L2 normalization)
            return normalizeEmbedding(outputArray[0])
            
        } catch (e: Exception) {
            e.printStackTrace()
            return null
        }
    }

    /**
     * Generate embeddings for multiple detected faces sequentially
     * @param bitmap Original image bitmap
     * @param faces List of detected faces from ML Kit
     * @return List of 512-dimensional face embeddings (null for failed ones)
     */
    fun generateEmbeddings(bitmap: Bitmap, faces: List<Face>): List<FloatArray?> {
        val embeddings = mutableListOf<FloatArray?>()
        for (face in faces) {
            val embedding = generateEmbedding(bitmap, face)
            embeddings.add(embedding)
        }
        return embeddings
    }

    /**
     * Crop face from original image using bounding box
     */
    private fun cropFace(bitmap: Bitmap, face: Face): Bitmap? {
        try {
            val bounds = face.boundingBox
            
            // Add padding (20% on each side)
            val padding = (bounds.width() * 0.2).toInt()
            val left = (bounds.left - padding).coerceAtLeast(0)
            val top = (bounds.top - padding).coerceAtLeast(0)
            val right = (bounds.right + padding).coerceAtMost(bitmap.width)
            val bottom = (bounds.bottom + padding).coerceAtMost(bitmap.height)
            
            val width = right - left
            val height = bottom - top
            
            if (width <= 0 || height <= 0) return null
            
            return Bitmap.createBitmap(bitmap, left, top, width, height)
            
        } catch (e: Exception) {
            e.printStackTrace()
            return null
        }
    }

    /**
     * Align face by rotating based on eye positions
     */
    private fun alignFace(bitmap: Bitmap, face: Face): Bitmap {
        try {
            val leftEye = face.getLandmark(FaceLandmark.LEFT_EYE)
            val rightEye = face.getLandmark(FaceLandmark.RIGHT_EYE)
            
            if (leftEye != null && rightEye != null) {
                val leftEyePos = leftEye.position
                val rightEyePos = rightEye.position
                
                // Calculate rotation angle
                val deltaX = rightEyePos.x - leftEyePos.x
                val deltaY = rightEyePos.y - leftEyePos.y
                val angle = Math.toDegrees(atan2(deltaY.toDouble(), deltaX.toDouble())).toFloat()
                
                // Rotate bitmap
                val matrix = Matrix().apply {
                    postRotate(angle, bitmap.width / 2f, bitmap.height / 2f)
                }
                
                return Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true)
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
        
        return bitmap
    }

    /**
     * Preprocess bitmap to ByteBuffer for TFLite model
     * Normalize pixel values to [-1, 1] range
     */
    private fun preprocessBitmap(bitmap: Bitmap): ByteBuffer {
        val inputBuffer = ByteBuffer.allocateDirect(4 * inputSize * inputSize * 3)
        inputBuffer.order(ByteOrder.nativeOrder())
        
        val intValues = IntArray(inputSize * inputSize)
        bitmap.getPixels(intValues, 0, inputSize, 0, 0, inputSize, inputSize)
        
        var pixel = 0
        for (y in 0 until inputSize) {
            for (x in 0 until inputSize) {
                val value = intValues[pixel++]
                
                // Extract RGB channels
                val r = ((value shr 16) and 0xFF)
                val g = ((value shr 8) and 0xFF)
                val b = (value and 0xFF)
                
                // Normalize to [-1, 1]
                inputBuffer.putFloat((r - 127.5f) / 127.5f)
                inputBuffer.putFloat((g - 127.5f) / 127.5f)
                inputBuffer.putFloat((b - 127.5f) / 127.5f)
            }
        }
        
        return inputBuffer
    }

    /**
     * Normalize embedding using L2 normalization
     */
    private fun normalizeEmbedding(embedding: FloatArray): FloatArray {
        var norm = 0.0
        for (value in embedding) {
            norm += value * value
        }
        norm = sqrt(norm)
        
        if (norm > 0) {
            for (i in embedding.indices) {
                embedding[i] /= norm.toFloat()
            }
        }
        
        return embedding
    }

    /**
     * Release resources
     */
    fun close() {
        interpreter?.close()
        interpreter = null
    }
}
