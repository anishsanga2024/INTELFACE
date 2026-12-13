import React from 'react';
import { View, Text, StyleSheet, Pressable, Modal as RNModal } from 'react-native';
import { BlurView } from 'expo-blur';
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../constants';

interface ModalProps {
    visible: boolean;
    onClose: () => void;
    title?: string;
    subtitle?: string;
    children: React.ReactNode;
    showCloseButton?: boolean;
}

export default function Modal({
    visible,
    onClose,
    title,
    subtitle,
    children,
    showCloseButton = true,
}: ModalProps) {
    return (
        <RNModal
            visible={visible}
            transparent
            animationType="none"
            statusBarTranslucent
            onRequestClose={onClose}
        >
            <Animated.View
                entering={FadeIn.duration(200)}
                exiting={FadeOut.duration(200)}
                style={styles.overlay}
            >
                <Pressable style={styles.backdrop} onPress={onClose} />
                <Animated.View
                    entering={SlideInDown.springify().damping(20).stiffness(120)}
                    exiting={SlideOutDown.springify().damping(20)}
                    style={styles.modal}
                >
                    {/* Drag handle */}
                    <View style={styles.dragHandle} />

                    <BlurView intensity={80} tint="dark" style={styles.blur}>
                        <View style={styles.content}>
                            {(title || showCloseButton) && (
                                <View style={styles.header}>
                                    <View style={styles.titleContainer}>
                                        {title && <Text style={styles.title}>{title}</Text>}
                                        {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
                                    </View>
                                    {showCloseButton && (
                                        <Pressable
                                            onPress={onClose}
                                            style={({ pressed }) => [
                                                styles.closeButton,
                                                pressed && styles.closeButtonPressed,
                                            ]}
                                        >
                                            <Text style={styles.closeIcon}>✕</Text>
                                        </Pressable>
                                    )}
                                </View>
                            )}
                            <View style={styles.body}>{children}</View>
                        </View>
                    </BlurView>
                </Animated.View>
            </Animated.View>
        </RNModal>
    );
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        justifyContent: 'flex-end',
    },
    backdrop: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
    },
    modal: {
        width: '100%',
        maxHeight: '90%',
        borderTopLeftRadius: 32,
        borderTopRightRadius: 32,
        overflow: 'hidden',
        ...SHADOWS.lg,
    },
    dragHandle: {
        alignSelf: 'center',
        width: 48,
        height: 4,
        borderRadius: 2,
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        marginTop: SPACING.md,
        zIndex: 10,
    },
    blur: {
        // flex: 1 removed to allow auto-height
        width: '100%',
    },
    content: {
        backgroundColor: 'rgba(15, 23, 42, 0.7)',
        borderTopWidth: 1,
        borderTopColor: 'rgba(59, 130, 246, 0.3)',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        paddingHorizontal: 32,
        paddingTop: 32,
        paddingBottom: 24,
    },
    titleContainer: {
        flex: 1,
    },
    title: {
        fontSize: 24,
        fontWeight: '800',
        color: '#FFFFFF',
        letterSpacing: -0.5,
    },
    subtitle: {
        fontSize: 14,
        color: 'rgba(255, 255, 255, 0.5)',
        marginTop: 4,
    },
    closeButton: {
        width: 32,
        height: 32,
        borderRadius: RADIUS.full,
        backgroundColor: 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
        marginLeft: SPACING.md,
    },
    closeButtonPressed: {
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
    },
    closeIcon: {
        color: 'rgba(255, 255, 255, 0.4)',
        fontSize: 24,
        fontWeight: '200',
    },
    body: {
        paddingHorizontal: 32,
        paddingBottom: 40,
    },
});
