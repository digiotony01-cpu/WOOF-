package com.woof.balades;

import android.Manifest;
import android.content.Intent;
import android.location.LocationManager;
import android.os.Build;
import androidx.core.content.ContextCompat;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

@CapacitorPlugin(name = "WoofLocation", permissions = {
    @Permission(alias = "location", strings = {Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}),
    @Permission(alias = "notifications", strings = {Manifest.permission.POST_NOTIFICATIONS})
})
public final class WoofLocationPlugin extends Plugin {
    private String id(PluginCall call) {
        String id = call.getString("id", "");
        if (!id.matches("[A-Za-z0-9_-]{1,120}")) {
            call.reject("Identifiant de balade invalide.");
            return null;
        }
        return id;
    }

    private long cursor(PluginCall call) { return call.getLong("after", 0L); }
    private WoofLocationStore store() { return WoofLocationStore.get(getContext()); }
    private Intent service(String id) {
        return new Intent(getContext(), WoofLocationService.class).putExtra(WoofLocationService.WALK_ID, id);
    }

    @PluginMethod public void start(PluginCall call) {
        if (getPermissionState("location") != PermissionState.GRANTED) {
            requestPermissionForAlias("location", call, "locationPermission");
            return;
        }
        locationPermission(call);
    }

    @PermissionCallback private void locationPermission(PluginCall call) {
        if (getPermissionState("location") != PermissionState.GRANTED) {
            call.reject("Autorise la position précise dans les réglages du téléphone, puis réessaie.");
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            getPermissionState("notifications") == PermissionState.PROMPT) {
            requestPermissionForAlias("notifications", call, "notificationPermission");
            return;
        }
        notificationPermission(call);
    }

    @PermissionCallback private void notificationPermission(PluginCall call) {
        String id = id(call);
        if (id == null) return;
        getActivity().runOnUiThread(() -> {
            LocationManager manager = getContext().getSystemService(LocationManager.class);
            if (!manager.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                call.reject("Active la localisation du téléphone, puis réessaie.");
                return;
            }
            try {
                store().begin(id, System.currentTimeMillis());
                ContextCompat.startForegroundService(getContext(), service(id));
                call.resolve();
            } catch (RuntimeException error) {
                store().stop(id, "interrupted");
                call.reject("Impossible de démarrer le suivi GPS. Garde WOOF à l’écran, puis réessaie.", error);
            }
        });
    }

    @PluginMethod public void read(PluginCall call) {
        String id = id(call);
        if (id != null) call.resolve(store().snapshot(id, cursor(call)));
    }

    @PluginMethod public void stop(PluginCall call) {
        String id = id(call);
        if (id == null) return;
        if (store().matches(id)) {
            store().stop(id, "stopped");
            getContext().stopService(service(id));
        }
        call.resolve(store().snapshot(id, cursor(call)));
    }

    @PluginMethod public void clear(PluginCall call) {
        String id = id(call);
        if (id == null) return;
        if (store().matches(id)) {
            store().clear(id);
            getContext().stopService(service(id));
        }
        call.resolve();
    }
}
