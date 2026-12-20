package mx.crostep.app;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.view.WindowManager;
import androidx.activity.result.ActivityResult;
import androidx.documentfile.provider.DocumentFile;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Puente nativo de CROSTEP (doc. 13 y 9.x).
 * - Almacén seguro: AES-256-GCM con una clave del Android Keystore que no sale del dispositivo; el texto cifrado
 *   vive en SharedPreferences privadas excluidas de copias de seguridad.
 * - Pantalla segura (FLAG_SECURE), pantalla encendida, botones de volumen, archivo abierto desde fuera y respaldo en carpeta.
 * Ninguna operación acepta rutas libres: las carpetas llegan como URIs concedidas por el selector del sistema.
 */
@CapacitorPlugin(name = "CrostepNative")
public class CrostepNativePlugin extends Plugin {
    private static final String KEY_ALIAS = "crostep_master_v1";
    private static final String PREFS = "crostep_secure";
    private static final int MAX_OPEN_BYTES = 80 * 1024 * 1024;
    private static final int MAX_BACKUP_BYTES = 200 * 1024 * 1024;
    private static final int MAX_VALUE_BYTES = 64 * 1024;

    private volatile boolean volumeButtons = false;
    private Uri pendingOpen = null;

    // ---- Almacén seguro ----------------------------------------------------------------------------------------

    private SecretKey masterKey() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if (ks.containsAlias(KEY_ALIAS)) return (SecretKey) ks.getKey(KEY_ALIAS, null);
        for (boolean strongBox : new boolean[] { true, false }) {
            try {
                KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
                KeyGenParameterSpec.Builder b = new KeyGenParameterSpec.Builder(KEY_ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setKeySize(256)
                    .setRandomizedEncryptionRequired(true);
                if (strongBox) b.setIsStrongBoxBacked(true);
                g.init(b.build());
                return g.generateKey();
            } catch (Exception e) {
                if (!strongBox) throw e; // sin StrongBox se reintenta con el Keystore normal
            }
        }
        throw new IllegalStateException("keystore");
    }

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS, Activity.MODE_PRIVATE);
    }

    @PluginMethod
    public void secureSet(PluginCall call) {
        try {
            String key = call.getString("key"), value = call.getString("value");
            if (key == null || value == null || key.length() > 64 || value.length() > MAX_VALUE_BYTES) { call.reject("invalid"); return; }
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE, masterKey());
            c.updateAAD(key.getBytes(StandardCharsets.UTF_8)); // la entrada queda atada a su nombre
            byte[] ct = c.doFinal(value.getBytes(StandardCharsets.UTF_8));
            byte[] iv = c.getIV();
            byte[] all = new byte[iv.length + ct.length];
            System.arraycopy(iv, 0, all, 0, iv.length);
            System.arraycopy(ct, 0, all, iv.length, ct.length);
            prefs().edit().putString(key, Base64.encodeToString(all, Base64.NO_WRAP)).apply();
            call.resolve();
        } catch (Exception e) {
            call.reject("secure_set_failed");
        }
    }

    @PluginMethod
    public void secureGet(PluginCall call) {
        try {
            String key = call.getString("key");
            if (key == null) { call.reject("invalid"); return; }
            String stored = prefs().getString(key, null);
            JSObject out = new JSObject();
            if (stored == null) { out.put("value", JSObject.NULL); call.resolve(out); return; }
            byte[] all = Base64.decode(stored, Base64.NO_WRAP);
            if (all.length < 13) { call.reject("corrupt"); return; }
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, masterKey(), new GCMParameterSpec(128, all, 0, 12));
            c.updateAAD(key.getBytes(StandardCharsets.UTF_8));
            out.put("value", new String(c.doFinal(all, 12, all.length - 12), StandardCharsets.UTF_8));
            call.resolve(out);
        } catch (Exception e) {
            call.reject("secure_get_failed");
        }
    }

    @PluginMethod
    public void secureRemove(PluginCall call) {
        String key = call.getString("key");
        if (key == null) { call.reject("invalid"); return; }
        prefs().edit().remove(key).apply();
        call.resolve();
    }

    @PluginMethod
    public void secureClear(PluginCall call) {
        try {
            prefs().edit().clear().apply();
            KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
            ks.load(null);
            if (ks.containsAlias(KEY_ALIAS)) ks.deleteEntry(KEY_ALIAS);
            call.resolve();
        } catch (Exception e) {
            call.reject("secure_clear_failed");
        }
    }

    // ---- Ventana ------------------------------------------------------------------------------------------------

    @PluginMethod
    public void setSecureScreen(PluginCall call) {
        final boolean on = Boolean.TRUE.equals(call.getBoolean("on"));
        getActivity().runOnUiThread(() -> {
            if (on) getActivity().getWindow().setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
            call.resolve();
        });
    }

    @PluginMethod
    public void setKeepAwake(PluginCall call) {
        final boolean on = Boolean.TRUE.equals(call.getBoolean("on"));
        getActivity().runOnUiThread(() -> {
            if (on) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            call.resolve();
        });
    }

    // ---- Botones de volumen (los entrega MainActivity) ------------------------------------------------------------

    @PluginMethod
    public void setVolumeButtons(PluginCall call) {
        volumeButtons = Boolean.TRUE.equals(call.getBoolean("on"));
        call.resolve();
    }

    boolean volumeButtonsEnabled() {
        return volumeButtons;
    }

    void emitVolume(String direction) {
        JSObject o = new JSObject();
        o.put("direction", direction);
        notifyListeners("volume", o);
    }

    // ---- Archivo abierto desde fuera ------------------------------------------------------------------------------

    void offerOpenedFile(Intent intent) {
        if (intent == null || !Intent.ACTION_VIEW.equals(intent.getAction()) || intent.getData() == null) return;
        pendingOpen = intent.getData();
        intent.setAction(Intent.ACTION_MAIN); // evita reabrirlo al rotar
        notifyListeners("openFile", new JSObject(), true);
    }

    @PluginMethod
    public void takeOpenedFile(PluginCall call) {
        JSObject out = new JSObject();
        Uri uri = pendingOpen;
        pendingOpen = null;
        if (uri == null) { out.put("data", JSObject.NULL); call.resolve(out); return; }
        try (InputStream in = getContext().getContentResolver().openInputStream(uri)) {
            if (in == null) { out.put("data", JSObject.NULL); call.resolve(out); return; }
            ByteArrayOutputStream buf = new ByteArrayOutputStream();
            byte[] chunk = new byte[64 * 1024];
            int n, total = 0;
            while ((n = in.read(chunk)) > 0) {
                total += n;
                if (total > MAX_OPEN_BYTES) { out.put("data", JSObject.NULL); out.put("tooLarge", true); call.resolve(out); return; }
                buf.write(chunk, 0, n);
            }
            out.put("data", Base64.encodeToString(buf.toByteArray(), Base64.NO_WRAP));
            call.resolve(out);
        } catch (Exception e) {
            call.reject("open_failed");
        }
    }

    // ---- Respaldo en carpeta elegida por el usuario ---------------------------------------------------------------

    @PluginMethod
    public void pickFolder(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        startActivityForResult(call, i, "pickFolderResult");
    }

    @ActivityCallback
    private void pickFolderResult(PluginCall call, ActivityResult result) {
        JSObject out = new JSObject();
        Intent data = result.getData();
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) { out.put("uri", JSObject.NULL); call.resolve(out); return; }
        Uri uri = data.getData();
        getContext().getContentResolver().takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        out.put("uri", uri.toString());
        call.resolve(out);
    }

    @PluginMethod
    public void writeBackup(PluginCall call) {
        try {
            String folder = call.getString("folder"), name = call.getString("name"), data = call.getString("data");
            int keep = Math.max(1, Math.min(20, call.getInt("keep", 5)));
            if (folder == null || name == null || data == null || !name.matches("[A-Za-z0-9._-]{1,80}")) { call.reject("invalid"); return; }
            byte[] bytes = Base64.decode(data, Base64.NO_WRAP);
            if (bytes.length > MAX_BACKUP_BYTES) { call.reject("too_large"); return; }
            DocumentFile dir = DocumentFile.fromTreeUri(getContext(), Uri.parse(folder));
            if (dir == null || !dir.canWrite()) { call.reject("folder_unavailable"); return; }
            DocumentFile existing = dir.findFile(name);
            if (existing != null) existing.delete();
            DocumentFile f = dir.createFile("application/zip", name);
            if (f == null) { call.reject("create_failed"); return; }
            try (OutputStream os = getContext().getContentResolver().openOutputStream(f.getUri())) {
                if (os == null) { call.reject("write_failed"); return; }
                os.write(bytes);
            }
            // Solo se conservan los últimos `keep` respaldos de CROSTEP.
            List<DocumentFile> mine = new ArrayList<>();
            for (DocumentFile x : dir.listFiles()) {
                String n = x.getName();
                if (n != null && n.startsWith("crostep-respaldo-") && n.endsWith(".zip")) mine.add(x);
            }
            Collections.sort(mine, new Comparator<DocumentFile>() {
                @Override public int compare(DocumentFile a, DocumentFile b) { return Long.compare(b.lastModified(), a.lastModified()); }
            });
            for (int k = keep; k < mine.size(); k++) mine.get(k).delete();
            call.resolve();
        } catch (Exception e) {
            call.reject("backup_failed");
        }
    }
}
