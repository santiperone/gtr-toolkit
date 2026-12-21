// Writes the SideStore/AltStore source feed for a release.
// Usage: node scripts/sidestore-source.mjs <ipa path> <version> <download url> > tunekit-source.json
import fs from 'node:fs';

const [ipa, version, downloadURL] = process.argv.slice(2);
if (!ipa || !version || !downloadURL) {
  console.error('usage: sidestore-source.mjs <ipa> <version> <downloadURL>');
  process.exit(1);
}

const repo = 'https://github.com/santiperone/gtr-toolkit';
const source = {
  name: 'TuneKit',
  identifier: 'com.santiperone.tunekit.source',
  sourceURL: `${repo}/releases/latest/download/tunekit-source.json`,
  apps: [
    {
      name: 'TuneKit',
      bundleIdentifier: 'com.santiperone.tunekit',
      developerName: 'Santiago Perone',
      subtitle: 'Guitar & chromatic tuner with a practice metronome.',
      localizedDescription:
        'A tuner for guitar, bass, ukulele, violin and more (plus chromatic), and a metronome with tap tempo, odd meters, accents and muted-beat practice.',
      iconURL: 'https://gtr-toolkit.vercel.app/pwa-512x512.png',
      tintColor: '1fd38f',
      permissions: [
        { type: 'microphone', usageDescription: 'TuneKit listens to your instrument to tune it.' },
        { type: 'background-audio', usageDescription: 'The metronome keeps playing with the screen locked.' },
      ],
      versions: [
        {
          version,
          date: new Date().toISOString().slice(0, 10),
          downloadURL,
          size: fs.statSync(ipa).size,
          localizedDescription: process.env.RELEASE_NOTES || `Build ${version}`,
        },
      ],
    },
  ],
  news: [],
};

process.stdout.write(JSON.stringify(source, null, 2) + '\n');
