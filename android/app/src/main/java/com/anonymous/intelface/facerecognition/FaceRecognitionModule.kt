package com.anonymous.intelface.facerecognition

import android.graphics.Bitmap
import android.graphics.Matrix
import android.media.ExifInterface
import android.util.Log
import android.net.Uri
import com.facebook.react.bridge.*
import com.facebook.react.modules.core.DeviceEventManagerModule
import kotlinx.coroutines.*
import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.sqrt

/**
 * React Native Module for Face Recognition
 * Exposes native face recognition capabilities to JavaScript
 */
class FaceRecognitionModule(private val reactContext: ReactApplicationContext) : 
    ReactContextBaseJavaModule(reactContext) {

    private var faceProcessor: FaceProcessor? = null
    private var mobileFaceNetHelper: MobileFaceNetHelper? = null
    private val moduleScope = CoroutineScope(Dispatchers.Main + SupervisorJob())
    
    // Data cache
    private var cachedStudents: List<StudentData> = emptyList()
    
    override fun getName(): String = "FaceRecognitionModule"

    init {
        try {
            // Helpers
            mobileFaceNetHelper = MobileFaceNetHelper(reactContext)
            faceProcessor = FaceProcessor(reactContext)
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    /**
     * Load student data into native memory
     */
    @ReactMethod
    fun setStudentDatabase(studentsJson: String, promise: Promise) {
        try {
            cachedStudents = parseStudentsJson(studentsJson)
            promise.resolve(cachedStudents.size)
        } catch (e: Exception) {
            promise.reject("LOAD_FAILED", e.message)
        }
    }

    /**
     * LEGACY: Start real-time face recognition (Headless)
     * Deprecated in favor of FaceCameraView
     */
    @ReactMethod
    fun startRecognition(studentsJson: String, promise: Promise) {
        promise.reject("DEPRECATED", "Use <NativeFaceCamera /> component instead")
    }

    /**
     * LEGACY: Stop real-time face recognition
     */
    @ReactMethod
    fun stopRecognition(promise: Promise) {
         promise.resolve(null)
    }

    /**
     * LEGACY: Enroll a student
     */
    @ReactMethod
    fun enrollStudent(studentId: Int, studentName: String, promise: Promise) {
        promise.reject("DEPRECATED", "Use <NativeFaceCamera mode='enroll' /> component instead")
    }

    /**
     * Single-shot face recognition (Static Image)
     */
    @ReactMethod
    fun recognizeFace(imageUri: String, studentsJson: String?, promise: Promise) {
        moduleScope.launch(Dispatchers.Default) {
            try {
                // Use provided list or cached list
                val students = if (!studentsJson.isNullOrEmpty()) {
                    parseStudentsJson(studentsJson)
                } else {
                    cachedStudents
                }

                if (students.isEmpty()) {
                    promise.reject("NO_DATA", "No student data available")
                    return@launch
                }

                val debugLogs = StringBuilder()
                val bitmap = loadBitmapFromUri(imageUri, debugLogs)
                
                if (bitmap == null) {
                    promise.reject("INVALID_IMAGE", "Could not load image")
                    return@launch
                }

                // Detect face using FaceProcessor's static method
                val faces = faceProcessor?.detectFaces(bitmap) ?: emptyList()
                
                if (faces.isEmpty()) {
                    promise.resolve(WritableNativeMap().apply {
                        putBoolean("found", false)
                        putString("message", "No face detected")
                    })
                    return@launch
                }

                // Use first detected face
                val face = faces[0]
                val embedding = mobileFaceNetHelper?.generateEmbedding(bitmap, face)
                
                if (embedding == null) {
                    promise.resolve(WritableNativeMap().apply {
                        putBoolean("found", false)
                        putString("message", "Could not generate embedding")
                    })
                    return@launch
                }

                // Find best match
                val match = findBestMatch(embedding, students)
                
                if (match != null) {
                    promise.resolve(WritableNativeMap().apply {
                        putBoolean("found", true)
                        putInt("studentId", match.studentId)
                        putString("studentName", match.studentName)
                        putDouble("confidence", match.confidence)
                    })
                } else {
                    promise.resolve(WritableNativeMap().apply {
                        putBoolean("found", false)
                        putString("message", "No matching student")
                    })
                }

            } catch (e: Exception) {
                promise.reject("RECOGNITION_FAILED", e.message)
            }
        }
    }

    /**
     * Recognize face from a raw embedding array
     */
    @ReactMethod
    fun recognizeFaceWithEmbedding(embeddingArray: ReadableArray, promise: Promise) {
        moduleScope.launch(Dispatchers.Default) {
             try {
                 if (cachedStudents.isEmpty()) {
                     promise.resolve(WritableNativeMap().apply {
                         putBoolean("found", false)
                         putString("message", "Database not loaded")
                     })
                     return@launch
                 }

                 val embedding = FloatArray(512)
                 for (i in 0 until 512) {
                     embedding[i] = embeddingArray.getDouble(i).toFloat()
                 }

                 val match = findBestMatch(embedding, cachedStudents)
                 
                 if (match != null) {
                    promise.resolve(WritableNativeMap().apply {
                        putBoolean("found", true)
                        putInt("studentId", match.studentId)
                        putString("studentName", match.studentName)
                        putDouble("confidence", match.confidence)
                    })
                } else {
                    promise.resolve(WritableNativeMap().apply {
                        putBoolean("found", false)
                        putString("message", "No match")
                    })
                }
             } catch (e: Exception) {
                 promise.reject("MATCH_FAILED", e.message)
             }
        }
    }

    /**
     * Recognize multiple faces from a batch of raw embedding arrays
     */
    @ReactMethod
    fun recognizeMultipleFaces(embeddingsArray: ReadableArray, promise: Promise) {
        moduleScope.launch(Dispatchers.Default) {
             try {
                 if (cachedStudents.isEmpty()) {
                     promise.resolve(Arguments.createArray())
                     return@launch
                 }

                 val resultsArray = Arguments.createArray()
                 
                 for (i in 0 until embeddingsArray.size()) {
                     val embeddingObj = embeddingsArray.getArray(i)
                     if (embeddingObj != null && embeddingObj.size() == 512) {
                         val embedding = FloatArray(512)
                         for (j in 0 until 512) {
                             embedding[j] = embeddingObj.getDouble(j).toFloat()
                         }
                         
                         val match = findBestMatch(embedding, cachedStudents)
                         if (match != null) {
                             val resultMap = WritableNativeMap().apply {
                                 putBoolean("found", true)
                                 putInt("studentId", match.studentId)
                                 putString("studentName", match.studentName)
                                 putDouble("confidence", match.confidence)
                             }
                             resultsArray.pushMap(resultMap)
                         }
                     }
                 }
                 
                 promise.resolve(resultsArray)
                 
             } catch (e: Exception) {
                 promise.reject("BATCH_MATCH_FAILED", e.message)
             }
        }
    }

    /**
     * Get face embedding from an image URI
     * Used for enrollment capture from expo-camera photos
     */
    @ReactMethod
    fun getFaceEmbedding(imageUri: String, promise: Promise) {
        moduleScope.launch(Dispatchers.Default) {
            val debugLogs = StringBuilder()
            try {
                val bitmap = loadBitmapFromUri(imageUri, debugLogs)
                
                if (bitmap == null) {
                    promise.resolve(WritableNativeMap().apply {
                        putBoolean("found", false)
                        putString("message", "Could not load image: $debugLogs")
                    })
                    return@launch
                }

                // Process bitmap and get embedding
                processBitmapForEmbedding(bitmap, debugLogs, promise)
                
            } catch (e: Exception) {
                promise.resolve(WritableNativeMap().apply {
                    putBoolean("found", false)
                    putString("message", "Error: ${e.message}")
                })
            }
        }
    }

    /**
     * Get raw embedding from an image (Base64)
     * Used for debugging or optional static enrollment
     */
    @ReactMethod
    fun detectFaceFromBase64(base64: String, width: Int, height: Int, rotation: Int, promise: Promise) {
        moduleScope.launch(Dispatchers.Default) {
             val debugLogs = StringBuilder()
             try {
                // Decode base64
                val decodedBytes = android.util.Base64.decode(base64, android.util.Base64.DEFAULT)
                var bitmap = android.graphics.BitmapFactory.decodeByteArray(decodedBytes, 0, decodedBytes.size)
                
                if (bitmap == null) {
                    promise.resolve(WritableNativeMap().apply {
                         putBoolean("found", false)
                         putString("message", "Failed to decode base64")
                    })
                    return@launch
                }

                // Apply initial rotation if needed (explicit from JS)
                if (rotation != 0) {
                     val matrix = Matrix()
                     matrix.postRotate(rotation.toFloat())
                     val rotated = Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true)
                     if (rotated != bitmap) {
                         bitmap = rotated
                     }
                }
                
                // Reuse the same logic as getFaceEmbedding
                processBitmapForEmbedding(bitmap, debugLogs, promise)
                
             } catch (e: Exception) {
                 promise.reject("BASE64_ERROR", e.message)
             }
        }
    }

    // Shared logic using FaceProcessor
    private fun processBitmapForEmbedding(inputBitmap: Bitmap, debugLogs: StringBuilder, promise: Promise) {
        var bitmap = inputBitmap
        // Resize if too large
        val maxDimension = 1024
        if (bitmap.width > maxDimension || bitmap.height > maxDimension) {
            val ratio = Math.min(maxDimension.toFloat() / bitmap.width, maxDimension.toFloat() / bitmap.height)
            val newWidth = (bitmap.width * ratio).toInt()
            val newHeight = (bitmap.height * ratio).toInt()
            
            debugLogs.append("Resizing to: ${newWidth}x${newHeight}\n")
            val scaled = Bitmap.createScaledBitmap(bitmap, newWidth, newHeight, true)
            if (scaled != bitmap) {
                // Do not recycle inputBitmap if it came from loadBitmapFromUri (safe side)
                // but if we own it we should. For now rely on GC.
                bitmap = scaled
            }
        }

        // Use FaceProcessor to detect faces
        var faces = faceProcessor?.detectFaces(bitmap) ?: emptyList()
        
        // Retry loop (Manual Mirror fallback since Static Detector doesn't have multiple rotations built-in here?)
        // Actually FaceProcessor.detectFaces just checks rotation 0.
        // We can manually try rotations here if we want robust base64 detection
        
        if (faces.isEmpty()) {
            debugLogs.append("No faces at 0 deg. Trying rotations/mirror...\n")
            
            // Try 90, 180, 270
             val rotations = listOf(90f, 180f, 270f)
             for (rot in rotations) {
                 val matrix = Matrix()
                 matrix.postRotate(rot)
                 val rotated = Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true)
                 val rotFaces = faceProcessor?.detectFaces(rotated) ?: emptyList()
                 if (rotFaces.isNotEmpty()) {
                     faces = rotFaces
                     bitmap = rotated
                     break
                 }
             }
        }
        
        if (faces.isEmpty()) {
            // Try Mirror
            val matrix = Matrix()
            matrix.setScale(-1f, 1f)
            val flipped = Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true)
            val flipFaces = faceProcessor?.detectFaces(flipped) ?: emptyList()
             if (flipFaces.isNotEmpty()) {
                 faces = flipFaces
                 bitmap = flipped
             }
        }
        
        if (faces.isEmpty()) {
            promise.resolve(WritableNativeMap().apply {
                putBoolean("found", false)
                putString("message", "No detection. Logs: $debugLogs")
            })
            return
        }
        
        val embedding = mobileFaceNetHelper?.generateEmbedding(bitmap, faces[0])
        if (embedding != null) {
            promise.resolve(WritableNativeMap().apply {
                putBoolean("found", true)
                putArray("embedding", floatArrayToWritableArray(embedding))
                putString("message", "Success")
            })
        } else {
             promise.resolve(WritableNativeMap().apply {
                putBoolean("found", false)
                putString("message", "Embedding failed")
            })
        }
    }

    private fun loadBitmapFromUri(imageUri: String, logs: StringBuilder): Bitmap? {
        try {
            val uri = Uri.parse(imageUri)
            logs.append("Loading URI: $imageUri, scheme: ${uri.scheme}\n")
            
            val path: String? = when (uri.scheme) {
                "file" -> uri.path
                else -> null
            }
            
            val inputStream = when (uri.scheme) {
                "file" -> {
                    // For file:// URIs (expo-camera)
                    val filePath = uri.path ?: return null
                    java.io.FileInputStream(java.io.File(filePath))
                }
                "content" -> {
                    // For content:// URIs
                    reactContext.contentResolver.openInputStream(uri)
                }
                else -> {
                    // Try as file path directly
                    java.io.FileInputStream(java.io.File(imageUri))
                }
            }
            
            if (inputStream == null) {
                logs.append("Failed to open input stream\n")
                return null
            }
            
            var bitmap = android.graphics.BitmapFactory.decodeStream(inputStream)
            inputStream.close()
            
            if (bitmap == null) {
                logs.append("Failed to decode bitmap\n")
                return null
            }
            
            logs.append("Bitmap loaded: ${bitmap.width}x${bitmap.height}\n")
            
            // Apply EXIF orientation if available
            val exifPath = path ?: imageUri.removePrefix("file://")
            try {
                val exif = ExifInterface(exifPath)
                val orientation = exif.getAttributeInt(
                    ExifInterface.TAG_ORIENTATION,
                    ExifInterface.ORIENTATION_NORMAL
                )
                logs.append("EXIF orientation: $orientation\n")
                
                val matrix = Matrix()
                when (orientation) {
                    ExifInterface.ORIENTATION_ROTATE_90 -> matrix.postRotate(90f)
                    ExifInterface.ORIENTATION_ROTATE_180 -> matrix.postRotate(180f)
                    ExifInterface.ORIENTATION_ROTATE_270 -> matrix.postRotate(270f)
                    ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> matrix.setScale(-1f, 1f)
                    ExifInterface.ORIENTATION_FLIP_VERTICAL -> matrix.setScale(1f, -1f)
                    ExifInterface.ORIENTATION_TRANSPOSE -> {
                        matrix.setScale(-1f, 1f)
                        matrix.postRotate(270f)
                    }
                    ExifInterface.ORIENTATION_TRANSVERSE -> {
                        matrix.setScale(-1f, 1f)
                        matrix.postRotate(90f)
                    }
                }
                
                if (orientation != ExifInterface.ORIENTATION_NORMAL && orientation != ExifInterface.ORIENTATION_UNDEFINED) {
                    val rotated = Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true)
                    if (rotated != bitmap) {
                        logs.append("Applied EXIF rotation, new size: ${rotated.width}x${rotated.height}\n")
                        bitmap = rotated
                    }
                }
            } catch (e: Exception) {
                logs.append("EXIF read failed (non-fatal): ${e.message}\n")
            }
            
            return bitmap
        } catch (e: Exception) {
            logs.append("Error loading bitmap: ${e.message}\n")
            return null
        }
    }

    private fun floatArrayToWritableArray(floatArray: FloatArray): WritableArray {
        val writableArray = Arguments.createArray()
        for (value in floatArray) {
            writableArray.pushDouble(value.toDouble())
        }
        return writableArray
    }

    private fun parseStudentsJson(json: String): List<StudentData> {
        val list = mutableListOf<StudentData>()
        val jsonArray = JSONArray(json)
        for (i in 0 until jsonArray.length()) {
            val obj = jsonArray.getJSONObject(i)
            // Keys from NativeFaceRecognition.ts: studentId, studentName, embeddings
            val id = obj.getInt("studentId")
            val name = obj.getString("studentName")
            val embeddingsJson = obj.getJSONArray("embeddings")
            val embeddings = mutableListOf<FloatArray>()
            for (j in 0 until embeddingsJson.length()) {
                val embArray = embeddingsJson.getJSONArray(j)
                val floatArray = FloatArray(embArray.length())
                for (k in 0 until embArray.length()) {
                    floatArray[k] = embArray.getDouble(k).toFloat()
                }
                embeddings.add(floatArray)
            }
            list.add(StudentData(id, name, embeddings))
        }
        return list
    }

    private fun findBestMatch(embedding: FloatArray, students: List<StudentData>): MatchResult? {
        var bestMatch: MatchResult? = null
        var secondBestMatch: MatchResult? = null
        var minDistance = Float.MAX_VALUE
        var secondMinDistance = Float.MAX_VALUE
        
        for (student in students) {
            // ULTRA PRECISION: Match against the student's centroid (Average Template)
            // This is more robust than matching against individual noisy samples.
            val studentCentroid = calculateCentroid(student.embeddings)
            val distance = l2Distance(embedding, studentCentroid)
            
            if (distance < minDistance) {
                secondMinDistance = minDistance
                secondBestMatch = bestMatch
                
                minDistance = distance
                bestMatch = MatchResult(student.studentId, student.studentName, 1.0 - (distance / 2.0))
            } else if (distance < secondMinDistance) {
                secondMinDistance = distance
                secondBestMatch = MatchResult(student.studentId, student.studentName, 1.0 - (distance / 2.0))
            }
        }
        
        // Strict thresholds for high precision
        val THRESHOLD = 0.75f // Tightened from 0.85f for ultra precision
        val MARGIN = 0.20f    // Minimum gap required to avoid confusion
        
        android.util.Log.d("IntelFace", "Ultra-Precision Match: Best=${bestMatch?.studentName} ($minDistance), Second=${secondBestMatch?.studentName} ($secondMinDistance)")

        if (bestMatch != null && minDistance < THRESHOLD) {
            // Disambiguation check
            if (secondBestMatch != null && (secondMinDistance - minDistance) < MARGIN) {
                android.util.Log.w("IntelFace", "Recognition: Ambiguous match between ${bestMatch.studentName} and ${secondBestMatch.studentName}")
                return null
            }
            return bestMatch
        }
        return null
    }

    private fun calculateCentroid(embeddings: List<FloatArray>): FloatArray {
        if (embeddings.isEmpty()) return FloatArray(512)
        val centroid = FloatArray(512)
        for (emb in embeddings) {
            for (i in 0 until 512) {
                centroid[i] += emb[i]
            }
        }
        
        // Normalize the averaged vector
        var norm = 0.0
        for (value in centroid) norm += (value * value)
        val sqrtNorm = sqrt(norm).toFloat()
        
        if (sqrtNorm > 0) {
            for (i in 0 until 512) centroid[i] /= sqrtNorm
        }
        
        return centroid
    }
    
    // Euclidean distance
    private fun l2Distance(v1: FloatArray, v2: FloatArray): Float {
        var sum = 0f
        for (i in v1.indices) {
            val diff = v1[i] - v2[i]
            sum += diff * diff
        }
        return sqrt(sum)
    }

    override fun onCatalystInstanceDestroy() {
        super.onCatalystInstanceDestroy()
        moduleScope.cancel()
        // FaceProcessor cleanup if needed
    }

    // Data classes
    data class StudentData(
        val studentId: Int,
        val studentName: String,
        val embeddings: List<FloatArray>
    )

    data class MatchResult(
        val studentId: Int,
        val studentName: String,
        val confidence: Double
    )
}
