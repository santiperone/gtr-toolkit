# TuneKit

An installable PWA with a tuner and a practice metronome. It works offline once installed.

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
npm run dev      # http://localhost:5173
npm test
npm run build    # outputs to dist/
```

## Run it on your phone

Browsers only allow microphone access over **HTTPS**. The app is deployed on **Vercel**, which is connected to this repo:

- Every push to `main` deploys to production.
- Other branches get their own preview URLs.
- The build runs the tests first (`vercel.json`), so a failing test blocks the deploy.

To deploy by hand: `npx vercel --prod`.

Then open the URL on your phone:
- **iPhone (Safari)**: Share → *Add to Home Screen*.
- **Android (Chrome)**: menu → *Install app*.

Note for iPhone: on iOS 17+ the metronome plays even with the silent switch on.
