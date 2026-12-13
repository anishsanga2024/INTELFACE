import React from 'react';
import { Pressable, Text, StyleSheet, View } from 'react-native';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
} from 'react-native-reanimated';
import { COLORS, SPACING, RADIUS, SHADOWS, ANIMATION } from '../constants';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface IconButtonProps {
    icon: string;
    onPress: () => void;
    size?: 'small' | 'medium' | 'large';
    variant?: 'default' | 'primary' | 'danger' | 'ghost';
    disabled?: boolean;
    label?: string;
}

export default function IconButton({
    icon,
    onPress,
    size = 'medium',
    variant = 'default',
    disabled = false,
    label,
}: IconButtonProps) {
    const scale = useSharedValue(1);

    const handlePressIn = () => {
        scale.value = withSpring(0.9, ANIMATION.bounce);
    };

    const handlePressOut = () => {
        scale.value = withSpring(1, ANIMATION.bounce);
    };

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: scale.value }],
    }));

    const sizeStyles = {
        small: { container: 36, icon: 16 },
        medium: { container: 48, icon: 22 },
        large: { container: 56, icon: 26 },
    };

    const variantStyles = {
        default: {
            bg: COLORS.surface,
            iconColor: COLORS.textPrimary,
            border: COLORS.border,
        },
        primary: {
            bg: COLORS.primary,
            iconColor: '#FFFFFF',
            border: 'transparent',
        },
        danger: {
            bg: COLORS.dangerLight,
            iconColor: COLORS.danger,
            border: 'transparent',
        },
        ghost: {
            bg: 'transparent',
            iconColor: COLORS.textMuted,
            border: 'transparent',
        },
    };

    const currentSize = sizeStyles[size];
    const currentVariant = variantStyles[variant];

    return (
        <View style={styles.wrapper}>
            <AnimatedPressable
                onPress={onPress}
                onPressIn={handlePressIn}
                onPressOut={handlePressOut}
                disabled={disabled}
                style={[
                    styles.container,
                    animatedStyle,
                    {
                        width: currentSize.container,
                        height: currentSize.container,
                        borderRadius: currentSize.container / 2,
                        backgroundColor: currentVariant.bg,
                        borderColor: currentVariant.border,
                        borderWidth: currentVariant.border !== 'transparent' ? 1 : 0,
                    },
                    variant === 'primary' && SHADOWS.primaryGlow,
                    disabled && styles.disabled,
                ]}
            >
                <Text
                    style={[
                        styles.icon,
                        {
                            fontSize: currentSize.icon,
                            color: currentVariant.iconColor,
                        },
                    ]}
                >
                    {icon}
                </Text>
            </AnimatedPressable>
            {label && <Text style={styles.label}>{label}</Text>}
        </View>
    );
}

const styles = StyleSheet.create({
    wrapper: {
        alignItems: 'center',
    },
    container: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    disabled: {
        opacity: 0.5,
    },
    icon: {
        textAlign: 'center',
    },
    label: {
        fontSize: 10,
        fontWeight: '500',
        color: COLORS.textMuted,
        marginTop: SPACING.xs,
        textAlign: 'center',
        letterSpacing: 0.5,
        textTransform: 'uppercase',
    },
});
