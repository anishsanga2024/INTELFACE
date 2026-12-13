import { NativeModules, NativeEventEmitter } from 'react-native';

const { FaceRecognitionModule } = NativeModules;

// Event emitter for native events
const faceEventEmitter = FaceRecognitionModule
    ? new NativeEventEmitter(FaceRecognitionModule)
    : null;

export interface NativeEmbedding extends Array<number> {
    length: 512; // MobileFaceNet produces 512-dimensional embeddings
}

export interface StudentDataForNative {
    studentId: number;
    studentName: string;
    embeddings: NativeEmbedding[];
}

export interface EnrollmentResult {
    success: boolean;
    studentId: number;
    studentName: string;
    embedding: NativeEmbedding;
    sampleCount: number;
}

export interface RecognitionResult {
    found: boolean;
    studentId?: number;
    studentName?: string;
    confidence?: number;
    message?: string;
}

export interface SimilarityResult {
    similarity: number;
    isMatch: boolean;
}

/**
 * Native Face Recognition Module
 * Provides offline, real-time face recognition using MobileFaceNet
 */
class NativeFaceRecognition {

    /**
     * Check if native module is available
     */
    isAvailable(): boolean {
        return FaceRecognitionModule != null;
    }

    /**
   * Load student database into native memory for faster recognition
   */
    async setStudentDatabase(students: StudentDataForNative[]): Promise<number> {
        if (!FaceRecognitionModule) return 0;
        const json = JSON.stringify(students);
        return FaceRecognitionModule.setStudentDatabase(json);
    }

    /**
     * Start real-time face recognition (Native Camera Mode)
     * Warning: May conflict with expo-camera
     * @param students Array of students with embeddings
     */
    async startRecognition(students: StudentDataForNative[]): Promise<void> {
        if (!FaceRecognitionModule) {
            throw new Error('FaceRecognitionModule is not available');
        }

        const studentsJson = JSON.stringify(students);
        return FaceRecognitionModule.startRecognition(studentsJson);
    }

    /**
     * Stop real-time face recognition
     */
    async stopRecognition(): Promise<void> {
        if (!FaceRecognitionModule) {
            throw new Error('FaceRecognitionModule is not available');
        }

        return FaceRecognitionModule.stopRecognition();
    }

    /**
     * Enroll a student by capturing multiple face samples
     * @param studentId Student ID
     * @param studentName Student name
     * @returns Enrollment result with averaged embedding
     */
    async enrollStudent(studentId: number, studentName: string): Promise<EnrollmentResult> {
        if (!FaceRecognitionModule) {
            throw new Error('FaceRecognitionModule is not available');
        }

        return FaceRecognitionModule.enrollStudent(studentId, studentName);
    }

    /**
     * Get face embedding from local file URI
     * Used for enrollment
     */
    async getFaceEmbedding(imageUri: string): Promise<{ found: boolean; embedding?: NativeEmbedding; message: string }> {
        if (!this.isAvailable()) {
            console.warn('NativeFaceRec: Module not available');
            return { found: false, message: 'Native module not loaded' };
        }
        return await FaceRecognitionModule.getFaceEmbedding(imageUri);
    }

    /**
     * Get face embedding directly from Base64 image data
     * Bypasses file system issues
     */
    async detectFaceFromBase64(base64: string, width: number, height: number, rotation: number): Promise<{ found: boolean; embedding?: NativeEmbedding; message: string }> {
        if (!this.isAvailable()) {
            return { found: false, message: 'Native module not loaded' };
        }
        // Ensure base64 string is clean (remove header if present)
        const cleanBase64 = base64.replace(/^data:image\/\w+;base64,/, "");
        return await FaceRecognitionModule.detectFaceFromBase64(cleanBase64, width, height, rotation);
    }

    /**
     * Single-shot face recognition from an image
     * @param imageUri URI of the image
     * @param students Optional array of students (if not set via setStudentDatabase)
     */
    async recognizeFace(imageUri: string, students?: StudentDataForNative[]): Promise<RecognitionResult> {
        if (!FaceRecognitionModule) {
            throw new Error('FaceRecognitionModule is not available');
        }

        const studentsJson = students ? JSON.stringify(students) : null;
        return FaceRecognitionModule.recognizeFace(imageUri, studentsJson);
    }

    /**
     * Recognize face from a raw embedding array
     * @param embedding 512-dim embedding array
     */
    async recognizeFaceWithEmbedding(embedding: number[]): Promise<RecognitionResult> {
        if (!FaceRecognitionModule) {
            throw new Error('FaceRecognitionModule is not available');
        }
        return FaceRecognitionModule.recognizeFaceWithEmbedding(embedding);
    }

    /**
     * Recognize multiple faces from a batch of raw embedding arrays
     * @param embeddings Array of 512-dim embedding arrays
     */
    async recognizeMultipleFaces(embeddings: number[][]): Promise<RecognitionResult[]> {
        if (!FaceRecognitionModule) {
            throw new Error('FaceRecognitionModule is not available');
        }
        return FaceRecognitionModule.recognizeMultipleFaces(embeddings);
    }

    /**
     * Compare two embeddings and get similarity score
     * @param embedding1 First embedding
     * @param embedding2 Second embedding
     */
    async compareEmbeddings(
        embedding1: NativeEmbedding | number[],
        embedding2: NativeEmbedding | number[]
    ): Promise<SimilarityResult> {
        if (!FaceRecognitionModule) {
            throw new Error('FaceRecognitionModule is not available');
        }

        return FaceRecognitionModule.compareEmbeddings(embedding1, embedding2);
    }

    /**
     * Listen to face recognition events
     * @param callback Callback function to handle recognized faces
     * @returns Subscription object
     */
    onFaceRecognized(callback: (data: RecognitionResult) => void) {
        if (!faceEventEmitter) {
            console.warn('Face event emitter is not available');
            return { remove: () => { } };
        }

        return faceEventEmitter.addListener('onFaceRecognized', callback);
    }

    /**
     * Listen to enrollment progress events
     * @param callback Callback function to handle enrollment progress
     * @returns Subscription object
     */
    onEnrollmentProgress(callback: (data: { captured: number; required: number }) => void) {
        if (!faceEventEmitter) {
            console.warn('Face event emitter is not available');
            return { remove: () => { } };
        }

        return faceEventEmitter.addListener('onEnrollmentProgress', callback);
    }
}

export default new NativeFaceRecognition();
