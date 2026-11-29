# ShieldQR — Open-Source, Ad-Free QR Reader & Generator

Provided by [RTM (`rtm.cc`)](https://rtm.cc) • [GitHub Repository](https://github.com/renantmagalhaes/qr-code)

> ### 🌐 Live Website: **[https://qrcode.rtm.cc](https://qrcode.rtm.cc)**
> ### 📱 Android APK: **[Download Latest Release](https://github.com/renantmagalhaes/qr-code/releases/latest)**

**ShieldQR** is a privacy-first, zero-ad, open-source (MIT) QR code reader and generator available at **[qrcode.rtm.cc](https://qrcode.rtm.cc)** and as an **Android App (APK)** built from the same auditable TypeScript codebase.

![ShieldQR Web & Mobile Preview](docs/preview.png)

## Features

### 1. Security-First QR Code Reader
- **Live Camera Scanner** (rear/front camera switch, flashlight toggle when supported)
- **Image / Screenshot Decoder** (drag & drop, file picker, or `Ctrl+V` clipboard paste)
- **Manual Payload Inspector** (paste any URL or raw QR text to audit it safely)
- **100% Local & Zero Pre-Fetching**: Decoding happens strictly on your device; scanning a link never leaks your IP address or triggers tracking pixels.
- **Security Checks**:
  - Blocks dangerous URI schemes (`javascript:`, `data:`, `vbscript:`, `file:`, `intent:`, `blob:`, etc.)
  - Detects Punycode / IDN homograph spoofing (`xn--...`) and invisible/bidi override Unicode characters (`U+202E`, zero-width chars)
  - Detects `@` credential/userinfo phishing URLs (`https://trusted.com@evil.com`)
  - Flags brand impersonation in subdomains, raw/private IP addresses, non-standard ports, executable downloads (`.apk`, `.exe`, `.sh`, etc.), and URL shorteners (`bit.ly`, `tinyurl.com`, etc.)
  - **Tracking Parameter Cleaner**: Strips `utm_*`, `fbclid`, `gclid`, `mc_cid`, etc. with one click
  - **Dialer USSD/MMI Guard**: Flags `*` and `#` codes in `tel:` links
  - **Wi-Fi Inspector**: Masks passwords by default and warns on open (`nopass`) or broken (`WEP`) networks
  - **Confirmation Gate**: Risky URLs require explicit confirmation before opening

### 2. QR Code Generator (11 Common Types)
- **URL / Website** (with optional automatic tracking-parameter stripping)
- **Plain Text**
- **Wi-Fi Network** (`WPA/WPA2/WPA3`, `WEP`, `Open`, `Hidden` with proper character escaping)
- **Contact (`vCard 3.0`)**
- **Email (`mailto:`)**
- **Phone Call (`tel:`)** (blocks USSD/MMI injection)
- **SMS (`smsto:`)**
- **WhatsApp (`wa.me`)**
- **Geo Location (`geo:`)**
- **Calendar Event (`vEvent`)**
- **Crypto / Payment (`bitcoin:`, `ethereum:`, `upi://pay`)**
- Customizable error correction (`L`, `M`, `Q`, `H`), PNG resolution (`256px`–`1024px`), colors with contrast-ratio safety warnings, quiet-zone toggle, and PNG/SVG export & native Android Share.

---

## Launch the Website Locally

### Development Mode (with hot reload)
```bash
npm install
npm run dev
```
Then open **http://localhost:5173/** in your browser (or run `npx vite --host 127.0.0.1 --port 5173` and open **http://127.0.0.1:5173/**).

### Production Preview Mode (matches GitHub Pages build)
```bash
npm install
npm run build
npm run preview
```
Then open **http://localhost:4173/** in your browser.

> **Tip**: Browsers allow webcam access on `http://localhost` and `http://127.0.0.1` without HTTPS. If you expose the dev server over LAN (`--host 0.0.0.0`), image upload/paste works everywhere, while live camera scanning requires HTTPS or `localhost`.

### Tests & Android Sync
```bash
# Run unit tests
npm test

# Typecheck
npm run lint

# Build web assets and sync into the Android Capacitor project
npm run cap:sync
```

---

## CI/CD Pipeline (GitHub Actions)

Workflow: [`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml)

1. **Test & Build**: Runs `npm test` and `npm run build` on pushes and PRs to `main`.
2. **Deploy Website**: Deploys `dist/` to **GitHub Pages** on pushes to `main`.
   > **One-time GitHub repo setup**:
   > - Go to **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
   > - Under **Settings → Pages → Custom domain**, enter `qrcode.rtm.cc` and click **Save**, then enable **Enforce HTTPS** once the certificate is issued.
   > - In your DNS provider for `rtm.cc`, add a `CNAME` record: `qrcode` → `renantmagalhaes.github.io`.
3. **Build & Release Android APK**: Builds the APK with Gradle and publishes it to **GitHub Releases** (`latest` on `main`, or versioned on `v*` tags) plus as a workflow artifact.
   - Works out-of-the-box with a debug-signed APK (`ShieldQR-debug.apk`).
   - Optional release signing: add repository secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, and `ANDROID_KEY_PASSWORD` to automatically build and publish `ShieldQR-release.apk`.

---

## Installing on Your Android Device via `adb`

1. Enable **Developer options** and **USB debugging** on your Android phone.
2. Connect your phone via USB (or wireless debugging) and verify it is detected:
   ```bash
   adb devices
   ```
3. Download the `.apk` from your GitHub Release (or build locally with `cd android && ./gradlew assembleDebug`) and install it:
   ```bash
   adb install -r ShieldQR-debug.apk
   ```
4. Useful extra `adb` commands:
   ```bash
   # Launch ShieldQR directly from terminal
   adb shell monkey -p io.github.renantmagalhaes.shieldqr -c android.intent.category.LAUNCHER 1

   # Uninstall if switching between debug and release signing keys
   adb uninstall io.github.renantmagalhaes.shieldqr
   ```

## License

[MIT](LICENSE)
