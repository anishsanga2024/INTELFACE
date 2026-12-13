import ExcelJS from 'exceljs';
import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Attendance, Student } from '../db/repo';
import { toISODateString, formatDate } from '../utils/date';

interface ExportRow {
  'Student Name': string;
  'Roll Number': string;
  'Attendance %': string;
  [date: string]: string;
}

interface ExportOptions {
  dateFrom?: string;
  dateTo?: string;
  includeTime?: boolean;
}

/**
 * Export attendance data to Excel with professional formatting
 */
export async function exportAttendance(
  className: string,
  students: Student[],
  attendance: Attendance[],
  options: ExportOptions = {}
): Promise<string> {
  const { dateFrom, dateTo, includeTime = true } = options;

  // Filter attendance by date range if specified
  let filteredAttendance = attendance;
  if (dateFrom) {
    filteredAttendance = filteredAttendance.filter((a) => a.date >= dateFrom);
  }
  if (dateTo) {
    filteredAttendance = filteredAttendance.filter((a) => a.date <= dateTo);
  }

  // Get unique dates sorted
  const dates = [...new Set(filteredAttendance.map((a) => a.date))].sort();

  // Group attendance by student
  const byStudent = new Map<number, Attendance[]>();
  for (const a of filteredAttendance) {
    const arr = byStudent.get(a.student_id) ?? [];
    arr.push(a);
    byStudent.set(a.student_id, arr);
  }

  // Build export rows
  const rows: ExportRow[] = students.map((s) => {
    const records = byStudent.get(s.id) ?? [];
    const presentCount = records.filter((r) => r.status === 'Present').length;
    const totalCount = dates.length;
    const percentage = totalCount > 0
      ? ((presentCount / totalCount) * 100).toFixed(1) + '%'
      : 'N/A';

    const row: ExportRow = {
      'Student Name': s.name,
      'Roll Number': s.roll || '-',
      'Attendance %': percentage,
    };

    // Add date columns
    for (const d of dates) {
      const rec = records.find((r) => r.date === d);
      if (rec) {
        row[d] = includeTime && rec.time
          ? `P (${rec.time.slice(0, 5)})`
          : 'P';
      } else {
        row[d] = 'A';
      }
    }

    return row;
  });

  // Create header order
  const header = ['Student Name', 'Roll Number', ...dates, 'Attendance %'];

  // Create worksheet
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Attendance');

  // Add header row
  ws.addRow(header);

  // Add data rows
  rows.forEach(row => {
    const rowData = header.map(col => row[col] || '');
    ws.addRow(rowData);
  });

  // Set column widths
  header.forEach((col, index) => {
    const width = col === 'Student Name' ? 25 : col === 'Roll Number' ? 12 : col === 'Attendance %' ? 12 : 15;
    ws.getColumn(index + 1).width = width;
  });

  // Add summary sheet
  const summaryWs = wb.addWorksheet('Summary');
  summaryWs.addRow(['Label', 'Value']);

  const summaryData = [
    { Label: 'Class Name', Value: className },
    { Label: 'Export Date', Value: formatDate(new Date(), 'long') },
    { Label: 'Total Students', Value: students.length.toString() },
    { Label: 'Days Recorded', Value: dates.length.toString() },
    { Label: 'Date Range', Value: dates.length > 0 ? `${dates[0]} to ${dates[dates.length - 1]}` : 'N/A' },
  ];

  summaryData.forEach(row => {
    summaryWs.addRow([row.Label, row.Value]);
  });
  summaryWs.getColumn(1).width = 15;
  summaryWs.getColumn(2).width = 40;

  // Generate filename
  const safeName = `${className.replace(/[^a-zA-Z0-9]/g, '_')}_attendance_${toISODateString()}.xlsx`;

  // Web: trigger download directly
  if (Platform.OS === 'web') {
    const buffer = await wb.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });

    if (typeof document !== 'undefined' && typeof URL !== 'undefined') {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = safeName;
      a.click();
      URL.revokeObjectURL(url);
    }
    return safeName;
  }

  // Native: write to file system and share
  const buffer = await wb.xlsx.writeBuffer();
  let base64: string;
  if (typeof Buffer !== 'undefined') {
    base64 = Buffer.from(buffer).toString('base64');
  } else {
    // React Native environment - convert Uint8Array to base64
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    base64 = typeof btoa !== 'undefined' ? btoa(binary) :
      ((globalThis as any).Buffer ? (globalThis as any).Buffer.from(buffer).toString('base64') : binary);
  }
  const dir = (FileSystem as any).cacheDirectory ?? (FileSystem as any).documentDirectory ?? '';
  const filePath = `${dir}${safeName}`;

  await FileSystem.writeAsStringAsync(filePath, base64, {
    encoding: 'base64',
  });

  // Share if available
  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(filePath, {
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      dialogTitle: 'Export Attendance',
      UTI: 'com.microsoft.excel.xlsx',
    });
  }

  return filePath;
}

/**
 * Export single student's attendance history
 */
export async function exportStudentAttendance(
  studentName: string,
  className: string,
  attendance: Attendance[]
): Promise<string> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Attendance');

  // Add headers
  ws.addRow(['Date', 'Time', 'Status']);

  // Add data rows
  attendance.forEach(a => {
    ws.addRow([
      formatDate(a.date, 'medium'),
      a.time?.slice(0, 5) || '-',
      a.status
    ]);
  });

  // Set column widths
  ws.getColumn(1).width = 20;
  ws.getColumn(2).width = 10;
  ws.getColumn(3).width = 10;

  const safeName = `${studentName.replace(/[^a-zA-Z0-9]/g, '_')}_${className}_attendance.xlsx`;

  if (Platform.OS === 'web') {
    const buffer = await wb.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });

    if (typeof document !== 'undefined' && typeof URL !== 'undefined') {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = safeName;
      a.click();
      URL.revokeObjectURL(url);
    }
    return safeName;
  }

  const buffer = await wb.xlsx.writeBuffer();
  let base64: string;
  if (typeof Buffer !== 'undefined') {
    base64 = Buffer.from(buffer).toString('base64');
  } else {
    // React Native environment - convert Uint8Array to base64
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    base64 = typeof btoa !== 'undefined' ? btoa(binary) :
      ((globalThis as any).Buffer ? (globalThis as any).Buffer.from(buffer).toString('base64') : binary);
  }
  const dir = (FileSystem as any).cacheDirectory ?? (FileSystem as any).documentDirectory ?? '';
  const filePath = `${dir}${safeName}`;

  await FileSystem.writeAsStringAsync(filePath, base64, {
    encoding: 'base64',
  });

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(filePath, {
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
  }

  return filePath;
}