This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## PelisStart — notas del proyecto

- App móvil (Android primero) que replica la web estática de `../public` (index.html + app.js + catalog.js).
- Backend: el mismo `server.js` del repo sirve `/api/*`. Configura `EXPO_PUBLIC_API_URL` (ver `.env.example`) — en emulador Android usa `http://10.0.2.2:8124`, en dispositivo físico la URL de Vercel.
- Estado global en `src/state/store.tsx` (Context): favoritos, historial, progreso, episodios vistos, Adviento — persistido en AsyncStorage con las mismas claves `pelisstart_*_v1` que la web.
- El catálogo `src/data/catalog.ts` es copia de `public/catalog.js` — si el catálogo web cambia, recopiar.
- Reproductor: `react-native-webview` cargando los mismos embeds de PlayLatinSRC/Embed69; `postMessage` del iframe llega por `onMessage` (ver `handleMessage` en `src/modals/PlayerModal.tsx`).
- Sin auth/Supabase: el server devuelve 404 en `/api/auth/*`, así que la app móvil opera 100% local como invitado.
- Efectos navideños: nieve con Reanimated (`src/components/Snowfall.tsx`), fuegos/confeti/trineo simplificados en `src/modals/FinaleOverlay.tsx` (el vuelo detallado de Santa+6 renos de la web no se portó pixel-perfect).
- Verificación: `npx tsc --noEmit`, `npx expo export --platform android`.
- Build APK: `npx eas-cli build --platform android --profile preview`.
