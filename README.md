# Deen — React Native App

An Expo / React Native app for the Deen platform, built with [Expo Router](https://docs.expo.dev/router/introduction/) (file-based routing).

---

## Prerequisites

| Tool | Version | Notes |
|---|---|---|
| Node.js | 18 LTS or later | |
| npm | comes with Node | |
| Expo Go (mobile) | latest | for quick dev on a physical device |
| Xcode | 15+ | iOS simulator / native builds (macOS only) |
| CocoaPods | latest | iOS native dependencies (`sudo gem install cocoapods`) |
| Android Studio | latest | Android emulator / native builds |
| EAS CLI | ≥ 16.28.0 | production builds (`npm install -g eas-cli`) |

---

## Cloning

This repo is used as a git submodule inside `deen-mobile-frontend`. To clone it standalone:

```bash
git clone <repo-url> deen-react-native
cd deen-react-native
```

Or, when cloning the parent repo, make sure to initialise submodules:

```bash
git clone --recurse-submodules <parent-repo-url>
# or, if already cloned:
git submodule update --init --recursive
```

---

## Install dependencies

```bash
npm install
```

For iOS, also install native pod dependencies:

```bash
cd ios && pod install && cd ..
```

> Re-run `pod install` whenever you add or update packages that include native code.

---

## Environment setup

Runtime configuration lives in `utils/config.ts` and is driven by `EXPO_PUBLIC_*` environment variables.

### Local development and sign-in

The app uses Supabase email/password authentication. Set these values in a root `.env` file before starting Expo:

```dotenv
EXPO_PUBLIC_API_BASE_URL=https://dev.api.thedeenfoundation.com
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
```

Use the API URL, Supabase URL, and publishable key for the same Deen development environment. The Supabase project must contain the account you use to sign in. These variables are required; the app reports a startup configuration error when either Supabase value is missing. `.env` is ignored by Git, so keep local environment values there and never commit service-role keys.

Expo reads `.env` when the development server starts. Restart Metro after changing these values. You can point the API at a local backend by changing `EXPO_PUBLIC_API_BASE_URL`; for an iOS simulator use `http://127.0.0.1:8080`, for an Android emulator use `http://10.0.2.2:8080`, and for a physical device use your computer's LAN IP.

Supabase replaced the former Cognito sign-in flow. Cognito redirect URLs and `EXPO_PUBLIC_COGNITO_*` settings are no longer used by this app.

---

## Running locally

### Expo Go (fastest, no native build required)

```bash
npm run start
```

Scan the QR code with the Expo Go app on your phone, or press `i` for iOS simulator / `a` for Android emulator.

### iOS simulator (native build)

```bash
npm run ios
```

### Android emulator or device (native build)

```bash
npm run android
```

### Web

```bash
npm run web
```

---

## Project structure

```
app/                  # Expo Router routes (file-based navigation)
  (tabs)/             # Bottom-tab screens (chat, references, hikmah)
  hikmah/             # Lesson and tree sub-routes
  login.tsx           # Auth entry point
  settings.tsx        # Settings screen
components/           # Reusable UI components, grouped by feature
hooks/                # Shared React hooks (auth, theme, progress)
utils/                # App services and shared logic
  api.ts              # HTTP client
  auth.ts             # Supabase auth helpers
  config.ts           # Env-driven runtime configuration
constants/            # Theme tokens and shared constants
assets/               # Images and fonts
ios/                  # Native iOS project (tracked in git)
```

---

## Linting

```bash
npm run lint
```

Run this before every PR.

---

## Building for TestFlight / App Store

### 1. Configure EAS environment variables

Set `EXPO_PUBLIC_API_BASE_URL`, `EXPO_PUBLIC_SUPABASE_URL`, and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in the EAS `production` environment. Use the production API and Supabase project values; the publishable key is intended for client apps. Never put a Supabase service-role key in the mobile app.

```
EXPO_PUBLIC_API_BASE_URL=https://api.thedeenfoundation.com
EXPO_PUBLIC_SUPABASE_URL=https://your-production-project.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-production-publishable-key
```

### 2. Check configured values

```bash
npx eas-cli env:list --environment production
```

### 3. Trigger a build

```bash
# iOS
npx eas-cli build --platform ios --profile production

# Android
npx eas-cli build --platform android --profile production
```

---

## Useful links

- [Expo documentation](https://docs.expo.dev/)
- [Expo Router](https://docs.expo.dev/router/introduction/)
- [EAS Build](https://docs.expo.dev/build/introduction/)
- [Supabase Auth](https://supabase.com/docs/guides/auth)
