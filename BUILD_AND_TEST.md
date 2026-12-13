# INTELFACE Native Face Recognition - Build Instructions

## ✅ Implementation Complete

All native code, TypeScript wrappers, and documentation are ready. Follow these steps to build and test.

---

## Step 1: Verify Model Downloaded

Check that the MobileFaceNet model is present:

```powershell
Test-Path "c:\Users\ANISH\Desktop\IF\android\app\src\main\assets\mobilefacenet.tflite"
```

✅ **Model downloaded**: 291 KB (MobileFaceNet TFLite)

---

## Step 2: Build the Android APK

### Option A: Using Expo (Recommended)

```powershell
cd c:\Users\ANISH\Desktop\IF

# Start Metro bundler in one terminal
npx expo start

# In another terminal, build Android
npx expo run:android
```

### Option B: Using Gradle Directly

```powershell
cd c:\Users\ANISH\Desktop\IF\android

# Clean previous builds
.\gradlew clean

# Build debug APK
.\gradlew assembleDebug
```

The APK will be at:
```
android\app\build\outputs\apk\debug\app-debug.apk
```

---

## Step 3: Install on Physical Device

**IMPORTANT**: Must use a physical Android device. Emulator cameras cannot detect real faces.

```powershell
# Install via ADB
adb install android\app\build\outputs\apk\debug\app-debug.apk

# Or use Expo
npx expo run:android --device
```

---

## Step 4: Test Enrollment

1. **Create a test student** in Student Management
2. **Navigate to AttendanceCamera** with enrollment mode
3. **Capture 8 face samples** using the native module
4. **Verify** embedding saved to database (512-dimension array)

### Code Example (if integrating manually):

```typescript
import NativeFaceRecognition from './services/NativeFaceRecognition';

// In your enrollment function:
const enrollStudent = async (studentId: number, studentName: string) => {
  try {
    const progressSub = NativeFaceRecognition.onEnrollmentProgress((data) => {
      console.log(`Captured: ${data.captured}/${data.required}`);
    });

    const result = await NativeFaceRecognition.enrollStudent(studentId, studentName);
    
    if (result.success) {
      // Save 512-dim embedding to database
      await updateStudent(studentId, {
        face_embeddings: [result.embedding]
      });
      showToast('Enrollment complete!', 'success');
    }

    progressSub.remove();
  } catch (error) {
    console.error('Enrollment error:', error);
  }
};
```

---

## Step 5: Test Real-Time Recognition

1. **Enroll at least 2-3 students** first
2. **Open AttendanceCamera** in recognition mode
3. **Point camera at enrolled face**
4. **Verify recognition** (student name appears, attendance marked)

### Code Example:

```typescript
useEffect(() => {
  const startRecognition = async () => {
    const studentsWithEmbeddings = students
      .filter(s => parseEmbeddings(s.face_embeddings).length > 0)
      .map(s => ({
        studentId: s.id,
        studentName: s.name,
        embeddings: parseEmbeddings(s.face_embeddings)
      }));

    const recognitionSub = NativeFaceRecognition.onFaceRecognized((result) => {
      if (result.found) {
        console.log(`Recognized: ${result.studentName} (${result.confidence}%)`);
        handleMarkAttendance(result.studentId, result.studentName);
      }
    });

    await NativeFaceRecognition.startRecognition(studentsWithEmbeddings);

    return () => {
      NativeFaceRecognition.stopRecognition();
      recognitionSub.remove();
    };
  };

  const cleanup = startRecognition();
  return () => cleanup?.();
}, [students]);
```

---

## Step 6: Performance Testing

Test on a mid-range Android device (Snapdragon 660 or better):

**Expected Performance:**
- **Face Detection**: ~100-150ms per frame
- **Embedding Generation**: ~200-300ms
- **Matching**: ~50-100ms
- **Total**: **<500ms** from detection to recognition

**Factors affecting performance:**
- Device CPU/GPU capabilities
- Number of enrolled students (more = slower matching)
- Lighting conditions
- Face size in frame

---

## Troubleshooting

### Build Errors

**Error: Could not find mobilefacenet.tflite**
```powershell
# Re-download model
cd c:\Users\ANISH\Desktop\IF\android\app\src\main\assets
curl.exe -L -o mobilefacenet.tflite "https://github.com/ngtrphuong/facerecognition/raw/master/app/src/main/assets/mobilefacenet.tflite"
```

**Error: FaceRecognitionModule not found**
- Verify `FaceRecognitionPackage` registered in `MainApplication.kt`
- Clean and rebuild: `.\gradlew clean assembleDebug`

### Runtime Errors

**Error: No face detected during enrollment**
- Ensure adequate lighting
- Face should be front-facing
- Distance: 30-60cm from camera

**Error: Recognition not working**
- Verify students have embeddings in database
- Check threshold (default 0.50, lower for easier matching)
- Ensure faces are well-lit and front-facing

---

## Re-enrollment Required

⚠️ **IMPORTANT**: All students enrolled with the old JS-based system must re-enroll.

**Why?**
- Old embeddings: 28-dimensional (geometric landmarks)
- New embeddings: 512-dimensional (ML-based features)
- Incompatible formats

**Migration:**
1. Clear old embeddings: `UPDATE students SET face_embeddings = '[]'`
2. Re-enroll all students with new system
3. Test recognition with re-enrolled students

---

## Next Steps After Testing

1. **Adjust thresholds** if needed (in `constants/index.ts`)
2. **Optimize UI integration** in AttendanceCamera
3. **Add error handling** for edge cases
4. **Deploy to production** (generate signed release APK)

---

## Build Commands Quick Reference

```powershell
# Development build
npx expo run:android

# Release build
cd android
.\gradlew assembleRelease

# Clean build
cd android
.\gradlew clean
cd ..
npx expo run:android

# Check for errors
cd android
.\gradlew build --stacktrace
```

---

## Documentation

- **Usage Guide**: [NATIVE_FACE_RECOGNITION_GUIDE.md](file:///c:/Users/ANISH/Desktop/IF/NATIVE_FACE_RECOGNITION_GUIDE.md)
- **Walkthrough**: [walkthrough.md](file:///C:/Users/ANISH/.gemini/antigravity/brain/7bdb5fb1-3191-485c-a6d5-8d27f66e991c/walkthrough.md)
- **Implementation Plan**: [implementation_plan.md](file:///C:/Users/ANISH/.gemini/antigravity/brain/7bdb5fb1-3191-485c-a6d5-8d27f66e991c/implementation_plan.md)

---

## Summary of Changes

### Native Android (Kotlin)
- ✅ FaceRecognitionModule.kt
- ✅ FaceProcessor.kt
- ✅ MobileFaceNetHelper.kt
- ✅ FaceRecognitionPackage.kt

### React Native (TypeScript)
- ✅ NativeFaceRecognition.ts
- ✅ Updated constants/index.ts

### Configuration
- ✅ build.gradle (dependencies added)
- ✅ MainApplication.kt (module registered)

### Model
- ✅ mobilefacenet.tflite (291 KB downloaded)

**Total Files Created**: 7 Kotlin/TS files + 3 documentation files
**Total LOC**: ~1,500 lines of production code

---

🎉 **Implementation Complete** - Ready to build and test!
