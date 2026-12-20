package com.classifiedads.media;

import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.MediaRecorder;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.ResultReceiver;
import android.util.DisplayMetrics;
import java.io.File;

public final class ScreenRecorder extends Service {
    private static final String CHANNEL = "media_recording";
    private MediaProjection projection;
    private MediaRecorder recorder;
    private VirtualDisplay display;
    private ResultReceiver receiver;
    private File file;
    private boolean started;

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int id) {
        if ("stop".equals(intent.getAction())) {
            stopSelf();
            return START_NOT_STICKY;
        }
        receiver = intent.getParcelableExtra("receiver");
        try {
            Notification.Builder notification;
            if (Build.VERSION.SDK_INT >= 26) {
                getSystemService(NotificationManager.class).createNotificationChannel(
                        new NotificationChannel(CHANNEL, "Screen recording", NotificationManager.IMPORTANCE_LOW));
                notification = new Notification.Builder(this, CHANNEL);
            } else {
                notification = new Notification.Builder(this);
            }
            PendingIntent stop = PendingIntent.getService(this, 0,
                    new Intent(this, ScreenRecorder.class).setAction("stop"), PendingIntent.FLAG_IMMUTABLE);
            Notification notice = notification.setSmallIcon(android.R.drawable.ic_menu_camera)
                    .setContentTitle("Recording screen").setContentText("Tap to stop recording")
                    .setOngoing(true).setContentIntent(stop).addAction(0, "Stop recording", stop).build();
            if (Build.VERSION.SDK_INT >= 29) {
                startForeground(7301, notice, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION);
            } else {
                startForeground(7301, notice);
            }
            projection = getSystemService(MediaProjectionManager.class).getMediaProjection(
                    Activity.RESULT_OK, intent.getParcelableExtra("permission"));
            Handler handler = new Handler(Looper.getMainLooper());
            projection.registerCallback(new MediaProjection.Callback() {
                @Override
                public void onStop() {
                    stopSelf();
                }
            }, handler);
            DisplayMetrics metrics = getResources().getDisplayMetrics();
            double scale = Math.min(1, 1280.0 / Math.max(metrics.widthPixels, metrics.heightPixels));
            int width = (int)(metrics.widthPixels * scale / 16) * 16;
            int height = (int)(metrics.heightPixels * scale / 16) * 16;
            file = File.createTempFile("screen", ".mp4", new File(getCacheDir(), "media"));
            recorder = new MediaRecorder();
            recorder.setVideoSource(MediaRecorder.VideoSource.SURFACE);
            recorder.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
            recorder.setVideoEncoder(MediaRecorder.VideoEncoder.H264);
            recorder.setVideoSize(width, height);
            recorder.setVideoEncodingBitRate(4000000);
            recorder.setVideoFrameRate(30);
            recorder.setOutputFile(file.getPath());
            recorder.setOnErrorListener((r, what, extra) -> stopSelf());
            recorder.prepare();
            display = projection.createVirtualDisplay("Screen recording", width, height, metrics.densityDpi,
                    DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, recorder.getSurface(), null, handler);
            recorder.start();
            started = true;
            handler.postDelayed(this::stopSelf, 180000);
        } catch (Exception error) {
            stopSelf();
        }
        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() {
        Bundle result = new Bundle();
        if (started) {
            try {
                recorder.stop();
                result.putString("path", file.getPath());
            } catch (RuntimeException error) {
                file.delete();
            }
        }
        if (display != null) {
            display.release();
        }
        if (recorder != null) {
            recorder.release();
        }
        if (projection != null) {
            projection.stop();
        }
        if (receiver != null) {
            receiver.send(result.isEmpty() ? Activity.RESULT_CANCELED : Activity.RESULT_OK, result);
        }
        super.onDestroy();
    }
}
