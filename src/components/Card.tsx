import React from 'react';
import { View, StyleSheet, Pressable, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS, SHADOWS, RADIUS, SPACING, ANIMATION, GLASS } from '../constants';

interface CardProps {
  children: React.ReactNode;
  variant?: 'default' | 'elevated' | 'glow' | 'interactive';
  padding?: 'none' | 'small' | 'medium' | 'large';
  onPress?: () => void;
  style?: ViewStyle;
  noBorder?: boolean;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export default function Card({
  children,
  variant = 'default',
  padding = 'medium',
  onPress,
  style,
  noBorder = false,
}: CardProps) {
  const scale = useSharedValue(1);
  const glowOpacity = useSharedValue(0);

  const handlePressIn = () => {
    if (onPress) {
      scale.value = withSpring(0.98, ANIMATION.bounce);
      glowOpacity.value = withTiming(1, { duration: ANIMATION.fast });
    }
  };

  const handlePressOut = () => {
    if (onPress) {
      scale.value = withSpring(1, ANIMATION.bounce);
      glowOpacity.value = withTiming(0, { duration: ANIMATION.normal });
    }
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
  }));

  const paddingStyles = {
    none: 0,
    small: SPACING.sm,
    medium: SPACING.lg,
    large: SPACING.xl,
  };

  const variantStyles = {
    default: SHADOWS.sm,
    elevated: SHADOWS.lg,
    glow: SHADOWS.glow,
    interactive: SHADOWS.md,
  };

  const content = (
    <View
      style={[
        styles.inner,
        {
          padding: paddingStyles[padding],
          borderWidth: noBorder ? 0 : 1,
        },
      ]}
    >
      {/* Background glow effect */}
      {variant === 'glow' && (
        <View style={styles.glowBg}>
          <LinearGradient
            colors={['rgba(19, 37, 236, 0.15)', 'transparent']}
            style={StyleSheet.absoluteFill}
            start={{ x: 0.8, y: 0 }}
            end={{ x: 0, y: 1 }}
          />
        </View>
      )}
      {children}
    </View>
  );

  if (onPress) {
    return (
      <AnimatedPressable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={[styles.container, variantStyles[variant], animatedStyle, style]}
      >
        {content}
      </AnimatedPressable>
    );
  }

  return (
    <View style={[styles.container, variantStyles[variant], style]}>
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: RADIUS.xl,
    overflow: 'hidden',
    marginBottom: SPACING.md,
  },
  inner: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderColor: COLORS.border,
  },
  glowBg: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: RADIUS.xl,
    overflow: 'hidden',
  },
});