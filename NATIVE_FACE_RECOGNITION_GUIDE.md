# Native Face Recognition Usage Guide

This guide shows how to integrate the native face recognition module into the INTELFACE app.

## Download MobileFaceNet Model

**IMPORTANT**: Download the MobileFaceNet TFLite model before building the app.

```powershell
# Navigate to assets directory
cd c:\Users\ANISH\Desktop\IF\android\app\src\main\assets

# Download model using curl
curl.exe -L -o mobilefacenet.tflite "https://github.com/ngtrphuong/facerecognition/raw/master/app/src/main/assets/mobilefacenet.tflite"
```

## Integration Example

### 1. Import the Native Module

```typescript
import NativeFaceRecognition from '../services/NativeFaceRecognition';
import { useEffect } from 'react';
```

### 2. Enrollment Flow

```typescript
const enrollStudent = async (studentId: number, studentName: string) => {
  try {
    // Listen to enrollment progress
    const progressSub = NativeFaceRecognition.onEnrollmentProgress((data) => {
      console.log(`Captured ${data.captured}/${data.required} samples`);
      // Update UI to show progress
    });

    // Start enrollment (will capture 8 samples automatically)
    const result = await NativeFaceRecognition.enrollStudent(studentId, studentName);
    
    if (result.success) {
      // Save the embedding to database
      await updateStudent(studentId, {
        face_embeddings: [result.embedding] // Store as array
      });
      
      showToast('Enrollment complete!', 'success');
    }
    
    progressSub.remove();
  } catch (error) {
    console.error('Enrollment failed:', error);
    showToast('Enrollment failed', 'error');
  }
};
```

### 3. Real-Time Recognition

```typescript
const startRecognition = async () => {
  try {
    // Prepare student data for native module
    const studentsWithEmbeddings = students
      .filter(s => parseEmbeddings(s.face_embeddings).length > 0)
      .map(s => ({
        studentId: s.id,
        studentName: s.name,
        embeddings: parseEmbeddings(s.face_embeddings)
      }));

    // Listen for recognition events
    const recognitionSub = NativeFaceRecognition.onFaceRecognized((result) => {
      if (result.found && result.studentId) {
        // Mark attendance automatically
        handleMarkAttendance(result.studentId, result.studentName || '', result.confidence || 0);
      }
    });

    // Start native recognition
    await NativeFaceRecognition.startRecognition(studentsWithEmbeddings);
    
    // Stop recognition when leaving screen
    return () => {
      NativeFaceRecognition.stopRecognition();
      recognitionSub.remove();
    };
  } catch (error) {
    console.error('Recognition failed:', error);
  }
};

// Usage in component
useEffect(() => {
  const cleanup = startRecognition();
  return () => cleanup?.();
}, [students]);
```

### 4. Single-Shot Recognition

```typescript
const recognizeFromPhoto = async (imageUri: string) => {
  try {
    const studentsWithEmbeddings = students
      .filter(s => parseEmbeddings(s.face_embeddings).length > 0)
      .map(s => ({
        studentId: s.id,
        studentName: s.name,
        embeddings: parseEmbeddings(s.face_embeddings)
      }));

    const result = await NativeFaceRecognition.recognizeFace(
      imageUri,
      studentsWithEmbeddings
    );

    if (result.found) {
      console.log(`Recognized: ${result.studentName} (${result.confidence}% confidence)`);
    } else {
      console.log('No match found');
    }
  } catch (error) {
    console.error('Recognition error:', error);
  }
};
```

## Important Notes

### Database Schema
The `face_embeddings` field in the database stores a **JSON array of embeddings**:
```typescript
// Old: 28-dimensional JS-based
["[0.1, 0.2, ..., 0.28]"]

// New: 512-dimensional MobileFaceNet
["[0.1, 0.2, ..., 0.512]"]
```

### Breaking Changes
- **Old embeddings are incompatible**: Students enrolled with the old JS-based system must re-enroll
- **Embedding dimension**: Changed from 28 to 512
- **Threshold**: Changed from 0.8 to 0.50 (adjusted for MobileFaceNet)

### Performance Tips
1. **Filter students**: Only send students with embeddings to the native module
2. **Limit recognition scope**: For large classes, consider batch processing
3. **Use front camera**: Better for face-to-face attendance
4. **Good lighting**: Ensure adequate lighting for best results

## Build and Run

```powershell
# Clean build
cd c:\Users\ANISH\Desktop\IF
npx expo run:android --no-bundler

# Or if using Gradle directly
cd android
.\gradlew clean
.\gradlew assembleDebug
```

## Testing Checklist

- [ ] Download MobileFaceNet model to assets
- [ ] Build app successfully (no compile errors)
- [ ] Test enrollment flow (capture 8 samples)
- [ ] Verify embeddings saved to database
- [ ] Test real-time recognition
- [ ] Verify attendance marked correctly
- [ ] Test with multiple students
- [ ] Test in different lighting conditions
