# Lumen

One idea per swipe. A full-screen feed of short, sourced facts across twelve topics, built to replace a scroll through social media with something you keep.

- 120 cards to start, built to grow to thousands: self-development, geography, science, space, politics, technology, general knowledge, history, sociology, maths, engineering and economics
- Swipe up for the next card, one card per swipe
- Unread cards come first; once you are caught up, old cards return oldest-first
- Pick topics, save cards, share a link to a card
- A pause after every ten new cards, and an end to the deck. It is meant to be put down
- Installs to the home screen and works offline (PWA)
- A page of your own reading: time spent, cards read, and the topics you turn out to like
- Like, save and share cards. The feed leans gently towards what you like
- No account needed, and no tracking. Without one, everything stays on the device
- Optional Google sign-in: progress follows you between devices, and you can be introduced to readers with similar tastes

## Run it

```bash
npm install
npm run dev      # http://localhost:5173, also reachable from your phone on the same Wi-Fi
npm run build    # production build in dist/
npm run preview  # serve the production build
```

Requires Node 22 or newer.

## Put it on your phone

The build in `dist/` is a static site, so any static host works (Vercel, Netlify, Cloudflare Pages, GitHub Pages). Paths are relative, so it also works under a sub-path.

Once it is online, open the URL on your phone and choose **Add to Home Screen** (Safari: Share menu; Chrome: three-dot menu). It then opens full screen like an app and works offline.

## The iOS and Android app

`mobile/` is an app for the App Store and Google Play, built with Expo. It is deliberately thin: one full-screen web view showing this same web app, so there is one interface to maintain and every card, fix and feature reaches the website and both phones together.

- **It works offline.** `npm run build:native` folds the whole web app, with every card and font, into a single file that is stored inside the app.
- **It gets new cards without a store release.** The website publishes that same file at `/native/app.html`. On launch the app asks whether it is newer than the one it holds, and if so saves it for the next launch.
- **It adds what a web page cannot do**: the system share sheet, haptics on like and save, Android's back button, and a second copy of the reader's progress in case the system clears the web view's storage. The shell can also sign people in through the system browser (Google refuses to inside a web view), but the store build has no accounts.
- **The store build is the website minus three things.** It has no accounts, sync, people matching or feature requests (`.env.native` sets no server), no private topics (`scripts/lib/vite-deck.mjs` leaves them out), and pictures sized for a phone. Over-the-air updates may bring new cards and fixes, never new features: see "The iOS and Android app" in [AGENTS.md](AGENTS.md).

The two halves talk in small JSON messages: `src/lib/native.ts` on the web side, `mobile/App.tsx` and `mobile/bridge.ts` in the shell.

```bash
cd mobile
npm install
npm start          # builds the web bundle, then opens Expo's developer tools
npm run typecheck
npm run doctor     # Expo's own checks of the project
```

A web view is not part of Expo Go, so to try the app on a phone you need a build. Builds run on Expo's servers (EAS), which is also the only way to make an iPhone app without a Mac:

```bash
npm install -g eas-cli
cd mobile
eas login
eas init                                   # once: creates the project on expo.dev and writes its id into app.json
eas build --profile preview --platform android     # an .apk to install on any Android phone
eas build --profile simulator --platform ios       # a build for the iOS simulator
eas build --profile production --platform all      # the builds for the stores
eas submit --platform all                          # uploads them
```

Each build runs `npm run build:native` on the build machine first (the `eas-build-post-install` script in `mobile/package.json`), so the app always ships with the current deck.

What the stores need from you: an Apple Developer account (99 USD a year) for iPhones and TestFlight, and a Google Play Console account (25 USD once) for Android. The app's permanent identifiers are `ios.bundleIdentifier` and `android.package` in `mobile/app.json`, currently `com.curiouscoder.lumen`. Change them before the first upload if you want something else; they cannot be changed afterwards.

To change the icon, edit the shapes in `scripts/native-icons.mjs` and run it.

The store listings, privacy answers and review notes are in [docs/STORE_SUBMISSION.md](docs/STORE_SUBMISSION.md). The privacy policy and help pages that both stores link to are `public/privacy.html` and `public/support.html`, served at `/privacy` and `/support`.

## Add content

Cards are JSON files under `content/`, one folder per topic, and adding cards needs no code changes. **[AGENTS.md](AGENTS.md) is the full guide**: the card format, the quality bar, and how to add topics and pictures. It is written so that an AI assistant given this repository can add cards on its own. [docs/CHATGPT_BRIEF.md](docs/CHATGPT_BRIEF.md) is a longer, self-contained brief to hand to an assistant, and [docs/CARD_INDEX.md](docs/CARD_INDEX.md) lists every card in the deck.

The short version:

```bash
npm run list -- sci     # see what the science topic already has
# add a new file: content/sci/<pack-name>.json
npm run sync            # validate, refresh docs/CARD_INDEX.md and docs/IMAGE_PROMPTS.md
```

Every card has line art generated from its topic, so the app looks finished without any images. A card switches to a real picture as soon as `src/assets/cards/<card id>.webp` exists. `docs/IMAGE_PROMPTS.md` has a ready-to-paste prompt for each card that still needs one, and `npm run images` compresses what you save into `image-inbox/`.

## Built to grow

The deck can reach many thousands of cards without slowing the app:

- The app ships with only a small index of card ids. Card text is fetched in packs of up to 50, just before it is needed, and then cached for offline reading.
- The feed adds cards to the page in batches as you swipe.
- New content arrives as new files, so two contributors never edit the same file, and a deploy only downloads the packs that are new.
- A validator rejects malformed cards, duplicate ids, duplicate titles and characters the fonts cannot show before anything is deployed.
- A nightly quality-control run (`qc/NIGHTLY.md`) looks for reworded duplicates, reads new cards closely, checks their facts and logs what it changed in `qc/LOG.md`. `npm run qc` runs the automatic part on demand.

## Where things are

```
content/
  topics.json             topics, their colours and line-art style
  pack.schema.json        the card format and its limits
  <topic>/*.json          the cards, in packs
src/
  lib/deck.ts             card index and on-demand pack loading
  lib/feed.ts             card order: unread first, topics spread out, pauses
  lib/storage.ts          progress, saved cards and streak (localStorage)
  components/Feed.tsx     the swipe feed
  components/Card.tsx     one card
  components/CardArt.tsx  picture, or generated line art when there is none
  lib/insights.ts         what the reader likes, worked out on the device
  lib/api.ts              client for the server (sign-in, sync, people)
  components/YouPanel.tsx the reader's page: time, likes, links to the rest
  styles.css              all styling
  lib/native.ts           messages to and from the iOS and Android shell
mobile/                   the iOS and Android app: a web view around this web app
server/                   accounts, sync, people matching (runs on Railway)
scripts/
  lib/deck.mjs            reads and validates content/ (shared by everything)
  lib/vite-deck.mjs       build plugin: card index, trimmed packs
  qc.mjs                  quality scan: likely duplicates, misfiled cards, style slips
  build-native.mjs        the web app as one file, for the app and for its updates
  *.mjs                   check, list, image prompts, image optimiser
qc/
  NIGHTLY.md              what the nightly quality-control run does
  state.json              which pairs were ruled on, when each card was last read
  LOG.md                  what each run changed
```

The app name is set in four places: `APP_NAME` in `src/App.tsx`, the manifest in `vite.config.ts`, `index.html`, and `mobile/app.json`.

## The server and Google sign-in

Accounts, sync, people matching and feature requests are handled by a small API in `server/`, running on Railway with a Postgres database. The app finds it through `VITE_API_URL` in `.env.production`. Delete that line and the app builds with no accounts at all.

Sign-in stays switched off, and hidden in the app, until the server has a Google client id and secret. To switch it on:

1. In Google Cloud Console, create a project, then **APIs & Services > OAuth consent screen**: choose External, give the app a name and your email, and add the scopes `openid`, `email` and `profile`.
2. **APIs & Services > Credentials > Create credentials > OAuth client ID**, type **Web application**. Under **Authorised redirect URIs** add exactly `https://api-production-3ea7ab67.up.railway.app/auth/google/callback`.
3. In Railway, open the `lumen` project, the `api` service, **Variables**, and add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` with the two values Google shows. Railway redeploys by itself.
4. While the consent screen is in Testing, only the Google accounts you list as test users can sign in. Press **Publish app** when you want anyone to be able to.

Feature requests land in the `feature_requests` table of the Railway database (Railway > `lumen` > Postgres > Data).

## Before making it public

- Re-verify facts against primary sources. Every card names its source, but the starter deck was written in one pass and has not been independently fact-checked. The same goes for cards added by any AI assistant.
- Check the usage terms of the image tool for commercial use of generated pictures.
- Write a short privacy policy page and link it from the Google consent screen. The app's own privacy page (You > Your data and privacy) says what is stored; Google asks for a public address.
- People matching shows a name, photo and top topics to other opted-in readers. Before strangers use it, add a way to block or report someone. Both app stores require this of any app where people can find each other.
- The stores each ask for a public privacy policy address, screenshots and a description. Apple also reviews whether an app built around a web view offers enough beyond the website; the offline deck, share sheet, haptics and native sign-in are the answer to that, and it is worth saying so in the review notes.
