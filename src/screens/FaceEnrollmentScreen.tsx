import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, Animated } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { RootStackParamList } from '../navigation';
import NativeFaceRecognition, { NativeEmbedding } from '../services/NativeFaceRecognition';
import { NativeFaceCamera } from '../components/NativeFaceCamera';

type Props = NativeStackScreenProps<RootStackParamList, 'FaceEnrollment'>;

const REQUIRED_SAMPLES = 8;
const CAPTURE_COOLDOWN = 1500; // 1.5 seconds between native samples to ensure variety
const PHASE_PROMPTS = [
    "Hold still...",
    "Turn head slightly Left",
    "Turn head slightly Right",
    "Tilt head Up",
    "Tilt head Down",
    "Hold still...",
    "Hold still...",
    "Almost done..."
];

export const FaceEnrollmentScreen = ({ navigation }: Props) => {
    const [embeddings, setEmbeddings] = useState<NativeEmbedding[]>([]);
    const [capturedCount, setCapturedCount] = useState(0);
    const [faceDetected, setFaceDetected] = useState(false);
    const [status, setStatus] = useState<'intro' | 'scanning' | 'done'>('scanning');

    // Cooldown logic to prevent capturing 8 frames of the exact same position in 100ms
    const lastCaptureTime = useRef(0);
    const isDone = useRef(false);

    // Animations
    const pulseAnim = useRef(new Animated.Value(1)).current;
    const progressAnim = useRef(new Animated.Value(0)).current;

    const phase = Math.min(capturedCount, PHASE_PROMPTS.length - 1);

    useEffect(() => {
        Animated.loop(
            Animated.sequence([
                Animated.timing(pulseAnim, {
                    toValue: 1.1,
                    duration: 1000,
                    useNativeDriver: true,
                }),
                Animated.timing(pulseAnim, {
                    toValue: 1,
                    duration: 1000,
                    useNativeDriver: true,
                }),
            ])
        ).start();
    }, []);

    useEffect(() => {
        Animated.timing(progressAnim, {
            toValue: capturedCount / REQUIRED_SAMPLES,
            duration: 500,
            useNativeDriver: false,
        }).start();
    }, [capturedCount]);

    const handleEmbeddingGenerated = useCallback((event: any) => {
        if (status === 'done' || isDone.current) return;

        const { embedding } = event.nativeEvent;
        const now = Date.now();

        // Only accept embeddings if face is detected and cooldown has passed
        if (embedding && embedding.length === 512 && (now - lastCaptureTime.current > CAPTURE_COOLDOWN)) {
            lastCaptureTime.current = now;

            setEmbeddings(prev => {
                if (prev.length >= REQUIRED_SAMPLES) return prev;

                const newEmbeddings = [...prev, embedding as NativeEmbedding];
                const newCount = newEmbeddings.length;
                setCapturedCount(newCount);
                console.log('[FaceEnrollment] Captured native sample', newCount, 'of', REQUIRED_SAMPLES);

                if (newCount >= REQUIRED_SAMPLES) {
                    isDone.current = true;
                    setStatus('done');
                    // Use global state for handoff
                    (global as any).pendingEnrollmentEmbeddings = newEmbeddings;
                    setTimeout(() => navigation.goBack(), 800);
                }

                return newEmbeddings;
            });
        }
    }, [status, navigation]);

    const handleFaceDetected = useCallback(() => {
        setFaceDetected(true);
    }, []);

    const handleFaceNotDetected = useCallback(() => {
        setFaceDetected(false);
    }, []);

    return (
        <View style={styles.container}>
            {/* Camera Container with flex: 1 ensures dimensions are passed to native */}
            <View style={styles.cameraContainer} collapsable={false}>
                <NativeFaceCamera
                    style={StyleSheet.absoluteFill}
                    mode="enroll"
                    onFaceDetected={handleFaceDetected}
                    onFaceNotDetected={handleFaceNotDetected}
                    onEmbeddingGenerated={handleEmbeddingGenerated}
                />
            </View>

            {/* Overlay - Absolute positioned on top of the camera */}
            <View style={styles.overlay}>
                <LinearGradient
                    colors={['rgba(0,0,0,0.8)', 'transparent']}
                    style={styles.topGradient}
                />

                <View style={styles.header}>
                    <Pressable onPress={() => navigation.goBack()} style={styles.closeBtn}>
                        <Text style={styles.closeText}>✕</Text>
                    </Pressable>
                    <Text style={styles.title}>Face Enrollment</Text>
                    <View style={{ width: 44 }} />
                </View>

                {/* Face Guide */}
                <View style={styles.faceGuideContainer}>
                    <Animated.View
                        style={[
                            styles.faceCircle,
                            {
                                transform: [{ scale: pulseAnim }],
                                borderColor: faceDetected ? '#10B981' : '#fff',
                            },
                        ]}
                    />
                </View>

                {/* Status UI */}
                <View style={styles.statusContainer}>
                    <BlurView intensity={40} tint="dark" style={styles.statusBlur}>
                        <Text style={styles.phaseText}>
                            {status === 'done' ? "Enrollment Complete!" : PHASE_PROMPTS[phase]}
                        </Text>

                        <View style={styles.progressContainer}>
                            <Animated.View
                                style={[
                                    styles.progressBar,
                                    {
                                        width: progressAnim.interpolate({
                                            inputRange: [0, 1],
                                            outputRange: ['0%', '100%'],
                                        }),
                                    },
                                ]}
                            />
                        </View>
                        <Text style={styles.progressText}>
                            {capturedCount} / {REQUIRED_SAMPLES} samples
                        </Text>

                        {faceDetected ? (
                            <Text style={[styles.statusIndicator, { color: '#10B981' }]}>✓ Face Detected</Text>
                        ) : (
                            <Text style={[styles.statusIndicator, { color: '#EF4444' }]}>Move face into frame</Text>
                        )}
                    </BlurView>
                </View>

                <LinearGradient
                    colors={['transparent', 'rgba(0,0,0,0.8)']}
                    style={styles.bottomGradient}
                />
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000',
    },
    overlay: {
        ...StyleSheet.absoluteFillObject,
        justifyContent: 'space-between',
    },
    cameraContainer: {
        flex: 1,
        backgroundColor: '#000',
    },
    topGradient: {
        height: 100,
        width: '100%',
        position: 'absolute',
        top: 0,
    },
    bottomGradient: {
        height: 100,
        width: '100%',
        position: 'absolute',
        bottom: 0,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingTop: 50,
        zIndex: 10,
    },
    closeBtn: {
        padding: 10,
        backgroundColor: 'rgba(255,255,255,0.2)',
        borderRadius: 20,
    },
    closeText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: 'bold',
    },
    title: {
        color: '#fff',
        fontSize: 18,
        fontWeight: '600',
    },
    faceGuideContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    faceCircle: {
        width: 280,
        height: 280,
        borderRadius: 140,
        borderWidth: 3,
        borderColor: '#fff',
        backgroundColor: 'rgba(255,255,255,0.1)',
    },
    statusContainer: {
        padding: 20,
        marginBottom: 40,
    },
    statusBlur: {
        padding: 20,
        borderRadius: 16,
        overflow: 'hidden',
        alignItems: 'center',
        gap: 12,
    },
    phaseText: {
        color: '#fff',
        fontSize: 20,
        fontWeight: 'bold',
        marginBottom: 4,
    },
    progressContainer: {
        width: '100%',
        height: 6,
        backgroundColor: 'rgba(255,255,255,0.2)',
        borderRadius: 3,
        overflow: 'hidden',
    },
    progressBar: {
        height: '100%',
        backgroundColor: '#10B981',
    },
    progressText: {
        color: 'rgba(255,255,255,0.7)',
        fontSize: 14,
    },
    statusIndicator: {
        fontSize: 16,
        fontWeight: '600',
        marginTop: 4,
    },
});
