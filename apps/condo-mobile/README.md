# Condo Mobile

An Expo client for Android and iOS focused on monthly property statements.
Managers can prepare a statement preview for a selected month and email each
resident a separate PDF. Residents can review their itemized statement and
email themselves a copy.

## Run locally

Install and start the standalone Expo workspace:

```sh
cd apps/condo-mobile
npm install
npm run start
```

Use the Expo Go app to open the development server, or run the `android` and
`ios` scripts from this directory to launch a native simulator.

To build an installable debug APK on a machine with the Android SDK and ADB
installed, run:

```sh
npm run build:apk
```

The APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`.

## Current scope

This first client uses clearly marked sample portfolio and resident data. The
email action creates a resident-specific PDF and opens the device's email
composer; the user reviews and sends the message. Live Condo sign-in, billing
data, statement persistence, and delivery tracking are not connected yet.
