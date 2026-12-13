import * as SQLite from 'expo-sqlite';

// Use the new async API for expo-sqlite 16+
let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync('intelface.db').catch(err => {
      dbPromise = null; // Reset on failure
      throw err;
    });
  }
  return dbPromise;
}

export async function runMigrations() {
  const timeout = new Promise((_, reject) =>
    setTimeout(() => reject(new Error('Migration timeout')), 10000)
  );

  const migrationPromise = (async () => {
    const db = await getDb();

    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;
      
      CREATE TABLE IF NOT EXISTS classes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        subject TEXT,
        year TEXT,
        created_at TEXT
      );
      
      CREATE TABLE IF NOT EXISTS students (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        class_id INTEGER NOT NULL,
        name TEXT NOT NULL,
        roll TEXT,
        face_embeddings TEXT,
        image_paths TEXT,
        created_at TEXT,
        FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE
      );
      
      CREATE TABLE IF NOT EXISTS attendance (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        class_id INTEGER NOT NULL,
        student_id INTEGER NOT NULL,
        date TEXT NOT NULL,
        time TEXT NOT NULL,
        status TEXT NOT NULL,
        UNIQUE(class_id, student_id, date),
        FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
        FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
      );
      
      CREATE TABLE IF NOT EXISTS settings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pin TEXT
      );
      
      CREATE INDEX IF NOT EXISTS idx_students_class ON students(class_id);
      CREATE INDEX IF NOT EXISTS idx_attendance_class ON attendance(class_id);
      CREATE INDEX IF NOT EXISTS idx_attendance_student ON attendance(student_id);
      CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(date);
    `);
  })();

  return Promise.race([migrationPromise, timeout]);
}

export async function query<T = any>(sql: string, params: any[] = []): Promise<T[]> {
  try {
    const db = await getDb();
    const result = await db.getAllAsync(sql, params);
    return result as T[];
  } catch (error) {
    console.error('Database query error:', error);
    throw error;
  }
}

export async function execute(sql: string, params: any[] = []): Promise<void> {
  try {
    const db = await getDb();
    await db.runAsync(sql, params);
  } catch (error) {
    console.error('Database execute error:', error);
    throw error;
  }
}

// Legacy sync functions for compatibility (deprecated - use async versions)
export const db = {
  transaction: (callback: any) => {
    console.warn('Sync transaction is deprecated, use async methods');
  },
  readTransaction: (callback: any) => {
    console.warn('Sync readTransaction is deprecated, use async methods');
  },
};