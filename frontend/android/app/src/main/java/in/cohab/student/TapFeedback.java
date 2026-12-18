package in.cohab.student;

import android.content.Context;
import android.view.GestureDetector;
import android.view.MotionEvent;

/** Observe completed taps without taking touch ownership from the WebView. */
final class TapFeedback {
    private final GestureDetector gestures;

    TapFeedback(Context context, Runnable pulse) {
        gestures = new GestureDetector(context, new GestureDetector.SimpleOnGestureListener() {
            @Override public boolean onDown(MotionEvent event) {
                return true;
            }

            @Override public boolean onSingleTapUp(MotionEvent event) {
                pulse.run();
                return true;
            }
        });
        // A second quick tap gets its own tick, without waiting for a double-tap timeout.
        gestures.setOnDoubleTapListener(null);
    }

    void observe(MotionEvent event) {
        gestures.onTouchEvent(event);
    }
}
