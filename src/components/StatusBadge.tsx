import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS, STATUS_COLORS, AttendanceStatus } from '../constants';

interface StatusBadgeProps {
    status: AttendanceStatus;
    size?: 'small' | 'medium';
    showIcon?: boolean;
}

export default function StatusBadge({
    status,
    size = 'medium',
    showIcon = true,
}: StatusBadgeProps) {
    const colors = STATUS_COLORS[status];

    const icons: Record<AttendanceStatus, string> = {
        Present: '✓',
        Absent: '✕',
        Late: '⏱',
        Excused: 'ℹ',
    };

    const sizeStyles = {
        small: {
            paddingVertical: 3,
            paddingHorizontal: 8,
            fontSize: 10,
            iconSize: 9,
        },
        medium: {
            paddingVertical: 5,
            paddingHorizontal: 12,
            fontSize: 12,
            iconSize: 11,
        },
    };

    const currentSize = sizeStyles[size];

    return (
        <View
            style={[
                styles.badge,
                {
                    backgroundColor: colors.bg,
                    paddingVertical: currentSize.paddingVertical,
                    paddingHorizontal: currentSize.paddingHorizontal,
                },
            ]}
        >
            {showIcon && (
                <Text
                    style={[
                        styles.icon,
                        { color: colors.text, fontSize: currentSize.iconSize },
                    ]}
                >
                    {icons[status]}
                </Text>
            )}
            <Text
                style={[
                    styles.text,
                    { color: colors.text, fontSize: currentSize.fontSize },
                ]}
            >
                {status}
            </Text>
        </View>
    );
}

const styles = StyleSheet.create({
    badge: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: RADIUS.full,
    },
    icon: {
        fontWeight: '700',
        marginRight: 4,
    },
    text: {
        fontWeight: '600',
    },
});
