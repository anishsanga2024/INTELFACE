import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    Pressable,
    Image,
    Alert,
    Switch,
    Modal as RNModal,
    TextInput,
    Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { MaterialIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as LocalAuth from 'expo-local-authentication';
import Animated, { FadeIn, FadeInUp } from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';

import { COLORS, SPACING, RADIUS, SHADOWS, APP_CONFIG } from '../constants';
import { useUIStore } from '../store/ui';
import {
    getSettingsPin,
    setSettingsPin,
    clearAppCache,
    fullAppWipe
} from '../db/repo';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const USER_PROFILE_FILE = ((FileSystem as any).documentDirectory || '') + 'user_profile.json';
const USER_PHOTO_URI = ((FileSystem as any).documentDirectory || '') + 'profile_photo.jpg';

export default function Profile() {
    const navigation = useNavigation<any>();
    const { showToast } = useUIStore();

    const [teacherName, setTeacherName] = useState('Teacher');
    const [profilePic, setProfilePic] = useState<string | null>(null);
    const [showEditName, setShowEditName] = useState(false);
    const [newName, setNewName] = useState('');

    const [isFaceIdEnabled, setIsFaceIdEnabled] = useState(false);
    const [isAppLockEnabled, setIsAppLockEnabled] = useState(false);
    const [showPinModal, setShowPinModal] = useState(false);
    const [newPin, setNewPin] = useState('');

    useEffect(() => {
        loadProfile();
        checkBiometrics();
    }, []);

    const loadProfile = async () => {
        try {
            const fileInfo = await FileSystem.getInfoAsync(USER_PROFILE_FILE);
            if (fileInfo.exists) {
                const content = await FileSystem.readAsStringAsync(USER_PROFILE_FILE);
                const profile = JSON.parse(content);
                setTeacherName(profile.name || 'Teacher');
            }

            const photoInfo = await FileSystem.getInfoAsync(USER_PHOTO_URI);
            if (photoInfo.exists) {
                setProfilePic(USER_PHOTO_URI);
            }
        } catch (e) {
            console.error(e);
        }
    };

    const checkBiometrics = async () => {
        const hasHardware = await LocalAuth.hasHardwareAsync();
        const isEnrolled = await LocalAuth.isEnrolledAsync();
        // In a real app, this would be persisted in local storage
        // For this demo, we'll just check hardware status
        setIsFaceIdEnabled(hasHardware && isEnrolled);
    };

    const handlePickImage = async () => {
        try {
            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Images,
                allowsEditing: true,
                aspect: [1, 1],
                quality: 0.5,
            });

            if (!result.canceled) {
                await FileSystem.copyAsync({
                    from: result.assets[0].uri,
                    to: USER_PHOTO_URI,
                });
                setProfilePic(USER_PHOTO_URI + '?' + new Date().getTime());
                showToast('Profile photo updated', 'success');
            }
        } catch (e) {
            showToast('Failed to update photo', 'error');
        }
    };

    const handleUpdateName = async () => {
        if (!newName.trim()) return;
        try {
            const profile = { name: newName.trim() };
            await FileSystem.writeAsStringAsync(USER_PROFILE_FILE, JSON.stringify(profile));
            setTeacherName(newName.trim());
            setShowEditName(false);
            showToast('Name updated', 'success');
        } catch (e) {
            showToast('Failed to update name', 'error');
        }
    };

    const handleUpdatePin = async () => {
        if (newPin.length < 4) {
            showToast('PIN must be at least 4 digits', 'warning');
            return;
        }
        try {
            await setSettingsPin(newPin);
            setShowPinModal(false);
            setNewPin('');
            showToast('PIN updated successfully', 'success');
        } catch (e) {
            showToast('Failed to update PIN', 'error');
        }
    };

    const handleClearCache = () => {
        Alert.alert(
            'Clear Cache',
            'This will clear all classes, students, and attendance records. This action cannot be undone.',
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Clear All',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await clearAppCache();
                            showToast('Cache cleared successfully', 'success');
                        } catch (e) {
                            showToast('Failed to clear cache', 'error');
                        }
                    }
                }
            ]
        );
    };

    const handleLogout = () => {
        Alert.alert(
            'Log Out',
            'This will wipe ALL app data including your profile and identity. You will need to set up the app again.',
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Wipe & Log Out',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await fullAppWipe();
                            // Delete profile files
                            await FileSystem.deleteAsync(USER_PROFILE_FILE, { idempotent: true });
                            await FileSystem.deleteAsync(USER_PHOTO_URI, { idempotent: true });

                            showToast('App reset successfully', 'success');
                            navigation.reset({
                                index: 0,
                                routes: [{ name: 'AppLock' }],
                            });
                        } catch (e) {
                            showToast('Failed to reset app', 'error');
                        }
                    }
                }
            ]
        );
    };

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={['#0A0D14', '#111827']}
                style={StyleSheet.absoluteFill}
            />

            {/* Header */}
            <View style={styles.header}>
                <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
                    <MaterialIcons name="chevron-left" size={28} color="rgba(255,255,255,0.4)" />
                </Pressable>
                <Text style={styles.headerTitle}>Settings</Text>
                <View style={{ width: 40 }} />
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                {/* Profile Section */}
                <View style={styles.profileSection}>
                    <Pressable onPress={handlePickImage} style={styles.avatarWrapper}>
                        <View style={styles.avatarRing}>
                            {profilePic ? (
                                <Image source={{ uri: profilePic }} style={styles.avatar} />
                            ) : (
                                <View style={[styles.avatar, { backgroundColor: '#111' }]}>
                                    <MaterialIcons name="person" size={50} color="rgba(255,255,255,0.2)" />
                                </View>
                            )}
                        </View>
                        <View style={styles.verifiedBadge}>
                            <MaterialIcons name="verified" size={14} color="#fff" />
                        </View>
                    </Pressable>

                    <Pressable onPress={() => { setNewName(teacherName); setShowEditName(true); }}>
                        <Text style={styles.userName}>{teacherName}</Text>
                    </Pressable>
                    <Text style={styles.userRole}>ADMINISTRATOR CONTROL</Text>
                </View>

                {/* Settings Groups */}
                <View style={styles.settingsGroup}>
                    <Pressable style={styles.settingCard} onPress={() => setShowPinModal(true)}>
                        <View style={styles.settingLeft}>
                            <View style={styles.settingIconBox}>
                                <MaterialIcons name="key" size={20} color="rgba(255,255,255,0.7)" />
                            </View>
                            <Text style={styles.settingLabel}>Change Password</Text>
                        </View>
                        <MaterialIcons name="chevron-right" size={20} color="rgba(255,255,255,0.2)" />
                    </Pressable>

                    <View style={styles.settingCard}>
                        <View style={styles.settingLeft}>
                            <View style={styles.settingIconBox}>
                                <MaterialIcons name="cleaning-services" size={20} color="rgba(255,255,255,0.7)" />
                            </View>
                            <View>
                                <Text style={styles.settingLabel} onPress={handleClearCache}>Clear Cache</Text>
                                <Text style={styles.settingSubtext}>System data reset</Text>
                            </View>
                        </View>
                        <Pressable onPress={handleClearCache}>
                            <MaterialIcons name="delete-sweep" size={20} color="rgba(255,255,255,0.2)" />
                        </Pressable>
                    </View>

                    <View style={styles.settingCard}>
                        <View style={styles.settingLeft}>
                            <View style={[styles.settingIconBox, { backgroundColor: 'rgba(59, 130, 246, 0.1)', borderColor: 'rgba(59, 130, 246, 0.2)' }]}>
                                <MaterialIcons name="face" size={20} color="#3B82F6" />
                            </View>
                            <Text style={styles.settingLabel}>Face ID Access</Text>
                        </View>
                        <Switch
                            value={isFaceIdEnabled}
                            onValueChange={setIsFaceIdEnabled}
                            trackColor={{ false: 'rgba(255,255,255,0.1)', true: '#3B82F6' }}
                            thumbColor="#fff"
                        />
                    </View>

                    <View style={styles.settingCard}>
                        <View style={styles.settingLeft}>
                            <View style={styles.settingIconBox}>
                                <MaterialIcons name="lock" size={20} color="rgba(255,255,255,0.7)" />
                            </View>
                            <Text style={styles.settingLabel}>App Lock</Text>
                        </View>
                        <Switch
                            value={isAppLockEnabled}
                            onValueChange={setIsAppLockEnabled}
                            trackColor={{ false: 'rgba(255,255,255,0.1)', true: '#3B82F6' }}
                            thumbColor="#fff"
                        />
                    </View>
                </View>

                {/* Footer */}
                <View style={styles.footer}>
                    <Pressable style={styles.logoutBtn} onPress={handleLogout}>
                        <MaterialIcons name="logout" size={20} color="#FF453A" />
                        <Text style={styles.logoutText}>Log Out</Text>
                    </Pressable>
                    <Text style={styles.versionText}>v{APP_CONFIG.version}</Text>
                </View>
            </ScrollView>

            {/* Edit Name Modal */}
            <RNModal visible={showEditName} transparent animationType="fade">
                <BlurView intensity={20} style={StyleSheet.absoluteFill}>
                    <View style={styles.modalOverlay}>
                        <View style={styles.modalContent}>
                            <Text style={styles.modalTitle}>Update Name</Text>
                            <TextInput
                                style={styles.modalInput}
                                value={newName}
                                onChangeText={setNewName}
                                placeholder="Enter your name"
                                placeholderTextColor="rgba(255,255,255,0.3)"
                                autoFocus
                            />
                            <View style={styles.modalButtons}>
                                <Pressable onPress={() => setShowEditName(false)} style={styles.modalBtnCancel}>
                                    <Text style={{ color: '#fff' }}>Cancel</Text>
                                </Pressable>
                                <Pressable onPress={handleUpdateName} style={styles.modalBtnSave}>
                                    <Text style={{ color: '#fff', fontWeight: 'bold' }}>Save</Text>
                                </Pressable>
                            </View>
                        </View>
                    </View>
                </BlurView>
            </RNModal>

            {/* Change PIN Modal */}
            <RNModal visible={showPinModal} transparent animationType="fade">
                <BlurView intensity={20} style={StyleSheet.absoluteFill}>
                    <View style={styles.modalOverlay}>
                        <View style={styles.modalContent}>
                            <Text style={styles.modalTitle}>Change PIN</Text>
                            <TextInput
                                style={styles.modalInput}
                                value={newPin}
                                onChangeText={setNewPin}
                                placeholder="New 6-digit PIN"
                                placeholderTextColor="rgba(255,255,255,0.3)"
                                keyboardType="number-pad"
                                maxLength={6}
                                secureTextEntry
                                autoFocus
                            />
                            <View style={styles.modalButtons}>
                                <Pressable onPress={() => setShowPinModal(false)} style={styles.modalBtnCancel}>
                                    <Text style={{ color: '#fff' }}>Cancel</Text>
                                </Pressable>
                                <Pressable onPress={handleUpdatePin} style={styles.modalBtnSave}>
                                    <Text style={{ color: '#fff', fontWeight: 'bold' }}>Update</Text>
                                </Pressable>
                            </View>
                        </View>
                    </View>
                </BlurView>
            </RNModal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#0A0D14',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingTop: 60,
        paddingHorizontal: 20,
        paddingBottom: 20,
    },
    backBtn: {
        width: 40,
        height: 40,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerTitle: {
        color: '#fff',
        fontSize: 17,
        fontWeight: '600',
        letterSpacing: -0.2,
    },
    scrollContent: {
        paddingBottom: 40,
    },
    profileSection: {
        alignItems: 'center',
        marginTop: 20,
        marginBottom: 40,
    },
    avatarWrapper: {
        position: 'relative',
    },
    avatarRing: {
        width: 112,
        height: 112,
        borderRadius: 56,
        borderWidth: 2,
        borderColor: '#3B82F6',
        padding: 4,
        backgroundColor: '#0A0D14',
    },
    avatar: {
        width: '100%',
        height: '100%',
        borderRadius: 50,
    },
    verifiedBadge: {
        position: 'absolute',
        bottom: 4,
        right: 4,
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: '#3B82F6',
        borderWidth: 2,
        borderColor: '#0A0D14',
        alignItems: 'center',
        justifyContent: 'center',
    },
    userName: {
        color: '#fff',
        fontSize: 24,
        fontWeight: '700',
        marginTop: 20,
    },
    userRole: {
        color: 'rgba(255,255,255,0.4)',
        fontSize: 11,
        fontWeight: '500',
        letterSpacing: 2,
        marginTop: 4,
    },
    settingsGroup: {
        paddingHorizontal: 24,
        gap: 12,
    },
    settingCard: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: 'rgba(255,255,255,0.035)',
        padding: 16,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.07)',
    },
    settingLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
    },
    settingIconBox: {
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: 'rgba(255,255,255,0.05)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    settingLabel: {
        color: 'rgba(255,255,255,0.9)',
        fontSize: 15,
        fontWeight: '500',
    },
    settingSubtext: {
        color: 'rgba(255,255,255,0.4)',
        fontSize: 11,
        fontFamily: 'monospace',
    },
    footer: {
        marginTop: 'auto',
        paddingTop: 40,
        paddingHorizontal: 24,
        paddingBottom: 20,
        alignItems: 'center',
    },
    logoutBtn: {
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        backgroundColor: 'rgba(255, 69, 58, 0.05)',
        paddingVertical: 16,
        borderRadius: RADIUS.full,
        borderWidth: 1,
        borderColor: 'rgba(255, 69, 58, 0.2)',
        ...SHADOWS.md,
    },
    logoutText: {
        color: '#FF453A',
        fontSize: 15,
        fontWeight: '600',
        letterSpacing: 0.5,
    },
    versionText: {
        color: 'rgba(255,255,255,0.2)',
        fontSize: 11,
        fontFamily: 'monospace',
        marginTop: 32,
        letterSpacing: 1,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    modalContent: {
        width: '100%',
        backgroundColor: '#111827',
        borderRadius: 24,
        padding: 24,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
    },
    modalTitle: {
        color: '#fff',
        fontSize: 18,
        fontWeight: '600',
        marginBottom: 20,
    },
    modalInput: {
        backgroundColor: 'rgba(255,255,255,0.05)',
        borderRadius: 12,
        padding: 16,
        color: '#fff',
        fontSize: 16,
        marginBottom: 24,
    },
    modalButtons: {
        flexDirection: 'row',
        gap: 12,
    },
    modalBtnCancel: {
        flex: 1,
        padding: 16,
        alignItems: 'center',
        borderRadius: 12,
    },
    modalBtnSave: {
        flex: 1,
        backgroundColor: '#3B82F6',
        padding: 16,
        alignItems: 'center',
        borderRadius: 12,
    },
});
