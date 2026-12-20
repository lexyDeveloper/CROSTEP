package mx.crostep.app;

import android.content.Intent;
import android.os.Bundle;
import android.view.KeyEvent;
import androidx.activity.EdgeToEdge;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private CrostepNativePlugin native_() {
        return (CrostepNativePlugin) getBridge().getPlugin("CrostepNative").getInstance();
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(CrostepNativePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // Pantalla inmersiva: las barras del sistema se ocultan y, al deslizar desde el borde, aparecen un momento y se vuelven a ir.
        WindowInsetsControllerCompat insets = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        insets.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        native_().offerOpenedFile(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        native_().offerOpenedFile(intent);
    }

    /** Con «contar con volumen» activo (solo en Modo Tejiendo) los botones no cambian el volumen: cuentan puntos. */
    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        int code = event.getKeyCode();
        if ((code == KeyEvent.KEYCODE_VOLUME_UP || code == KeyEvent.KEYCODE_VOLUME_DOWN) && getBridge() != null && native_().volumeButtonsEnabled()) {
            if (event.getAction() == KeyEvent.ACTION_DOWN && event.getRepeatCount() == 0) native_().emitVolume(code == KeyEvent.KEYCODE_VOLUME_UP ? "up" : "down");
            return true;
        }
        return super.dispatchKeyEvent(event);
    }
}
