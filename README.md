<div align="center">
  <h1>NOCTIS</h1>
  <p><strong>A Premium Local Music Player for Android</strong></p>
</div>

---

Noctis is a modern, high-performance local music player built with React Native and Expo. Designed with a deep focus on aesthetics, speed, and seamless background playback, Noctis brings a premium listening experience to your local music library without relying on streaming services.

Version 2.0.0 introduces an enriched metadata engine, advanced queue management, listening statistics, and synced lyrics support.

## Key Features

### Audio & Playback
* **Background Playback:** Continuous music playback even when the app is minimized or the screen is locked, powered by React Native Track Player.
* **Lockscreen Controls:** Native integration with Android's Media Session for seamless lockscreen and notification playback controls.
* **Queue Management:** Dynamic "Up Next" system allowing you to play next, add to queue, reorder, and clear upcoming tracks without disrupting your saved playlists.
* **Audio Focus:** Smart audio ducking and pausing when receiving calls or notifications.

### Library & Organization
* **Smart Local Scanning:** Rapidly indexes your local audio files using Expo Media Library.
* **Metadata Enrichment:** Automatically extracts and parses ID3 tags (Artist, Album, Album Artist, Track Number, Year) using local file system parsing.
* **Dedicated Experiences:** Deep dive into your collection via dedicated Album and Artist library views.
* **Playlists & Favorites:** Create custom local playlists and mark tracks as favorites for quick access.

### Analytics & Lyrics
* **Listening History:** Keeps track of your listening habits locally using a robust SQLite database.
* **Top Charts:** View your "Most Played" and "Recently Played" tracks.
* **Synced Lyrics:** Supports reading and parsing `.lrc` files located in the same directory as your audio files for real-time synced lyrics display.

## Tech Stack & Architecture

Noctis is built using modern tooling to ensure a fluid user experience:

* **Framework:** React Native / Expo (SDK 57)
* **Language:** TypeScript (Strict Mode)
* **Audio Engine:** React Native Track Player (v5)
* **Storage & Caching:** Expo SQLite for analytics, AsyncStorage for preferences, and Expo FileSystem for Base64 artwork caching.
* **Animations:** React Native Reanimated for 60fps seekbars and fluid gesture controls, minimizing React bridge traffic.

## Getting Started

### Prerequisites

* Node.js (v18 or newer recommended)
* npm or yarn
* Android Studio (for emulator testing) or an Android physical device.

### Installation

1. Clone the repository and navigate into the project directory.
2. Install dependencies:
   ```bash
   npm install
   ```

### Development

To start the Expo development server:

```bash
npx expo start
```
You can then open the app on your connected Android device or emulator.

### Building the APK

Noctis is pre-configured for EAS Build. To generate a preview APK for your Android device:

```bash
npx eas-cli build --platform android --profile preview
```

## License

This project is proprietary and intended for personal use and development.
