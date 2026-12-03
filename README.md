# Birth Monitoring System — Mobile App (`bms-mobile`)

React Native / Expo mobile companion app for the **Birth Monitoring System (BMS)**, designed for expectant mothers and community health workers with offline-first support.

## Overview

The mobile application connects mothers and healthcare workers to the Birth Monitoring System ecosystem, providing:

- **Maternal Journey & History**: Access prenatal checkup timelines, vital signs, laboratory screenings, prescriptions, and pregnancy history.
- **Medical Records & EHR**: View and upload medical records with local file caching and offline document viewing.
- **QR Code Intake**: Generate a personal Mother QR code for fast clinic triage and intake.
- **Appointments**: Book, view, and manage prenatal appointments with facility schedule and closed-date awareness.
- **Real-Time Messaging**: Chat with clinic staff via Socket.IO with offline queueing and media viewing.
- **Offline-First Storage**: Local SQLite persistence and background sync engine for areas with intermittent connectivity.

## Tech Stack

- **Framework**: Expo (SDK 58), React Native, React 19, TypeScript
- **Navigation**: Expo Router (file-based routing under `src/app/`)
- **UI & Styling**: HeroUI Native, Uniwind (Tailwind CSS v4 for React Native), `@gorhom/bottom-sheet`, Phosphor Icons, Expo Vector Icons
- **Offline Storage & Sync**: `expo-sqlite`, AsyncStorage, Expo SecureStore, Expo FileSystem, `@react-native-community/netinfo`
- **Auth, Push & Real-Time**: Firebase Auth & Messaging, Google Sign-In, Socket.IO Client
- **Utilities**: `react-native-qrcode-svg`, Expo Image/Document Picker, Expo Print & Sharing

## Project Structure

```text
bms-mobile/
├── src/
│   ├── app/
│   │   ├── (auth)/    # Authentication screens
│   │   └── (tabs)/    # Main tab navigation (dashboard, history, records, chat, appointments)
│   ├── components/    # Modals & sheets (QR code, booking, EHR upload, terms/privacy)
│   ├── context/       # SocketContext & global providers
│   ├── db/            # SQLite database & local repositories
│   ├── lib/           # File cache & shared helpers
│   └── services/      # Offline sync engine & facility schedule services
├── android/           # Native Android project files
├── assets/            # App icons, fonts, and images
└── scripts/           # Development helper scripts
```

## Getting Started

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables**

   Create a `.env` file in `bms-mobile/` with your `EXPO_PUBLIC_API_URL`, Google OAuth client IDs, and Firebase configuration.

3. **Start the Expo development server**

   ```bash
   npm start
   ```

   You can then launch on an Android emulator (`npm run android`), iOS simulator (`npm run ios`), or web (`npm run web`).

## Available Scripts

| Script | Description |
| :--- | :--- |
| `npm start` | Start Expo development server (`expo start`) |
| `npm run android` | Build and run on Android (`expo run:android`) |
| `npm run ios` | Build and run on iOS (`expo run:ios`) |
| `npm run web` | Start web development server |
| `npm run typecheck` | Run TypeScript type check (`tsc --noEmit`) |
| `npm run lint` | Run ESLint |
| `npm run lint:fix` | Run ESLint with auto-fix |
| `npm run format` | Format codebase with Prettier |
| `npm run format:check` | Check formatting with Prettier |
