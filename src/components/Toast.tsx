import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withTiming,
    runOnJS,
    FadeInUp,
    FadeOutUp,
} from 'react-native-reanimated';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../constants';
import { useUIStore, ToastType } from '../store/ui';

interface ToastItemProps {
    id: string;
    message: string;
    type: ToastType;
    onDismiss: (id: string) => void;
}

function ToastItem({ id, message, type, onDismiss }: ToastItemProps) {
    const progress = useSharedValue(1);

    useEffect(() => {
        progress.value = withTiming(0, { duration: 3000 }, (finished) => {
            if (finished) {
                runOnJS(onDismiss)(id);
            }
        });
    }, []);

    const progressStyle = useAnimatedStyle(() => ({
        width: `${progress.value * 100}%`,
    }));

    const typeStyles = {
        success: {
            bg: COLORS.surface,
            accent: COLORS.success,
            icon: '✓',
        },
        error: {
            bg: COLORS.surface,
            accent: COLORS.danger,
            icon: '✕',
        },
        warning: {
            bg: COLORS.surface,
            accent: COLORS.warning,
            icon: '⚠',
        },
        info: {
            bg: COLORS.surface,
            accent: COLORS.info,
            icon: 'ℹ',
        },
    };

    const currentType = typeStyles[type];

    return (
        <Animated.View
            entering={FadeInUp.springify().damping(18)}
            exiting={FadeOutUp.springify().damping(18)}
            style={[styles.toast, SHADOWS.lg]}
        >
            {/* Left accent bar */}
            <View style={[styles.accentBar, { backgroundColor: currentType.accent }]} />

            <View style={styles.toastContent}>
                <View style={[styles.iconContainer, { backgroundColor: currentType.accent + '20' }]}>
                    <Text style={[styles.toastIcon, { color: currentType.accent }]}>
                        {currentType.icon}
                    </Text>
                </View>
                <Text style={styles.toastMessage} numberOfLines={2}>
                    {message}
                </Text>
                <Pressable
                    onPress={() => onDismiss(id)}
                    hitSlop={10}
                    style={({ pressed }) => [
                        styles.dismissBtn,
                        pressed && styles.dismissBtnPressed,
                    ]}
                >
                    <Text style={styles.dismissIcon}>✕</Text>
                </Pressable>
            </View>

            <View style={styles.progressBar}>
                <Animated.View
                    style={[styles.progressFill, { backgroundColor: currentType.accent }, progressStyle]}
                />
            </View>
        </Animated.View>
    );
}

export default function ToastContainer() {
    const { toasts, removeToast } = useUIStore();

    if (toasts.length === 0) return null;

    return (
        <View style={styles.container} pointerEvents="box-none">
            {toasts.map((toast) => (
                <ToastItem
                    key={toast.id}
                    id={toast.id}
                    message={toast.message}
                    type={toast.type}
                    onDismiss={removeToast}
                />
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        top: SPACING['6xl'],
        left: SPACING.lg,
        right: SPACING.lg,
        zIndex: 9999,
        gap: SPACING.sm,
    },
    toast: {
        borderRadius: RADIUS.xl,
        overflow: 'hidden',
        backgroundColor: COLORS.surface,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    accentBar: {
        position: 'absolute',
        left: 0,
        top: 0,
        bottom: 0,
        width: 4,
    },
    toastContent: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: SPACING.md,
        paddingLeft: SPACING.lg,
    },
    iconContainer: {
        width: 28,
        height: 28,
        borderRadius: RADIUS.full,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: SPACING.md,
    },
    toastIcon: {
        fontSize: 14,
        fontWeight: '700',
    },
    toastMessage: {
        flex: 1,
        fontSize: 14,
        color: COLORS.textPrimary,
        fontWeight: '500',
    },
    dismissBtn: {
        width: 24,
        height: 24,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        marginLeft: SPACING.sm,
    },
    dismissBtnPressed: {
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
    },
    dismissIcon: {
        color: COLORS.textMuted,
        fontSize: 12,
    },
    progressBar: {
        height: 2,
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
    },
    progressFill: {
        height: '100%',
    },
});
