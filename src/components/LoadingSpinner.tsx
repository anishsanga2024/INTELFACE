import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withRepeat,
    withTiming,
    Easing,
} from 'react-native-reanimated';
import { COLORS, SPACING, SHADOWS } from '../constants';

interface LoadingSpinnerProps {
    size?: 'small' | 'medium' | 'large';
    color?: string;
}

export default function LoadingSpinner({
    size = 'medium',
    color = COLORS.primary,
}: LoadingSpinnerProps) {
    const rotation = useSharedValue(0);

    useEffect(() => {
        rotation.value = withRepeat(
            withTiming(360, { duration: 800, easing: Easing.linear }),
            -1,
            false
        );
    }, []);

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ rotate: `${rotation.value}deg` }],
    }));

    const sizes = {
        small: 20,
        medium: 36,
        large: 52,
    };

    const borderWidths = {
        small: 2,
        medium: 3,
        large: 4,
    };

    const currentSize = sizes[size];
    const borderWidth = borderWidths[size];

    return (
        <View style={styles.container}>
            {/* Glow effect */}
            <View
                style={[
                    styles.glow,
                    {
                        width: currentSize + 20,
                        height: currentSize + 20,
                        backgroundColor: color + '20',
                    }
                ]}
            />
            <View
                style={[
                    styles.track,
                    {
                        width: currentSize,
                        height: currentSize,
                        borderRadius: currentSize / 2,
                        borderWidth,
                    },
                ]}
            />
            <Animated.View
                style={[
                    styles.spinner,
                    animatedStyle,
                    {
                        width: currentSize,
                        height: currentSize,
                        borderRadius: currentSize / 2,
                        borderWidth,
                        borderTopColor: color,
                    },
                ]}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
        justifyContent: 'center',
        padding: SPACING.md,
    },
    glow: {
        position: 'absolute',
        borderRadius: 100,
    },
    track: {
        position: 'absolute',
        borderColor: 'rgba(255, 255, 255, 0.08)',
    },
    spinner: {
        borderColor: 'transparent',
    },
});
