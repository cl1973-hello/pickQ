package app.pickq.quiz;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Rect;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.chinese.ChineseTextRecognizerOptions;
import java.util.ArrayList;
import java.util.Comparator;
import android.content.Intent;
import android.net.Uri;
import android.print.PrintManager;
import androidx.core.content.FileProvider;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;

@CapacitorPlugin(name = "PickQNative")
public class PickQNative extends Plugin {
    @PluginMethod
    public void hasNativeOcr(PluginCall call) {
        call.resolve(new JSObject().put("available", true));
    }

    private static String readingOrder(Text result, int width) {
        ArrayList<Text.Line> lines = new ArrayList<>();
        int divider = width / 2;
        for (Text.TextBlock block : result.getTextBlocks()) {
            for (Text.Line line : block.getLines()) {
                Rect r = line.getBoundingBox();
                if (r == null) continue;
                lines.add(line);

            }
        }
        // Folded exam scans often put the gutter slightly off centre.
        int best = Integer.MAX_VALUE;
        for (int percent = 45; percent <= 55; percent++) {
            int cut = width * percent / 100, left = 0, right = 0, crossing = 0;
            for (Text.Line line : lines) {
                Rect box = line.getBoundingBox();
                if (box.right < cut) left++;
                else if (box.left > cut) right++;
                else crossing++;
            }
            if (Math.min(left, right) >= 5 && crossing < best) {
                best = crossing;
                divider = cut;
            }
        }
        final int gutter = best <= 1 ? divider : width;
        int rowHeight = Math.max(1, width / 100);
        lines.sort(Comparator.comparingInt((Text.Line l) ->
                l.getBoundingBox().left > gutter ? 1 : 0)
                .thenComparingInt(l -> l.getBoundingBox().centerY() / rowHeight)
                .thenComparingInt(l -> l.getBoundingBox().left));
        StringBuilder text = new StringBuilder();
        for (Text.Line line : lines) text.append(line.getText()).append('\n');
        return lines.isEmpty() ? result.getText() : text.toString().trim();
    }

    @PluginMethod
    public void ocrImage(PluginCall call) {
        Bitmap decoded = null;
        TextRecognizer client = null;
        try {
            String data = call.getString("src", "");
            if (!data.startsWith("data:image/") || data.length() > 24000000)
                throw new IllegalArgumentException();
            byte[] bytes = Base64.decode(data.substring(data.indexOf(',') + 1), Base64.DEFAULT);
            BitmapFactory.Options opts = new BitmapFactory.Options();
            opts.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(bytes, 0, bytes.length, opts);
            if (opts.outWidth <= 0 || opts.outHeight <= 0) throw new IllegalArgumentException();
            opts.inJustDecodeBounds = false;
            opts.inSampleSize = 1;
            while (Math.max(opts.outWidth, opts.outHeight) > 2000L * opts.inSampleSize)
                opts.inSampleSize *= 2;
            decoded = BitmapFactory.decodeByteArray(bytes, 0, bytes.length, opts);
            if (decoded == null) throw new IllegalArgumentException();
            final Bitmap bitmap = decoded;
            client = TextRecognition.getClient(new ChineseTextRecognizerOptions.Builder().build());
            final TextRecognizer recognizer = client;
            recognizer.process(InputImage.fromBitmap(bitmap, 0)).addOnCompleteListener(task -> {
                String text = null;
                try {
                    if (task.isSuccessful()) text = readingOrder(task.getResult(), bitmap.getWidth());
                } catch (RuntimeException | OutOfMemoryError error) {
                    // Do not include image content in bridge errors.
                } finally {
                    bitmap.recycle();
                    recognizer.close();
                }
                if (text == null) call.reject("离线 OCR 识别失败");
                else call.resolve(new JSObject().put("text", text));
            });
        } catch (RuntimeException | OutOfMemoryError error) {
            if (decoded != null) decoded.recycle();
            if (client != null) client.close();
            call.reject("离线 OCR 无法读取图片，请缩小后重试");
        }
    }

    @PluginMethod
    public void playClick(PluginCall call) {
        try {
            if (getActivity() instanceof MainActivity activity && activity.playKeyClick()) {
                call.resolve();
            } else {
                call.reject("Click unavailable");
            }
        } catch (RuntimeException error) {
            call.reject("Click unavailable", error);
        }
    }
    @PluginMethod
    public void printReport(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                PrintManager manager = (PrintManager)getActivity().getSystemService(Context.PRINT_SERVICE);
                String title = "pickQ 学习报表";
                if (manager == null || manager.print(title,
                        getBridge().getWebView().createPrintDocumentAdapter(title), null) == null) {
                    call.reject("Print service unavailable");
                    return;
                }
                call.resolve();
            } catch (Exception e) { call.reject("Print unavailable", e); }
        });
    }

    @PluginMethod
    public void shareApk(PluginCall call) {
        execute(() -> {
            try {
                Context ctx = getContext();
                File dir = new File(ctx.getCacheDir(), "share");
                Files.createDirectories(dir.toPath());
                String version = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0).versionName;
                File apk = new File(dir, "pickQ-v" + version + ".apk");
                Files.copy(new File(ctx.getApplicationInfo().sourceDir).toPath(), apk.toPath(),
                        StandardCopyOption.REPLACE_EXISTING);
                Uri uri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", apk);
                Intent send = new Intent(Intent.ACTION_SEND)
                        .setType("application/vnd.android.package-archive")
                        .putExtra(Intent.EXTRA_STREAM, uri)
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                getActivity().runOnUiThread(() -> {
                    try {
                        getActivity().startActivity(Intent.createChooser(send, "分享安装包"));
                        call.resolve();
                    } catch (Exception e) { call.reject("Share unavailable", e); }
                });
            } catch (Exception e) { call.reject("APK unavailable", e); }
        });
    }
}
