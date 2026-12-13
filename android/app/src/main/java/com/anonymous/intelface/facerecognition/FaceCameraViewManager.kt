package com.anonymous.intelface.facerecognition

import com.facebook.react.bridge.ReadableArray
import com.facebook.react.common.MapBuilder
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp

class FaceCameraViewManager : SimpleViewManager<FaceCameraView>() {

    override fun getName(): String {
        return REACT_CLASS
    }

    override fun createViewInstance(reactContext: ThemedReactContext): FaceCameraView {
        return FaceCameraView(reactContext)
    }

    @ReactProp(name = "mode")
    fun setMode(view: FaceCameraView, mode: String?) {
        if (mode != null) {
            view.setMode(mode)
        }
    }

    @ReactProp(name = "flashMode")
    fun setFlashMode(view: FaceCameraView, flashMode: String?) {
        if (flashMode != null) {
            view.setFlashMode(flashMode)
        }
    }

    @ReactProp(name = "cameraFacing")
    fun setCameraFacing(view: FaceCameraView, facing: String?) {
        if (facing != null) {
            view.setCameraFacing(facing)
        }
    }

    override fun getExportedCustomDirectEventTypeConstants(): MutableMap<String, Any>? {
        val export = MapBuilder.builder<String, Any>()
            .put("onFaceDetected", MapBuilder.of("registrationName", "onFaceDetected"))
            .put("onFaceNotDetected", MapBuilder.of("registrationName", "onFaceNotDetected"))
            .put("onEmbeddingGenerated", MapBuilder.of("registrationName", "onEmbeddingGenerated"))
            .put("onGroupEmbeddingsGenerated", MapBuilder.of("registrationName", "onGroupEmbeddingsGenerated"))
            .build()
        return export as MutableMap<String, Any>?
    }

    override fun getCommandsMap(): Map<String, Int> {
        return MapBuilder.of(
            "startEnrollmentPattern", COMMAND_START_ENROLLMENT,
            "startAttendanceScanning", COMMAND_START_ATTENDANCE,
            "onFaceRecognized", COMMAND_ON_FACE_RECOGNIZED,
            "stopTorch", COMMAND_STOP_TORCH,
            "scanCurrentFrame", COMMAND_SCAN_CURRENT_FRAME
        )
    }

    override fun receiveCommand(view: FaceCameraView, commandId: Int, args: ReadableArray?) {
        when (commandId) {
            COMMAND_START_ENROLLMENT -> view.startEnrollmentPattern()
            COMMAND_START_ATTENDANCE -> view.startAttendanceScanning()
            COMMAND_ON_FACE_RECOGNIZED -> view.onFaceRecognized()
            COMMAND_STOP_TORCH -> view.stopTorch()
            COMMAND_SCAN_CURRENT_FRAME -> view.scanCurrentFrame()
            else -> super.receiveCommand(view, commandId, args)
        }
    }

    companion object {
        const val REACT_CLASS = "FaceRecognitionCamera"
        const val COMMAND_START_ENROLLMENT = 1
        const val COMMAND_START_ATTENDANCE = 2
        const val COMMAND_ON_FACE_RECOGNIZED = 3
        const val COMMAND_STOP_TORCH = 4
        const val COMMAND_SCAN_CURRENT_FRAME = 5
    }
}
