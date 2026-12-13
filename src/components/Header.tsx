import React from 'react';
import { View, Text, Pressable, StyleSheet, StatusBar } from 'react-native';
import { BlurView } from 'expo-blur';
import { useNavigation } from '@react-navigation/native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { COLORS, SPACING, TYPOGRAPHY, RADIUS } from '../constants';

interface HeaderProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  rightAction?: React.ReactNode;
  transparent?: boolean;
}

export default function Header({
  title,
  subtitle,
  showBack = false,
  rightAction,
  transparent = false,
}: HeaderProps) {
  const navigation = useNavigation();

  const handleBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    }
  };

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bgDark} />
      <View style={[styles.container, transparent && styles.containerTransparent]}>
        {!transparent && <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill} />}
        <View style={styles.content}>
          <View style={styles.leftSection}>
            {showBack && (
              <Pressable
                onPress={handleBack}
                style={({ pressed }) => [
                  styles.backButton,
                  pressed && styles.backButtonPressed,
                ]}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Text style={styles.backIcon}>←</Text>
              </Pressable>
            )}
            <View style={styles.titleContainer}>
              {!showBack && (
                <Animated.Text
                  entering={FadeInDown.duration(300).delay(50)}
                  style={styles.brandLabel}
                >
                  INTELFACE
                </Animated.Text>
              )}
              <Animated.Text
                entering={FadeInDown.duration(400).delay(100)}
                style={styles.title}
                numberOfLines={1}
              >
                {title}
              </Animated.Text>
              {subtitle && (
                <Animated.Text
                  entering={FadeInDown.duration(400).delay(200)}
                  style={styles.subtitle}
                  numberOfLines={1}
                >
                  {subtitle}
                </Animated.Text>
              )}
            </View>
          </View>
          {rightAction && (
            <View style={styles.rightSection}>{rightAction}</View>
          )}
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: StatusBar.currentHeight ? StatusBar.currentHeight + SPACING.md : SPACING['4xl'],
    paddingBottom: SPACING.lg,
    backgroundColor: 'rgba(16, 18, 34, 0.85)',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  containerTransparent: {
    backgroundColor: 'transparent',
    borderBottomWidth: 0,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
  },
  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  backButtonPressed: {
    backgroundColor: COLORS.surfaceHover,
  },
  backIcon: {
    fontSize: 18,
    color: COLORS.textPrimary,
    marginLeft: -2,
  },
  titleContainer: {
    flex: 1,
  },
  brandLabel: {
    fontSize: 10,
    fontWeight: '500',
    color: COLORS.textMuted,
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  title: {
    fontSize: TYPOGRAPHY.fontSize['2xl'],
    fontWeight: '700',
    color: COLORS.textPrimary,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: TYPOGRAPHY.fontSize.sm,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  rightSection: {
    marginLeft: SPACING.md,
  },
});