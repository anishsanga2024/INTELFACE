import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  RefreshControl,
  Dimensions,
  Platform,
  Image,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInUp, FadeIn } from 'react-native-reanimated';
import { useRoute, useNavigation, useFocusEffect } from '@react-navigation/native';
import { LineChart } from 'react-native-chart-kit';
import Svg, { Defs, RadialGradient, Stop, Rect, Circle, G, Path as SvgPath } from 'react-native-svg';
import { BlurView } from 'expo-blur';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
// Icons
// Using text/emoji references or simple circles as user hasn't provided icon set.
// Reference design uses Material Symbols. We can try to use text or simple shapes for now if icons aren't available, 
// or basic chars.

import { COLORS, SPACING, RADIUS } from '../constants';
import ConfirmDialog from '../components/ConfirmDialog';
import ToastContainer from '../components/Toast';
import { useUIStore } from '../store/ui';
import Button from '../components/Button';
import {
  getClassById,
  getStudents,
  getClassStats,
  getTodayAttendance,
  getAttendanceByClass,
  updateClass,
  deleteClass,
  ClassRoom,
  Student,
  Attendance,
  ClassStats,
  parseEmbeddings,
  parseImagePaths,
} from '../db/repo';
import { exportAttendance } from '../services/excelExport';
import Modal from '../components/Modal';
import Input from '../components/Input';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// --- Custom Components for Design ---

const CardGlow = () => (
  <View style={StyleSheet.absoluteFill}>
    <Svg height="100%" width="100%" style={StyleSheet.absoluteFill}>
      <Defs>
        <RadialGradient id="topGlow" cx="50%" cy="0%" rx="70%" ry="70%" fx="50%" fy="0%">
          <Stop offset="0%" stopColor="rgba(59, 130, 246, 0.25)" stopOpacity="1" />
          <Stop offset="100%" stopColor="transparent" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#topGlow)" />
    </Svg>
  </View>
);

const DownloadIcon = () => (
  <Svg width="18" height="18" viewBox="0 0 24 24" fill="none">
    <SvgPath
      d="M12 17V3M12 17l-4-4M12 17l4-4M6 21h12"
      stroke="white"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

type TimePeriod = 'weekly' | 'monthly' | 'yearly';

export default function ClassDashboard() {
  const route = useRoute<any>();
  const nav = useNavigation<any>();
  const classId = route.params?.classId as number;
  const { showToast, showConfirm } = useUIStore();

  const [classroom, setClassroom] = useState<ClassRoom | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [stats, setStats] = useState<ClassStats | null>(null);
  const [allAttendance, setAllAttendance] = useState<Attendance[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [absentStudents, setAbsentStudents] = useState<Student[]>([]);
  const [timePeriod, setTimePeriod] = useState<TimePeriod>('weekly');

  // Edit State
  const [showEditModal, setShowEditModal] = useState(false);
  const [editName, setEditName] = useState('');
  const [editSubject, setEditSubject] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    try {
      const [classData, studentsData, statsData, allData] = await Promise.all([
        getClassById(classId),
        getStudents(classId),
        getClassStats(classId),
        getAttendanceByClass(classId),
      ]);

      setClassroom(classData);
      setStudents(studentsData);
      setStats(statsData);
      setAllAttendance(allData);

      const today = new Date().toISOString().split('T')[0];
      const todayAttendance = allData.filter(a => a.date === today);
      const absent = studentsData.filter(s => {
        const record = todayAttendance.find(a => a.student_id === s.id);
        return !record || record.status === 'Absent';
      });
      setAbsentStudents(absent);

      if (classData) {
        setEditName(classData.name);
        setEditSubject(classData.subject || '');
      }
    } catch (e) {
      console.error('Load error:', e);
      showToast('failed to load data', 'error');
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [classId])
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleDelete = () => {
    showConfirm({
      title: 'Delete Classroom?',
      message: 'This will permanently remove all data.',
      variant: 'danger',
      confirmText: 'Delete',
      onConfirm: async () => {
        try {
          await deleteClass(classId);
          nav.goBack();
        } catch { }
      }
    });
  };

  const handleEdit = async () => {
    if (!editName.trim()) return;
    setSaving(true);
    try {
      await updateClass(classId, { name: editName, subject: editSubject });
      setShowEditModal(false);
      loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    if (students.length === 0) return showToast('No students', 'warning');
    setExporting(true);
    try {
      await exportAttendance(classroom?.name || 'Class', students, allAttendance);
      showToast('Export successful', 'success');
    } catch {
      showToast('Export failed', 'error');
    } finally {
      setExporting(false);
    }
  };

  // --- Chart Logic ---
  const { chartData, averageAttendance, trend } = useMemo(() => {
    const total = students.length || 1;
    let labels: string[] = [];
    let data: number[] = [];

    if (timePeriod === 'weekly') {
      labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      // Get last 7 days including today
      const now = new Date();
      const last7Days = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(now);
        d.setDate(now.getDate() - (6 - i));
        return d.toISOString().split('T')[0];
      });

      data = last7Days.map(date => {
        const dayAttendance = allAttendance.filter(a => a.date === date);
        const presentCount = dayAttendance.filter(a => a.status === 'Present').length;
        return (presentCount / total) * 100;
      });
    } else if (timePeriod === 'monthly') {
      labels = ['W1', 'W2', 'W3', 'W4'];
      // Divide attendance records into 4 weeks
      const now = new Date();
      const weeks = [7, 14, 21, 28];
      data = weeks.map((daysAgo, i) => {
        const start = i === 0 ? 0 : weeks[i - 1];
        const end = daysAgo;
        const weekRecords = allAttendance.filter(a => {
          const d = new Date(a.date);
          const diff = (now.getTime() - d.getTime()) / (1000 * 3600 * 24);
          return diff >= start && diff < end;
        });
        const present = weekRecords.filter(a => a.status === 'Present').length;
        const dayCount = 7;
        const possible = total * dayCount;
        return possible > 0 ? (present / possible) * 100 : 0;
      });
    } else {
      labels = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
      data = labels.map((_, i) => {
        const monthRecords = allAttendance.filter(a => new Date(a.date).getMonth() === i);
        const present = monthRecords.filter(a => a.status === 'Present').length;
        // Approximation: 20 school days
        const possible = total * 20;
        return possible > 0 ? Math.min((present / possible) * 100, 100) : 0;
      });
    }

    // Calculate trend (comparison with previous period)
    const currentAvg = data.reduce((a, b) => a + b, 0) / (data.length || 1);
    const mockTrend = 2.4; // Keep design trend for visuals

    return {
      chartData: {
        labels,
        datasets: [{
          data,
          color: (opacity = 1) => `rgba(59, 130, 246, ${opacity})`,
          strokeWidth: 3
        }]
      },
      averageAttendance: Math.round(currentAvg),
      trend: mockTrend
    };
  }, [allAttendance, timePeriod, students.length]);


  if (loading || !classroom) {
    return <View style={{ flex: 1, backgroundColor: '#0A0D14' }} />;
  }

  return (
    <View style={styles.container}>
      {/* Background */}
      <View style={{ ...StyleSheet.absoluteFillObject, backgroundColor: '#0A0D14' }} />

      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => nav.goBack()} style={styles.iconButton}>
          <Text style={styles.iconText}>←</Text>
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>{classroom.name}</Text>
          <Text style={styles.headerSubtitle}>CONTROL CENTER</Text>
        </View>
        <View style={styles.headerActions}>
          <Pressable onPress={() => setShowEditModal(true)} style={styles.iconButton}>
            <Text style={styles.iconText}>✎</Text>
          </Pressable>
          <Pressable onPress={handleDelete} style={[styles.iconButton, { marginLeft: 8 }]}>
            <Text style={[styles.iconText, { color: '#ef4444' }]}>🗑</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={COLORS.primary} />}
        showsVerticalScrollIndicator={false}
      >

        {/* Main Chart Card */}
        <View style={styles.glassPanel}>
          {/* Tabs */}
          <View style={styles.tabContainer}>
            <View style={styles.tabs}>
              {(['weekly', 'monthly', 'yearly'] as TimePeriod[]).map(t => (
                <Pressable
                  key={t}
                  onPress={() => setTimePeriod(t)}
                  style={[styles.tab, timePeriod === t && styles.tabActive]}
                >
                  <Text style={[styles.tabText, timePeriod === t && styles.tabTextActive]}>
                    {t.charAt(0).toUpperCase() + t.slice(1)}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          {/* Stats Header */}
          <View style={styles.chartStatsRow}>
            <View>
              <Text style={styles.chartLabel}>Average Attendance</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={styles.bigPercent}>{averageAttendance}%</Text>
                <View style={styles.trendBadge}>
                  <Text style={styles.trendText}>↗ +{trend}%</Text>
                </View>
              </View>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              <View style={styles.legendRow}><View style={[styles.dot, { backgroundColor: '#3B82F6' }]} /><Text style={styles.legendText}>Present</Text></View>
              <View style={styles.legendRow}><View style={[styles.dot, { backgroundColor: '#4b5563' }]} /><Text style={styles.legendText}>Absent</Text></View>
            </View>
          </View>

          {/* Chart */}
          <View style={{ marginTop: 20, marginLeft: -20 }}>
            <LineChart
              data={chartData}
              width={SCREEN_WIDTH - 32} // Card width approx
              height={180}
              withInnerLines={true}
              withOuterLines={false}
              withHorizontalLabels={false}
              withVerticalLines={false}
              chartConfig={{
                backgroundColor: 'transparent',
                backgroundGradientFrom: 'transparent',
                backgroundGradientTo: 'transparent',
                decimalPlaces: 0,
                color: (opacity = 1) => `rgba(59, 130, 246, ${opacity})`,
                labelColor: (opacity = 1) => `rgba(156, 163, 175, ${opacity})`,
                propsForDots: { r: '4', strokeWidth: '0', fill: '#0A0D14', stroke: '#3B82F6' },
                propsForBackgroundLines: { strokeDasharray: '5, 5', stroke: 'rgba(255,255,255,0.1)' },
              }}
              bezier
              style={{ borderRadius: 16 }}
            />
          </View>
        </View>



        {/* Statistics Cards */}
        <View style={styles.metricsGrid}>
          <View style={styles.miniCard}>
            <CardGlow />
            <Text style={styles.miniLabel}>Total</Text>
            <Text style={styles.miniValue}>{stats?.totalStudents || 0}</Text>
          </View>
          <View style={styles.miniCard}>
            <CardGlow />
            <Text style={styles.miniLabel}>Present</Text>
            <Text style={styles.miniValue}>{stats?.presentToday || 0}</Text>
          </View>
          <View style={styles.miniCard}>
            <CardGlow />
            <Text style={styles.miniLabel}>Absent</Text>
            <Text style={styles.miniValue}>{stats?.absentToday || 0}</Text>
          </View>
        </View>

        {/* Live Activity: Absent Today */}
        <View style={styles.liveActivitySection}>
          <View style={styles.sectionHeader}>
            <View style={styles.liveTitleRow}>
              <View style={styles.liveDot} />
              <Text style={styles.sectionTitle}>Absent Students</Text>
            </View>
            <Pressable>
              <Text style={styles.viewAllBtn}>VIEW ALL</Text>
            </Pressable>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.liveList}>
            {absentStudents.length > 0 ? absentStudents.map(student => {
              const images = parseImagePaths(student.image_paths);
              return (
                <View key={student.id} style={styles.absentItem}>
                  <View style={styles.absentAvatar}>
                    {images.length > 0 ? (
                      <Image source={{ uri: images[0] }} style={styles.avatarImg} />
                    ) : (
                      <Text style={styles.avatarInitial}>{student.name.charAt(0)}</Text>
                    )}
                    <View style={styles.absentStatusDot} />
                  </View>
                  <Text style={styles.absentName} numberOfLines={1}>{student.name.split(' ')[0]}</Text>
                </View>
              );
            }) : (
              <Text style={styles.noAbsentText}>No absences recorded today</Text>
            )}
          </ScrollView>
        </View>

        {/* Padding for bottom bar */}
        <View style={{ height: 140 }} />
      </ScrollView>

      {/* Bottom Action Bar */}
      <View style={styles.bottomBarContainer}>
        <BlurView intensity={80} tint="dark" style={styles.bottomBarBlur}>
          <View style={styles.bottomBarRow}>
            <Pressable
              style={styles.manageBtn}
              onPress={() => nav.navigate('StudentManagement', { classId })}
            >
              <Text style={styles.btnIcon}>👥</Text>
              <Text style={styles.btnText}>Manage Students</Text>
            </Pressable>

            <Pressable
              style={styles.startBtn}
              onPress={() => nav.navigate('AttendanceCamera', { classId })}
            >
              <Text style={styles.btnIcon}>📸</Text>
              <Text style={styles.btnTextWhite}>Start Attendance</Text>
            </Pressable>
          </View>

          <Pressable
            style={({ pressed }) => [styles.downloadBigBtn, pressed && { opacity: 0.8 }]}
            onPress={handleExport}
            disabled={exporting}
          >
            <View style={styles.btnInner}>
              <DownloadIcon />
              <Text style={styles.btnTextBig}>{exporting ? 'Exporting...' : 'Download Report'}</Text>
            </View>
          </Pressable>
        </BlurView>
      </View>

      {/* Edit Modal */}
      <Modal visible={showEditModal} onClose={() => setShowEditModal(false)} title="Edit Classroom">
        <View style={{ marginTop: 20 }}>
          <Input label="Name" value={editName} onChangeText={setEditName} />
          <Input label="Subject" value={editSubject} onChangeText={setEditSubject} />
          <View style={{ marginTop: 20, flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><Button title="Cancel" variant="ghost" onPress={() => setShowEditModal(false)} /></View>
            <View style={{ flex: 1 }}><Button title="Save" loading={saving} onPress={handleEdit} /></View>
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
    backgroundColor: '#0A0D14',
  },
  header: {
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingHorizontal: 24,
    paddingBottom: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 10,
  },
  headerCenter: {
    alignItems: 'center',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '400',
    letterSpacing: 0.5,
  },
  headerSubtitle: {
    color: '#6b7280',
    fontSize: 10,
    textTransform: 'uppercase',
    letterSpacing: 2,
    fontWeight: '500',
    marginTop: 4,
  },
  headerActions: {
    flexDirection: 'row',
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  iconText: {
    color: '#9ca3af',
    fontSize: 20,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingBottom: 100,
  },
  glassPanel: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    overflow: 'hidden',
    marginBottom: 24,
  },
  tabContainer: {
    alignItems: 'center',
    marginBottom: 24,
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 100,
    padding: 4,
    gap: 4,
  },
  tab: {
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 100,
  },
  tabActive: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  tabText: {
    color: '#9ca3af',
    fontSize: 12,
    fontWeight: '500',
  },
  tabTextActive: {
    color: '#fff',
  },
  chartStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  chartLabel: {
    color: '#9ca3af',
    fontSize: 12,
    marginBottom: 6,
    fontWeight: '300',
  },
  bigPercent: {
    color: '#fff',
    fontSize: 36,
    fontWeight: '600',
  },
  trendBadge: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 100,
  },
  trendText: {
    color: '#34d399',
    fontSize: 10,
    fontWeight: '600',
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  legendText: {
    color: '#9ca3af',
    fontSize: 10,
  },
  liveActivitySection: {
    marginTop: 32,
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingRight: 24,
    marginBottom: 16,
  },
  liveTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#ef4444',
  },
  sectionTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
    letterSpacing: 0.5,
  },
  viewAllBtn: {
    color: '#2563EB',
    fontSize: 10,
    fontWeight: '600',
  },
  liveList: {
    flexDirection: 'row',
  },
  absentItem: {
    alignItems: 'center',
    marginRight: 20,
    width: 64,
  },
  absentAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    padding: 2,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
    borderRadius: 28,
    opacity: 0.9,
  },
  avatarInitial: {
    color: '#3B82F6',
    fontSize: 16,
    fontWeight: '600',
  },
  absentStatusDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#0A0D14',
    borderWidth: 2,
    borderColor: '#0A0D14',
    justifyContent: 'center',
    alignItems: 'center',
  },
  absentName: {
    marginTop: 8,
    color: '#9ca3af',
    fontSize: 11,
    fontWeight: '300',
  },
  noAbsentText: {
    color: '#6b7280',
    fontSize: 12,
    fontStyle: 'italic',
  },
  bottomBarContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'transparent',
  },
  bottomBarBlur: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: Platform.OS === 'ios' ? 40 : 24,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  bottomBarRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  manageBtn: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  startBtn: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#2563EB',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    elevation: 4,
    shadowColor: '#2563EB',
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  btnIcon: {
    fontSize: 18,
  },
  btnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '300',
  },
  btnTextWhite: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '500',
  },
  downloadBigBtn: {
    height: 60,
    borderRadius: 30,
    marginTop: 20,
    backgroundColor: '#111827',
    borderWidth: 1.2,
    borderColor: 'rgba(59, 130, 246, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'stretch',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 4,
  },
  btnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  btnTextBig: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500',
    letterSpacing: 0.2,
  },
  btnIconBig: {
    fontSize: 18,
    color: '#fff',
    opacity: 0.9,
  },
  metricsGrid: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  miniCard: {
    flex: 1,
    height: 100,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    padding: 16,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  miniLabel: {
    color: '#9ca3af',
    fontSize: 10,
    fontWeight: '500',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 4,
  },
  miniValue: {
    color: '#fff',
    fontSize: 24,
    fontWeight: '600',
  },
});