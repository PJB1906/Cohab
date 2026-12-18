package in.cohab.student;

import android.Manifest;
import android.media.MediaRecorder;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.File;
import java.io.FileInputStream;
import java.io.DataInputStream;

@CapacitorPlugin(name = "CohabVoice", permissions = {
    @Permission(alias = "mic", strings = { Manifest.permission.RECORD_AUDIO })
})
public class VoicePlugin extends Plugin {
    private MediaRecorder recorder;
    private File file;
    private volatile boolean paused;

    @PluginMethod public void start(PluginCall call) {
        if (getPermissionState("mic") != PermissionState.GRANTED) {
            requestPermissionForAlias("mic", call, "begin");
        } else begin(call);
    }

    @PermissionCallback private synchronized void begin(PluginCall call) {
        if (paused || getPermissionState("mic") != PermissionState.GRANTED || recorder != null) {
            call.reject("Allow microphone access to record a voice note.");
            return;
        }
        try {
            file = new File(getContext().getCacheDir(), "voice.m4a");
            recorder = android.os.Build.VERSION.SDK_INT >= 31
                ? new MediaRecorder(getContext()) : new MediaRecorder();
            recorder.setAudioSource(MediaRecorder.AudioSource.MIC);
            recorder.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
            recorder.setAudioEncoder(MediaRecorder.AudioEncoder.AAC);
            recorder.setAudioEncodingBitRate(64000);
            recorder.setAudioSamplingRate(44100);
            recorder.setMaxDuration(61000);
            recorder.setOutputFile(file.getAbsolutePath());
            recorder.prepare();
            recorder.start();
            call.resolve();
        } catch (Exception e) {
            cleanup();
            call.reject("Could not start the microphone.");
        }
    }

    @PluginMethod public synchronized void finish(PluginCall call) {
        try {
            if (recorder == null) throw new IllegalStateException();
            recorder.stop();
            if (file.length() > 1048576) throw new IllegalStateException();
            byte[] bytes = new byte[(int) file.length()];
            try (DataInputStream stream = new DataInputStream(new FileInputStream(file))) {
                stream.readFully(bytes);
            }
            JSObject result = new JSObject();
            result.put("base64", Base64.encodeToString(bytes, Base64.NO_WRAP));
            call.resolve(result);
        } catch (Exception e) {
            call.reject("Recording interrupted. Try recording again.");
        } finally {
            cleanup();
        }
    }

    private synchronized void cleanup() {
        if (recorder != null) recorder.release();
        recorder = null;
        if (file != null) file.delete();
        file = null;
    }

    @PluginMethod public void discard(PluginCall call) { cleanup(); call.resolve(); }
    @Override protected void handleOnStop() { paused = true; cleanup(); }
    @Override protected void handleOnResume() { paused = false; }
    @Override protected void handleOnDestroy() { cleanup(); }
}
