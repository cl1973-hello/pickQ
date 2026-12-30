package app.pickq.quiz;

import android.os.Bundle;
import android.content.Intent;
import android.view.View;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    boolean playKeyClick() {
        android.media.AudioManager audio = getSystemService(android.media.AudioManager.class);
        if (audio == null) return false;
        audio.playSoundEffect(android.media.AudioManager.FX_KEY_CLICK, 0.65f);
        return true;
    }

    // Keep camera and gallery intents intact. Route the multi-file input to DocumentsUI.
    @Override
    public void startActivityForResult(Intent intent, int requestCode, Bundle options) {
        if (Intent.ACTION_GET_CONTENT.equals(intent.getAction())
                && "*/*".equals(intent.getType())
                && intent.getBooleanExtra(Intent.EXTRA_ALLOW_MULTIPLE, false)) {
            Intent documents = new Intent(intent).setAction(Intent.ACTION_OPEN_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE);
            if (documents.resolveActivity(getPackageManager()) != null) intent = documents;
        }
        super.startActivityForResult(intent, requestCode, options);
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(PickQNative.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        View root = findViewById(android.R.id.content);
        ViewCompat.setOnApplyWindowInsetsListener(root, (view, window) -> {
            Insets bars = window.getInsets(WindowInsetsCompat.Type.systemBars()
                | WindowInsetsCompat.Type.displayCutout());
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            return new WindowInsetsCompat.Builder(window)
                .setInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout(), Insets.NONE)
                .build();
        });
        ViewCompat.requestApplyInsets(root);
        if (getBridge() != null) getBridge().getWebView().setBackgroundColor(0xffffffff);
        // Go through the same popstate guards as a browser back gesture.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView view = getBridge() == null ? null : getBridge().getWebView();
                if (view != null && view.canGoBack()) {
                    view.goBack();
                } else {
                    moveTaskToBack(true);
                }
            }
        });
    }
}
