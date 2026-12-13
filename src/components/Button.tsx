import React from 'react';
import { View, Text, Pressable, ActivityIndicator, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { COLORS, SHADOWS, RADIUS, SPACING, ANIMATION, GRADIENTS } from '../constants';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'outline' | 'ghost' | 'danger';
  size?: 'small' | 'medium' | 'large';
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
}

export default function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'medium',
  icon,
  iconPosition = 'left',
  loading = false,
  disabled = false,
  fullWidth = false,
}: ButtonProps) {
  const scale = useSharedValue(1);

  const handlePressIn = () => {
    scale.value = withSpring(0.95, ANIMATION.bounce);
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, ANIMATION.bounce);
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const sizeStyles = {
    small: { paddingVertical: SPACING.sm + 2, paddingHorizontal: SPACING.md, fontSize: 12 },
    medium: { paddingVertical: SPACING.md + 2, paddingHorizontal: SPACING.xl, fontSize: 14 },
    large: { paddingVertical: SPACING.lg, paddingHorizontal: SPACING['2xl'], fontSize: 16 },
  };

  const currentSize = sizeStyles[size];

  const getVariantStyles = () => {
    switch (variant) {
      case 'primary':
        return { textColor: '#FFFFFF', showGradient: true, gradientColors: ['#3B82F6', '#4F46E5'], shadow: SHADOWS.primaryGlow };
      case 'outline':
        return { textColor: COLORS.primary, showGradient: false, borderColor: COLORS.primary };
      case 'ghost':
        return { textColor: COLORS.textMuted, showGradient: false, bgColor: COLORS.surface };
      case 'danger':
        return { textColor: '#FFFFFF', showGradient: false, bgColor: COLORS.danger };
      default:
        return { textColor: '#FFFFFF', showGradient: true };
    }
  };

  const variantStyle = getVariantStyles();

  const renderContent = () => (
    <View style={styles.content}>
      {loading ? (
        <ActivityIndicator size="small" color={variantStyle.textColor} />
      ) : (
        <>
          {icon && iconPosition === 'left' && (
            <View style={styles.iconLeft}>{icon}</View>
          )}
          <Text
            style={[
              styles.text,
              { color: variantStyle.textColor, fontSize: currentSize.fontSize },
            ]}
          >
            {title}
          </Text>
          {icon && iconPosition === 'right' && (
            <View style={styles.iconRight}>{icon}</View>
          )}
        </>
      )}
    </View>
  );

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled || loading}
      style={[
        animatedStyle,
        fullWidth && styles.fullWidth,
        disabled && styles.disabled,
        variantStyle.shadow,
      ]}
    >
      {variantStyle.showGradient ? (
        <LinearGradient
          colors={variantStyle.gradientColors as [string, string]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[
            styles.container,
            {
              paddingVertical: currentSize.paddingVertical,
              paddingHorizontal: currentSize.paddingHorizontal,
              borderRadius: size === 'large' ? 24 : RADIUS.xl,
            },
          ]}
        >
          {renderContent()}
        </LinearGradient>
      ) : (
        <View
          style={[
            styles.container,
            {
              paddingVertical: currentSize.paddingVertical,
              paddingHorizontal: currentSize.paddingHorizontal,
              backgroundColor: variantStyle.bgColor || 'transparent',
              borderWidth: variantStyle.borderColor ? 1.5 : 0,
              borderColor: variantStyle.borderColor,
            },
          ]}
        >
          {renderContent()}
        </View>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: RADIUS.xl,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  fullWidth: {
    width: '100%',
  },
  disabled: {
    opacity: 0.5,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontWeight: '600',
    textAlign: 'center',
  },
  iconLeft: {
    marginRight: SPACING.sm,
  },
  iconRight: {
    marginLeft: SPACING.sm,
  },
});