package app.ese.companion;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import android.content.Context;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class PackageTest {
    @Test
    public void localChatFilesExist() throws Exception {
        Context app = InstrumentationRegistry.getInstrumentation().getTargetContext();
        assertEquals("app.ese.companion", app.getPackageName());
        try (java.io.InputStream index = app.getAssets().open("public/index.html")) {
            assertTrue(index.read() != -1);
        }
    }
}
