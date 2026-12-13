import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Pressable,
  Image,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import * as FileSystem from 'expo-file-system/legacy';

import * as ImagePicker from 'expo-image-picker';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../constants';
import ClassCard from '../components/ClassCard';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import Button from '../components/Button';
import Input from '../components/Input';
import ConfirmDialog from '../components/ConfirmDialog';
import ToastContainer from '../components/Toast';
import { useUIStore } from '../store/ui';
import {
  getClasses,
  createClass,
  deleteClass,
  ClassRoom,
  getStudents,
  getAttendanceByDate,
} from '../db/repo';

interface ClassWithStats extends ClassRoom {
  studentCount: number;
  todayPresent: number;
  attendancePercent: number;
}

const USER_PROFILE_FILE = ((FileSystem as any).documentDirectory || '') + 'user_profile.json';
const USER_PHOTO_URI = ((FileSystem as any).documentDirectory || '') + 'profile_photo.jpg';

export default function Home() {
  const nav = useNavigation<any>();
  const { showToast, showConfirm } = useUIStore();

  const [classes, setClasses] = useState<ClassWithStats[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Teacher Profile
  const [teacherName, setTeacherName] = useState<string>('');
  const [profilePic, setProfilePic] = useState<string | null>(null);
  const [showNameModal, setShowNameModal] = useState(false);
  const [inputName, setInputName] = useState('');
  const [savingName, setSavingName] = useState(false); // Used for saving profile
  const [pickedImage, setPickedImage] = useState<string | null>(null);

  // Modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [newClassName, setNewClassName] = useState('');
  const [newSubject, setNewSubject] = useState('');
  const [newYear, setNewYear] = useState('');
  const [creating, setCreating] = useState(false);

  const loadData = async () => {
    try {
      if (isLoading) return;
      setIsLoading(true);

      const classesData = await getClasses();
      const today = new Date().toISOString().split('T')[0];

      const enrichedClasses: ClassWithStats[] = await Promise.all(
        classesData.map(async (cls) => {
          const students = await getStudents(cls.id);
          const todayAttendance = await getAttendanceByDate(cls.id, today);
          const presentCount = todayAttendance.filter(a => a.status === 'Present').length;

          const percent = students.length > 0 ? Math.round((presentCount / students.length) * 100) : 0;
          const displayPercent = percent;

          return {
            ...cls,
            studentCount: students.length,
            todayPresent: presentCount,
            attendancePercent: displayPercent,
          };
        })
      );

      setClasses(enrichedClasses);
    } catch (error) {
      console.error('Failed to load data:', error);
      showToast('Failed to load data', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  // Check for teacher profile on mount
  useEffect(() => {
    checkUserProfile();
  }, []);

  /* Check if user profile exists */
  const checkUserProfile = async () => {
    try {
      // Small delay to ensure navigation transition is complete
      await new Promise(resolve => setTimeout(resolve, 500));

      const fileInfo = await FileSystem.getInfoAsync(USER_PROFILE_FILE);
      if (fileInfo.exists) {
        const content = await FileSystem.readAsStringAsync(USER_PROFILE_FILE);
        try {
          const profile = JSON.parse(content);
          if (profile && profile.name && profile.name.trim().length > 0) {
            setTeacherName(profile.name);
            const photoInfo = await FileSystem.getInfoAsync(USER_PHOTO_URI);
            if (photoInfo.exists) {
              setProfilePic(USER_PHOTO_URI + '?' + new Date().getTime());
            }
          } else {
            // Profile exists but invalid name
            setShowNameModal(true);
          }
        } catch (parseError) {
          // JSON parse failed, treat as new user
          setShowNameModal(true);
        }
      } else {
        // No profile found
        setShowNameModal(true);
      }
    } catch (e) {
      console.error('Error checking profile:', e);
      // Fail safe: show modal if check errors
      setShowNameModal(true);
    }
  };

  const pickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
      });

      if (!result.canceled) {
        setPickedImage(result.assets[0].uri);
      }
    } catch (e) {
      showToast('Failed to pick image', 'error');
    }
  };

  const handleSaveProfile = async () => {
    if (!inputName.trim()) {
      showToast('Please enter your name', 'warning');
      return;
    }

    setSavingName(true);
    try {
      // Save Name
      const profile = { name: inputName.trim() };
      await FileSystem.writeAsStringAsync(USER_PROFILE_FILE, JSON.stringify(profile));
      setTeacherName(inputName.trim());

      // Save Image if picked
      if (pickedImage) {
        await FileSystem.copyAsync({
          from: pickedImage,
          to: USER_PHOTO_URI
        });
        setProfilePic(USER_PHOTO_URI);
      }

      setShowNameModal(false);
      showToast('Welcome, ' + inputName.trim() + '!', 'success');
    } catch (e) {
      console.error('Error saving profile:', e);
      showToast('Failed to save profile', 'error');
    } finally {
      setSavingName(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      const timeoutId = setTimeout(() => {
        checkUserProfile();
        loadData().catch(e => {
          console.error('Focus effect load error:', e);
        });
      }, 100);

      return () => clearTimeout(timeoutId);
    }, [])
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleAddClass = async () => {
    if (!newClassName.trim()) {
      showToast('Please enter a class name', 'warning');
      return;
    }

    setCreating(true);
    try {
      await createClass({
        name: newClassName.trim(),
        subject: newSubject.trim() || undefined,
        year: newYear.trim() || undefined,
      });
      showToast('Classroom created successfully', 'success');
      setShowAddModal(false);
      setNewClassName('');
      setNewSubject('');
      setNewYear('');
      await loadData();
    } catch (e) {
      showToast('Failed to create classroom', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteClass = (cls: ClassRoom) => {
    showConfirm({
      title: 'Delete Classroom',
      message: `Are you sure you want to delete "${cls.name}"? This will remove all students and attendance data.`,
      variant: 'danger',
      confirmText: 'Delete',
      onConfirm: async () => {
        try {
          await deleteClass(cls.id);
          showToast('Classroom deleted', 'success');
          await loadData();
        } catch (e) {
          showToast('Failed to delete classroom', 'error');
        }
      },
    });
  };

  // Removed getFormattedDate as it's not used in new design
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 18) return 'Good Afternoon';
    return 'Good Evening';
  };

  const getFormattedDate = () => {
    const now = new Date();
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    const day = days[now.getDay()];
    const month = months[now.getMonth()];
    const date = now.getDate();
    const hour = now.getHours();
    const minute = now.getMinutes();
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const hour12 = hour % 12 || 12;
    const minStr = minute < 10 ? `0${minute}` : minute;

    return `${day}, ${month} ${date}`;
  };


  return (
    <View style={styles.container}>
      {/* Dark Background */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: '#0A0A0A' }]} />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <View>
            <Text style={styles.nameLabel}>{getGreeting()}, {teacherName || 'Teacher'}</Text>
            <Text style={styles.welcomeLabel}>{getFormattedDate()}</Text>
          </View>

          <View style={styles.headerRight}>

            <Pressable
              onPress={() => nav.navigate('Profile')}
              style={styles.profileImageContainer}
            >
              {profilePic ? (
                <Image source={{ uri: profilePic }} style={styles.profileImage} />
              ) : (
                <View style={[styles.profileImage, { backgroundColor: COLORS.surfaceHighlight, alignItems: 'center', justifyContent: 'center' }]}>
                  <Text style={{ fontSize: 18 }}>👤</Text>
                </View>
              )}
            </Pressable>
          </View>
        </View>
      </View>

      {/* Sticky Search - Removed as per Stitch UI? Actually reference has it but user said "up next is not required , bottom nav bar is not required".
          User said "I want the home page exclty as sson innth UI design". The UI design HAS a search bar.
          Wait, previous prompt said "Update Home.tsx to display a clean vertical list... removing the search bar".
          Current prompt: "exclty as sson innth UI design ... same copy of front and design".
          The reference HTML has a search bar (line 124).
          However, usually if they removed it before, they might want it back if they say "exactly as UI".
          BUT user checks "up next is not required". "Bottom nav is not required".
          I will keep Search removed for now as per "clean vertical list" unless explicitly asked to bring it back, 
          as "same copy ... with few changes" usually implies keeping the structural simplifications requested unless the "design" part overrides it.
          Actually, I'll stick to the "clean list" approach but match the HEADER styles perfectly. 
      */}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
      >
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>My Classes</Text>
          <Pressable style={styles.sortButton}>
            <Text style={styles.sortButtonText}>Sort by</Text>
            <Text style={{ fontSize: 14, color: '#6b7280' }}>⇅</Text>
          </Pressable>
        </View>

        {classes.length === 0 ? (
          <View style={{ marginTop: SPACING['2xl'] }}>
            <EmptyState
              icon="📚"
              title="No classrooms"
              message="Create your first classroom to start"
              actionLabel="Create Classroom"
              onAction={() => setShowAddModal(true)}
            />
          </View>
        ) : (
          classes.map((cls, index) => (
            <ClassCard
              key={cls.id}
              name={cls.name}
              subject={cls.subject}
              year={cls.year}
              studentCount={cls.studentCount}
              todayPresent={cls.todayPresent}
              attendancePercent={cls.attendancePercent}
              onPress={() => nav.navigate('ClassDashboard', { classId: cls.id })}
              onStartAttendance={() => nav.navigate('AttendanceCamera', { classId: cls.id })}
              index={index}
            />
          ))
        )}

        {/* Floating Add Button */}
        {classes.length > 0 && (
          <Pressable
            style={styles.fab}
            onPress={() => setShowAddModal(true)}
          >
            <LinearGradient
              colors={[COLORS.primary, '#4F378B']}
              style={styles.fabGradient}
            >
              <Text style={styles.fabIcon}>+</Text>
            </LinearGradient>
          </Pressable>
        )}
      </ScrollView>

      {/* Add Class Modal */}
      <Modal
        visible={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Create Classroom"
        subtitle="Add a new class to manage attendance"
      >
        <View style={styles.modalContent}>
          <Input
            label="CLASS NAME"
            placeholder="e.g., Computer Science 101"
            value={newClassName}
            onChangeText={setNewClassName}
          />
          <Input
            label="ROOM NO. (OPTIONAL)"
            placeholder="e.g., Room 402, Lab B"
            value={newSubject}
            onChangeText={setNewSubject}
          />
          <Input
            label="ACADEMIC YEAR (OPTIONAL)"
            placeholder="e.g., 2024-25"
            value={newYear}
            onChangeText={setNewYear}
          />
          <View style={styles.modalActions}>
            <View style={styles.modalButton}>
              <Button
                title="Cancel"
                variant="ghost"
                onPress={() => setShowAddModal(false)}
                size="large"
              />
            </View>
            <View style={styles.modalButton}>
              <Button
                title="Create"
                onPress={handleAddClass}
                loading={creating}
                size="large"
                icon={<Text style={{ color: '#fff', fontSize: 20, fontWeight: '400' }}>+</Text>}
                iconPosition="right"
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Teacher Onboarding Modal */}
      <Modal
        visible={showNameModal}
        onClose={() => { }}
        showCloseButton={false}
        title="Welcome!"
        subtitle="Let's set up your profile"
      >
        <View style={styles.modalContent}>
          <View style={styles.imagePickerContainer}>
            <Pressable onPress={pickImage} style={styles.imagePicker}>
              {pickedImage ? (
                <Image source={{ uri: pickedImage }} style={styles.pickedImage} />
              ) : (
                <View style={styles.imagePlaceholder}>
                  <Text style={{ fontSize: 32 }}>📷</Text>
                  <Text style={styles.uploadText}>Upload Photo</Text>
                </View>
              )}
            </Pressable>
          </View>

          <Input
            label="YOUR NAME"
            placeholder="e.g., Sarah Anderson"
            value={inputName}
            onChangeText={setInputName}
          />

          <View style={[styles.modalActions, { marginTop: SPACING.xl }]}>
            <View style={styles.modalButton}>
              <Button
                title="Get Started"
                onPress={handleSaveProfile}
                loading={savingName}
                size="large"
              />
            </View>
          </View>
        </View>
      </Modal>

      <ConfirmDialog />
      <ToastContainer />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingTop: 60, // approximate status bar + spacing
    paddingHorizontal: 24, // px-6
    paddingBottom: 24,
    backgroundColor: '#0A0A0A',
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  welcomeLabel: {
    fontSize: 12,
    fontWeight: '400',
    color: 'rgba(255, 255, 255, 0.4)',
    marginTop: 4,
  },
  nameLabel: {
    fontSize: 20,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16, // gap-4
  },
  notifButton: {
    position: 'relative',
    padding: 4,
  },
  notifIcon: {
    fontSize: 24,
    color: '#9ca3af', // gray-400
  },
  notifDot: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#38bdf8', // accent
    shadowColor: '#38bdf8',
    shadowOpacity: 0.8,
    shadowRadius: 8,
  },
  profileImageContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    padding: 2,
    overflow: 'hidden',
  },
  profileImage: {
    width: '100%',
    height: '100%',
    borderRadius: 20,
  },
  scrollView: {
    flex: 1,
    backgroundColor: '#0A0A0A',
  },
  scrollContent: {
    paddingHorizontal: 24, // px-6
    paddingBottom: 120, // pb-32
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 20, // mb-5
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 24, // text-2xl
    fontWeight: '300', // font-light
    color: '#FFFFFF',
    letterSpacing: -1, // tracking-tight
  },
  sortButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  sortButtonText: {
    fontSize: 12, // text-xs
    color: '#6b7280', // gray-500
  },
  fab: {
    position: 'absolute',
    bottom: SPACING.xl,
    right: SPACING.xl,
    width: 56,
    height: 56,
    borderRadius: 28,
    overflow: 'hidden',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  fabGradient: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabIcon: {
    fontSize: 32,
    color: '#FFFFFF',
    marginTop: -2,
  },
  modalContent: {
    marginTop: SPACING.md,
  },
  modalActions: {
    flexDirection: 'row',
    gap: SPACING.md,
    marginTop: SPACING.lg,
  },
  modalButton: {
    flex: 1,
  },
  imagePickerContainer: {
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  imagePicker: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: COLORS.surfaceHighlight,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  pickedImage: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadText: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 4,
  },
});