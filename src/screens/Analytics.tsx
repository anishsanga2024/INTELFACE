import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Pressable,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeIn, FadeInUp } from 'react-native-reanimated';
import { useRoute, useFocusEffect } from '@react-navigation/native';
import { LineChart, BarChart, PieChart } from 'react-native-chart-kit';
import { COLORS, SPACING, RADIUS, SHADOWS, CHART_CONFIG, GRADIENTS } from '../constants';
import Header from '../components/Header';
import Card from '../components/Card';
import Button from '../components/Button';
import StatCard from '../components/StatCard';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import ToastContainer from '../components/Toast';
import { useUIStore } from '../store/ui';
import {
  getStudents,
  getAttendanceByClass,
  getClassStats,
  Student,
  Attendance,
  ClassStats,
  getStudentStats,
} from '../db/repo';
import { exportAttendance } from '../services/excelExport';

const screenWidth = Dimensions.get('window').width - SPACING.lg * 2;

type DateRange = 'week' | 'month' | 'quarter' | 'half' | 'year' | 'all';

export default function Analytics() {
  const route = useRoute<any>();
  const classId = route.params?.classId as number;
  const exportMode = route.params?.exportMode as boolean;
  const { showToast } = useUIStore();

  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [stats, setStats] = useState<ClassStats | null>(null);
  const [studentAttendance, setStudentAttendance] = useState<Map<number, number>>(new Map());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [dateRange, setDateRange] = useState<DateRange>('month');

  const loadData = async () => {
    try {
      const [studentsData, attendanceData, statsData] = await Promise.all([
        getStudents(classId),
        getAttendanceByClass(classId),
        getClassStats(classId),
      ]);

      setStudents(studentsData);
      setAttendance(attendanceData);
      setStats(statsData);

      // Load individual student attendance percentages
      const studentStats = new Map();
      for (const student of studentsData) {
        const stats = await getStudentStats(student.id);
        studentStats.set(student.id, stats.attendancePercent);
      }
      setStudentAttendance(studentStats);
    } catch (e) {
      console.error('Load error:', e);
      showToast('Failed to load analytics', 'error');
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      const timeoutId = setTimeout(() => {
        loadData().catch(e => {
          console.error('Focus effect load error:', e);
        });
      }, 100);

      return () => clearTimeout(timeoutId);
    }, [classId])
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleExport = async () => {
    if (students.length === 0) {
      showToast('No students to export', 'warning');
      return;
    }

    setExporting(true);
    try {
      const filePath = await exportAttendance(`Class_${classId}`, students, attendance);
      showToast('Excel exported successfully!', 'success');
    } catch (e) {
      console.error('Export error:', e);
      showToast('Export failed', 'error');
    } finally {
      setExporting(false);
    }
  };

  // Filter attendance by date range
  const filteredAttendance = useMemo(() => {
    const now = new Date();
    let cutoffDate = new Date();

    switch (dateRange) {
      case 'week':
        cutoffDate.setDate(now.getDate() - 7);
        break;
      case 'month':
        cutoffDate.setMonth(now.getMonth() - 1);
        break;
      case 'quarter':
        cutoffDate.setMonth(now.getMonth() - 3);
        break;
      case 'half':
        cutoffDate.setMonth(now.getMonth() - 6);
        break;
      case 'year':
        cutoffDate.setFullYear(now.getFullYear() - 1);
        break;
      case 'all':
      default:
        cutoffDate = new Date(0);
    }

    const cutoffStr = cutoffDate.toISOString().split('T')[0];
    return attendance.filter((a) => a.date >= cutoffStr);
  }, [attendance, dateRange]);

  // Compute chart data
  const trendData = useMemo(() => {
    const dates = [...new Set(filteredAttendance.map((a) => a.date))].sort().slice(-7);
    const presentCounts = dates.map(
      (d) => filteredAttendance.filter((a) => a.date === d && a.status === 'Present').length
    );

    return {
      labels: dates.map((d) => {
        const date = new Date(d);
        return `${date.getMonth() + 1}/${date.getDate()}`;
      }),
      datasets: [{ data: presentCounts.length > 0 ? presentCounts : [0] }],
    };
  }, [filteredAttendance]);

  const presentVsAbsent = useMemo(() => {
    const present = filteredAttendance.filter((a) => a.status === 'Present').length;
    const absent = filteredAttendance.filter((a) => a.status === 'Absent').length;
    return { present, absent };
  }, [filteredAttendance]);

  const pieData = [
    {
      name: 'Present',
      population: presentVsAbsent.present || 0,
      color: COLORS.success,
      legendFontColor: COLORS.textSecondary,
    },
    {
      name: 'Absent',
      population: presentVsAbsent.absent || 0,
      color: COLORS.danger,
      legendFontColor: COLORS.textSecondary,
    },
  ];

  // Insights
  const insights = useMemo(() => {
    const result: string[] = [];

    if (filteredAttendance.length === 0) {
      return ['No attendance data yet'];
    }

    // Best day analysis
    const dayCount: Record<number, number> = {};
    filteredAttendance
      .filter((a) => a.status === 'Present')
      .forEach((a) => {
        const day = new Date(a.date).getDay();
        dayCount[day] = (dayCount[day] || 0) + 1;
      });

    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const bestDay = Object.entries(dayCount).sort(([, a], [, b]) => b - a)[0];
    if (bestDay) {
      result.push(`📅 Best attendance: ${dayNames[parseInt(bestDay[0])]}`);
    }

    // Attendance rate
    const rate = stats?.averageAttendancePercent ?? 0;
    if (rate >= 80) {
      result.push('🌟 Excellent overall attendance!');
    } else if (rate >= 60) {
      result.push('📊 Good attendance, room for improvement');
    } else if (rate > 0) {
      result.push('⚠️ Attendance needs attention');
    }

    // Student with best attendance
    const sortedStudents = [...studentAttendance.entries()].sort(([, a], [, b]) => b - a);
    if (sortedStudents.length > 0) {
      const bestStudent = students.find((s) => s.id === sortedStudents[0][0]);
      if (bestStudent) {
        result.push(`🏆 Top attender: ${bestStudent.name}`);
      }
    }

    return result;
  }, [filteredAttendance, stats, studentAttendance, students]);

  // Student leaderboard
  const studentLeaderboard = useMemo(() => {
    return students
      .map((s) => ({
        ...s,
        percent: studentAttendance.get(s.id) ?? 0,
      }))
      .sort((a, b) => b.percent - a.percent)
      .slice(0, 5);
  }, [students, studentAttendance]);

  if (loading) {
    return (
      <View style={styles.container}>
        <LinearGradient
          colors={[COLORS.bgDark, COLORS.bg]}
          style={StyleSheet.absoluteFill}
        />
        <Header title="Analytics" showBack />
        <View style={styles.loadingContainer}>
          <LoadingSpinner size="large" />
        </View>
      </View>
    );
  }

  if (students.length === 0) {
    return (
      <View style={styles.container}>
        <LinearGradient
          colors={[COLORS.bgDark, COLORS.bg]}
          style={StyleSheet.absoluteFill}
        />
        <Header title="Analytics" showBack />
        <View style={styles.emptyContainer}>
          <EmptyState
            icon="📊"
            title="No data yet"
            message="Add students and take attendance to see analytics"
          />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={[COLORS.bgDark, COLORS.bg]}
        style={StyleSheet.absoluteFill}
      />

      <Header
        title="Analytics & Export"
        subtitle={`${students.length} students • ${attendance.length} records`}
        showBack
      />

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
        {/* Date Range Selector */}
        <Animated.View entering={FadeIn.duration(300)}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.dateRangeScroll}
          >
            {[
              { key: 'week', label: 'Week' },
              { key: 'month', label: 'Month' },
              { key: 'quarter', label: 'Quarter' },
              { key: 'half', label: '6 Months' },
              { key: 'year', label: 'Year' },
              { key: 'all', label: 'All Time' },
            ].map((item) => (
              <Pressable
                key={item.key}
                style={[
                  styles.dateRangeBtn,
                  dateRange === item.key && styles.dateRangeBtnActive,
                ]}
                onPress={() => setDateRange(item.key as DateRange)}
              >
                <Text
                  style={[
                    styles.dateRangeText,
                    dateRange === item.key && styles.dateRangeTextActive,
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </Animated.View>

        {/* Stats Row */}
        <View style={styles.statsRow}>
          <View style={styles.statHalf}>
            <StatCard
              icon="✅"
              label="Present"
              value={presentVsAbsent.present}
              accentColor={COLORS.success}
              delay={100}
            />
          </View>
          <View style={styles.statHalf}>
            <StatCard
              icon="❌"
              label="Absent"
              value={presentVsAbsent.absent}
              accentColor={COLORS.danger}
              delay={200}
            />
          </View>
        </View>

        {/* Trend Chart */}
        <Animated.View entering={FadeInUp.delay(200)}>
          <Card>
            <Text style={styles.chartTitle}>Attendance Trend</Text>
            <Text style={styles.chartSubtitle}>Last 7 recorded days</Text>
            {trendData.datasets[0].data.some((d) => d > 0) ? (
              <LineChart
                data={trendData}
                width={screenWidth - SPACING.lg * 2}
                height={200}
                chartConfig={{
                  ...CHART_CONFIG,
                  backgroundColor: 'transparent',
                  backgroundGradientFrom: 'transparent',
                  backgroundGradientTo: 'transparent',
                }}
                bezier
                style={styles.chart}
                withInnerLines={false}
                withOuterLines={false}
              />
            ) : (
              <View style={styles.noDataChart}>
                <Text style={styles.noDataText}>No data for selected range</Text>
              </View>
            )}
          </Card>
        </Animated.View>

        {/* Pie Chart */}
        <Animated.View entering={FadeInUp.delay(300)}>
          <Card>
            <Text style={styles.chartTitle}>Present vs Absent</Text>
            <Text style={styles.chartSubtitle}>
              {((presentVsAbsent.present / (presentVsAbsent.present + presentVsAbsent.absent || 1)) * 100).toFixed(0)}% attendance rate
            </Text>
            {presentVsAbsent.present + presentVsAbsent.absent > 0 ? (
              <PieChart
                data={pieData}
                width={screenWidth - SPACING.lg * 2}
                height={180}
                chartConfig={CHART_CONFIG}
                accessor="population"
                backgroundColor="transparent"
                paddingLeft="15"
                absolute
              />
            ) : (
              <View style={styles.noDataChart}>
                <Text style={styles.noDataText}>No attendance records</Text>
              </View>
            )}
          </Card>
        </Animated.View>

        {/* Insights */}
        <Animated.View entering={FadeInUp.delay(400)}>
          <Card variant="glow">
            <Text style={styles.insightsTitle}>💡 Insights</Text>
            {insights.map((insight, index) => (
              <Text key={index} style={styles.insightText}>
                {insight}
              </Text>
            ))}
          </Card>
        </Animated.View>

        {/* Student Leaderboard */}
        {studentLeaderboard.length > 0 && (
          <Animated.View entering={FadeInUp.delay(500)}>
            <Text style={styles.sectionTitle}>Top Attendance</Text>
            <Card padding="small">
              {studentLeaderboard.map((student, index) => (
                <View
                  key={student.id}
                  style={[
                    styles.leaderRow,
                    index < studentLeaderboard.length - 1 && styles.leaderRowBorder,
                  ]}
                >
                  <View style={styles.leaderRank}>
                    <Text style={styles.rankText}>
                      {index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `${index + 1}`}
                    </Text>
                  </View>
                  <Text style={styles.leaderName}>{student.name}</Text>
                  <View
                    style={[
                      styles.leaderPercent,
                      {
                        backgroundColor:
                          student.percent >= 75 ? COLORS.successLight : COLORS.warningLight,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.percentText,
                        {
                          color: student.percent >= 75 ? COLORS.success : COLORS.warning,
                        },
                      ]}
                    >
                      {student.percent.toFixed(0)}%
                    </Text>
                  </View>
                </View>
              ))}
            </Card>
          </Animated.View>
        )}

        {/* Export Button */}
        <Animated.View entering={FadeInUp.delay(600)} style={styles.exportSection}>
          <Card>
            <View style={styles.exportContent}>
              <View style={styles.exportInfo}>
                <Text style={styles.exportTitle}>📋 Export Report</Text>
                <Text style={styles.exportDesc}>
                  Download attendance as Excel spreadsheet
                </Text>
              </View>
              <Button
                title="Export"
                size="small"
                onPress={handleExport}
                loading={exporting}
              />
            </View>
          </Card>
        </Animated.View>
      </ScrollView>

      <ToastContainer />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING['4xl'],
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  dateRangeScroll: {
    gap: SPACING.sm,
    paddingVertical: SPACING.sm,
    marginBottom: SPACING.md,
  },
  dateRangeBtn: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  dateRangeBtnActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  dateRangeText: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  dateRangeTextActive: {
    color: '#FFFFFF',
  },
  statsRow: {
    flexDirection: 'row',
    gap: SPACING.md,
    marginBottom: SPACING.md,
  },
  statHalf: {
    flex: 1,
  },
  chartTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  chartSubtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
    marginBottom: SPACING.md,
  },
  chart: {
    marginLeft: -SPACING.md,
    borderRadius: RADIUS.md,
  },
  noDataChart: {
    height: 150,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noDataText: {
    color: COLORS.textMuted,
    fontSize: 14,
  },
  insightsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
  },
  insightText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
    lineHeight: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginTop: SPACING.lg,
    marginBottom: SPACING.md,
  },
  leaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
  },
  leaderRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  leaderRank: {
    width: 32,
    alignItems: 'center',
  },
  rankText: {
    fontSize: 16,
  },
  leaderName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.textPrimary,
    marginLeft: SPACING.sm,
  },
  leaderPercent: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  percentText: {
    fontSize: 12,
    fontWeight: '700',
  },
  exportSection: {
    marginTop: SPACING.lg,
  },
  exportContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  exportInfo: {
    flex: 1,
    marginRight: SPACING.md,
  },
  exportTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  exportDesc: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
});