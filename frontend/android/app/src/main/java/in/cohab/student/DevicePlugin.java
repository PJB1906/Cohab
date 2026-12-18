package in.cohab.student;

import android.content.Intent;
import android.net.Uri;
import android.webkit.CookieManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "CohabDevice")
public class DevicePlugin extends Plugin {
    @PluginMethod public void tapFeedback(PluginCall call) {
        MainActivity activity = (MainActivity) getActivity();
        activity.runOnUiThread(() -> {
            Boolean enabled = call.getBoolean("enabled");
            if (enabled != null) activity.setTapFeedback(enabled);
            JSObject state = new JSObject();
            state.put("enabled", activity.hasTapFeedback());
            call.resolve(state);
        });
    }

    @PluginMethod public void clearSession(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            CookieManager cookies = CookieManager.getInstance();
            cookies.removeAllCookies(removed -> {
                cookies.flush();
                call.resolve();
            });
        });
    }

    @PluginMethod public void lockStatus(PluginCall call) {
        JSObject state = new JSObject();
        state.put("enabled", ((MainActivity) getActivity()).lockedByDefault());
        call.resolve(state);
    }

    @PluginMethod public void toggleLock(PluginCall call) {
        MainActivity activity = (MainActivity) getActivity();
        activity.runOnUiThread(() -> activity.authenticate(() -> {
            activity.setLock(!activity.lockedByDefault());
            lockStatus(call);
        }, () -> call.reject("Confirm your screen lock to change this setting.")));
    }

    @PluginMethod public void openDownload(PluginCall call) {
        try {
            getActivity().startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://cohab-wbf5.onrender.com/download")));
            call.resolve();
        } catch (Exception e) {
            call.reject("Open Cohab in your browser to download the update.");
        }
    }
}
