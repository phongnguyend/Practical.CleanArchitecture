package com.classifiedads.media;

import android.Manifest;
import android.app.Activity;
import android.app.Dialog;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.media.MediaRecorder;
import android.media.projection.MediaProjectionManager;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.ResultReceiver;
import android.provider.MediaStore;
import android.view.ViewGroup;
import android.widget.ImageView;
import android.widget.MediaController;
import android.widget.VideoView;
import androidx.core.content.FileProvider;
import com.google.zxing.BinaryBitmap;
import com.google.zxing.RGBLuminanceSource;
import com.google.zxing.common.HybridBinarizer;
import com.google.zxing.qrcode.QRCodeReader;
import java.io.File;
import java.io.FileOutputStream;
import org.json.JSONArray;

// Transparent result receiver for system capture activities. All controls live in the host app.
public final class MediaActivity extends Activity {
    private static String state = "idle";
    private static File file;
    private static MediaRecorder voice;
    private static boolean screen;
    private static int session;
    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private String tool;
    private int token;

    public static String execute(Activity host, String command) {
        try {
            switch (command) {
                case "status":
                    break;
                case "stop":
                    stop(host);
                    break;
                case "reset":
                    session++;
                    stop(host);
                    state = "idle";
                    file = null;
                    break;
                case "preview":
                    preview(host);
                    break;
                case "share":
                    Uri uri = FileProvider.getUriForFile(host, host.getPackageName() + ".media", file);
                    Intent share = new Intent(Intent.ACTION_SEND).setType(host.getContentResolver().getType(uri))
                            .putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    host.startActivity(Intent.createChooser(share, "Share"));
                    break;
                default:
                    if (state.equals("waiting") || state.equals("recording")) {
                        break;
                    }
                    session++;
                    File folder = new File(host.getCacheDir(), "media");
                    folder.mkdirs();
                    File[] previous = folder.listFiles();
                    if (previous != null) {
                        for (File old : previous) {
                            if (System.currentTimeMillis() - old.lastModified() > 86400000L) {
                                old.delete();
                            }
                        }
                    }
                    if (command.startsWith("signature:")) {
                        file = File.createTempFile("signature", ".png", folder);
                        state = "waiting";
                        saveSignature(host, command.substring(10), file, session);
                    } else if (command.matches("photo|voice|video|qr|screen")) {
                        String ext = command.equals("voice") ? ".m4a" : command.equals("video") ? ".mp4" : ".jpg";
                        file = command.equals("screen") ? null : File.createTempFile(command, ext, folder);
                        state = "waiting";
                        host.startActivity(new Intent(host, MediaActivity.class).putExtra("tool", command));
                    }
            }
        } catch (Exception e) {
            state = "error:Could not complete the media action. Check permissions and try again.";
        }
        return state;
    }

    private static void stop(Activity activity) {
        if (voice != null) {
            try {
                voice.stop();
                state = "ready";
            } catch (RuntimeException error) {
                state = "error:Recording too short. Please try again.";
            } finally {
                voice.release();
                voice = null;
            }
        }
        if (screen) {
            screen = false;
            state = "waiting";
            activity.stopService(new Intent(activity, ScreenRecorder.class));
        }
    }

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        tool = getIntent().getStringExtra("tool");
        token = session;
        if (saved != null) {
            return;
        }
        try {
            if ("screen".equals(tool)) {
                startActivityForResult(getSystemService(MediaProjectionManager.class).createScreenCaptureIntent(), 1);
            } else if ("voice".equals(tool)) {
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                    record();
                } else {
                    requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, 2);
                }
            } else {
                Uri uri = FileProvider.getUriForFile(this, getPackageName() + ".media", file);
                String action = "video".equals(tool) ? MediaStore.ACTION_VIDEO_CAPTURE : MediaStore.ACTION_IMAGE_CAPTURE;
                startActivityForResult(new Intent(action).putExtra(MediaStore.EXTRA_OUTPUT, uri)
                        .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION), 1);
            }
        } catch (Exception error) {
            state = "error:No compatible capture app is available.";
            finish();
        }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED && token == session) {
            record();
        } else {
            state = "error:Microphone permission is required.";
            finish();
        }
    }

    private void record() {
        try {
            voice = new MediaRecorder();
            voice.setAudioSource(MediaRecorder.AudioSource.MIC);
            voice.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
            voice.setAudioEncoder(MediaRecorder.AudioEncoder.AAC);
            voice.setOutputFile(file.getPath());
            voice.setMaxDuration(180000);
            voice.setOnInfoListener((recorder, info, extra) -> {
                if (recorder == voice) {
                    stop(this);
                }
            });
            voice.prepare();
            voice.start();
            state = "recording";
        } catch (Exception error) {
            stop(this);
            state = "error:Microphone unavailable.";
        }
        finish();
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (session != token || result != RESULT_OK) {
            if (session == token) {
                state = "idle";
            }
        } else if ("screen".equals(tool) && data != null) {
            project(data);
        } else if (file == null || file.length() == 0) {
            state = "error:Camera did not return a file.";
        } else if ("qr".equals(tool)) {
            decode(file, token);
        } else {
            state = "ready";
        }
        finish();
    }

    private void project(Intent permission) {
        screen = true;
        state = "recording";
        Intent start = new Intent(this, ScreenRecorder.class).putExtra("permission", permission)
                .putExtra("receiver", new ResultReceiver(MAIN) {
                    @Override
                    protected void onReceiveResult(int result, Bundle bundle) {
                        if (session == token) {
                            screen = false;
                            if (result == RESULT_OK) {
                                file = new File(bundle.getString("path"));
                                state = "ready";
                            } else {
                                state = "error:Screen recording unavailable.";
                            }
                        }
                    }
                });
        if (android.os.Build.VERSION.SDK_INT >= 26) {
            startForegroundService(start);
        } else {
            startService(start);
        }
    }

    private static Bitmap image(File source) {
        BitmapFactory.Options opts = new BitmapFactory.Options();
        opts.inJustDecodeBounds = true;
        BitmapFactory.decodeFile(source.getPath(), opts);
        opts.inSampleSize = 1;
        while (Math.max(opts.outHeight, opts.outWidth) / opts.inSampleSize > 2048) {
            opts.inSampleSize *= 2;
        }
        opts.inJustDecodeBounds = false;
        return BitmapFactory.decodeFile(source.getPath(), opts);
    }

    private static void decode(File source, int id) {
        new Thread(() -> {
            try {
                Bitmap bitmap = image(source);
                int w = bitmap.getWidth();
                int h = bitmap.getHeight();
                int[] pixels = new int[w * h];
                bitmap.getPixels(pixels, 0, w, 0, 0, w, h);
                BinaryBitmap binary = new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(w, h, pixels)));
                String result = new QRCodeReader().decode(binary).getText();
                MAIN.post(() -> {
                    if (session == id) {
                        state = "qr:" + result;
                    }
                });
            } catch (Exception error) {
                MAIN.post(() -> {
                    if (session == id) {
                        state = "error:No QR code found. Try a closer picture.";
                    }
                });
            } finally {
                source.delete();
            }
        }).start();
    }

    private static void saveSignature(Activity host, String data, File target, int id) {
        new Thread(() -> {
            try {
                signature(new JSONArray(data), target);
                MAIN.post(() -> {
                    if (session != id) {
                        return;
                    }
                    state = "ready";
                    if (!host.isFinishing() && !host.isDestroyed()) {
                        execute(host, "preview");
                    }
                });
            } catch (Exception error) {
                MAIN.post(() -> {
                    if (session == id) {
                        state = "error:Could not save the signature. Please try again.";
                    }
                });
            }
        }, "SaveSignature").start();
    }

    private static void signature(JSONArray strokes, File target) throws Exception {
        Bitmap bitmap = Bitmap.createBitmap(1200, 600, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);
        canvas.drawColor(Color.WHITE);
        Paint ink = new Paint(Paint.ANTI_ALIAS_FLAG);
        ink.setColor(0xff162951);
        ink.setStrokeWidth(5);
        ink.setStrokeCap(Paint.Cap.ROUND);
        for (int i = 0; i < strokes.length(); i++) {
            JSONArray line = strokes.getJSONArray(i);
            for (int j = 0; j < line.length(); j++) {
                JSONArray from = line.getJSONArray(Math.max(0, j - 1));
                JSONArray to = line.getJSONArray(j);
                canvas.drawLine(1200 * (float)from.getDouble(0), 600 * (float)from.getDouble(1),
                        1200 * (float)to.getDouble(0), 600 * (float)to.getDouble(1), ink);
            }
        }
        try (FileOutputStream out = new FileOutputStream(target)) {
            if (!bitmap.compress(Bitmap.CompressFormat.PNG, 100, out)) {
                throw new java.io.IOException("Could not encode signature");
            }
        }
    }

    private static void preview(Activity activity) {
        Dialog dialog = new Dialog(activity, android.R.style.Theme_Material_NoActionBar);
        android.widget.LinearLayout layout = new android.widget.LinearLayout(activity);
        layout.setOrientation(android.widget.LinearLayout.VERTICAL);
        ViewGroup.LayoutParams size = new android.widget.LinearLayout.LayoutParams(-1, 0, 1);
        if (file.getName().matches(".*[.](jpg|png)")) {
            ImageView image = new ImageView(activity);
            image.setImageBitmap(image(file));
            layout.addView(image, size);
        } else {
            VideoView player = new VideoView(activity);
            layout.addView(player, size);
            player.setMediaController(new MediaController(activity));
            player.setVideoPath(file.getPath());
            dialog.setOnShowListener(d -> player.start());
            dialog.setOnDismissListener(d -> player.stopPlayback());
        }
        android.widget.Button close = new android.widget.Button(activity);
        close.setText("Close preview");
        close.setOnClickListener(v -> dialog.dismiss());
        layout.addView(close);
        dialog.setContentView(layout);
        dialog.show();
    }
}
