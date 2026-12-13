import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import { requireNativeComponent, ViewProps, NativeSyntheticEvent, UIManager, findNodeHandle } from 'react-native';

const NativeCamera = requireNativeComponent<any>('FaceRecognitionCamera');

export interface FaceBounds {
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface NativeFaceCameraProps extends ViewProps {
    mode?: 'enroll' | 'recognize' | 'group';
    cameraFacing?: 'front' | 'back';
    flashMode?: 'on' | 'off' | 'auto';
    onFaceDetected?: (event: NativeSyntheticEvent<{ faceCount: number }>) => void;
    onFaceNotDetected?: (event: NativeSyntheticEvent<{}>) => void;
    onEmbeddingGenerated?: (event: NativeSyntheticEvent<{ embedding: number[] }>) => void;
    onGroupEmbeddingsGenerated?: (event: NativeSyntheticEvent<{ embeddings: number[][], bounds?: FaceBounds[], imageWidth?: number, imageHeight?: number }>) => void;
}

export interface NativeFaceCameraRef {
    startEnrollmentPattern: () => void;
    startAttendanceScanning: () => void;
    onFaceRecognized: () => void;
    stopTorch: () => void;
    scanCurrentFrame: () => void;
}

export const NativeFaceCamera = forwardRef<NativeFaceCameraRef, NativeFaceCameraProps>((props, ref) => {
    const nativeRef = useRef(null);

    useImperativeHandle(ref, () => ({
        startEnrollmentPattern: () => {
            const node = findNodeHandle(nativeRef.current);
            if (node) {
                UIManager.dispatchViewManagerCommand(
                    node,
                    (UIManager as any).FaceRecognitionCamera.Commands.startEnrollmentPattern,
                    []
                );
            }
        },
        startAttendanceScanning: () => {
            const node = findNodeHandle(nativeRef.current);
            if (node) {
                UIManager.dispatchViewManagerCommand(
                    node,
                    (UIManager as any).FaceRecognitionCamera.Commands.startAttendanceScanning,
                    []
                );
            }
        },
        onFaceRecognized: () => {
            const node = findNodeHandle(nativeRef.current);
            if (node) {
                UIManager.dispatchViewManagerCommand(
                    node,
                    (UIManager as any).FaceRecognitionCamera.Commands.onFaceRecognized,
                    []
                );
            }
        },
        stopTorch: () => {
            const node = findNodeHandle(nativeRef.current);
            if (node) {
                UIManager.dispatchViewManagerCommand(
                    node,
                    (UIManager as any).FaceRecognitionCamera.Commands.stopTorch,
                    []
                );
            }
        },
        scanCurrentFrame: () => {
            const node = findNodeHandle(nativeRef.current);
            if (node) {
                UIManager.dispatchViewManagerCommand(
                    node,
                    (UIManager as any).FaceRecognitionCamera.Commands.scanCurrentFrame,
                    []
                );
            }
        },
    }));

    return <NativeCamera ref={nativeRef} {...props} />;
});
