import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  Image,
  FlatList,
  Platform,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import Animated, { FadeInUp, FadeIn } from 'react-native-reanimated';
import { useRoute, useNavigation, useFocusEffect } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../constants';
import Button from '../components/Button';
import Input from '../components/Input';
import Modal from '../components/Modal';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';
import ToastContainer from '../components/Toast';
import { useUIStore } from '../store/ui';
import {
  getStudents,
  createStudent,
  updateStudent,
  deleteStudent,
  Student,
  parseEmbeddings,
  parseImagePaths,
} from '../db/repo';
import NativeFaceRecognition, { NativeEmbedding } from '../services/NativeFaceRecognition';
import { Embedding } from '../services/faceRecognition';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// --- Types ---
type SortOption = 'recent' | 'name' | 'roll';

const USER_PROFILE_FILE = ((FileSystem as any).documentDirectory || '') + 'user_profile.json';
const USER_PHOTO_URI = ((FileSystem as any).documentDirectory || '') + 'profile_photo.jpg';

export default function StudentManagement() {
  const route = useRoute<any>();
  const nav = useNavigation<any>();
  const classId = route.params?.classId as number;
  const { showToast, showConfirm } = useUIStore();

  // Data State
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // UI State
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [sortOption, setSortOption] = useState<SortOption>('recent');

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [name, setName] = useState('');
  const [roll, setRoll] = useState('');
  const [selectedImages, setSelectedImages] = useState<string[]>([]);
  const [enrolledEmbeddings, setEnrolledEmbeddings] = useState<number[][]>([]);
  const [saving, setSaving] = useState(false);

  // Options Modal State
  const [showOptionsModal, setShowOptionsModal] = useState(false);
  const [activeStudent, setActiveStudent] = useState<Student | null>(null);

  // Profile State
  const [profilePic, setProfilePic] = useState<string | null>(null);
  const [teacherName, setTeacherName] = useState<string>('');

  const loadData = async () => {
    try {
      setLoading(true);
      const studentsData = await getStudents(classId);
      setStudents(studentsData);
    } catch (e) {
      console.error('Load error:', e);
      showToast('Failed to load students', 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadProfile = async () => {
    try {
      const fileInfo = await FileSystem.getInfoAsync(USER_PROFILE_FILE);
      if (fileInfo.exists) {
        const content = await FileSystem.readAsStringAsync(USER_PROFILE_FILE);
        const profile = JSON.parse(content);
        if (profile.name) {
          setTeacherName(profile.name);
          const photoInfo = await FileSystem.getInfoAsync(USER_PHOTO_URI);
          if (photoInfo.exists) {
            setProfilePic(USER_PHOTO_URI + '?' + new Date().getTime());
          } else {
            setProfilePic(null);
          }
        }
      }
    } catch (e) {
      console.error('Profile load error:', e);
    }
  };

  // Check for enrollment results when coming back
  useFocusEffect(
    useCallback(() => {
      const pending = (global as any).pendingEnrollmentEmbeddings as number[][] | undefined;
      if (pending && pending.length > 0) {
        // We have new enrollment data!
        console.log(`[StudentManagement] Received ${pending.length} embeddings from enrollment`);

        // If we were adding/editing a student, show the modal again
        if (!showModal) {
          setShowModal(true);
        }

        // Update UI to show enrolled status
        setSelectedImages(pending.map((_, i) => `enrolled_face_${i}`));

        // PERSISTENCE FIX: Save to local state and clear global immediately
        setEnrolledEmbeddings(pending);
        (global as any).pendingEnrollmentEmbeddings = undefined;
      }
    }, [showModal])
  );

  useFocusEffect(
    useCallback(() => {
      loadData();
      loadProfile();
    }, [classId])
  );

  // --- Actions ---

  const handleSelectAll = () => {
    if (selectedIds.size === students.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(students.map(s => s.id)));
    }
  };

  const toggleSelection = (id: number) => {
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setSelectedIds(newSet);
  };

  const openAddModal = () => {
    setEditingStudent(null);
    setName('');
    setRoll('');
    setSelectedImages([]);
    setShowModal(true);
  };

  const openEditModal = (student: Student) => {
    setEditingStudent(student);
    setName(student.name);
    setRoll(student.roll || '');
    setSelectedImages(parseImagePaths(student.image_paths));
    setShowModal(true);
  };

  const handleDelete = async (student: Student) => {
    showConfirm({
      title: 'Delete Student',
      message: `Remove "${student.name}"?`,
      variant: 'danger',
      confirmText: 'Delete',
      onConfirm: async () => {
        try {
          await deleteStudent(student.id);
          showToast('Student deleted', 'success');
          loadData();
        } catch { showToast('Delete failed', 'error'); }
      },
    });
  };

  const openOptionsModal = (student: Student) => {
    setActiveStudent(student);
    setShowOptionsModal(true);
  };

  // --- Image & Save Logic (Same as before) ---
  const pickImages = async () => {
    // ... existing implementation simplified for length ...
    let result = await ImagePicker.launchImageLibraryAsync({
      allowsMultipleSelection: true, selectionLimit: 5, mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8
    });
    if (!result.canceled) setSelectedImages(p => [...p, ...result.assets.map(a => a.uri)].slice(0, 5));
  };

  const takePhoto = async () => {
    let result = await ImagePicker.launchCameraAsync({ quality: 0.8, mediaTypes: ImagePicker.MediaTypeOptions.Images });
    if (!result.canceled) setSelectedImages(p => [...p, result.assets[0].uri].slice(0, 5));
  };

  const handleSave = async () => {
    if (!name.trim()) return showToast('Name required', 'warning');
    setSaving(true);
    try {
      let faceEmbeddings: Embedding[] = [];
      let savedPaths: string[] = [];

      // Check if we have video enrollment embeddings
      if (enrolledEmbeddings.length > 0) {
        // Use video enrollment embeddings from local state
        console.log(`[StudentManagement] Using ${enrolledEmbeddings.length} embeddings from local state`);
        faceEmbeddings = enrolledEmbeddings as Embedding[];
        // Clear local state after consumption
        setEnrolledEmbeddings([]);
      } else if (selectedImages.length > 0 && !selectedImages[0].startsWith('enrolled_face_')) {
        // Fallback: Extract embeddings from images (legacy flow)
        for (const uri of selectedImages) {
          if (uri.startsWith((FileSystem as any).documentDirectory!)) {
            savedPaths.push(uri);
          } else {
            const filename = `face_${Date.now()}_${Math.random().toString(36).substring(7)}.jpg`;
            const studentsDir = ((FileSystem as any).documentDirectory || '') + 'students/';
            const dirInfo = await FileSystem.getInfoAsync(studentsDir);
            if (!dirInfo.exists) {
              await FileSystem.makeDirectoryAsync(studentsDir, { intermediates: true });
            }
            const studentIdForDir = editingStudent ? editingStudent.id : 'temp';
            const studentDir = studentsDir + studentIdForDir + '/';
            const studentDirInfo = await FileSystem.getInfoAsync(studentDir);
            if (!studentDirInfo.exists) {
              await FileSystem.makeDirectoryAsync(studentDir, { intermediates: true });
            }
            const dest = `${studentDir}${filename}`;
            await FileSystem.copyAsync({ from: uri, to: dest });
            savedPaths.push(dest);
          }
        }

        // Generate embeddings from saved images
        for (const imagePath of savedPaths) {
          try {
            console.log(`[StudentManagement] Analyzing image: ${imagePath}`);
            const result = await NativeFaceRecognition.getFaceEmbedding(imagePath);
            if (result.found && result.embedding) {
              console.log(`[StudentManagement] Got embedding from image`);
              faceEmbeddings.push(result.embedding);
            }
          } catch (faceError) {
            console.warn('Face detection failed for image:', imagePath);
          }
        }
      }

      if (faceEmbeddings.length === 0) {
        showToast('No face data. Use "Scan Face" to enroll.', 'warning');
        setSaving(false);
        return;
      }

      const studentData = {
        name: name.trim(),
        roll: roll.trim(),
        image_paths: savedPaths,
        face_embeddings: faceEmbeddings
      };

      if (editingStudent) {
        // Merge new embeddings with existing ones
        const oldEmbeddings = parseEmbeddings(editingStudent.face_embeddings);
        const mergedEmbeddings = [...oldEmbeddings, ...faceEmbeddings];
        await updateStudent(editingStudent.id, { ...studentData, face_embeddings: mergedEmbeddings });
        showToast('Student updated' + (faceEmbeddings.length > 0 ? ` with ${faceEmbeddings.length} NEW face(s)` : ''), 'success');
      } else {
        await createStudent({ class_id: classId, ...studentData });
        showToast('Student added' + (faceEmbeddings.length > 0 ? ` with ${faceEmbeddings.length} face(s) enrolled` : ''), 'success');
      }
      setShowModal(false);
      loadData();
    } catch (e) {
      console.error('Save error:', e);
      showToast('Failed to save student', 'error');
    }
    finally { setSaving(false); }
  };


  // --- Render ---

  const filteredStudents = students.filter(s =>
    s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (s.roll && s.roll.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <View style={styles.container}>
      <View style={{ ...StyleSheet.absoluteFillObject, backgroundColor: '#0A0D14' }} />

      {/* Header */}
      <BlurView intensity={20} tint="dark" style={styles.header}>
        <View style={styles.headerTop}>
          <Pressable onPress={() => nav.goBack()} style={styles.backBtn}>
            <Text style={{ color: '#fff', fontSize: 24 }}>←</Text>
          </Pressable>

          <View style={{ flex: 1, marginLeft: 16 }}>
            <Text style={styles.headerTitle}>Student Management</Text>
          </View>

          <Pressable
            onPress={() => nav.navigate('Profile')}
            style={styles.profileBadge}
          >
            {profilePic ? (
              <Image source={{ uri: profilePic }} style={styles.profileImage} />
            ) : (
              <Text style={styles.profileInitial}>
                {teacherName ? teacherName.charAt(0).toUpperCase() : 'A'}
              </Text>
            )}
          </Pressable>
        </View>

        <View style={styles.searchBar}>
          <Text style={{ fontSize: 20, color: '#9ca3af', marginRight: 8 }}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Search ID or Name..."
            placeholderTextColor="#6b7280"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          <Text style={{ fontSize: 20, color: '#6b7280' }}>⚙</Text>
        </View>

        <View style={styles.controlsRow}>
          <Pressable style={styles.selectAllBtn} onPress={handleSelectAll}>
            <View style={[styles.checkbox, selectedIds.size === students.length && selectedIds.size > 0 && styles.checkboxChecked]} />
            <Text style={styles.controlText}>SELECT ALL</Text>
          </Pressable>
          <Pressable style={styles.sortBtn}>
            <Text style={styles.sortLabel}>SORT: RECENT</Text>
            <Text style={{ color: '#9ca3af', fontSize: 16 }}>⇅</Text>
          </Pressable>
        </View>
      </BlurView>

      {/* List */}
      <FlatList
        data={filteredStudents}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => {
          const imagePaths = parseImagePaths(item.image_paths);
          const imageUri = imagePaths.length > 0 ? imagePaths[0] : null;

          return (
            <Pressable
              style={styles.card}
              onPress={() => toggleSelection(item.id)}
            >
              {/* Avatar */}
              <View style={styles.avatarContainer}>
                {imageUri ? (
                  <Image source={{ uri: imageUri }} style={styles.avatar} />
                ) : (
                  <View style={[styles.avatar, { backgroundColor: '#1f2937', alignItems: 'center', justifyContent: 'center' }]}>
                    <Text style={{ fontSize: 18, color: '#fff' }}>{item.name.charAt(0)}</Text>
                  </View>
                )}
              </View>

              {/* Info */}
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.cardName} numberOfLines={1}>{item.name}</Text>
                <Text style={styles.cardId}>
                  ID: <Text style={styles.idValue}>{item.roll || 'N/A'}</Text>
                </Text>
              </View>

              {/* Action */}
              <Pressable style={styles.moreBtn} onPress={() => openOptionsModal(item)}>
                <Text style={{ fontSize: 18, color: '#6b7280' }}>⋮</Text>
              </Pressable>
            </Pressable>
          );
        }}
        ListEmptyComponent={<EmptyState icon="👥" title="No Students" />}
      />

      {/* FAB */}
      <View style={styles.fabContainer}>
        <Pressable style={styles.fab} onPress={openAddModal}>
          <Text style={{ fontSize: 24, color: '#fff' }}>+</Text>
          <Text style={styles.fabText}>Add Student</Text>
        </Pressable>
      </View>

      {/* Student Options Menu */}
      <Modal
        visible={showOptionsModal}
        onClose={() => setShowOptionsModal(false)}
        title="Student Options"
        subtitle={activeStudent?.name}
      >
        <View style={{ gap: 12, marginTop: 16 }}>
          <Pressable
            style={styles.optionBtn}
            onPress={() => {
              setShowOptionsModal(false);
              if (activeStudent) openEditModal(activeStudent);
            }}
          >
            <View style={[styles.optionIcon, { backgroundColor: 'rgba(59, 130, 246, 0.1)' }]}>
              <Text style={{ fontSize: 18 }}>✏️</Text>
            </View>
            <Text style={styles.optionText}>Edit Student</Text>
          </Pressable>

          <Pressable
            style={styles.optionBtn}
            onPress={() => {
              setShowOptionsModal(false);
              if (activeStudent) handleDelete(activeStudent);
            }}
          >
            <View style={[styles.optionIcon, { backgroundColor: 'rgba(239, 68, 68, 0.1)' }]}>
              <Text style={{ fontSize: 18 }}>🗑️</Text>
            </View>
            <Text style={[styles.optionText, { color: '#ef4444' }]}>Delete Student</Text>
          </Pressable>

          <Button
            title="Cancel"
            variant="ghost"
            onPress={() => setShowOptionsModal(false)}
          />
        </View>
      </Modal>

      {/* Modal Reused */}
      <Modal visible={showModal} onClose={() => setShowModal(false)} title={editingStudent ? 'Edit Student' : 'Add Student'} subtitle={editingStudent ? 'Update student details' : 'Register a new student to this class'}>
        <View style={{ gap: 20, marginTop: 16 }}>
          <Input label="STUDENT NAME" placeholder="e.g., John Doe" value={name} onChangeText={setName} />
          <Input label="ROLL NO" placeholder="e.g., CS001" value={roll} onChangeText={setRoll} />

          <View>
            <Text style={styles.label}>FACE DATA</Text>

            {/* Enrollment Status */}
            {selectedImages.length > 0 && selectedImages[0].startsWith('enrolled_face_') ? (
              <View style={styles.enrollmentStatus}>
                <Text style={{ fontSize: 32 }}>✓</Text>
                <View>
                  <Text style={styles.enrollmentStatusText}>{selectedImages.length} faces enrolled</Text>
                  <Text style={styles.enrollmentStatusHint}>Ready to save</Text>
                </View>
              </View>
            ) : (
              <Text style={styles.noEnrollmentText}>No face data yet</Text>
            )}

            {/* Single Scan Face Button */}
            <Pressable
              onPress={() => {
                setShowModal(false);
                nav.navigate('FaceEnrollment');
              }}
              style={styles.scanFaceBtn}
            >
              <LinearGradient
                colors={['#3B82F6', '#2563EB']}
                style={styles.scanFaceGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                <Text style={{ fontSize: 28 }}>👤</Text>
                <View>
                  <Text style={styles.scanFaceBtnText}>Scan Face</Text>
                  <Text style={styles.scanFaceHint}>Video enrollment for best accuracy</Text>
                </View>
              </LinearGradient>
            </Pressable>
          </View>

          <View style={{ flexDirection: 'row', gap: 12, marginTop: 10 }}>
            <View style={{ flex: 1 }}>
              <Button title="Cancel" variant="ghost" onPress={() => { setShowModal(false); setEnrolledEmbeddings([]); }} size="large" />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                title={editingStudent ? "Save" : "Add"}
                loading={saving}
                onPress={handleSave}
                size="large"
                icon={<Text style={{ color: '#fff', fontSize: 20, fontWeight: '400' }}>+</Text>}
                iconPosition="right"
              />
            </View>
          </View>
          {editingStudent && (
            <Button title="Delete Student" variant="danger" onPress={() => { setShowModal(false); handleDelete(editingStudent); }} size="large" />
          )}
        </View>
      </Modal>

      <ConfirmDialog />
      <ToastContainer />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0D14' },
  header: {
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingHorizontal: 24,
    paddingBottom: 20,
    backgroundColor: 'rgba(10, 13, 20, 0.9)',
    borderBottomWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    zIndex: 10,
  },
  headerTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.05)', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 28, color: '#fff', fontWeight: '300' },
  headerSubtitle: { fontSize: 24, color: '#9ca3af', fontWeight: '300', lineHeight: 28 }, // Large as per ref
  profileBadge: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },

  searchBar: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 16, height: 48,
    paddingHorizontal: 16,
    borderWidth: 1, borderColor: 'rgba(59, 130, 246, 0.3)',
    marginBottom: 16,
  },
  searchInput: { flex: 1, color: '#fff', fontSize: 14 },

  controlsRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  selectAllBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 },
  checkbox: { width: 16, height: 16, borderRadius: 4, borderWidth: 1, borderColor: '#6b7280' },
  checkboxChecked: { backgroundColor: '#3B82F6', borderColor: '#3B82F6' },
  controlText: { fontSize: 12, color: '#9ca3af', fontWeight: '500', letterSpacing: 1 },
  sortBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  sortLabel: { fontSize: 12, color: '#6b7280', letterSpacing: 1 },

  listContent: { padding: 20, paddingBottom: 100, gap: 16 },
  card: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.02)',
    padding: 16, borderRadius: 24,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)',
  },
  avatarContainer: { width: 56, height: 56, marginRight: 16 },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#1f2937' },
  cardName: { fontSize: 18, color: '#fff', fontWeight: '400', marginBottom: 4 },
  cardId: { fontSize: 12, color: '#64748B', fontFamily: Platform.select({ ios: 'Courier', android: 'monospace' }) },
  idValue: { color: '#9ca3af' },
  moreBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.03)', alignItems: 'center', justifyContent: 'center' },

  fabContainer: { position: 'absolute', bottom: 32, right: 24 },
  fab: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: 'rgba(10, 13, 20, 0.8)',
    paddingVertical: 14, paddingHorizontal: 24,
    borderRadius: 100,
    borderWidth: 1, borderColor: 'rgba(59, 130, 246, 0.4)',
  },
  fabText: { color: '#fff', fontSize: 14, fontWeight: '500' },
  label: {
    fontSize: 10,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.4)',
    marginBottom: 8,
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  photoContainer: {
    position: 'relative',
    width: 60,
    height: 60,
  },
  photo: {
    width: 60,
    height: 60,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  removePhotoBtn: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.danger,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#0A0D14',
  },
  addPhotoBtn: {
    width: 60,
    height: 60,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.02)',
  },
  photoActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: 'rgba(59, 130, 246, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.3)',
  },
  photoActionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#3B82F6',
  },
  photoHint: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.4)',
    textAlign: 'center',
    marginTop: 12,
  },
  scanFaceBtn: {
    marginTop: 16,
    borderRadius: 16,
    overflow: 'hidden',
  },
  scanFaceGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 20,
  },
  scanFaceBtnText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  scanFaceHint: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 12,
    marginTop: 2,
  },
  enrollmentStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    borderRadius: 12,
    padding: 16,
    marginTop: 12,
  },
  enrollmentStatusText: {
    color: '#10B981',
    fontSize: 16,
    fontWeight: '600',
  },
  enrollmentStatusHint: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 12,
    marginTop: 2,
  },
  noEnrollmentText: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 14,
    marginTop: 12,
    textAlign: 'center',
  },
  profileImage: {
    width: '100%',
    height: '100%',
    borderRadius: 20,
  },
  profileInitial: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0A0D14',
  },
  optionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    gap: 16,
  },
  optionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500',
  },
});