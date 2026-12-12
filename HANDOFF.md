# Ardoise: handoff notes for the next agent

Ardoise is an unofficial PRONOTE client for Android (Expo / React Native), with extras: Turboself canteen, an encrypted friends mode over Nostr, an AI assistant, and an updater that installs new versions from GitHub Releases. The owner (GitHub `Biskwuit`) is a French high-school student. Talk to them in French unless they write in English. They test on a Fairphone 6, usually plugged in over USB.

Read `AGENTS.md` too: it holds the Expo rules (don't trust training data, use `npx expo install`). One exception to it: this project does **not** use EAS. Builds are local Gradle builds, see below.

## Stack

- **Core:** Expo SDK 58, React Native 0.88, React 19.3, TypeScript, Expo Router with typed routes, in `src/app/`.
- **State and data:** zustand stores persisted in AsyncStorage, TanStack Query persisted for offline cache, reanimated 4.
- **Lint:** the React Compiler lint rules are on. Don't call setState synchronously in an effect, don't read refs during render, and don't call `Date.now()` during render (use `useNow()`).
- **PRONOTE:** `pawnote` 1.6.2, patched with patch-package in `patches/pawnote+1.6.2.patch` (fixes for QR login and for the PRONOTE 2026 news/report-card decoders). The patch is re-applied by `postinstall`.
- **UI:** a look modelled on Papillon v6, in `src/components/ui/List.tsx` (`NList` / `NItem` / `NText`, Fixel font). Icons come from Papicons (`@getpapillon/papicons`), mapped in `src/components/m3/Icon.tsx`; a few icons fall back to MaterialCommunityIcons. `src/components/m3/` holds `Screen`, `Icon` and the overlays (snackbar, dialog).
- **Translations:** French and English in `src/i18n/fr.ts` and `src/i18n/en.ts`, with the same keys in both.

## Commands

```bash
npx tsc --noEmit && npx expo lint        # run both before calling anything done
rm -f .expo/types/router.d.ts; CI=1 timeout 60 npx expo start --offline   # regenerate typed routes after adding or removing a screen

# local release APK (arm64 only), installed on the phone
export ANDROID_HOME=$HOME/Android/Sdk
CI=1 npx expo prebuild --platform android --no-install
(cd android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a --no-daemon -q)
~/.local/bin/adb install -r android/app/build/outputs/apk/release/app-release.apk
~/.local/bin/adb logcat -s ReactNativeJS:V      # JS logs;  adb logcat -b crash  for native crashes

./scripts/release.sh X.Y.Z "notes"   # publish: bumps version and versionCode, checks, builds, verifies the signature, commits, tags, pushes, creates the GitHub release
```

- **`android/` is generated:** it's gitignored and rebuilt by prebuild. Configure native behaviour only in `app.json` and `plugins/`.
- **Signing:** the release key is `~/.ardoise/ardoise-release.jks`. Its passwords are in `~/.gradle/gradle.properties` (the `ARDOISE_*` entries). `plugins/withReleaseSigning.js` wires them in. Never commit or print them. If the key is lost, installed apps can't update.
- **R8 keep rules** for WorkManager are in `app.json` (`expo-build-properties`). Without them the release build crashes at startup.
- **Publishing needs the user's go-ahead.** Running `release.sh` publishes to every user's phone, and the auto-mode permission check has blocked it when the user hadn't explicitly asked. Ask first, or wait for "push / publie / lance l'update".
- **Version on the phone:** a local build reports the version that is in `app.json`. After a release, the phone is offered the new version through the in-app updater.

## Map of the code

| Area | Where |
|---|---|
| Login (QR, geolocation, URL, ENT/CAS web view) | `src/app/(auth)/*`, `src/pronote/login.ts`, `src/pronote/session.ts` |
| PRONOTE API wrapper / query hooks / types | `src/pronote/api.ts`, `queries.ts`, `types.ts` |
| Tabs: Accueil, Cours, Devoirs, Notes, Cantine | `src/app/(app)/(tabs)/*`; tab bar in `src/components/NavBar.tsx` |
| Grades math (averages, history, simulator) | `src/lib/grades.ts`; detail screen `src/app/(app)/grade.tsx` |
| Turboself canteen + card scan / display | `src/lib/turboself.ts`, `(tabs)/canteen.tsx`, `canteen-scan.tsx`, `canteen-card.tsx`, `components/Barcode.tsx` |
| Friends (Nostr) | `src/lib/friends/protocol.ts` (network + NIP-44 encryption), `src/lib/friends/index.ts` (store, snapshot, ranking, sync), `src/components/Friends.tsx`, `src/app/(app)/friends.tsx` |
| AI assistant | `src/lib/ai.ts`, `src/app/(app)/assistant.tsx` |
| Updater | `src/lib/updater.ts`, `src/components/UpdateDialog.tsx` (repo is in `app.json` → `extra.updateRepo`) |
| Background checks + notifications | `src/lib/background.ts`, `src/lib/notifications.ts` |
| Accounts / settings stores | `src/store/accounts.ts`, `src/store/settings.ts` |

## Bus relay (on the Pi)

- **What it is:** `relay/bus/` is a small Node server, with no dependencies, that holds the IDF Mobilités PRIM API key.
  - It caches each stop for 45 s and shares that one request between all phones.
  - It enforces a daily cap (20,000) and a per-second cap (4).
  - It also proxies stop search through IDFM open data, which needs no key.
  - Endpoints: `/health`, `/v1/departures?stop=<arrid>` (it calls PRIM `stop-monitoring` with `STIF:StopPoint:Q:<arrid>:`), `/v1/stops?q=` or `?lat=&lon=`.
- **Deployment:** it runs on the Pi (`milo@192.168.1.154`, Docker needs `sudo`) in `~/ardoise-bus`, with `docker compose`, port 8790.
  - The key is only in `~/ardoise-bus/.env` (mode 600). Never commit it.
  - Public URL: `https://bus.zizicabane.stream`, through the user's reverse proxy. It is the app's default relay address.
- **Update:** copy the files to `~/ardoise-bus`, then run `sudo docker compose up -d --build`.
- **Uninstall:** run `~/ardoise-bus/uninstall.sh`. It removes the container, the image and the folder.
- **App side:** `src/lib/bus.ts`, `src/components/Bus.tsx`, `src/app/(app)/bus.tsx`, plus a "Prochains bus" section on Accueil.
  - Polling only happens while a screen showing departures is focused and the app is in the foreground.

## Decisions and constraints

- **The user's school** has PRONOTE news, messaging, skills and report cards disabled. Those screens were removed on purpose; don't add them back.
- **ENT login (monlycee.net) works.** Don't add `bydlg` to the login URL when the school has an ENT: it skips the CAS page. The web view sets the `validationAppliMobile` / `uuidAppliMobile` cookies from `InfoMobileApp.json` before loading `mobile.eleve.html?fd=1`. It must never retry on its own, because that caused a login loop and a rate limit.
- **Timetable:** the Jour view swipes to change day (PanResponder, low thresholds, blocks the native responder so pull-to-refresh doesn't fire), and the arrows change day. Classes already over are grey. If today is finished, the tab opens on the next school day.
- **Friends are built into the tabs:** the ranking with a crown is in Notes, a Moi/friend picker is in Cours, and requests show on Accueil. The `/friends` screen is only for managing them.
  - Friends share their timetable for this week and next, with rooms, teachers and groups. Their classes open the normal lesson detail (`openLesson(l, friendName)`), without your homework or lesson contents.
  - The "lunch together" feature was **removed at the user's request**. Only a cleanup of old scheduled notifications remains.
- **No backend server.** The user has a Raspberry Pi as a fallback; it could run a Nostr relay.
- **License:** the app is GPL-3.0 (Pawnote and turboself-api are GPL).

## Open items

1. **AI assistant is broken.** ch.at returns 500, because its upstream provider is rate-limited. The proposed replacement is **Puter** (user-pays: each user signs in with a free Puter account). The plan:
   - sign in to puter.com in a web view and capture the token;
   - call `POST https://api.puter.com/drivers/call` with the token, with `interface: "puter-chat-completion"` and `method: "complete"` (as seen in `@heyputer/puter.js` `src/lib/networkUtils.js`);
   - add a model picker in Settings and remove ch.at.

   Puter doesn't officially support React Native, so check its terms and current model ids first. The user had not confirmed this plan yet.
2. **Fixel font license:** `assets/fonts/OFL.txt` is still missing and must ship with the font.
3. **Background task warning:** the phone log shows `No task registered for key expo-task-manager`. Background notifications may not fire when the app is closed. Not investigated yet.
4. **Friends metadata:** the friend-request `p` tag is visible to relays, and the code directory is public. The user knows this. Possible improvements: hide the request tag, and add a block list.

## Tools on this machine

- **adb:** `~/.local/bin/adb`; the phone's id is `9d769e95`. Screenshots: `adb exec-out screencap -p > file.png` (the screen is often locked or off, so a black screenshot is normal).
- **GitHub:** the `gh` CLI is logged in as `Biskwuit`; the repo is https://github.com/Biskwuit/ardoise.
- **VectorCraft** (flatpak) is set up as the `vectorcraft` MCP server. It can only read and write in `~/Images/Ardoise-logo`, because the flatpak only sees the Pictures folder. You can also use its CLI: `flatpak run --command=vectorcraft-cli ai.storyteller.vectorcraft run --in X.svg --export X.png --width 1024`.
