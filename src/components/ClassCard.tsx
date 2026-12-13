import React from 'react';
import { View, Text, StyleSheet, Pressable, Dimensions } from 'react-native';
import Animated, { FadeInUp, useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path, Defs, LinearGradient as SvgLinearGradient, Stop } from 'react-native-svg';
import { COLORS, SPACING, RADIUS, SHADOWS, ANIMATION } from '../constants';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const { width } = Dimensions.get('window');

// Sparkline Chart Component
const Sparkline = ({ color }: { color: string }) => {
    return (
        <View style={styles.chartContainer}>
            <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 40">
                <Defs>
                    <SvgLinearGradient id={`gradient-${color}`} x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0%" stopColor={color} stopOpacity={0.2} />
                        <Stop offset="100%" stopColor={color} stopOpacity={0} />
                    </SvgLinearGradient>
                </Defs>
                <Path
                    d="M0 30 Q 20 35, 40 25 T 100 20 V 40 H 0 Z"
                    fill={`url(#gradient-${color})`}
                />
                <Path
                    d="M0 30 Q 20 35, 40 25 T 100 20"
                    fill="none"
                    stroke={color}
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray="1000"
                    strokeDashoffset="0"
                />
            </Svg>
            <Text style={styles.chartLabel}>Last 30 days</Text>
        </View>
    );
};

export type CardVariant = 'violet' | 'blue' | 'amber';

interface ClassCardProps {
    name: string;
    subject?: string;
    year?: string;
    studentCount: number;
    todayPresent?: number;
    attendancePercent?: number;
    onPress: () => void;
    onStartAttendance?: () => void;
    index?: number;
}

export default function ClassCard({
    name,
    subject,
    year,
    studentCount,
    todayPresent = 0,
    attendancePercent = 0,
    onPress,
    onStartAttendance,
    index = 0,
}: ClassCardProps) {
    const scale = useSharedValue(1);

    const handlePressIn = () => {
        scale.value = withSpring(0.99, ANIMATION.bounce);
    };

    const handlePressOut = () => {
        scale.value = withSpring(1, ANIMATION.bounce);
    };

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: scale.value }],
    }));

    // Determine variant based on index
    const variants: CardVariant[] = ['violet', 'blue', 'amber'];
    const variant = variants[index % variants.length];

    // Theme values based on variant
    let themeColor = '#a78bfa'; // violet-400
    let badgeBg = 'rgba(167, 139, 250, 0.1)';
    let badgeText = '#e9d5ff'; // purple-200
    let gradientColors = ['rgba(76, 29, 149, 0.4)', 'transparent']; // violet

    if (variant === 'blue') {
        themeColor = '#38bdf8'; // sky-400
        badgeBg = 'rgba(56, 189, 248, 0.1)';
        badgeText = '#bae6fd'; // sky-200
        gradientColors = ['rgba(30, 58, 138, 0.4)', 'transparent'];
    } else if (variant === 'amber') {
        themeColor = '#fb923c'; // orange-400
        badgeBg = 'rgba(251, 146, 60, 0.1)';
        badgeText = '#fed7aa'; // orange-200
        gradientColors = ['rgba(124, 45, 18, 0.3)', 'transparent'];
    }

    return (
        <Animated.View entering={FadeInUp.duration(500).delay(index * 100)}>
            <AnimatedPressable
                onPress={onPress}
                onPressIn={handlePressIn}
                onPressOut={handlePressOut}
                style={[styles.card, animatedStyle]}
            >
                {/* Mesh Gradient Emulation */}
                <LinearGradient
                    colors={gradientColors as [string, string]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 0.8, y: 0.8 }}
                    style={StyleSheet.absoluteFill}
                />
                <View style={[StyleSheet.absoluteFill, { backgroundColor: '#0A0A0A', opacity: 0.6, zIndex: -1 }]} />

                {/* Header Row */}
                <View style={styles.header}>
                    <View style={styles.headerLeft}>
                        <View style={[styles.badge, { backgroundColor: badgeBg, borderColor: 'rgba(255,255,255,0.05)' }]}>
                            <Text style={[styles.badgeText, { color: badgeText }]}>{year || 'Grade 10-A'}</Text>
                        </View>
                        <Text style={styles.className} numberOfLines={1}>{name}</Text>
                        <View style={styles.locationRow}>
                            <Text style={styles.locationIcon}>📍</Text>
                            <Text style={styles.locationText}>{subject || 'Room 101'}</Text>
                        </View>
                    </View>
                    <View style={styles.headerRight}>
                        <Text style={styles.percentText}>
                            {attendancePercent}
                            <Text style={styles.percentSymbol}>%</Text>
                        </Text>
                        <Text style={styles.percentLabel}>ATTENDANCE</Text>
                    </View>
                </View>

                {/* Chart */}
                <View style={styles.chartSection}>
                    <Sparkline color={themeColor} />
                </View>

                {/* Action Button */}
                <Pressable
                    style={({ pressed }) => [
                        styles.actionButton,
                        styles.btnElectric,
                        pressed && { transform: [{ scale: 0.99 }] }
                    ]}
                    onPress={(e) => {
                        e.stopPropagation();
                        onStartAttendance?.();
                    }}
                >
                    <LinearGradient
                        colors={['rgba(15, 23, 42, 1)', 'rgba(10, 10, 10, 1)']}
                        style={StyleSheet.absoluteFill}
                    />
                    <Text style={styles.actionButtonText}>
                        Start Attendance
                    </Text>
                </Pressable>

            </AnimatedPressable>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    card: {
        borderRadius: 32, // rounded-[2rem]
        padding: 24,
        marginBottom: 24,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.08)',
        overflow: 'hidden',
        backgroundColor: '#0A0A0A',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 24,
        zIndex: 10,
    },
    headerLeft: {
        flex: 1,
    },
    badge: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 6,
        borderWidth: 1,
        alignSelf: 'flex-start',
        marginBottom: 8,
    },
    badgeText: {
        fontSize: 10,
        fontWeight: '500',
    },
    className: {
        fontSize: 20,
        fontWeight: '400', // font-normal
        color: '#FFFFFF',
        marginBottom: 4,
    },
    locationRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    locationIcon: {
        fontSize: 14,
        color: '#6b7280', // gray-500
    },
    locationText: {
        fontSize: 12,
        fontWeight: '300', // font-light
        color: '#6b7280',
    },
    headerRight: {
        alignItems: 'flex-end',
    },
    percentText: {
        fontSize: 36, // text-4xl
        fontWeight: '100', // font-thin
        color: '#FFFFFF',
        letterSpacing: -1,
        lineHeight: 40,
    },
    percentSymbol: {
        fontSize: 18, // text-lg
        color: '#6b7280',
    },
    percentLabel: {
        fontSize: 10,
        fontWeight: '300',
        color: '#9ca3af', // gray-400
        letterSpacing: 0.5, // tracking-wide
        marginTop: 4,
    },
    chartSection: {
        height: 40,
        marginBottom: 24,
        opacity: 0.8,
    },
    chartContainer: {
        width: '100%',
        height: '100%',
        position: 'relative',
    },
    chartLabel: {
        position: 'absolute',
        bottom: -8,
        right: 0,
        fontSize: 9,
        color: '#4b5563', // gray-600
    },
    actionButton: {
        width: '100%',
        height: 56,
        borderRadius: 999, // rounded-full
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        overflow: 'hidden',
    },
    btnElectric: {
        // gradient handled by child LinearGradient
        borderWidth: 1,
        borderColor: 'rgba(56, 189, 248, 0.3)', // border-blue-400/30
    },
    btnGhost: {
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
    },
    btnOutline: {
        width: '100%',
        height: 56,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    btnOutlineText: {
        fontSize: 14,
        fontWeight: '500',
        color: '#9ca3af', // gray-400
    },
    actionButtonIcon: {
        fontFamily: 'MaterialIcons', // Assuming Material Icons font loaded or similar mapping. Using text for now as in prev version
        fontSize: 20,
        fontWeight: 'bold', // to simulate icon weight if using text
        color: '#38bdf8', // accent
    },
    actionButtonText: {
        fontSize: 14,
        fontWeight: '500',
        color: '#FFFFFF',
        zIndex: 1,
    },
});
