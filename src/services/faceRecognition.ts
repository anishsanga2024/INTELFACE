import { FACE_RECOGNITION } from '../constants';

export type Embedding = number[];

export type DetectedFace = {
  bounds: { origin: { x: number; y: number }; size: { width: number; height: number } };
  landmarks?: Record<string, { x: number; y: number }>;
  rollAngle?: number;
  yawAngle?: number;
  pitchAngle?: number;
  smilingProbability?: number;
  leftEyeOpenProbability?: number;
  rightEyeOpenProbability?: number;
  confidence?: number;
};

export type FaceQuality = {
  isAcceptable: boolean;
  message: string;
  score: number;
};

export interface MatchResult {
  isMatch: boolean;
  confidence: number; // 0-100
  studentId: number;
  studentName: string;
}

export interface StudentEmbedding {
  studentId: number;
  studentName: string;
  embeddings: Embedding[];
}

// Face detection options for expo-camera
export function faceDetectorOptions() {
  return {
    // Vision camera configuration
    minDetectionInterval: 250,
    tracking: true,
  };
}

// Safe getter for landmark points
function safeGet(landmarks: any, key: string): { x: number; y: number } {
  try {
    const point = landmarks?.[key];
    if (point && typeof point.x === 'number' && typeof point.y === 'number') {
      return { x: point.x, y: point.y };
    }
  } catch (e) {
    // Swallow landmark errors to avoid noisy console recursion in dev
  }
  return { x: 0, y: 0 };
}

// Analyze face quality for enrollment
export function analyzeFaceQuality(face: DetectedFace): FaceQuality {
  try {
    const { bounds } = face;
    const size = bounds.size.width * bounds.size.height;
    
    // Check minimum size
    if (size < FACE_RECOGNITION.minFaceSize) {
      return {
        isAcceptable: false,
        message: 'Face too small',
        score: 0,
      };
    }
    
    // Check aspect ratio (should be roughly square for faces)
    const aspectRatio = bounds.size.width / bounds.size.height;
    if (aspectRatio < 0.7 || aspectRatio > 1.4) {
      return {
        isAcceptable: false,
        message: 'Face angle not suitable',
        score: 0.3,
      };
    }
    
    // Calculate quality score based on size and position
    const score = Math.min(size / (100 * 100), 1) * 100;
    
    return {
      isAcceptable: true,
      message: 'Good quality',
      score,
    };
  } catch (e) {
    return {
      isAcceptable: false,
      message: 'Quality check failed',
      score: 0,
    };
  }
}

// Compute face embedding for recognition
export function computeEmbedding(face: DetectedFace): Embedding {
  try {
    const { bounds, landmarks } = face;
    const w = Math.max(bounds.size.width, 1);
    const h = Math.max(bounds.size.height, 1);

    const leftEye = safeGet(landmarks, 'leftEyePosition');
    const rightEye = safeGet(landmarks, 'rightEyePosition');
    const nose = safeGet(landmarks, 'noseBasePosition');
    const leftMouth = safeGet(landmarks, 'leftMouthPosition');
    const rightMouth = safeGet(landmarks, 'rightMouthPosition');

    const pts = [leftEye, rightEye, nose, leftMouth, rightMouth].map((p) => ({
      // normalize into face box space (scale-invariant)
      x: (p.x - bounds.origin.x) / w,
      y: (p.y - bounds.origin.y) / h,
    }));

    const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
      Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);

    // Pairwise distances (5 points => 10)
    const dists: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        dists.push(dist(pts[i], pts[j]));
      }
    }

    // Robust ratios / geometry features
    const eyeDist = dist(pts[0], pts[1]) || 1e-6;
    const mouthDist = dist(pts[3], pts[4]) || 1e-6;
    const noseToEyeMid = dist(pts[2], { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 });
    const noseToMouthMid = dist(pts[2], { x: (pts[3].x + pts[4].x) / 2, y: (pts[3].y + pts[4].y) / 2 });

    const ratios = [
      mouthDist / eyeDist,
      noseToEyeMid / eyeDist,
      noseToMouthMid / eyeDist,
      (pts[1].y - pts[0].y) / eyeDist, // eye line slope-ish
      (pts[4].y - pts[3].y) / eyeDist, // mouth line slope-ish
      (pts[2].x - (pts[0].x + pts[1].x) / 2) / eyeDist, // nose lateral offset
      (pts[2].y - (pts[0].y + pts[1].y) / 2) / eyeDist, // nose vertical offset
      (pts[2].y - (pts[3].y + pts[4].y) / 2) / eyeDist, // nose to mouth vertical
    ];

    // Angles / expression-ish features (kept low-weight)
    const extra = [
      (face.rollAngle ?? 0) / 45,
      (face.yawAngle ?? 0) / 45,
      (face.pitchAngle ?? 0) / 45,
      face.leftEyeOpenProbability ?? 0.5,
      face.rightEyeOpenProbability ?? 0.5,
      face.smilingProbability ?? 0.5,
      (w / h) || 1,
      w / 200,
      h / 200,
      face.confidence ?? 0.85,
    ];

    const features = [...dists, ...ratios, ...extra];

    // Normalize to unit vector (cosine similarity)
    const magnitude = Math.sqrt(features.reduce((a: number, f: number) => a + f * f, 0)) || 1;
    return features.map((f: number) => f / magnitude);
  } catch (e) {
    // If embedding computation fails, return empty so caller can skip this frame
    return [];
  }
}

// Cosine similarity between two embeddings
export function cosineSimilarity(a: Embedding, b: Embedding): number {
  if (a.length !== b.length || a.length === 0) return 0;
  
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  
  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  
  normA = Math.sqrt(normA);
  normB = Math.sqrt(normB);
  
  return normA && normB ? dotProduct / (normA * normB) : 0;
}

// Simple match check (backward compatible)
export function isMatch(
  a: Embedding,
  b: Embedding,
  threshold: number = FACE_RECOGNITION.matchThreshold
): boolean {
  return cosineSimilarity(a, b) >= threshold;
}

// Average multiple embeddings for better accuracy
export function averageEmbeddings(embeddings: Embedding[]): Embedding {
  const validEmbs = embeddings.filter(e => e.length > 0);
  if (validEmbs.length === 0) return [];
  
  const avg = new Array(validEmbs[0].length).fill(0);
  for (const emb of validEmbs) {
    for (let i = 0; i < emb.length; i++) {
      avg[i] += emb[i];
    }
  }
  
  return avg.map(v => v / validEmbs.length);
}

// Find best matching student from a list
export function findBestMatch(
  faceEmbedding: Embedding,
  students: StudentEmbedding[]
): MatchResult | null {
  if (faceEmbedding.length === 0) return null;

  let bestMatch: MatchResult | null = null;
  let highestConfidence = 0;

  for (const student of students) {
    if (!student.embeddings.length) continue;

    const avgEmbedding = averageEmbeddings(student.embeddings);
    const similarity = cosineSimilarity(faceEmbedding, avgEmbedding);
    const confidence = similarity * 100;

    if (confidence > highestConfidence && confidence >= FACE_RECOGNITION.matchThreshold * 100) {
      highestConfidence = confidence;
      bestMatch = {
        isMatch: true,
        confidence,
        studentId: student.studentId,
        studentName: student.studentName,
      };
    }
  }

  return bestMatch;
}