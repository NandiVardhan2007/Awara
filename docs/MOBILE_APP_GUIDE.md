# Awara — Android Owner App Guide

- **Application ID / Package**: `com.awara.app`
- **App Label**: `Awara`
- **Source**: `mobile/` (Flutter)
- **Compiled APK**: `mobile/build/app/outputs/flutter-apk/app-release.apk`

---

## Screens & Capabilities

1. **Atelier (Overview)**
   - Displays active showroom, WhatsApp Gateway status, Whitelist Gate status, live KPIs (*Chats*, *Leads*, *Visits*, *Tokens Saved*), and upcoming scheduled visits.
   - Includes a segmented switcher to change the active showroom profile.
2. **Chats (Inbox & Thread)**
   - Searchable list of WhatsApp conversations with language and AI/Human status badges.
   - Thread view with message bubbles, **AI Auto-Reply / Human Takeover** switch, and manual WhatsApp reply bar.
3. **Leads (CRM)**
   - Searchable lead list with stage filter pills (`all`, `new`, `qualified`, `visit_booked`, `quoted`, `won`).
   - Tap any lead to update its pipeline stage, trigger a **1-Click AI Follow-Up**, or send a **Branded Quote PDF** on WhatsApp.
4. **Schedule (Visits & Alerts)**
   - View and filter appointments (`All`, `Pending`, `Confirmed`, `Done`).
   - Create new visits with live open-slot chips (`10:00 AM` – `06:00 PM`).
   - Automatically triggers native Android notifications (`flutter_local_notifications`) when new pending or confirmed visits arrive.
5. **Settings (Backend URL, QR Pairing & Whitelist)**
   - **Scan QR**: Opens the camera QR scanner (`mobile_scanner`) to pair with the Web Studio's **Connect to Mobile** modal.
   - **Manual URL**: Supports custom Backend URLs (tunnel URL, LAN IP, or `http://10.0.2.2:8000` for Android Emulator) with **Save & Test**.
   - **Whitelist Gate**: Toggle strict whitelist mode and add/remove allowed numbers directly from your phone.

---

## Installing via ADB
```powershell
adb install -r mobile/build/app/outputs/flutter-apk/app-release.apk
```
