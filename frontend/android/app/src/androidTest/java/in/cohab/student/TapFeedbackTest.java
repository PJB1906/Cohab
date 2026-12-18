package in.cohab.student;

import static android.view.MotionEvent.*;
import static org.junit.Assert.assertEquals;

import android.os.SystemClock;
import android.view.MotionEvent;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class TapFeedbackTest {
    private int pulses;

    private void touch(TapFeedback taps, long down, int offset, int action, float y) {
        MotionEvent event = MotionEvent.obtain(down, down + offset, action, 80, y, 0);
        taps.observe(event);
        event.recycle();
    }

    @Test public void everyTapIsImmediateAndDragsAndCancelledGesturesAreQuiet() {
        var instrumentation = InstrumentationRegistry.getInstrumentation();
        instrumentation.runOnMainSync(() -> {
            var taps = new TapFeedback(instrumentation.getTargetContext(), () -> pulses++);
            long start = SystemClock.uptimeMillis();
            for (int i = 0; i < 3; i++) {
                touch(taps, start, 0, ACTION_DOWN, 60);
                assertEquals(i, pulses);
                touch(taps, start, 40, ACTION_UP, 60);
                assertEquals(i + 1, pulses);
                start += 100;
            }
            touch(taps, start, 0, ACTION_DOWN, 60);
            touch(taps, start, 50, ACTION_MOVE, 360);
            touch(taps, start, 100, ACTION_UP, 460);
            touch(taps, start + 200, 0, ACTION_DOWN, 60);
            touch(taps, start + 200, 40, ACTION_CANCEL, 60);
            assertEquals(3, pulses);
        });
    }
}
