import { execute, query } from './db';
import { Embedding } from '../services/faceRecognition';

// Types
export type ClassRoom = {
  id: number;
  name: string;
  subject?: string;
  year?: string;
  created_at?: string;
};

export type Student = {
  id: number;
  class_id: number;
  name: string;
  roll?: string;
  face_embeddings?: string; // JSON stringified Embedding[]
  image_paths?: string; // JSON stringified string[]
  created_at?: string;
};

export type Attendance = {
  id: number;
  class_id: number;
  student_id: number;
  date: string;
  time: string;
  status: 'Present' | 'Absent';
};

// Parse helper functions
export function parseEmbeddings(json?: string): Embedding[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function parseImagePaths(json?: string): string[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// ============= CLASS OPERATIONS =============

export async function getClasses(): Promise<ClassRoom[]> {
  return query<ClassRoom>('SELECT * FROM classes ORDER BY created_at DESC');
}

export async function getClassById(id: number): Promise<ClassRoom | null> {
  const results = await query<ClassRoom>('SELECT * FROM classes WHERE id = ?', [id]);
  return results[0] || null;
}

export async function createClass(data: Omit<ClassRoom, 'id'>): Promise<void> {
  await execute('INSERT INTO classes (name, subject, year, created_at) VALUES (?, ?, ?, ?)', [
    data.name,
    data.subject ?? '',
    data.year ?? '',
    new Date().toISOString(),
  ]);
}

export async function updateClass(id: number, data: Partial<ClassRoom>): Promise<void> {
  const existing = await getClassById(id);
  if (!existing) return;

  await execute('UPDATE classes SET name = ?, subject = ?, year = ? WHERE id = ?', [
    data.name ?? existing.name,
    data.subject ?? existing.subject ?? '',
    data.year ?? existing.year ?? '',
    id,
  ]);
}

export async function deleteClass(id: number): Promise<void> {
  // Delete all related attendance and students first (cascade)
  await execute('DELETE FROM attendance WHERE class_id = ?', [id]);
  await execute('DELETE FROM students WHERE class_id = ?', [id]);
  await execute('DELETE FROM classes WHERE id = ?', [id]);
}

// ============= STUDENT OPERATIONS =============

export async function getStudents(classId: number): Promise<Student[]> {
  return query<Student>('SELECT * FROM students WHERE class_id = ? ORDER BY name ASC', [classId]);
}

export async function getStudentById(id: number): Promise<Student | null> {
  const results = await query<Student>('SELECT * FROM students WHERE id = ?', [id]);
  return results[0] || null;
}

export async function searchStudents(classId: number, searchQuery: string): Promise<Student[]> {
  const pattern = `%${searchQuery}%`;
  return query<Student>(
    'SELECT * FROM students WHERE class_id = ? AND (name LIKE ? OR roll LIKE ?) ORDER BY name ASC',
    [classId, pattern, pattern]
  );
}

export async function createStudent(
  data: Omit<Student, 'id' | 'face_embeddings' | 'image_paths'> & { face_embeddings?: Embedding[]; image_paths?: string[] }
): Promise<void> {
  await execute(
    'INSERT INTO students (class_id, name, roll, face_embeddings, image_paths, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [
      data.class_id,
      data.name,
      data.roll ?? '',
      JSON.stringify(data.face_embeddings ?? []),
      JSON.stringify(data.image_paths ?? []),
      new Date().toISOString(),
    ]
  );
}

export async function updateStudent(
  id: number,
  data: Partial<Omit<Student, 'id' | 'face_embeddings' | 'image_paths'>> & { face_embeddings?: Embedding[]; image_paths?: string[] }
): Promise<void> {
  const existing = await getStudentById(id);
  if (!existing) return;

  await execute('UPDATE students SET name = ?, roll = ?, face_embeddings = ?, image_paths = ? WHERE id = ?', [
    data.name ?? existing.name,
    data.roll ?? existing.roll ?? '',
    data.face_embeddings
      ? JSON.stringify(data.face_embeddings)
      : existing.face_embeddings ?? '[]',
    data.image_paths
      ? JSON.stringify(data.image_paths)
      : existing.image_paths ?? '[]',
    id,
  ]);
}

export async function deleteStudent(id: number): Promise<void> {
  await execute('DELETE FROM attendance WHERE student_id = ?', [id]);
  await execute('DELETE FROM students WHERE id = ?', [id]);
}

export async function getTotalStudentCount(): Promise<number> {
  const result = await query<{ count: number }>('SELECT COUNT(*) as count FROM students');
  return result[0]?.count ?? 0;
}

// ============= ATTENDANCE OPERATIONS =============

export async function markAttendance(
  classId: number,
  studentId: number,
  status: 'Present' | 'Absent',
  dateISO?: string
): Promise<boolean> {
  const now = new Date();
  const date = dateISO ?? now.toISOString().split('T')[0];
  const time = now.toTimeString().slice(0, 8);

  try {
    const existing = await query<Attendance>(
      'SELECT * FROM attendance WHERE class_id = ? AND student_id = ? AND date = ? LIMIT 1',
      [classId, studentId, date]
    );
    if (existing[0]) return false;

    await execute(
      'INSERT OR IGNORE INTO attendance (class_id, student_id, date, time, status) VALUES (?, ?, ?, ?, ?)',
      [classId, studentId, date, time, status]
    );
    return true;
  } catch {
    return false;
  }
}

export async function updateAttendance(
  id: number,
  status: 'Present' | 'Absent'
): Promise<void> {
  const now = new Date();
  const time = now.toTimeString().slice(0, 8);
  await execute('UPDATE attendance SET status = ?, time = ? WHERE id = ?', [status, time, id]);
}

export async function getAttendanceByClass(classId: number): Promise<Attendance[]> {
  return query<Attendance>(
    'SELECT * FROM attendance WHERE class_id = ? ORDER BY date DESC, time DESC',
    [classId]
  );
}

export async function getAttendanceByStudent(studentId: number): Promise<Attendance[]> {
  return query<Attendance>(
    'SELECT * FROM attendance WHERE student_id = ? ORDER BY date DESC, time DESC',
    [studentId]
  );
}

export async function getAttendanceByDate(classId: number, date: string): Promise<Attendance[]> {
  return query<Attendance>(
    'SELECT * FROM attendance WHERE class_id = ? AND date = ?',
    [classId, date]
  );
}

export async function getTodayAttendance(classId: number): Promise<Attendance[]> {
  const today = new Date().toISOString().split('T')[0];
  return getAttendanceByDate(classId, today);
}

export async function getStudentAttendanceForDate(
  studentId: number,
  date: string
): Promise<Attendance | null> {
  const results = await query<Attendance>(
    'SELECT * FROM attendance WHERE student_id = ? AND date = ?',
    [studentId, date]
  );
  return results[0] || null;
}

export async function isStudentMarkedToday(studentId: number): Promise<boolean> {
  const today = new Date().toISOString().split('T')[0];
  const result = await getStudentAttendanceForDate(studentId, today);
  return result !== null;
}

export async function isStudentMarkedForDate(
  classId: number,
  studentId: number,
  dateISO: string
): Promise<boolean> {
  const rows = await query<Attendance>(
    'SELECT id FROM attendance WHERE class_id = ? AND student_id = ? AND date = ? LIMIT 1',
    [classId, studentId, dateISO]
  );
  return !!rows[0];
}

// ============= STATISTICS =============

export interface ClassStats {
  totalStudents: number;
  presentToday: number;
  absentToday: number;
  totalAttendanceRecords: number;
  averageAttendancePercent: number;
}

export async function getClassStats(classId: number): Promise<ClassStats> {
  const students = await getStudents(classId);
  const totalStudents = students.length;

  const today = new Date().toISOString().split('T')[0];
  const todayAttendance = await getAttendanceByDate(classId, today);

  const presentToday = todayAttendance.filter(a => a.status === 'Present').length;
  const absentToday = todayAttendance.filter(a => a.status === 'Absent').length;

  const allAttendance = await getAttendanceByClass(classId);
  const totalAttendanceRecords = allAttendance.length;

  // Calculate average attendance percentage
  let averageAttendancePercent = 0;
  if (totalStudents > 0 && totalAttendanceRecords > 0) {
    const dates = [...new Set(allAttendance.map(a => a.date))];
    const totalPossible = totalStudents * dates.length;
    const totalPresent = allAttendance.filter(a => a.status === 'Present').length;
    averageAttendancePercent = totalPossible > 0 ? (totalPresent / totalPossible) * 100 : 0;
  }

  return {
    totalStudents,
    presentToday,
    absentToday,
    totalAttendanceRecords,
    averageAttendancePercent,
  };
}

export interface StudentStats {
  totalDays: number;
  presentDays: number;
  absentDays: number;
  attendancePercent: number;
}

export async function getStudentStats(studentId: number): Promise<StudentStats> {
  const attendance = await getAttendanceByStudent(studentId);

  const presentDays = attendance.filter(a => a.status === 'Present').length;
  const absentDays = attendance.filter(a => a.status === 'Absent').length;
  const totalDays = presentDays + absentDays;

  const attendancePercent = totalDays > 0 ? (presentDays / totalDays) * 100 : 0;

  return {
    totalDays,
    presentDays,
    absentDays,
    attendancePercent,
  };
}

export async function getOverallStats(): Promise<{
  totalClasses: number;
  totalStudents: number;
  todayPresent: number;
  todayAbsent: number;
}> {
  const classes = await getClasses();
  const totalClasses = classes.length;

  const studentsResult = await query<{ count: number }>('SELECT COUNT(*) as count FROM students');
  const totalStudents = studentsResult[0]?.count ?? 0;

  const today = new Date().toISOString().split('T')[0];
  const todayAttendance = await query<Attendance>(
    'SELECT * FROM attendance WHERE date = ?',
    [today]
  );

  const todayPresent = todayAttendance.filter(a => a.status === 'Present').length;
  const todayAbsent = todayAttendance.filter(a => a.status === 'Absent').length;

  return {
    totalClasses,
    totalStudents,
    todayPresent,
    todayAbsent,
  };
}

// ============= SETTINGS =============

export async function getSettingsPin(): Promise<string | null> {
  const rows = await query<{ pin: string }>('SELECT pin FROM settings WHERE id = 1');
  return rows[0]?.pin ?? null;
}

export async function setSettingsPin(pin: string): Promise<void> {
  await execute('INSERT OR REPLACE INTO settings (id, pin) VALUES (1, ?)', [pin]);
}

export async function resetPin(): Promise<void> {
  await execute('DELETE FROM settings WHERE id = 1');
}

// ============= DATA MANAGEMENT =============

export async function clearAppCache(): Promise<void> {
  await execute('DELETE FROM attendance');
  await execute('DELETE FROM students');
  await execute('DELETE FROM classes');
  await execute('VACUUM');
}

export async function fullAppWipe(): Promise<void> {
  await execute('DELETE FROM attendance');
  await execute('DELETE FROM students');
  await execute('DELETE FROM classes');
  await execute('DELETE FROM settings');
  await execute('VACUUM');
}