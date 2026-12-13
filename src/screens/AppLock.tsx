import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  Dimensions,
} from 'react-native';
import Svg, {
  Circle,
  Path,
  Defs,
  RadialGradient,
  Stop,
  G,
} from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import * as LocalAuth from 'expo-local-authentication';
import Animated, {
  FadeIn,
  FadeInUp,
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';
import { getSettingsPin, setSettingsPin } from '../db/repo';
import { runMigrations } from '../db/db';
import { COLORS, SPACING, RADIUS, APP_CONFIG, SHADOWS, GRADIENTS } from '../constants';

const { width, height } = Dimensions.get('window');

const IrisScanner = () => {
  const rotation = useSharedValue(0);
  const breath = useSharedValue(1);

  useEffect(() => {
    rotation.value = withRepeat(
      withTiming(360, { duration: 10000, easing: Easing.linear }),
      -1,
      false
    );
    breath.value = withRepeat(
      withTiming(1.1, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
  }, []);

  const animatedRingStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  const animatedCoreStyle = useAnimatedStyle(() => ({
    transform: [{ scale: breath.value }],
    opacity: withTiming(0.8 + (breath.value - 1) * 2),
  }));

  return (
    <View style={styles.scannerContainer}>
      <Svg width="280" height="280" viewBox="0 0 200 200">
        <Defs>
          <RadialGradient id="coreGlow" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0%" stopColor="#3B82F6" stopOpacity="0.8" />
            <Stop offset="70%" stopColor="#1D4ED8" stopOpacity="0.2" />
            <Stop offset="100%" stopColor="transparent" stopOpacity="0" />
          </RadialGradient>
        </Defs>

        {/* Outer Orbital Rings */}
        <Circle cx="100" cy="100" r="95" stroke="rgba(59, 130, 246, 0.1)" strokeWidth="0.5" fill="none" />
        <Circle cx="100" cy="100" r="85" stroke="rgba(59, 130, 246, 0.15)" strokeWidth="0.5" fill="none" />

        {/* Animated Dashed Ring */}
        <Animated.View style={[StyleSheet.absoluteFill, animatedRingStyle]}>
          <Svg width="100%" height="100%" viewBox="0 0 200 200">
            <Circle
              cx="100" cy="100" r="75"
              stroke="#3B82F6"
              strokeWidth="1"
              fill="none"
              strokeDasharray="4, 10"
              opacity="0.4"
            />
          </Svg>
        </Animated.View>

        {/* Inner Tech Ring (Static) */}
        <Circle cx="100" cy="100" r="55" stroke="rgba(59, 130, 246, 0.3)" strokeWidth="2" fill="none" />
        <Path
          d="M100 45 A55 55 0 0 1 155 100"
          stroke="#00F0FF"
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
        />

        {/* Central Iris Core */}
        <G>
          <Animated.View style={[StyleSheet.absoluteFill, animatedCoreStyle]}>
            <Svg width="100%" height="100%" viewBox="0 0 200 200">
              <Circle cx="100" cy="100" r="35" fill="url(#coreGlow)" />
              <Circle cx="100" cy="100" r="25" fill="#3B82F6" opacity="0.6" />
              <Circle cx="100" cy="100" r="15" fill="#FFFFFF" opacity="0.4" />
            </Svg>
          </Animated.View>
        </G>

        {/* Top Highlight Line */}
        <Path
          d="M75 70 L125 70"
          stroke="rgba(0, 240, 255, 0.6)"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </Svg>

      {/* Accuracy Badge */}
      <View style={styles.accuracyBadge}>
        <Text style={styles.accuracyText}>99.8% ACCURACY</Text>
      </View>

      {/* Active Scan Pill */}
      <View style={styles.activeScanPill}>
        <Text style={styles.activeScanText}>IRIS_SCAN_ACTIVE</Text>
      </View>
    </View>
  );
};

export default function AppLock() {
  const nav = useNavigation();
  const [pin, setPin] = useState('');
  const [existingPin, setExistingPin] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [hasBiometric, setHasBiometric] = useState(false);
  const [biometricAttempted, setBiometricAttempted] = useState(false);
  const inputRef = useRef<TextInput>(null);

  // Animations
  const logoGlow = useSharedValue(0.2);
  const shakeX = useSharedValue(0);
  const loadingWidth = useSharedValue(0);
  const logoScale = useSharedValue(1);

  useEffect(() => {
    // Glow pulse animation
    logoGlow.value = withRepeat(
      withSequence(
        withTiming(0.5, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.2, { duration: 2000, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );

    // Logo breathing
    logoScale.value = withRepeat(
      withSequence(
        withTiming(1.02, { duration: 3000, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 3000, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );

    // Loading bar animation
    loadingWidth.value = withTiming(100, { duration: 2000 });
  }, []);

  useEffect(() => {
    initializeApp();
  }, []);

  const initializeApp = async () => {
    try {
      await runMigrations();
      const p = await getSettingsPin();
      setExistingPin(p);

      const bio = await LocalAuth.hasHardwareAsync();
      const enrolled = await LocalAuth.isEnrolledAsync();
      setHasBiometric(bio && enrolled);

      if (bio && enrolled && p && !biometricAttempted) {
        setBiometricAttempted(true);
        attemptBiometric();
      }
    } catch (e) {
      console.error('Init error:', e);
    } finally {
      setLoading(false);
    }
  };

  const attemptBiometric = async () => {
    try {
      const res = await LocalAuth.authenticateAsync({
        promptMessage: 'Unlock INTELFACE',
        cancelLabel: 'Use PIN',
        disableDeviceFallback: true,
      });
      if (res.success) {
        nav.navigate('Home' as never);
      }
    } catch (e) {
      console.error('Biometric error:', e);
    }
  };

  const triggerShake = () => {
    shakeX.value = withSequence(
      withTiming(-10, { duration: 50 }),
      withTiming(10, { duration: 50 }),
      withTiming(-10, { duration: 50 }),
      withTiming(10, { duration: 50 }),
      withTiming(0, { duration: 50 })
    );
  };

  const handleProceed = async () => {
    if (existingPin) {
      if (pin === existingPin) {
        nav.navigate('Home' as never);
      } else {
        setError('Incorrect PIN');
        triggerShake();
        setPin('');
      }
    } else {
      if (pin.length >= APP_CONFIG.minPinLength) {
        await setSettingsPin(pin);
        nav.navigate('Home' as never);
      } else {
        setError(`PIN must be at least ${APP_CONFIG.minPinLength} digits`);
        triggerShake();
      }
    }
  };

  const logoGlowStyle = useAnimatedStyle(() => ({
    opacity: logoGlow.value,
  }));

  const logoScaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: logoScale.value }],
  }));

  const inputAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.value }],
  }));

  const loadingBarStyle = useAnimatedStyle(() => ({
    width: `${loadingWidth.value}%`,
  }));

  const pinDots = Array(6).fill(0);
  const filledDots = pin.length;

  if (loading) {
    return (
      <View style={styles.container}>
        <LinearGradient
          colors={[COLORS.bgDark, COLORS.bg]}
          style={StyleSheet.absoluteFill}
        />
        {/* Splash screen while loading */}
        <View style={styles.splashContent}>
          <IrisScanner />

          <View style={styles.brandContainer}>
            <Text style={styles.brandNameLarge}>INTELFACE</Text>
            <Text style={styles.brandTaglineLarge}>AI-DRIVEN RECOGNITION</Text>

            <Text style={styles.brandDesc}>
              Precision and intelligence redefined for{"\n"}elite educational institutions.
            </Text>
          </View>

          {/* Loading bar */}
          <View style={styles.loadingBarContainer}>
            <Animated.View style={[styles.loadingBarFill, loadingBarStyle]} />
          </View>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <LinearGradient
        colors={[COLORS.bgDark, COLORS.bg]}
        style={StyleSheet.absoluteFill}
      />

      {/* Background blobs */}
      <View style={styles.blob1} />
      <View style={styles.blob2} />

      {/* Content */}
      <View style={styles.content}>
        {/* Logo Section */}
        <Animated.View
          entering={FadeIn.duration(600)}
          style={styles.logoSection}
        >
          {/* Glow */}
          <Animated.View style={[styles.logoGlow, logoGlowStyle]} />

          {/* Glass panel logo */}
          <Animated.View style={[styles.logoContainer, logoScaleStyle]}>
            <Text style={styles.logoIcon}>👤</Text>
          </Animated.View>

          {/* Brand */}
          <Text style={styles.brandName}>{APP_CONFIG.appName}</Text>
          <Text style={styles.brandTagline}>{APP_CONFIG.tagline}</Text>
        </Animated.View>

        {/* PIN Section */}
        <Animated.View
          entering={FadeInUp.duration(400).delay(200)}
          style={styles.pinSection}
        >
          <Text style={styles.pinTitle}>
            {existingPin ? 'Enter PIN to unlock' : 'Create a secure PIN'}
          </Text>

          {/* PIN Dots */}
          <Animated.View style={[styles.dotsContainer, inputAnimatedStyle]}>
            {pinDots.map((_, i) => (
              <View
                key={i}
                style={[
                  styles.dot,
                  i < filledDots && styles.dotFilled,
                ]}
              />
            ))}
          </Animated.View>

          {/* Hidden Input */}
          <TextInput
            ref={inputRef}
            style={styles.hiddenInput}
            value={pin}
            onChangeText={(text) => {
              setError('');
              if (text.length <= 6) setPin(text.replace(/[^0-9]/g, ''));
            }}
            keyboardType="number-pad"
            secureTextEntry
            maxLength={6}
            autoFocus
          />

          {/* Tap to focus */}
          <Pressable
            style={styles.dotsTouchArea}
            onPress={() => inputRef.current?.focus()}
          />

          {error && (
            <Animated.Text
              entering={FadeIn.duration(200)}
              style={styles.error}
            >
              {error}
            </Animated.Text>
          )}

          {/* Actions */}
          <View style={styles.actions}>
            <Pressable
              style={({ pressed }) => [
                styles.button,
                pin.length >= APP_CONFIG.minPinLength && styles.buttonActive,
                pressed && styles.buttonPressed,
              ]}
              onPress={handleProceed}
              disabled={pin.length < APP_CONFIG.minPinLength}
            >
              <LinearGradient
                colors={
                  pin.length >= APP_CONFIG.minPinLength
                    ? GRADIENTS.primary as [string, string]
                    : [COLORS.surface, COLORS.surface]
                }
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.buttonGradient}
              >
                <Text
                  style={[
                    styles.buttonText,
                    pin.length >= APP_CONFIG.minPinLength && styles.buttonTextActive,
                  ]}
                >
                  {existingPin ? 'Unlock' : 'Set PIN'}
                </Text>
              </LinearGradient>
            </Pressable>

            {hasBiometric && existingPin && (
              <Pressable
                style={styles.biometricButton}
                onPress={attemptBiometric}
              >
                <View style={styles.biometricIconContainer}>
                  <Text style={styles.biometricIcon}>🔐</Text>
                </View>
                <Text style={styles.biometricText}>Use Face ID / Fingerprint</Text>
              </Pressable>
            )}
          </View>
        </Animated.View>

        {/* Footer */}
        <Animated.View
          entering={FadeInUp.duration(400).delay(400)}
          style={styles.footer}
        >
          <Text style={styles.footerText}>
            Secure • Local • Private
          </Text>
        </Animated.View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  // Background decorations
  blob1: {
    position: 'absolute',
    top: -100,
    right: -100,
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: 'rgba(19, 37, 236, 0.1)',
  },
  blob2: {
    position: 'absolute',
    bottom: -50,
    left: -100,
    width: 250,
    height: 250,
    borderRadius: 125,
    backgroundColor: 'rgba(139, 92, 246, 0.08)',
  },
  // Splash loading
  splashContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
  },
  loadingBarContainer: {
    width: 120,
    height: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 2,
    marginTop: SPACING['3xl'],
    overflow: 'hidden',
  },
  loadingBarFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 2,
  },
  // Main content
  content: {
    flex: 1,
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING['5xl'],
    justifyContent: 'space-between',
    paddingBottom: SPACING['3xl'],
  },
  logoSection: {
    alignItems: 'center',
    marginTop: SPACING['3xl'],
  },
  logoGlow: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: COLORS.primary,
    top: -30,
  },
  logoContainer: {
    width: 120,
    height: 120,
    borderRadius: 32,
    backgroundColor: 'rgba(26, 28, 46, 0.6)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.xl,
    ...SHADOWS.lg,
  },
  logoIcon: {
    fontSize: 56,
  },
  brandName: {
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.textPrimary,
    letterSpacing: 4,
  },
  brandTagline: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: SPACING.sm,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  // Futuristic Splash Styles
  scannerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    height: 300,
  },
  accuracyBadge: {
    position: 'absolute',
    top: 20,
    right: -40,
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.4)',
  },
  accuracyText: {
    color: '#3B82F6',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
  },
  activeScanPill: {
    position: 'absolute',
    bottom: 20,
    left: -40,
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.4)',
  },
  activeScanText: {
    color: '#3B82F6',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
  },
  brandContainer: {
    alignItems: 'center',
    marginTop: 40,
  },
  brandNameLarge: {
    fontSize: 56,
    fontWeight: '700',
    color: '#FFF',
    letterSpacing: 8,
    marginBottom: 10,
  },
  brandTaglineLarge: {
    fontSize: 14,
    color: COLORS.textMuted,
    letterSpacing: 4,
    marginBottom: 30,
    textTransform: 'uppercase',
  },
  brandDesc: {
    fontSize: 16,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
    opacity: 0.7,
  },
  pinSection: {
    alignItems: 'center',
  },
  pinTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: COLORS.textSecondary,
    marginBottom: SPACING.xl,
  },
  dotsContainer: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  dotFilled: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
    ...SHADOWS.primaryGlow,
  },
  dotsTouchArea: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  hiddenInput: {
    position: 'absolute',
    opacity: 0,
    height: 1,
    width: 1,
  },
  error: {
    color: COLORS.danger,
    fontSize: 13,
    marginTop: SPACING.lg,
    fontWeight: '500',
  },
  actions: {
    marginTop: SPACING['3xl'],
    alignItems: 'center',
    gap: SPACING.lg,
  },
  button: {
    borderRadius: RADIUS.xl,
    overflow: 'hidden',
    width: 220,
  },
  buttonActive: {
    ...SHADOWS.primaryGlow,
  },
  buttonPressed: {
    opacity: 0.9,
  },
  buttonGradient: {
    paddingVertical: SPACING.lg,
    paddingHorizontal: SPACING['3xl'],
    alignItems: 'center',
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  buttonTextActive: {
    color: '#FFFFFF',
  },
  biometricButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  biometricIconContainer: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.primary + '20',
    alignItems: 'center',
    justifyContent: 'center',
  },
  biometricIcon: {
    fontSize: 14,
  },
  biometricText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '500',
  },
  footer: {
    alignItems: 'center',
  },
  footerText: {
    fontSize: 11,
    color: COLORS.textMuted,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
});