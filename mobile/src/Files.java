package app.ese.chat.standalone;

import android.content.*;
import android.database.*;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.*;

public final class Files extends ContentProvider {
    static final Uri APK = Uri.parse("content://app.ese.chat.standalone.photo/ESE.apk");
    static final Uri PHOTO = Uri.parse("content://app.ese.chat.standalone.photo/capture.jpg");

    static File file(Context c, Uri uri) {
        if (!APK.equals(uri) && !PHOTO.equals(uri)) throw new SecurityException();
        return new File(c.getCacheDir(), uri.getLastPathSegment());
    }
    public boolean onCreate() { return true; }
    public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        if (APK.equals(uri) && !"r".equals(mode)) throw new SecurityException();
        return ParcelFileDescriptor.open(file(getContext(), uri), ParcelFileDescriptor.parseMode(mode));
    }
    public String getType(Uri uri) {
        return APK.equals(uri) ? "application/vnd.android.package-archive" : "image/jpeg";
    }
    public Cursor query(Uri uri, String[] columns, String where, String[] args, String sort) {
        File f = file(getContext(), uri);
        MatrixCursor c = new MatrixCursor(columns == null ?
            new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE} : columns);
        MatrixCursor.RowBuilder row = c.newRow();
        for (String key : c.getColumnNames())
            row.add(OpenableColumns.SIZE.equals(key) ? f.length() : OpenableColumns.DISPLAY_NAME.equals(key) ? f.getName() : null);
        return c;
    }
    public Uri insert(Uri u, ContentValues v) { throw new UnsupportedOperationException(); }
    public int delete(Uri u, String s, String[] a) { throw new UnsupportedOperationException(); }
    public int update(Uri u, ContentValues v, String s, String[] a) { throw new UnsupportedOperationException(); }
}
