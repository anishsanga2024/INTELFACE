import React from 'react';
import { View, TextInput as RNTextInput, Text, StyleSheet, TextInputProps } from 'react-native';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withTiming,
} from 'react-native-reanimated';
import { COLORS, SPACING, RADIUS, ANIMATION } from '../constants';

interface InputProps extends TextInputProps {
    label?: string;
    error?: string;
    leftIcon?: React.ReactNode;
    rightIcon?: React.ReactNode;
}

const AnimatedTextInput = Animated.createAnimatedComponent(RNTextInput);

export default function Input({
    label,
    error,
    leftIcon,
    rightIcon,
    style,
    ...props
}: InputProps) {
    const borderColor = useSharedValue(COLORS.border);
    const ringOpacity = useSharedValue(0);

    const handleFocus = () => {
        borderColor.value = withTiming('rgba(19, 37, 236, 0.5)', { duration: ANIMATION.fast });
        ringOpacity.value = withTiming(1, { duration: ANIMATION.fast });
    };

    const handleBlur = () => {
        borderColor.value = withTiming(
            error ? COLORS.danger : COLORS.border,
            { duration: ANIMATION.fast }
        );
        ringOpacity.value = withTiming(0, { duration: ANIMATION.fast });
    };

    const containerAnimatedStyle = useAnimatedStyle(() => ({
        borderColor: borderColor.value,
    }));

    return (
        <View style={styles.wrapper}>
            {label && (
                <Text style={styles.label}>{label}</Text>
            )}
            <Animated.View
                style={[
                    styles.container,
                    containerAnimatedStyle,
                    error && styles.errorContainer,
                ]}
            >
                {leftIcon && <View style={styles.leftIcon}>{leftIcon}</View>}
                <AnimatedTextInput
                    {...props}
                    style={[
                        styles.input,
                        leftIcon ? styles.inputWithLeftIcon : undefined,
                        rightIcon ? styles.inputWithRightIcon : undefined,
                        style,
                    ]}
                    placeholderTextColor={COLORS.textMuted}
                    onFocus={handleFocus}
                    onBlur={handleBlur}
                />
                {rightIcon && <View style={styles.rightIcon}>{rightIcon}</View>}
            </Animated.View>
            {error && <Text style={styles.errorText}>{error}</Text>}
        </View>
    );
}

const styles = StyleSheet.create({
    wrapper: {
        marginBottom: SPACING.md,
    },
    label: {
        fontSize: 10,
        fontWeight: '800',
        color: 'rgba(255, 255, 255, 0.4)',
        marginBottom: 8,
        letterSpacing: 2,
        textTransform: 'uppercase',
        marginLeft: 4,
    },
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(30, 41, 59, 0.4)',
        borderRadius: 24,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.05)',
        height: 56,
    },
    errorContainer: {
        borderColor: COLORS.danger,
    },
    input: {
        flex: 1,
        color: '#FFFFFF',
        fontSize: 16,
        paddingHorizontal: 24,
        height: '100%',
    },
    inputWithLeftIcon: {
        paddingLeft: SPACING.sm,
    },
    inputWithRightIcon: {
        paddingRight: SPACING.sm,
    },
    leftIcon: {
        paddingLeft: 24,
    },
    rightIcon: {
        paddingRight: 24,
    },
    errorText: {
        fontSize: 11,
        color: COLORS.danger,
        marginTop: SPACING.xs,
        marginLeft: SPACING.sm,
    },
});
