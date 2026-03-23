

## Edge-to-Edge Display (Android 15 / SDK 35)

### Context

Google warns that apps targeting SDK 35 will enforce edge-to-edge rendering. Even if we currently target SDK 34, Google may require SDK 35 soon, and adding support now is preventive and simple.

The good news: **the web layer already handles insets correctly** — all 45 occurrences of `env(safe-area-inset-*)` across BottomNav, MiniPlayer, FullScreenPlayer, Index, etc. are already in place. The only missing piece is the **native Java side**.

### What to do

**1. Add `EdgeToEdge.enable(this)` in MainActivity (via PS1)**

In the `onCreate` patch of `radiosphere_v1_2_1b.ps1`, add one line before `super.onCreate()`:

```java
@Override
public void onCreate(android.os.Bundle savedInstanceState) {
    androidx.activity.EdgeToEdge.enable(this);  // ← NEW
    registerPlugin(RadioAutoPlugin.class);
    registerPlugin(CastPlugin.class);
    registerPlugin(BillingPlugin.class);
    super.onCreate(savedInstanceState);
    // ... rest unchanged
}
```

**2. Add the `androidx.activity` dependency in Gradle**

In the Gradle dependencies block of the PS1, add:
```gradle
implementation 'androidx.activity:activity:1.9.0'
```

This provides the `EdgeToEdge` class. It's a lightweight dependency.

**3. Ensure `MainActivity extends AppCompatActivity` or `BridgeActivity`**

Capacitor's `BridgeActivity` already extends `AppCompatActivity` → `ComponentActivity` → `Activity`, so `EdgeToEdge.enable()` is compatible.

### Files to modify

| File | Change |
|------|--------|
| `radiosphere_v1_2_1b.ps1` | Add `EdgeToEdge.enable(this)` in onCreate patch + add `androidx.activity` Gradle dependency |
| `public/about.md` | Document the edge-to-edge compliance fix |

### Risk assessment

- **Low risk**: The web layer already handles all insets via CSS `env(safe-area-inset-*)`. Adding `EdgeToEdge.enable()` simply tells Android to draw behind system bars, which Capacitor's WebView already supports.
- **No visual change on current devices**: On SDK 34 and below, `enableEdgeToEdge` is a no-op or gracefully handled.
- **Future-proof**: When Google requires SDK 35, we're already compliant.

