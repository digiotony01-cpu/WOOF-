package com.woof.balades;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.os.Looper;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;

public final class WoofLocationService extends Service implements LocationListener {
    static final String WALK_ID = "walkId";
    private static final String CHANNEL = "woof_active_walk";
    private String id = "";
    private LocationManager manager;
    private WoofLocationStore store;

    @Override public IBinder onBind(Intent intent) { return null; }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        id = intent == null ? "" : intent.getStringExtra(WALK_ID);
        store = WoofLocationStore.get(this);
        if (id == null || id.isEmpty() || !store.running(id)) {
            stopSelf();
            return START_NOT_STICKY;
        }
        try {
            ServiceCompat.startForeground(this, 26, notification(),
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q ? ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION : 0);
            manager = getSystemService(LocationManager.class);
            manager.removeUpdates(this);
            manager.requestLocationUpdates(LocationManager.GPS_PROVIDER, 3_000L, 3f, this, Looper.getMainLooper());
        } catch (RuntimeException error) {
            store.stop(id, "interrupted");
            stopSelf();
        }
        return START_NOT_STICKY;
    }

    private Notification notification() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            getSystemService(NotificationManager.class).createNotificationChannel(
                new NotificationChannel(CHANNEL, "Balade GPS en cours", NotificationManager.IMPORTANCE_LOW));
        }
        Intent open = new Intent(this, MainActivity.class);
        PendingIntent tap = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE);
        return new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_menu_mylocation)
            .setContentTitle("WOOF · Balade GPS en cours")
            .setContentText("Ouvre WOOF pour mettre la balade en pause ou la terminer.")
            .setContentIntent(tap)
            .setOnlyAlertOnce(true)
            .setOngoing(true)
            .build();
    }

    @Override public void onLocationChanged(Location location) {
        try {
            if (!store.record(id, location)) stopSelf();
        } catch (RuntimeException error) {
            store.stop(id, "interrupted");
            stopSelf();
        }
    }

    @Override public void onProviderDisabled(String provider) {
        store.stop(id, "interrupted");
        stopSelf();
    }
    @Override public void onProviderEnabled(String provider) {}
    @Override public void onStatusChanged(String provider, int status, Bundle extras) {}

    @Override public void onDestroy() {
        if (manager != null) manager.removeUpdates(this);
        if (store != null && id != null && store.running(id)) store.stop(id, "interrupted");
        super.onDestroy();
    }
}
