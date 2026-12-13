import React from 'react';
import { View, Text, StyleSheet, Pressable, Modal as RNModal } from 'react-native';
import { BlurView } from 'expo-blur';
import Animated, { FadeIn, FadeOut, ZoomIn, ZoomOut } from 'react-native-reanimated';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../constants';
import { useUIStore } from '../store/ui';
import Button from './Button';

export default function ConfirmDialog() {
    const { confirmDialog, hideConfirm } = useUIStore();

    if (!confirmDialog) return null;

    const handleConfirm = () => {
        confirmDialog.onConfirm();
        hideConfirm();
    };

    const handleCancel = () => {
        confirmDialog.onCancel?.();
        hideConfirm();
    };

    const isDanger = confirmDialog.variant === 'danger';

    return (
        <RNModal visible transparent animationType="none" statusBarTranslucent>
            <Animated.View
                entering={FadeIn.duration(200)}
                exiting={FadeOut.duration(200)}
                style={styles.overlay}
            >
                <Pressable style={styles.backdrop} onPress={handleCancel} />
                <Animated.View
                    entering={ZoomIn.springify().damping(20).stiffness(120)}
                    exiting={ZoomOut.springify().damping(20)}
                    style={[styles.dialog, SHADOWS.lg]}
                >
                    <View style={styles.content}>
                        <View style={styles.iconContainer}>
                            <View
                                style={[
                                    styles.icon,
                                    {
                                        backgroundColor: isDanger
                                            ? COLORS.dangerLight
                                            : 'rgba(19, 37, 236, 0.15)',
                                    },
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.iconText,
                                        { color: isDanger ? COLORS.danger : COLORS.primary },
                                    ]}
                                >
                                    {isDanger ? '!' : '?'}
                                </Text>
                            </View>
                        </View>
                        <Text style={styles.title}>{confirmDialog.title}</Text>
                        <Text style={styles.message}>{confirmDialog.message}</Text>
                        <View style={styles.actions}>
                            <View style={styles.buttonWrapper}>
                                <Button
                                    title={confirmDialog.cancelText || 'Cancel'}
                                    variant="ghost"
                                    onPress={handleCancel}
                                    fullWidth
                                />
                            </View>
                            <View style={styles.buttonWrapper}>
                                <Button
                                    title={confirmDialog.confirmText || 'Confirm'}
                                    variant={isDanger ? 'danger' : 'primary'}
                                    onPress={handleConfirm}
                                    fullWidth
                                />
                            </View>
                        </View>
                    </View>
                </Animated.View>
            </Animated.View>
        </RNModal>
    );
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: SPACING.xl,
    },
    backdrop: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0, 0, 0, 0.6)',
    },
    dialog: {
        width: '100%',
        maxWidth: 340,
        borderRadius: RADIUS['2xl'],
        overflow: 'hidden',
    },
    content: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS['2xl'],
        borderWidth: 1,
        borderColor: COLORS.border,
        padding: SPACING.xl,
        alignItems: 'center',
    },
    iconContainer: {
        marginBottom: SPACING.lg,
    },
    icon: {
        width: 56,
        height: 56,
        borderRadius: 28,
        alignItems: 'center',
        justifyContent: 'center',
    },
    iconText: {
        fontSize: 28,
        fontWeight: '700',
    },
    title: {
        fontSize: 18,
        fontWeight: '700',
        color: COLORS.textPrimary,
        textAlign: 'center',
        marginBottom: SPACING.sm,
    },
    message: {
        fontSize: 14,
        color: COLORS.textMuted,
        textAlign: 'center',
        lineHeight: 20,
        marginBottom: SPACING.xl,
    },
    actions: {
        flexDirection: 'row',
        gap: SPACING.md,
        width: '100%',
    },
    buttonWrapper: {
        flex: 1,
    },
});
