import java.nio.file.*;
import java.security.*;
import java.util.*;

class Sign {
    public static void main(String[] args) throws Exception {
        char[] password = System.getenv("ESE_PASS").toCharArray();
        KeyStore store = KeyStore.getInstance(Path.of(System.getenv("ESE_STORE")).toFile(), password);
        String alias = System.getenv("ESE_ALIAS");
        var cert = store.getCertificate(alias);
        byte[] fingerprint = MessageDigest.getInstance("SHA-256").digest(cert.getEncoded());
        if (!args[0].equals("test") && !HexFormat.of().formatHex(fingerprint).equals(
                "4b94027b42a31d7c56eee79b783c10b241fff6055f4c8f0a4f1daaf5f112ded8"))
            throw new SecurityException("Signing certificate differs from ESE Standalone 1.2.7");
        Signature s = Signature.getInstance("SHA256withRSA");
        var keyPass = System.getenv().getOrDefault("ESE_KEY_PASS", System.getenv("ESE_PASS"));
        s.initSign((PrivateKey)store.getKey(alias, keyPass.toCharArray()));
        byte[] message = System.in.readAllBytes();
        s.update(message);
        byte[] signature = s.sign();
        s.initVerify(cert);
        s.update(message);
        if (!s.verify(signature)) throw new SecurityException();
        System.out.print(Base64.getEncoder().encodeToString(signature));
    }
}
