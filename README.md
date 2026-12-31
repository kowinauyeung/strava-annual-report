# Your year in one line

Turns a Strava bulk export into a 9:16 video for Instagram Stories. Everything runs in the browser: the export is never uploaded and there is no backend.

## Develop

Needs Node 20 or later (`nvm use`).

```bash
yarn
yarn dev
```

`yarn test` runs the unit tests and `yarn typecheck` checks types.

## Deploy to Firebase Hosting

Works on the free Spark plan. Log in and pick your project once:

```bash
npx firebase-tools login
npx firebase-tools use --add
```

Then build and deploy:

```bash
yarn deploy
```

`firebase.json` sets a content security policy that stops the page from connecting to any origin except its own and Google Analytics.

### Count usage

Google Analytics loads only after a visitor allows it, and only in production builds. It counts visitors and sends a `video_made` event when a video is finished, with no activity data. See both under Analytics in the Firebase console. To use your own property, change `MEASUREMENT_ID` in `src/lib/analytics.ts`; a fork that keeps the ID reports to the original one.

## How it works

- `src/lib/archive`: opens the zip or folder, reads `activities.csv`, and parses FIT, GPX and TCX recordings.
- `src/lib/report.ts`: turns one year of activities into the numbers and shapes the film needs.
- `src/lib/film`: draws the film. A frame depends only on its time, so the preview and the MP4 match.

Exports must be in English, because Strava translates the column names. Times are shown in the viewer's time zone.
