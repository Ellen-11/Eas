package app.ese.companion;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.OutputStream;

/** Only copy an ESE export to a destination selected through Android's document picker. */
@CapacitorPlugin(name = "BackupDocument")
public class BackupDocument extends Plugin {
    @PluginMethod
    public void save(PluginCall call) {
        String name = call.getString("name", "");
        if (!name.matches("ESE-[0-9TZ-]+\\.ese")) {
            call.reject("备份文件名无效");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("application/octet-stream")
            .putExtra(Intent.EXTRA_TITLE, name);
        startActivityForResult(call, intent, "copyBackup");
    }

    @ActivityCallback
    private void copyBackup(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        Uri destination = data == null ? null : data.getData();
        if (result.getResultCode() != Activity.RESULT_OK || destination == null ||
            !"content".equals(destination.getScheme())) {
            call.reject("未保存备份");
            return;
        }
        File source = new File(new File(getContext().getCacheDir(), "ese-export"), call.getString("name"));
        execute(() -> {
            try (FileInputStream input = new FileInputStream(source);
                 OutputStream output = getContext().getContentResolver().openOutputStream(destination, "wt")) {
                if (output == null) throw new IOException();
                byte[] buffer = new byte[65536];
                int count;
                while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
            } catch (IOException | SecurityException e) {
                call.reject("备份写入失败，请检查剩余空间并重新导出");
                return;
            }
            call.resolve();
        });
    }
}
