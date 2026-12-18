package in.cohab.student;

import android.net.Uri;
import android.os.Bundle;
import android.view.HapticFeedbackConstants;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.FrameLayout;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;

public class MainActivity extends BridgeActivity {
    private static final int METHODS = BiometricManager.Authenticators.BIOMETRIC_WEAK
        | BiometricManager.Authenticators.DEVICE_CREDENTIAL;
    private Button unlock;
    private TapFeedback taps;
    private boolean tapFeedbackEnabled;
    private BiometricPrompt prompt;
    private Runnable afterAuth;
    private Runnable onCancel;

    @Override public void onCreate(Bundle state) {
        registerPlugin(DevicePlugin.class);
        registerPlugin(VoicePlugin.class);
        super.onCreate(state);
        if (bridge == null) return;
        tapFeedbackEnabled = getPreferences(MODE_PRIVATE).getBoolean("tapFeedback", true);
        taps = new TapFeedback(this, () -> {
            if (tapFeedbackEnabled) {
                getWindow().getDecorView().performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
            }
        });
        bridge.setWebViewClient(new BridgeWebViewClient(bridge) {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                Uri uri = req.getUrl();
                String path = uri.getPath();
                // Only subresources may use the network on this origin. The main document
                // and scripts always come from the signed bundle. WebView owns the cookies.
                if (!req.isForMainFrame() && "https".equals(uri.getScheme())
                        && "cohab-wbf5.onrender.com".equals(uri.getAuthority()) && path != null
                        && (path.startsWith("/api/") || path.startsWith("/media/")
                            || path.equals("/android-release.json"))) return null;
                return super.shouldInterceptRequest(view, req);
            }
        });
        unlock = new Button(this);
        unlock.setText("Unlock Cohab");
        unlock.setVisibility(View.GONE);
        unlock.setOnClickListener(v -> requestUnlock());
        addContentView(unlock, new FrameLayout.LayoutParams(-2, -2, android.view.Gravity.CENTER));
        prompt = new BiometricPrompt(this, ContextCompat.getMainExecutor(this),
            new BiometricPrompt.AuthenticationCallback() {
                @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                    complete(true);
                }
                @Override public void onAuthenticationError(int code, CharSequence message) {
                    complete(false);
                }
            });
        if (lockedByDefault()) cover();
    }

    @Override public boolean dispatchTouchEvent(MotionEvent event) {
        if (taps != null) taps.observe(event);
        return super.dispatchTouchEvent(event);
    }

    void setTapFeedback(boolean enabled) {
        tapFeedbackEnabled = enabled;
        getPreferences(MODE_PRIVATE).edit().putBoolean("tapFeedback", enabled).apply();
    }

    boolean hasTapFeedback() {
        return tapFeedbackEnabled;
    }

    boolean lockedByDefault() {
        return getPreferences(MODE_PRIVATE).getBoolean("lock", false);
    }

    private void complete(boolean success) {
        Runnable result = success ? afterAuth : onCancel;
        afterAuth = null;
        onCancel = null;
        if (result != null) result.run();
    }

    void authenticate(Runnable success, Runnable cancel) {
        if (afterAuth != null || BiometricManager.from(this).canAuthenticate(METHODS)
                != BiometricManager.BIOMETRIC_SUCCESS) {
            cancel.run();
            return;
        }
        afterAuth = success;
        onCancel = cancel;
        prompt.authenticate(new BiometricPrompt.PromptInfo.Builder()
            .setTitle("Unlock Cohab").setAllowedAuthenticators(METHODS).build());
    }

    void setLock(boolean enabled) {
        getPreferences(MODE_PRIVATE).edit().putBoolean("lock", enabled).apply();
        getWindow().setFlags(enabled ? WindowManager.LayoutParams.FLAG_SECURE : 0,
                WindowManager.LayoutParams.FLAG_SECURE);
    }

    private void cover() {
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        bridge.getWebView().setVisibility(View.INVISIBLE);
        unlock.setVisibility(View.VISIBLE);
    }

    private void requestUnlock() {
        authenticate(() -> {
            unlock.setVisibility(View.GONE);
            bridge.getWebView().setVisibility(View.VISIBLE);
        }, () -> unlock.setText("Try again to unlock Cohab"));
    }

    @Override public void onResume() {
        super.onResume();
        if (unlock != null && unlock.getVisibility() == View.VISIBLE && afterAuth == null) requestUnlock();
    }

    @Override public void onStop() {
        if (lockedByDefault() && unlock != null && afterAuth == null) cover();
        CookieManager.getInstance().flush();
        super.onStop();
    }
}
