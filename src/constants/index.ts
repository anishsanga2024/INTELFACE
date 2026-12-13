// INTELFACE Design System Constants - Google Stitch Theme

// Color Palette (Stitch Design System)
export const COLORS = {
    // Primary Brand Colors
    primary: '#1325ec',
    primaryDark: '#0f1cb8',
    primaryLight: '#5b6bf9',

    // Background Colors
    bg: '#101222',
    bgDark: '#050510',
    surface: '#1a1d3a',
    surfaceLight: '#232648',
    surfaceHover: '#2c3055',
    surfaceHighlight: '#1A1A1A', // Added for Home screen


    // Accent Colors
    accent: '#8b5cf6',
    accentGlow: 'rgba(139, 92, 246, 0.3)',
    violet: '#8b5cf6',

    // Semantic Colors
    success: '#10b981',
    successLight: 'rgba(16, 185, 129, 0.2)',
    danger: '#ef4444',
    dangerLight: 'rgba(239, 68, 68, 0.2)',
    warning: '#f59e0b',
    warningLight: 'rgba(245, 158, 11, 0.2)',
    info: '#3b82f6',
    infoLight: 'rgba(59, 130, 246, 0.2)',

    // Text Colors
    textPrimary: '#FFFFFF',
    textSecondary: '#E5E5EA',
    textMuted: '#9296c9',
    textDisabled: '#6B7280',

    // Border Colors
    border: 'rgba(255, 255, 255, 0.08)',
    borderLight: 'rgba(255, 255, 255, 0.12)',
    borderFocus: 'rgba(19, 37, 236, 0.5)',

    // Gradient Colors
    gradientStart: '#1e2040',
    gradientEnd: '#111222',

    // Overlay Colors
    overlay: 'rgba(0, 0, 0, 0.6)',
    overlayLight: 'rgba(0, 0, 0, 0.4)',

    // Chart/Card specific
    cardDark: '#191b33',
    dividerDark: '#38383A',
};

// Glassmorphism Styles
export const GLASS = {
    panel: {
        backgroundColor: 'rgba(26, 28, 46, 0.6)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.08)',
    },
    nav: {
        backgroundColor: 'rgba(5, 5, 16, 0.85)',
        borderTopWidth: 1,
        borderTopColor: 'rgba(255, 255, 255, 0.08)',
    },
    card: {
        backgroundColor: 'rgba(25, 27, 51, 0.6)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.08)',
    },
    button: {
        backgroundColor: 'rgba(19, 37, 236, 0.9)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
    },
    success: {
        backgroundColor: 'rgba(16, 185, 129, 0.2)',
        borderWidth: 1,
        borderColor: 'rgba(16, 185, 129, 0.3)',
    },
};

// Premium Gradients
export const GRADIENTS = {
    primary: ['#1325ec', '#6366f1'],
    surface: ['#1e2040', '#111222'],
    success: ['#10b981', '#059669'],
    danger: ['#ef4444', '#dc2626'],
    hero: ['#101222', '#050510'],
    card: ['rgba(30, 32, 64, 0.8)', 'rgba(17, 18, 34, 0.9)'],
    glow: ['rgba(19, 37, 236, 0.4)', 'rgba(19, 37, 236, 0)'],
    violet: ['rgba(139, 92, 246, 0.15)', 'rgba(139, 92, 246, 0.05)'],
};

// Spacing Scale (in pixels)
export const SPACING = {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    '2xl': 24,
    '3xl': 32,
    '4xl': 40,
    '5xl': 48,
    '6xl': 64,
};

// Border Radius
export const RADIUS = {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    '2xl': 32,
    full: 9999,
};

// Typography
export const TYPOGRAPHY = {
    fontFamily: {
        regular: 'System',
        medium: 'System',
        semibold: 'System',
        bold: 'System',
    },
    fontSize: {
        xs: 10,
        sm: 12,
        base: 14,
        lg: 16,
        xl: 18,
        '2xl': 24,
        '3xl': 32,
        '4xl': 36,
        '5xl': 48,
    },
    lineHeight: {
        tight: 1.2,
        normal: 1.5,
        relaxed: 1.75,
    },
};

// Shadows
export const SHADOWS = {
    sm: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 4,
        elevation: 2,
    },
    md: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 4,
    },
    lg: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.36,
        shadowRadius: 32,
        elevation: 8,
    },
    glow: {
        shadowColor: COLORS.primary,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.5,
        shadowRadius: 40,
        elevation: 10,
    },
    primaryGlow: {
        shadowColor: COLORS.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4,
        shadowRadius: 15,
        elevation: 6,
    },
    violetGlow: {
        shadowColor: COLORS.violet,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.5,
        shadowRadius: 15,
        elevation: 6,
    },
};

// Animation Timings (ms)
export const ANIMATION = {
    fast: 150,
    normal: 250,
    slow: 400,
    bounce: {
        damping: 15,
        stiffness: 150,
    },
};

// Face Recognition Settings
export const FACE_RECOGNITION = {
    // Adjusted thresholds for 512-dim MobileFaceNet embeddings
    matchThreshold: 0.50,           // Cosine similarity threshold for match
    highConfidenceThreshold: 0.65,  // High confidence match
    lowConfidenceThreshold: 0.45,   // Low confidence threshold
    minFaceSize: 80,                // Minimum face size in pixels
    maxFaceAngle: 25,               // Maximum face angle in degrees
    qualityThresholds: {
        lighting: 0.4,
        sharpness: 0.5,
    },
    embeddingDimension: 512,        // MobileFaceNet embedding size
    enrollmentSamples: 8,           // Number of samples to capture during enrollment
};

// Group Mode Settings
export const GROUP_MODE = {
    scanIntervalMs: 3000,        // Auto-scan every 3 seconds
    skipFramesAfterMatch: 5,     // Skip N frames for already-scanned faces
    maxFacesPerFrame: 40,        // Safety cap
    embeddingThrottleMs: 500,    // Min time between batch embeddings
    sessionCacheTimeoutMs: 300000, // 5 min cache for SessionScannedIDs
};

// App Config
export const APP_CONFIG = {
    appName: 'INTELFACE',
    tagline: 'Secure Attendance System',
    version: '2.0.4',
    minPinLength: 4,
    maxStudentsPerClass: 200,
    maxFaceImagesPerStudent: 5,
    sessionTimeout: 30 * 60 * 1000,
};

// Chart Config
export const CHART_CONFIG = {
    backgroundColor: COLORS.surface,
    backgroundGradientFrom: COLORS.surface,
    backgroundGradientTo: COLORS.bg,
    color: (opacity = 1) => `rgba(19, 37, 236, ${opacity})`,
    labelColor: () => COLORS.textMuted,
    strokeWidth: 2.5,
    barPercentage: 0.6,
    propsForDots: {
        r: '4',
        strokeWidth: '2',
        stroke: COLORS.primary,
    },
    propsForBackgroundLines: {
        strokeDasharray: '4 4',
        stroke: COLORS.border,
        strokeOpacity: 0.1,
    },
};

// Status Types
export type AttendanceStatus = 'Present' | 'Absent' | 'Late' | 'Excused';

export const STATUS_COLORS: Record<AttendanceStatus, { bg: string; text: string; border: string }> = {
    Present: { bg: COLORS.successLight, text: COLORS.success, border: COLORS.success },
    Absent: { bg: COLORS.dangerLight, text: COLORS.danger, border: COLORS.danger },
    Late: { bg: COLORS.warningLight, text: COLORS.warning, border: COLORS.warning },
    Excused: { bg: COLORS.infoLight, text: COLORS.info, border: COLORS.info },
};
