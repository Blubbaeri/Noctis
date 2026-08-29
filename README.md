<div align="center">
  <img src="https://raw.githubusercontent.com/expo/expo/main/docs/public/static/images/expo-logo.png" width="80" alt="Expo Logo"/>
  <br/>
  <h1>✨ NOCTIS ✨</h1>
  <p><strong>Premium Offline-First Music Player for Android</strong></p>
  <p><i>Your music, your rules. Experience local audio with a modern, elegant, and blazing-fast interface.</i></p>
  
  [![React Native](https://img.shields.io/badge/React_Native-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://reactnative.dev/)
  [![Expo](https://img.shields.io/badge/Expo-1B1F23?style=for-the-badge&logo=expo&logoColor=white)](https://expo.dev/)
  [![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
</div>

---

## 🎵 Overview

Noctis is a high-performance local music player built from the ground up for audiophiles who value privacy, speed, and aesthetics. Say goodbye to subscription fees and cloud dependencies. Noctis brings a **premium listening experience** to your offline music library, powered by React Native and Expo.

## 🌟 Premium Features

### 🎧 Uncompromised Playback
* **Gapless Background Playback:** Powered by `react-native-track-player` (v5), your music never stops, even when the screen is locked or the app is minimized.
* **Native Lockscreen Controls:** Seamless integration with Android's Media Session.
* **Smart Audio Ducking:** Automatically pauses or lowers volume during incoming calls and notifications.

### 🎨 Stunning UI/UX
* **Bespoke Dashboard:** A custom-crafted home screen with a personalized greeting, quick access menus, and a premium "Now Playing" aesthetic.
* **Fluid Animations:** Built with `react-native-reanimated` for buttery-smooth 60fps transitions, splash screens, and seekbars.
* **Modern Typography:** Utilizing premium fonts (`Manrope` & `Cormorant Garamond`) for an elegant editorial feel.

### 📝 Interactive Lyrics & Metadata
* **Tap-to-Sync LRC Maker:** *NEW!* An interactive, game-like lyric synchronization tool built right into the app. Paste plain text, play the song, and tap to generate perfectly synced `.lrc` timestamps.
* **Offline Lyrics Vault:** All your manually added or synced lyrics are safely encrypted and persisted locally via **SQLite**.
* **Smart Metadata Parser:** Extracts ID3 tags, Album Art, and organizes your library effortlessly.

### 📊 Local Analytics
* **Listening History:** Your data stays yours. Noctis uses SQLite to track your listening habits locally.
* **Dynamic Queues:** Build your "Up Next" list on the fly without breaking your existing playlists.

---

## 🛠️ Tech Stack & Architecture

Noctis leverages modern, cutting-edge mobile technologies:

- **Core:** Expo SDK 57 & React Native
- **Language:** TypeScript (Strict Mode)
- **Audio Engine:** `react-native-track-player`
- **Database:** `expo-sqlite` (for stats & offline lyrics)
- **Animations:** `react-native-reanimated` & `react-native-gesture-handler`
- **Routing:** `expo-router` (File-based navigation)

---

## 🚀 Getting Started

### Prerequisites
- Node.js (v18+)
- Android device or emulator

### Installation
Clone the repository and install the dependencies:
```bash
git clone https://github.com/yourusername/noctis.git
cd noctis
npm install
```

### Development
Start the Expo Metro Bundler:
```bash
npx expo start
```
*Press `a` to open the app on a connected Android device.*

---

## 📦 Building the APK

Noctis is production-ready and pre-configured for **EAS Build**. Generate a standalone APK for your Android device effortlessly:

```bash
npx eas-cli build --platform android --profile preview
```

---

<div align="center">
  <p><i>This project is proprietary and intended for personal use.</i></p>
  <p>Made with ❤️ for Music.</p>
</div>
