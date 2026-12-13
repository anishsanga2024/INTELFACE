import React from 'react';
import { NavigationContainer, DefaultTheme, DarkTheme, Theme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useColorScheme } from 'react-native';
import { COLORS } from '../constants';

import Home from '../screens/Home';
import ClassDashboard from '../screens/ClassDashboard';
import StudentManagement from '../screens/StudentManagement';
import AttendanceCamera from '../screens/AttendanceCamera';
import Analytics from '../screens/Analytics';
import AppLock from '../screens/AppLock';
import Profile from '../screens/Profile';
import { FaceEnrollmentScreen } from '../screens/FaceEnrollmentScreen';

// Type definitions for navigation
export type RootStackParamList = {
  AppLock: undefined;
  Home: undefined;
  ClassDashboard: { classId: number };
  StudentManagement: { classId: number };
  AttendanceCamera: { classId: number; enrollMode?: boolean };
  Analytics: { classId: number; exportMode?: boolean };
  Profile: undefined;
  FaceEnrollment: { onComplete?: (embeddings: number[][]) => void };
};

const Stack = createNativeStackNavigator<RootStackParamList>();

// Custom dark theme matching INTELFACE design
const IntelfaceDarkTheme: Theme = {
  dark: true,
  colors: {
    primary: COLORS.primary,
    background: COLORS.bg,
    card: COLORS.surface,
    text: COLORS.textPrimary,
    border: COLORS.border,
    notification: COLORS.primary,
  },
  fonts: DefaultTheme.fonts,
};

// Custom light theme (if needed in future)
const IntelfaceLightTheme: Theme = {
  dark: false,
  colors: {
    primary: COLORS.primary,
    background: '#F5F6F8',
    card: '#FFFFFF',
    text: '#1A1A2E',
    border: '#E0E0E0',
    notification: COLORS.primary,
  },
  fonts: DefaultTheme.fonts,
};

export default function Navigation() {
  const scheme = useColorScheme();

  // Always use dark theme for premium look
  const theme = IntelfaceDarkTheme;

  return (
    <NavigationContainer theme={theme}>
      <Stack.Navigator
        initialRouteName="AppLock"
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          animationDuration: 250,
          contentStyle: {
            backgroundColor: COLORS.bg,
          },
        }}
      >
        <Stack.Screen
          name="AppLock"
          component={AppLock}
          options={{
            animation: 'fade',
          }}
        />
        <Stack.Screen name="Home" component={Home} />
        <Stack.Screen name="ClassDashboard" component={ClassDashboard} />
        <Stack.Screen name="StudentManagement" component={StudentManagement} />
        <Stack.Screen
          name="AttendanceCamera"
          component={AttendanceCamera}
          options={{
            animation: 'fade_from_bottom',
          }}
        />
        <Stack.Screen name="Analytics" component={Analytics} />
        <Stack.Screen name="Profile" component={Profile} />
        <Stack.Screen
          name="FaceEnrollment"
          component={FaceEnrollmentScreen}
          options={{
            animation: 'fade_from_bottom',
            presentation: 'fullScreenModal',
          }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}