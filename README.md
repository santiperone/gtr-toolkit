# TuneKit

A tuner and a practice metronome, in two versions that share the same core code:

| | Where | How to get it |
|---|---|---|
| **iPhone app** (React Native / Expo, native mic and audio) | `mobile/` | Install with SideStore: see [docs/SIDESTORE.md](docs/SIDESTORE.md) |
| **Web app / PWA** | `src/` | <https://gtr-toolkit.vercel.app> |

`shared/` holds the platform-free core both apps use: pitch detection, the reading and
string-picking logic, instruments, metronome patterns, the drift-free scheduler, sound design
and the headstock drawing. Its tests run against both apps' audio setups.

## Tuner
- Guitar (6/7 string, 12 tunings), bass (4/5), ukulele, violin, viola, cello, mandolin, banjo, and **chromatic** mode.
- **Auto** mode finds the string you play. Tap a string to switch to manual mode, lock onto that string, and hear a plucked reference tone.
- A string gets a ✓ once it holds in tune (±4 cents).
- A4 calibration from 415 to 466 Hz.
- Pitch detection uses YIN with median/EMA smoothing.

## Metronome
- 20–300 BPM. Set it with the rotary dial (drag around it), the −/+ buttons (hold to repeat), or **tap tempo**.
- Any meter from 1 to 16 beats over 2/4/8/16. Odd meters can be grouped (e.g. 7/8 as 2+2+3, 2+3+2 or 3+2+2), and each group's first beat is accented.
- Subdivisions: 8ths, triplets, 16ths.
- **Practice**: tap a beat to cycle it through accent → normal → mute. Presets: *All*, *2 & 4*, *Only 1*, *Only last*. **Mute bars** plays N bars and then stays silent for M bars, so you can check your internal time.
- Four soft, pre-rendered sounds (Soft, Wood, Tick, Drums) with volume control. Timing uses a lookahead scheduler on the audio clock.
- Keeps the screen awake while running. The spacebar toggles playback on desktop.

## Develop

```sh
npm install
npm run dev      # web app at http://localhost:5173
npm test         # shared core + web tests
npm run build    # web build to dist/

cd mobile
npm install
npx expo start   # app dev server
npx tsc --noEmit && npx expo lint
```

The iPhone app is built by `.github/workflows/ios.yml`: an unsigned IPA plus a SideStore source
feed, published as a GitHub Release on every push to `main` that touches `mobile/` or `shared/`.
Native settings live in `mobile/app.config.ts` (config plugins), because `mobile/ios` is generated.

## Web app hosting

Browsers only allow microphone access over **HTTPS**. The app is deployed on **Vercel**, which is connected to this repo:

- Every push to `main` deploys to production.
- Other branches get their own preview URLs.
- The build runs the tests first (`vercel.json`), so a failing test blocks the deploy.

To deploy by hand: `npx vercel --prod`.

Then open the URL on your phone:
- **iPhone (Safari)**: Share → *Add to Home Screen*.
- **Android (Chrome)**: menu → *Install app*.

Note for iPhone: on iOS 17+ the metronome plays even with the silent switch on.
