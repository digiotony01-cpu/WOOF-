package com.woof.balades;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(Bundle savedInstanceState) {
        registerPlugin(WoofLocationPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
