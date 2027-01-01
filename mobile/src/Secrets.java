package app.ese.chat.standalone;

import android.content.*;
import android.security.keystore.*;
import android.util.Base64;
import java.security.KeyStore;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import static android.security.keystore.KeyProperties.*;

final class Secrets {
    private final String NAME;
    private final SharedPreferences prefs;
    Secrets(Context c) { this(c, "ese.credentials.v1"); }
    Secrets(Context c, String name) { NAME = name; prefs = c.getSharedPreferences(NAME, 0); }

    private SecretKey key(boolean create) throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if (ks.containsAlias(NAME)) return (SecretKey)ks.getKey(NAME, null);
        if (!create) throw new java.security.KeyStoreException();
        KeyGenerator generator = KeyGenerator.getInstance(KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(NAME, PURPOSE_ENCRYPT | PURPOSE_DECRYPT)
            .setBlockModes(BLOCK_MODE_GCM).setEncryptionPaddings(ENCRYPTION_PADDING_NONE).build());
        return generator.generateKey();
    }
    String read() throws Exception {
        if (!prefs.contains("data")) return "{}";
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.DECRYPT_MODE, key(false), new GCMParameterSpec(128, Base64.decode(prefs.getString("iv",""), 0)));
        return new String(c.doFinal(Base64.decode(prefs.getString("data",""), 0)), "UTF-8");
    }
    void write(String value) throws Exception {
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE, key(true));
        byte[] data = c.doFinal(value.getBytes("UTF-8"));
        if (!prefs.edit().putString("iv", Base64.encodeToString(c.getIV(), 2))
            .putString("data", Base64.encodeToString(data, 2)).commit()) throw new java.io.IOException();
    }
}
