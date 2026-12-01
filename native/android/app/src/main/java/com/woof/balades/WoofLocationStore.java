package com.woof.balades;

import android.content.ContentValues;
import android.content.Context;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import android.location.Location;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;

final class WoofLocationStore extends SQLiteOpenHelper {
    private static final int MAX_FIXES = 20_000;
    private static WoofLocationStore singleton;
    private final SharedPreferences state;

    static synchronized WoofLocationStore get(Context context) {
        if (singleton == null) singleton = new WoofLocationStore(context.getApplicationContext());
        return singleton;
    }

    private WoofLocationStore(Context context) {
        super(context, "woof-location.db", null, 1);
        state = context.getSharedPreferences("woof-location", Context.MODE_PRIVATE);
        // A running service and this singleton are in the same process.
        if ("running".equals(state.getString("phase", ""))) setPhase("interrupted");
    }

    @Override public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE fixes (t INTEGER PRIMARY KEY, lat REAL NOT NULL, lng REAL NOT NULL, accuracy REAL NOT NULL)");
    }

    @Override public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
        throw new IllegalStateException("Unsupported WOOF location database version");
    }

    synchronized boolean matches(String id) { return id.equals(state.getString("id", "")); }
    synchronized boolean running(String id) { return matches(id) && "running".equals(state.getString("phase", "")); }

    synchronized void begin(String id, long at) {
        String existing = state.getString("id", "");
        if (!existing.isEmpty() && !existing.equals(id)) {
            if ("running".equals(state.getString("phase", ""))) {
                throw new IllegalStateException("Une autre balade tourne déjà.");
            }
            getWritableDatabase().delete("fixes", null, null);
        }
        state.edit().putString("id", id).putString("phase", "running").putLong("since", at).commit();
    }

    synchronized void stop(String id, String phase) {
        if (matches(id)) setPhase(phase);
    }

    private void setPhase(String phase) { state.edit().putString("phase", phase).commit(); }

    synchronized boolean record(String id, Location fix) {
        if (!running(id)) return false;
        if (!fix.hasAccuracy() || fix.getAccuracy() < 0 || fix.getAccuracy() > 100 ||
            fix.getTime() < state.getLong("since", 0) || fix.getTime() > System.currentTimeMillis() + 1_000) return true;
        ContentValues values = new ContentValues();
        values.put("t", fix.getTime());
        values.put("lat", fix.getLatitude());
        values.put("lng", fix.getLongitude());
        values.put("accuracy", fix.getAccuracy());
        SQLiteDatabase db = getWritableDatabase();
        db.insertWithOnConflict("fixes", null, values, SQLiteDatabase.CONFLICT_IGNORE);
        try (Cursor count = db.rawQuery("SELECT count(*) FROM fixes", null)) {
            if (count.moveToFirst() && count.getLong(0) >= MAX_FIXES) {
                setPhase("interrupted");
                return false;
            }
        }
        return true;
    }

    synchronized JSObject snapshot(String id, long after) {
        JSArray points = new JSArray();
        JSObject result = new JSObject();
        result.put("phase", matches(id) ? state.getString("phase", "interrupted") : "missing");
        if (matches(id)) {
            try (Cursor rows = getReadableDatabase().rawQuery(
                    "SELECT t,lat,lng,accuracy FROM fixes WHERE t>? ORDER BY t", new String[]{Long.toString(after)})) {
                while (rows.moveToNext()) {
                    JSObject point = new JSObject();
                    point.put("t", rows.getLong(0));
                    point.put("lat", rows.getDouble(1));
                    point.put("lng", rows.getDouble(2));
                    point.put("accuracy", rows.getDouble(3));
                    points.put(point);
                }
            }
        }
        result.put("points", points);
        return result;
    }

    synchronized void clear(String id) {
        if (!matches(id)) return;
        getWritableDatabase().delete("fixes", null, null);
        state.edit().clear().commit();
    }
}
