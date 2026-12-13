import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Dimensions,
  Pressable,
  StatusBar,
  Modal as RNModal,
  Platform,
  ActivityIndicator,
  NativeSyntheticEvent,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Speech from 'expo-speech';
import { Camera, CameraView, useCameraPermissions, CameraType, FlashMode } from 'expo-camera';
import { MaterialIcons } from '@expo/vector-icons';
import Animated, {
  FadeIn,
  FadeInUp,
  FadeOut,
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withRepeat,
  Easing,
} from 'react-native-reanimated';
import { useRoute, useNavigation, useFocusEffect } from '@react-navigation/native';
import { BlurView } from 'expo-blur';

import { useUIStore } from '../store/ui';
// Native Face Recognition Import
import NativeFaceRecognition, { StudentDataForNative } from '../services/NativeFaceRecognition';
import { NativeFaceCamera, NativeFaceCameraRef, FaceBounds } from '../components/NativeFaceCamera';
import {
  getStudents,
  markAttendance,
  updateStudent,
  Student,
  parseEmbeddings,
} from '../db/repo';

// Reusing helper for averaging embeddings if needed (works on number[][])
import { averageEmbeddings, analyzeFaceQuality } from '../services/faceRecognition';
import { formatDate } from '../utils/date';
import LoadingSpinner from '../components/LoadingSpinner';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// --- Constants from Design ---
const THEME = {
  bg: '#0A0D14',
  primary: '#00F0FF', // Electric Blue
  mint: '#A8E6CF',
  glass: 'rgba(255, 255, 255, 0.03)',
  glassBorder: 'rgba(255, 255, 255, 0.08)',
  textSecondary: 'rgba(255, 255, 255, 0.6)',
  danger: '#ff4444',
};

export default function AttendanceCamera() {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const classId = route.params?.classId as number;
  const enrollmentSession = route.params?.enrollMode === true;
  const { showToast, addMarkedStudent, markedStudentIds, setSessionClass } = useUIStore();

  // Permissions & Camera Refs
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<NativeFaceCameraRef>(null);

  // Camera State
  type ScanMode = 'student' | 'group';
  const [scanMode, setScanMode] = useState<ScanMode>('student');
  const [facing, setFacing] = useState<CameraType>('front');
  const [flash, setFlash] = useState<FlashMode>('off');
  const [isScanning, setIsScanning] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const sessionScannedIds = useRef<Set<number>>(new Set());

  // Data State
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);

  // Face Detection State
  const [faceDetected, setFaceDetected] = useState(false);
  const [matchResult, setMatchResult] = useState<{ isMatch: boolean; studentName?: string; confidence?: number; studentId?: number } | null>(null);
  const [recentMarked, setRecentMarked] = useState<{ name: string; time: string; roll?: string }[]>([]);
  const [lastProcessedId, setLastProcessedId] = useState<number | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  // Enrollment State
  const [enrollMode, setEnrollMode] = useState(enrollmentSession);
  const [enrollingStudent, setEnrollingStudent] = useState<Student | null>(null);
  const [capturedEmbeddings, setCapturedEmbeddings] = useState<number[][]>([]);

  // Recognized Faces for overlay
  type RecognizedFace = {
      bounds: FaceBounds;
      name: string;
      id: number;
      isMatch: boolean;
      imageWidth: number;
      imageHeight: number;
  };
  const [recognizedFaces, setRecognizedFaces] = useState<RecognizedFace[]>([]);

  // Manual Modal State
  const [showManualModal, setShowManualModal] = useState(false);

  // Animations
  const scanLineY = useSharedValue(0);
  const pulseOpacity = useSharedValue(1);

  // --- Animation Effects ---
  useEffect(() => {
    scanLineY.value = withRepeat(
      withTiming(1, { duration: 2500, easing: Easing.linear }),
      -1,
      false
    );
    pulseOpacity.value = withRepeat(
      withTiming(0.4, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
  }, []);

  const scanLineStyle = useAnimatedStyle(() => ({
    top: `${scanLineY.value * 100}%`,
    opacity: 1 - Math.pow(2 * scanLineY.value - 1, 6), // Fade at edges
  }));

  const pulsingStyle = useAnimatedStyle(() => ({
    opacity: pulseOpacity.value,
  }));

  // --- Load Data & Cache to Native ---
  const loadStudents = useCallback(async (skipLoadingState = false) => {
    if (!classId) return;
    try {
      if (!skipLoadingState) setLoading(true);
      const studentsData = await getStudents(classId);
      setStudents(studentsData);

      console.log(`[AttendanceCamera] Loaded ${studentsData.length} students from DB`);

      // Prepare data for Native Module
      const nativeStudents: StudentDataForNative[] = [];
      for (const s of studentsData) {
        const dbEmbeddings = parseEmbeddings(s.face_embeddings);
        // console.log(`[AttendanceCamera] Student ${s.name} has ${dbEmbeddings.length} embeddings`);
        if (dbEmbeddings.length > 0) {
          nativeStudents.push({
            studentId: s.id,
            studentName: s.name || 'Unknown',
            embeddings: dbEmbeddings as any[], // Cast to NativeEmbedding[]
          });
        }
      }

      console.log(`[AttendanceCamera] Prepared ${nativeStudents.length} students for native module`);

      // Cache in Native Module for performance
      if (nativeStudents.length > 0) {
        const count = await NativeFaceRecognition.setStudentDatabase(nativeStudents);
        console.log(`[AttendanceCamera] Cached ${count} students in native memory via setStudentDatabase`);
      } else {
        console.warn('[AttendanceCamera] No students with embeddings found! Recognition will not work.');
      }
    } catch (e: any) {
      console.error('[AttendanceCamera] Error loading students:', e);
      showToast('Failed to load students', 'error');
    } finally {
      if (!skipLoadingState) setLoading(false);
    }
  }, [classId]);

  useFocusEffect(
    useCallback(() => {
      if (classId) {
        setSessionClass(classId);
        setIsScanning(true);
        loadStudents();
      }
      return () => { setIsScanning(false); };
    }, [classId, loadStudents])
  );

  // --- Recognition Loop (Native Driven) ---
  const handleEmbeddingGenerated = useCallback(async (event: NativeSyntheticEvent<{ embedding: number[] }>) => {
    if (enrollMode || !isScanning || isProcessing || loading || scanMode === 'group') return;

    const embedding = event.nativeEvent.embedding;
    if (embedding && embedding.length === 512) {
      try {
        const result = await NativeFaceRecognition.recognizeFaceWithEmbedding(embedding);

        if (result.found && result.studentId) {
          setLastError(null);
          setFaceDetected(true);
          handleMatchFound(result);
        } else {
          setFaceDetected(true); // Face found but no match
        }
      } catch (e: any) {
        console.warn('Recognition error:', e);
      }
    }
  }, [enrollMode, isScanning, isProcessing, loading, scanMode]);

  const handleGroupEmbeddingsGenerated = useCallback(async (event: NativeSyntheticEvent<{ embeddings: number[][], bounds?: FaceBounds[], imageWidth?: number, imageHeight?: number }>) => {
    if (enrollMode || !isScanning || isProcessing || loading || scanMode !== 'group') return;

    const { embeddings, bounds, imageWidth, imageHeight } = event.nativeEvent;
    
    if (embeddings && embeddings.length > 0) {
      try {
        const results = await NativeFaceRecognition.recognizeMultipleFaces(embeddings);
        
        let newMatchFound = false;
        const currentRecognized: RecognizedFace[] = [];

        for (let i = 0; i < results.length; i++) {
            const result = results[i];
            
            if (bounds && bounds[i] && imageWidth && imageHeight) {
                currentRecognized.push({
                    bounds: bounds[i],
                    name: result.studentName || 'Unknown',
                    id: result.studentId || -1,
                    isMatch: result.found,
                    imageWidth,
                    imageHeight
                });
            }

            if (result.found && result.studentId && result.studentName) {
                if (!sessionScannedIds.current.has(result.studentId)) {
                    sessionScannedIds.current.add(result.studentId);
                    handleMatchFound(result);
                    newMatchFound = true;
                }
            }
        }
        
        setRecognizedFaces(currentRecognized);

        if (newMatchFound) {
            setFaceDetected(true);
        }
      } catch (e: any) {
        console.warn('Group Recognition error:', e);
      }
    }
  }, [enrollMode, isScanning, isProcessing, loading, scanMode]);

  // Keep track of latest embedding for manual enrollment capture
  const lastEmbedding = useRef<number[] | null>(null);
  const pendingCaptureResolve = useRef<((embedding: number[]) => void) | null>(null);

  const handleEnrollmentEmbedding = useCallback((event: NativeSyntheticEvent<{ embedding: number[] }>) => {
    lastEmbedding.current = event.nativeEvent.embedding;
    if (pendingCaptureResolve.current) {
      pendingCaptureResolve.current(event.nativeEvent.embedding);
      pendingCaptureResolve.current = null;
    }
  }, []);

  // Debug Overlay Render Function
  const renderDebugOverlay = () => (
    <View style={{ position: 'absolute', top: 100, left: 20, zIndex: 99, backgroundColor: 'rgba(0,0,0,0.5)', padding: 10 }}>
      <Text style={{ color: 'white' }}>Status: {loading ? 'Loading DB' : enrollMode ? 'Enrollment' : isScanning ? 'Scanning' : 'Paused'}</Text>
      <Text style={{ color: 'white' }}>Students: {students.length}</Text>
      <Text style={{ color: 'white' }}>Loop Active: {isScanning ? 'Yes' : 'No'}</Text>
      <Text style={{ color: 'white' }}>Permission: {permission?.granted ? 'YES' : 'NO'}</Text>
      <Text style={{ color: 'white' }}>Camera Ref: {cameraRef.current ? 'SET' : 'NULL'}</Text>
      <Text style={{ color: 'white' }}>Processing: {isProcessing ? 'YES' : 'NO'}</Text>
      <Text style={{ color: 'white' }}>Enroll Mode: {enrollMode ? 'YES' : 'NO'}</Text>
    </View>
  );

  // Handle Match
  const handleMatchFound = async (match: { studentId?: number; studentName?: string; confidence?: number }) => {
    if (!match.studentId || !match.studentName) return;

    setMatchResult({
      isMatch: true,
      studentName: match.studentName,
      confidence: match.confidence,
      studentId: match.studentId
    });

    if (match.studentId && match.studentName) {
      cameraRef.current?.onFaceRecognized();
    }

    // Debounce for student mode, Group mode uses sessionScannedIds
    if (scanMode === 'student') {
        setLastProcessedId(prevId => {
        if (prevId === match.studentId) return prevId;

        // Mark Attendance
        handleMarkAttendance(match.studentId!, match.studentName!);
        return match.studentId!;
        });
        setTimeout(() => setLastProcessedId(null), 5000);
    } else {
        // Mark Attendance directly for group mode
        handleMarkAttendance(match.studentId, match.studentName);
    }

    // Clear overlay
    setTimeout(() => setMatchResult(null), 3000);
  };

  const handleMarkAttendance = async (studentId: number, name: string) => {
    if (scanMode === 'student') setIsProcessing(true); // Pause scanning briefly
    try {
      const inserted = await markAttendance(classId, studentId, 'Present');
      addMarkedStudent(studentId);

      if (inserted) {
        const now = new Date();
        const timeStr = now.toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
        const student = students.find(s => s.id === studentId);
        
        // Audio feedback for student mode
        if (scanMode === 'student') {
            Speech.speak(`Attendance marked for ${name}`);
        } else {
            showToast(`${name} marked present`, 'success');
        }

        setRecentMarked(prev => [{
          name,
          time: timeStr,
          roll: student?.roll
        }, ...prev]);
      }
    } catch (e: any) {
      console.error(e);
    } finally {
      if (scanMode === 'student') setIsProcessing(false); // Resume scanning
    }
  };

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: '#0A0D14', justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={THEME.primary} />
        <Text style={{ color: 'white', marginTop: 20 }}>Initializing Face Recognition...</Text>
      </View>
    );
  }

  // --- Enrollment Logic ---
  const handleEnrollCapture = async () => {
    if (!enrollingStudent) return;
    setIsProcessing(true);
    try {
      // Trigger native side to grab frame right now for real-time capture
      cameraRef.current?.scanCurrentFrame();
      
      // Wait up to 2 seconds for the fresh embedding
      const embedding = await new Promise<number[] | null>((resolve) => {
        pendingCaptureResolve.current = resolve;
        setTimeout(() => {
          if (pendingCaptureResolve.current === resolve) {
            pendingCaptureResolve.current = null;
            resolve(lastEmbedding.current); // Fallback to last known if timeout
          }
        }, 2000);
      });

      if (!embedding || embedding.length !== 512) {
        showToast('No high-quality face detected yet', 'warning');
        setIsProcessing(false);
        return;
      }

      // Add to list
      const newEmbs = [...capturedEmbeddings, embedding];
      setCapturedEmbeddings(newEmbs);

      if (newEmbs.length >= 8) { // Require 8 samples for MFN
        // Average in JS
        const avg = averageEmbeddings(newEmbs); // Uses helper from faceRecognition.ts

        // Save to DB
        await updateStudent(enrollingStudent.id, { face_embeddings: [avg] });

        showToast('Enrollment Complete', 'success');

        // Refresh Native Cache
        loadStudents(true);

        // Reset UI
        setEnrollMode(false);
        setEnrollingStudent(null);
        setCapturedEmbeddings([]);
      } else {
        showToast(`Captured ${newEmbs.length}/8`, 'info');
      }

    } catch (e: any) {
      showToast('Capture failed', 'error');
      console.error(e);
    } finally {
      setIsProcessing(false);
    }
  };

  // --- UI Handlers ---
  const toggleFlash = () => {
    setFlash(prev => prev === 'off' ? 'on' : 'off');
  };

  const toggleFacing = () => {
    setScanMode(prev => {
        const newMode = prev === 'student' ? 'group' : 'student';
        showToast(`${newMode === 'student' ? 'Student' : 'Group'} Mode Active`, 'info');
        return newMode;
    });
    setFacing(prev => prev === 'front' ? 'back' : 'front');
    sessionScannedIds.current.clear(); // Reset cache on mode switch
  };

  const openManualEntry = () => {
    setShowManualModal(true);
  };

  const handleManualSelect = (student: Student) => {
    if (enrollMode) {
      setEnrollingStudent(student);
      setCapturedEmbeddings([]);
      setShowManualModal(false);
    } else {
      handleMarkAttendance(student.id, student.name);
      setShowManualModal(false);
      showToast('Marked Present', 'success');
    }
  };

  // --- Render ---

  if (loading || !permission?.granted) {
    return (
      <View style={{ flex: 1, backgroundColor: THEME.bg, justifyContent: 'center', alignItems: 'center' }}>
        {!permission?.granted ? (
          <Pressable onPress={requestPermission} style={styles.glassBtn}>
            <Text style={{ color: '#fff' }}>Grant Camera Permission</Text>
          </Pressable>
        ) : (
          <LoadingSpinner />
        )}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* Debug Overlay */}
      {renderDebugOverlay()}
      {lastError && (
        <View style={{ position: 'absolute', top: 180, left: 20, zIndex: 99, backgroundColor: 'rgba(239, 68, 68, 0.9)', padding: 8, borderRadius: 4 }}>
          <Text style={{ color: 'white', fontWeight: 'bold' }}>Error: {lastError}</Text>
        </View>
      )}

      {/* Background */}
      <View style={StyleSheet.absoluteFill}>
        <LinearGradient
          colors={['#0A0D14', '#0f172a', '#0A0D14']}
          style={StyleSheet.absoluteFill}
        />
      </View>

      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => {
          if (scanMode === 'group') {
             Speech.speak(`${sessionScannedIds.current.size} students present out of ${students.length}`);
          }
          navigation.goBack();
        }} style={styles.glassBtnCircle}>
          <MaterialIcons name="arrow-back" size={20} color="rgba(255,255,255,0.8)" />
        </Pressable>

        <View style={[styles.systemPill, scanMode === 'group' && { borderColor: '#39FF14', shadowColor: '#39FF14' }]}>
          <Animated.View style={[styles.statusDot, pulsingStyle, scanMode === 'group' && { backgroundColor: '#39FF14', shadowColor: '#39FF14' }]} />
          <Text style={[styles.systemText, scanMode === 'group' && { color: '#39FF14' }]}>
            {enrollMode ? 'SYSTEM ACTIVE (ENROLL)' : scanMode === 'group' ? 'GROUP MODE ACTIVE' : 'STUDENT MODE'}
          </Text>
        </View>

        <Pressable style={styles.glassBtnCircle}>
          <MaterialIcons name="tune" size={20} color="rgba(255,255,255,0.8)" />
        </Pressable>
      </View>

      {/* Main Content: Scanner */}
      <View style={styles.scannerWrapper}>
        <View style={[styles.scannerFrame, scanMode === 'group' && styles.scannerFrameGroup]}>
          {/* Camera */}
          <View style={styles.cameraContainer}>
            <NativeFaceCamera
              ref={cameraRef}
              style={styles.camera}
              mode={enrollMode ? 'enroll' : scanMode === 'group' ? 'group' : 'recognize'}
              cameraFacing={facing}
              flashMode={isScanning ? flash : 'off'}
              onFaceDetected={() => {
                setFaceDetected(true);
              }}
              onFaceNotDetected={() => {
                setFaceDetected(false);
                setRecognizedFaces([]);
              }}
              onEmbeddingGenerated={(e) => {
                handleEmbeddingGenerated(e);
                handleEnrollmentEmbedding(e);
              }}
              onGroupEmbeddingsGenerated={handleGroupEmbeddingsGenerated}
            />

            {/* Recognized Faces Overlay */}
            {recognizedFaces.map((face, index) => {
                // Approximate scaling
                const scaleX = SCREEN_WIDTH * 0.9 / face.imageWidth; 
                const scaleY = SCREEN_WIDTH * 0.75 / face.imageHeight; 
                
                // For FILL_CENTER approximation
                const scale = Math.max(scaleX, scaleY);
                
                // Offset due to FILL_CENTER
                const offsetX = (SCREEN_WIDTH * 0.9 - face.imageWidth * scale) / 2;
                const offsetY = (SCREEN_WIDTH * 0.75 - face.imageHeight * scale) / 2;

                const left = face.bounds.x * scale + offsetX;
                const top = face.bounds.y * scale + offsetY;
                const width = face.bounds.width * scale;
                const height = face.bounds.height * scale;

                const boxColor = face.isMatch ? '#10B981' : '#EF4444'; // Green or Red
                const iconName = face.isMatch ? 'check' : 'warning';
                const key = face.id !== -1 ? face.id : `unknown-${index}`;

                return (
                    <Animated.View entering={FadeIn} exiting={FadeOut} key={key} style={{
                        position: 'absolute',
                        left,
                        top,
                        width,
                        height,
                        borderWidth: 2,
                        borderColor: boxColor,
                        borderRadius: 8,
                        zIndex: 100,
                        shadowColor: boxColor,
                        shadowOpacity: 0.8,
                        shadowRadius: 10,
                        elevation: 5
                    }}>
                        <View style={{
                            position: 'absolute',
                            right: -6,
                            top: -6,
                            backgroundColor: boxColor,
                            borderRadius: 12,
                            width: 18,
                            height: 18,
                            alignItems: 'center',
                            justifyContent: 'center',
                            shadowColor: boxColor,
                            shadowOffset: { width: 0, height: 2 },
                            shadowOpacity: 0.8,
                            shadowRadius: 4,
                            elevation: 5
                        }}>
                            <MaterialIcons name={iconName} size={12} color="#fff" />
                        </View>
                    </Animated.View>
                );
            })}


          </View>

          {/* Corners */}
          <View style={[styles.corner, styles.tl]} />
          <View style={[styles.corner, styles.tr]} />
          <View style={[styles.corner, styles.bl]} />
          <View style={[styles.corner, styles.br]} />
        </View>

        {/* Group Mode Active Toast */}
        {scanMode === 'group' && recognizedFaces.length > 0 && (
          <Animated.View entering={FadeInUp} exiting={FadeOut} style={styles.groupToast}>
            <View style={styles.groupToastIcon}>
              <MaterialIcons name="check" size={18} color="#10B981" />
            </View>
            <View>
              <Text style={styles.groupToastLabel}>Group Mode Active</Text>
              <Text style={styles.groupToastText}>{recognizedFaces.length} Faces Identified</Text>
            </View>
          </Animated.View>
        )}

        {/* Identity Verified Toast Overlay */}
        {matchResult && matchResult.isMatch && (
          <Animated.View entering={FadeInUp} exiting={FadeOut} style={styles.identityCard}>
            <View style={styles.iconBox}>
              <MaterialIcons name="check" size={18} color={THEME.mint} />
            </View>
            <View>
              <Text style={styles.identityLabel}>IDENTITY VERIFIED</Text>
              <Text style={styles.identityName}>{matchResult.studentName}</Text>
            </View>
          </Animated.View>
        )}

        {/* Enrollment Instructions Overlay */}
        {enrollMode && enrollingStudent && (
          <Animated.View entering={FadeIn} style={styles.enrollOverlay}>
            <Text style={styles.enrollText}>Enrolling: {enrollingStudent.name}</Text>
            <Text style={styles.enrollSub}>{capturedEmbeddings.length}/8 Captures</Text>

            <Pressable
              style={[styles.primaryBtn, { marginTop: 10 }]}
              onPress={handleEnrollCapture}
              disabled={isProcessing}
            >
              <MaterialIcons name="camera" size={20} color="#000" />
              <Text style={styles.btnTextBlack}>{isProcessing ? 'Processing...' : 'Capture Sample'}</Text>
            </Pressable>

            <Pressable onPress={() => { setEnrollMode(false); setEnrollingStudent(null); }} style={{ marginTop: 10 }}>
              <Text style={{ color: THEME.textSecondary, fontSize: 12 }}>Cancel</Text>
            </Pressable>
          </Animated.View>
        )}
      </View>

      {/* Bottom Section */}
      <View style={styles.bottomSection}>

        {/* Actions Row */}
        <View style={styles.actionsRow}>
          <Pressable onPress={toggleFlash} style={styles.glassBtnCircleLg}>
            <MaterialIcons name={flash === 'on' ? 'flash-on' : 'flash-off'} size={20} color={flash === 'on' ? '#fff' : 'rgba(255,255,255,0.6)'} />
          </Pressable>

          <Pressable onPress={openManualEntry} style={styles.manualBtn}>
            <View style={styles.manualBtnInner}>
              <MaterialIcons name="keyboard" size={18} color={THEME.primary} />
              <Text style={styles.manualBtnText}>Manual Entry</Text>
            </View>
          </Pressable>

          <Pressable onPress={toggleFacing} style={styles.glassBtnCircleLg}>
            <MaterialIcons name="flip-camera-ios" size={20} color="rgba(255,255,255,0.6)" />
          </Pressable>
        </View>

        {/* Recent Log */}
        <View style={{ width: '100%', paddingLeft: 24 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingRight: 24, marginBottom: 12 }}>
            <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 2, color: 'rgba(255,255,255,0.3)' }}>Recent Log</Text>
            <Text style={{ fontSize: 10, fontWeight: '600', color: 'rgba(0, 240, 255, 0.8)', letterSpacing: 1 }}>VIEW ALL</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 16, paddingRight: 24, paddingBottom: 16 }}>
            {recentMarked.map((item, i) => {
                // Different colors for avatar randomly based on index
                const colors = ([
                    ['#6366f1', '#2563eb'], // Indigo to Blue
                    ['#d946ef', '#9333ea'], // Fuchsia to Purple
                    ['#06b6d4', '#14b8a6'], // Cyan to Teal
                ] as const)[i % 3];
                const dotColor = ['#22c55e', '#22c55e', '#f59e0b'][i % 3]; // Green or Amber

                return (
                    <View key={i} style={{
                        backgroundColor: 'rgba(255,255,255,0.03)',
                        borderWidth: 1,
                        borderColor: 'rgba(255,255,255,0.06)',
                        borderRadius: 16,
                        padding: 10,
                        minWidth: 150,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 12,
                        shadowColor: '#000',
                        shadowOffset: { width: 0, height: 10 },
                        shadowOpacity: 0.5,
                        shadowRadius: 30
                    }}>
                        <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', overflow: 'visible' }}>
                            <LinearGradient colors={colors} style={{...StyleSheet.absoluteFillObject, borderRadius: 18}} />
                            <Text style={{ color: '#fff', fontSize: 10, fontWeight: 'bold' }}>
                                {item.name.split(' ').map((n: string) => n[0]).join('').slice(0, 2)}
                            </Text>
                            <View style={{
                                position: 'absolute',
                                bottom: -2,
                                right: -2,
                                width: 10,
                                height: 10,
                                borderRadius: 5,
                                backgroundColor: dotColor,
                                borderWidth: 2,
                                borderColor: '#151725',
                                shadowColor: dotColor,
                                shadowOpacity: 0.8,
                                shadowRadius: 8
                            }} />
                        </View>
                        <View>
                            <Text style={{ fontSize: 12, fontWeight: '500', color: '#fff' }} numberOfLines={1}>{item.name}</Text>
                            <Text style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)', fontFamily: 'monospace' }}>{item.time}</Text>
                        </View>
                    </View>
                );
            })}
          </ScrollView>
        </View>
      </View>

      {/* Manual Entry Modal */}
      <RNModal visible={showManualModal} transparent animationType="slide">
        <BlurView intensity={20} style={StyleSheet.absoluteFill}>
          <View style={styles.modalBg}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>{enrollMode ? 'Select for Enrollment' : 'Manual Attendance'}</Text>
                <Pressable onPress={() => setShowManualModal(false)}>
                  <MaterialIcons name="close" size={24} color="#fff" />
                </Pressable>
              </View>
              <ScrollView contentContainerStyle={{ padding: 20 }}>
                {students.map(s => (
                  <Pressable key={s.id} onPress={() => handleManualSelect(s)} style={styles.studentRow}>
                    <View style={styles.rowAvatar}>
                      <Text style={{ color: '#fff' }}>{s.name[0]}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowName}>{s.name}</Text>
                      <Text style={styles.rowRoll}>{s.roll}</Text>
                    </View>
                    {Array.from(markedStudentIds).includes(s.id) ? (
                      <MaterialIcons name="check-circle" size={20} color={THEME.mint} />
                    ) : (
                      <MaterialIcons name="chevron-right" size={20} color={THEME.textSecondary} />
                    )}
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          </View>
        </BlurView>
      </RNModal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.bg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 60,
    paddingHorizontal: 24,
    alignItems: 'center',
    zIndex: 10,
  },
  glassBtn: {
    padding: 12,
    backgroundColor: THEME.glass,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: THEME.glassBorder,
  },
  glassBtnCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: THEME.glass,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: THEME.glassBorder,
  },
  glassBtnCircleLg: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: THEME.glass,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: THEME.glassBorder,
  },
  systemPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 100,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    shadowColor: THEME.primary,
    shadowOpacity: 0.1,
    shadowRadius: 10,
    gap: 8,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: THEME.primary,
    shadowColor: THEME.primary,
    shadowOpacity: 1,
    shadowRadius: 6,
  },
  systemText: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 2,
  },

  // Scanner
  scannerWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -40, // Visual Offset
    zIndex: 1,
  },
  scannerFrame: {
    width: SCREEN_WIDTH * 0.75,
    height: SCREEN_WIDTH * 1.1, // Tall rectangle
    position: 'relative',
    marginBottom: 40,
    zIndex: 1,
  },
  scannerFrameGroup: {
    width: SCREEN_WIDTH * 0.9,
    height: SCREEN_WIDTH * 0.75, // Landscape rectangle for group mode
  },
  cameraContainer: {
    flex: 1,
    overflow: 'hidden',
    borderRadius: 24,
    backgroundColor: '#000', // Add black background as fallback
    zIndex: 1,
  },
  camera: {
    flex: 1,
    zIndex: 1,
  },
  scanLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2,
    zIndex: 20,
  },
  scanTrail: {
    position: 'absolute',
    top: -40,
    left: 0,
    right: 0,
    height: 40,
    backgroundColor: 'rgba(0, 240, 255, 0.2)',
  },
  corner: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderColor: THEME.primary,
  },
  tl: { top: -2, left: -2, borderTopWidth: 2, borderLeftWidth: 2, borderTopLeftRadius: 12 },
  tr: { top: -2, right: -2, borderTopWidth: 2, borderRightWidth: 2, borderTopRightRadius: 12 },
  bl: { bottom: -2, left: -2, borderBottomWidth: 2, borderLeftWidth: 2, borderBottomLeftRadius: 12 },
  br: { bottom: -2, right: -2, borderBottomWidth: 2, borderRightWidth: 2, borderBottomRightRadius: 12 },

  // Toast
  identityCard: {
    position: 'absolute',
    bottom: -80, // Hangs below frame
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    shadowColor: THEME.mint,
    shadowOpacity: 0.2,
    shadowRadius: 15,
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(168, 230, 207, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(168, 230, 207, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityLabel: {
    color: THEME.mint,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 2,
  },
  identityName: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },

  enrollOverlay: {
    position: 'absolute',
    top: '110%',
    alignItems: 'center',
  },
  enrollText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  enrollSub: { color: THEME.textSecondary, fontSize: 12, marginTop: 4 },
  primaryBtn: {
    flexDirection: 'row',
    backgroundColor: THEME.primary,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 100,
    alignItems: 'center',
    gap: 8,
  },
  btnTextBlack: { color: '#000', fontWeight: '600', fontSize: 13 },

  // Bottom
  bottomSection: {
    paddingHorizontal: 24,
    paddingBottom: 40,
    gap: 32,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 24,
  },
  manualBtn: {
    height: 48,
    borderRadius: 24,
    overflow: 'hidden',
  },
  manualBtnInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 24,
    backgroundColor: 'rgba(0, 240, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(0, 240, 255, 0.2)',
    borderRadius: 24,
  },
  manualBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
    letterSpacing: 0.5,
  },

  logContainer: {
    paddingLeft: 8,
  },
  logHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingRight: 8,
  },
  logTitle: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
  },
  viewAll: {
    color: THEME.primary,
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 1,
  },
  logList: {
    gap: 12,
    paddingRight: 20,
  },
  logCard: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    borderRadius: 16,
    padding: 10,
    minWidth: 140,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#333',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  groupToast: {
    position: 'absolute',
    bottom: -60,
    alignSelf: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderColor: 'rgba(16,185,129,0.2)',
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    zIndex: 110,
    shadowColor: '#10B981',
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 10,
  },
  groupToastIcon: {
    width: 32, 
    height: 32, 
    borderRadius: 16, 
    backgroundColor: 'rgba(16,185,129,0.1)', 
    borderColor: 'rgba(16,185,129,0.3)', 
    borderWidth: 1, 
    alignItems: 'center', 
    justifyContent: 'center',
  },
  groupToastLabel: {
    fontSize: 9, 
    textTransform: 'uppercase', 
    fontWeight: 'bold', 
    letterSpacing: 1.5, 
    color: '#10B981', 
    opacity: 0.8, 
    marginBottom: 2,
  },
  groupToastText: {
    fontSize: 14, 
    fontWeight: '600', 
    color: 'white',
  },
  onlineDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#22c55e',
    borderWidth: 2,
    borderColor: '#151725',
    zIndex: 2,
  },
  logName: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '500',
  },
  logTime: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },

  // Modal
  modalBg: {
    flex: 1,
    backgroundColor: 'rgba(10, 13, 20, 0.8)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    height: '60%',
    backgroundColor: '#111827',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 24,
    borderBottomWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  modalTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  studentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderRadius: 12,
    marginBottom: 8,
    gap: 12,
  },
  rowAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowName: { color: '#fff', fontWeight: '500' },
  rowRoll: { color: 'rgba(255,255,255,0.5)', fontSize: 12 },
});
