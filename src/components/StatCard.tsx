import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../constants';

interface StatCardProps {
    icon: string;
    label: string;
    value: string | number;
    trend?: { value: number; isPositive: boolean };
    accentColor?: string;
    delay?: number;
    compact?: boolean;
}

export default function StatCard({
    icon,
    label,
    value,
    trend,
    accentColor = COLORS.primary,
    delay = 0,
    compact = false,
}: StatCardProps) {
    if (compact) {
        return (
            <Animated.View
                entering={FadeInUp.duration(400).delay(delay)}
                style={[styles.compactContainer, SHADOWS.sm]}
            >
                <View style={[styles.compactIconContainer, { backgroundColor: accentColor + '15' }]}>
                    <Text style={styles.icon}>{icon}</Text>
                </View>
                <Text style={styles.compactValue}>{value}</Text>
                <Text style={styles.compactLabel}>{label}</Text>
            </Animated.View>
        );
    }

    return (
        <Animated.View
            entering={FadeInUp.duration(400).delay(delay)}
            style={[styles.container, SHADOWS.sm]}
        >
            <View style={styles.content}>
                <View style={[styles.iconContainer, { backgroundColor: accentColor + '15' }]}>
                    <Text style={styles.icon}>{icon}</Text>
                </View>
                <View style={styles.info}>
                    <Text style={styles.label} numberOfLines={1}>{label}</Text>
                    <View style={styles.valueRow}>
                        <Text style={styles.value}>{value}</Text>
                        {trend && (
                            <View
                                style={[
                                    styles.trend,
                                    {
                                        backgroundColor: trend.isPositive
                                            ? COLORS.successLight
                                            : COLORS.dangerLight,
                                    },
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.trendText,
                                        {
                                            color: trend.isPositive ? COLORS.success : COLORS.danger,
                                        },
                                    ]}
                                >
                                    {trend.isPositive ? '↑' : '↓'} {Math.abs(trend.value)}%
                                </Text>
                            </View>
                        )}
                    </View>
                </View>
            </View>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    container: {
        borderRadius: RADIUS.xl,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: COLORS.border,
        backgroundColor: COLORS.surface,
        flex: 1,
    },
    content: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: SPACING.lg,
    },
    iconContainer: {
        width: 40,
        height: 40,
        borderRadius: RADIUS.full,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: SPACING.md,
    },
    icon: {
        fontSize: 20,
    },
    info: {
        flex: 1,
    },
    label: {
        fontSize: 12,
        color: COLORS.textMuted,
        marginBottom: 2,
    },
    valueRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    value: {
        fontSize: 22,
        fontWeight: '700',
        color: COLORS.textPrimary,
    },
    trend: {
        marginLeft: SPACING.sm,
        paddingHorizontal: SPACING.sm,
        paddingVertical: 2,
        borderRadius: RADIUS.full,
    },
    trendText: {
        fontSize: 10,
        fontWeight: '600',
    },
    // Compact variant
    compactContainer: {
        borderRadius: RADIUS.xl,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: COLORS.border,
        backgroundColor: COLORS.surface,
        padding: SPACING.lg,
        alignItems: 'center',
        justifyContent: 'center',
        flex: 1,
    },
    compactIconContainer: {
        width: 40,
        height: 40,
        borderRadius: RADIUS.full,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: SPACING.sm,
    },
    compactValue: {
        fontSize: 22,
        fontWeight: '700',
        color: COLORS.textPrimary,
    },
    compactLabel: {
        fontSize: 11,
        color: COLORS.textMuted,
        marginTop: 2,
    },
});
