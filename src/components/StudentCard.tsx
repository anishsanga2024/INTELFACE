import React from 'react';
import { View, Text, StyleSheet, Pressable, Image } from 'react-native';
import Animated, { FadeInUp, useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { COLORS, SPACING, RADIUS, SHADOWS, ANIMATION } from '../constants';
import StatusBadge from './StatusBadge';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface StudentCardProps {
    name: string;
    roll?: string;
    imagePath?: string;
    attendancePercent?: number;
    todayStatus?: 'Present' | 'Absent' | null;
    hasFaceData?: boolean;
    onPress?: () => void;
    onEdit?: () => void;
    onDelete?: () => void;
    index?: number;
}

export default function StudentCard({
    name,
    roll,
    imagePath,
    attendancePercent,
    todayStatus,
    hasFaceData = false,
    onPress,
    onEdit,
    onDelete,
    index = 0,
}: StudentCardProps) {
    const scale = useSharedValue(1);

    const handlePressIn = () => {
        if (onPress) {
            scale.value = withSpring(0.99, ANIMATION.bounce);
        }
    };

    const handlePressOut = () => {
        if (onPress) {
            scale.value = withSpring(1, ANIMATION.bounce);
        }
    };

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: scale.value }],
    }));

    const initials = name
        .split(' ')
        .slice(0, 2)
        .map((n) => n.charAt(0).toUpperCase())
        .join('');

    return (
        <Animated.View entering={FadeInUp.duration(300).delay(index * 40)}>
            <AnimatedPressable
                onPress={onPress}
                onPressIn={handlePressIn}
                onPressOut={handlePressOut}
                style={[styles.container, animatedStyle]}
            >
                {/* Avatar */}
                <View style={styles.avatarContainer}>
                    {imagePath ? (
                        <Image source={{ uri: imagePath }} style={styles.avatar} />
                    ) : (
                        <View style={[styles.avatar, styles.avatarPlaceholder]}>
                            <Text style={styles.initials}>{initials}</Text>
                        </View>
                    )}
                    {/* Status indicator */}
                    {hasFaceData && (
                        <View style={[
                            styles.statusDot,
                            {
                                backgroundColor: todayStatus === 'Present' ? COLORS.success :
                                    todayStatus === 'Absent' ? COLORS.danger : COLORS.textMuted
                            }
                        ]} />
                    )}
                </View>

                {/* Info */}
                <View style={styles.info}>
                    <Text style={styles.name} numberOfLines={1}>{name}</Text>
                    <Text style={styles.roll} numberOfLines={1}>
                        {roll ? `ID: ${roll}` : 'No ID'}
                    </Text>
                </View>

                {/* Right section */}
                <View style={styles.rightSection}>
                    {todayStatus && <StatusBadge status={todayStatus} size="small" />}
                    {!hasFaceData && (
                        <View style={styles.noFaceWarning}>
                            <Text style={styles.warningIcon}>⚠️</Text>
                        </View>
                    )}
                </View>

                {/* More button */}
                {(onEdit || onDelete) && (
                    <Pressable
                        onPress={onEdit || onDelete}
                        style={({ pressed }) => [
                            styles.moreBtn,
                            pressed && styles.moreBtnPressed,
                        ]}
                        hitSlop={8}
                    >
                        <Text style={styles.moreIcon}>⋮</Text>
                    </Pressable>
                )}
            </AnimatedPressable>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.xl,
        padding: SPACING.lg,
        marginBottom: SPACING.sm,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    avatarContainer: {
        position: 'relative',
        marginRight: SPACING.md,
    },
    avatar: {
        width: 56,
        height: 56,
        borderRadius: RADIUS.full,
        borderWidth: 2,
        borderColor: COLORS.border,
    },
    avatarPlaceholder: {
        backgroundColor: COLORS.surfaceHover,
        alignItems: 'center',
        justifyContent: 'center',
    },
    initials: {
        fontSize: 20,
        fontWeight: '700',
        color: COLORS.primary,
    },
    statusDot: {
        position: 'absolute',
        bottom: 0,
        right: 0,
        width: 16,
        height: 16,
        borderRadius: 8,
        borderWidth: 3,
        borderColor: COLORS.surface,
    },
    info: {
        flex: 1,
        marginRight: SPACING.md,
    },
    name: {
        fontSize: 16,
        fontWeight: '700',
        color: COLORS.textPrimary,
        marginBottom: 2,
    },
    roll: {
        fontSize: 13,
        color: COLORS.textMuted,
    },
    rightSection: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: SPACING.sm,
    },
    noFaceWarning: {
        width: 28,
        height: 28,
        borderRadius: RADIUS.full,
        backgroundColor: COLORS.warningLight,
        alignItems: 'center',
        justifyContent: 'center',
    },
    warningIcon: {
        fontSize: 12,
    },
    moreBtn: {
        width: 32,
        height: 32,
        borderRadius: RADIUS.full,
        alignItems: 'center',
        justifyContent: 'center',
        marginLeft: SPACING.sm,
    },
    moreBtnPressed: {
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
    },
    moreIcon: {
        fontSize: 20,
        color: COLORS.textMuted,
    },
});
