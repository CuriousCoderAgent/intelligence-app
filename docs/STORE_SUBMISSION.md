# Store submission: App Store and Google Play

Everything the two store forms ask for, in the order they ask. The repository is store-ready as of the pull request that added this file. The rest (Expo project, Apple and Google records, signed builds, listings, testing tracks and submission) is done by the owner, with his sign-in and his approval at each submission.

Rules that apply to every word below:

- **Never state how many cards the deck holds**: not in the name, description, keywords, screenshots or review notes (AGENTS.md). Say "short, sourced facts", never "hundreds" or a number.
- Describe only the store build: no accounts, no people matching, no feature requests, no private topics. Those exist on the website only.
- British spelling, plain sentences, no exclamation marks, as in the cards.

## Identifiers

| | Value |
| --- | --- |
| iOS bundle ID and Android package | `com.curiouscoder.lumen`. Permanent once uploaded; change only on the owner's word, before the first upload. |
| Expo account and project | owner `curiouscoderagent`, slug `lumen` (`mobile/app.json`). `eas init` adds the project id. |
| Version | `1.0.0` (`mobile/app.json`). Build numbers are kept by EAS and raised on every production build (`mobile/eas.json`). |
| Privacy policy URL | https://intelligence-app-nine.vercel.app/privacy |
| Support URL | https://intelligence-app-nine.vercel.app/support |
| Marketing URL (optional) | https://intelligence-app-nine.vercel.app/ |
| Price | Free. No in-app purchases, no subscriptions, no ads. |
| Category | App Store: Education, secondary Reference. Google Play: Education. |

**Owner to decide before submitting:** a contact email. Both stores require one (Apple for App Review, Google publicly on the listing). Use a dedicated address rather than a personal one, and add it to `public/support.html` in the same pull request so readers can reach it too. The support page currently points to GitHub issues.

## Listing text

**App name** (App Store, 30 characters max): `Jugnu - Lumen` (the owner chose it on 12 December 2026; App Store Connect accepted it, Apple ID `6846466012`). The name under the icon on the phone stays `Lumen` (`expo.name` in `mobile/app.json`).

Google Play's title (30 max) is the same: `Jugnu - Lumen`.

**Subtitle** (App Store, 30 max): `One true idea per swipe`

**Short description** (Google Play, 80 max): `Short, sourced facts, one per swipe. No ads, no account, and it works offline.`

**Promotional text** (App Store, 170 max, can be changed without review):
`Swipe through short facts on science, space, history, money and more. Every card names its source. Free, no ads, no account.`

**Description** (both stores):

```text
Lumen is a feed of short, true facts to read in place of social media.

One idea per swipe. Each card gives you one specific fact, with the number, name or date that makes it true, and a line on why it is worth knowing. Every card names its source.

WHAT YOU WILL FIND
Science, space, history, geography, economics, politics and how institutions work, technology, engineering, maths, sociology, self-development and general knowledge, with plenty about India and the wider world.

HOW IT WORKS
- Swipe up for the next card. Cards you have not seen come first, and topics are mixed so the feed never feels samey.
- Choose the topics you want, or read them all.
- Like and save the cards you want to keep, and share any card in a tap.
- Test yourself: now and then Lumen asks a quick question about a card you read a few swipes earlier. Recalling a fact is what makes it stick.
- See your reading time, streak and favourite topics on your own page.
- A natural stopping point every ten cards, because the goal is to learn something, not to keep you scrolling.

PRIVATE BY DESIGN
No account, no ads and no tracking. Everything Lumen remembers stays on your phone.

WORKS OFFLINE
Every card is inside the app. New cards and corrections arrive quietly whenever you are online.
```

**Keywords** (App Store, 100 characters, commas without spaces, the name's words are already counted):
`facts,trivia,learn,science,history,space,knowledge,quiz,daily,curious,economics,geography,offline`

**What's New** (first version): `First release.`

**Copyright** (App Store): `2026` followed by the owner's name or company, as it appears on the Apple Developer account.

## Age rating

The app shows plain-text facts and short multiple-choice questions on them. There is no user-generated content, chat, web browsing, purchases or advertising.

**Apple** (App Store Connect, Age Rating): answer **None** or **No** to every question. Expected result: 4+.

| Question | Answer | Why |
| --- | --- | --- |
| Violence, sexual content, profanity, horror, drugs, alcohol, tobacco, gambling, mature themes | None | Factual text only. Some history cards mention wars or crimes in a sentence of fact, with no depiction. |
| Medical or treatment information | None | Cards describe what studies found and never give medical advice (AGENTS.md). |
| Contests, simulated gambling | None | The quiz has no prizes or stakes. |
| Unrestricted web access | No | The app shows only its own pages. A link (privacy policy, help) opens the phone's browser. |
| User-generated content, messaging, social features | No | None in the store build. |
| Age assurance, parental controls, location sharing | No | |

**Google Play** (IARC questionnaire): category **Reference, News or Educational**. Answer **No** to violence, sexual content, language, controlled substances, gambling, user interaction, sharing location, purchases and personal information sharing. Expected result: Everyone (PEGI 3).

**Google Play target audience**: 13 and over (tick 13-15, 16-17, 18 and over). Under 13 would bring in the Families policy, which the app is not designed for. Answer **No** to "Could your app unintentionally appeal to children?". It is a text app with no characters or games.

## Privacy answers

What the store build stores, and where:

| What | Where | Leaves the phone? |
| --- | --- | --- |
| Cards read, liked and saved; chosen topics; reading time per day; first-run flag | On the phone: the web view's local storage, with a backup copy in the app's own storage (AsyncStorage) | No |
| Quiz answers | Not stored. The running tally is forgotten when the app closes. | No |
| Requests for new card content | The app downloads `native/version.json` and `native/app.html` from the website (Vercel). The hosting provider's standard logs record IP address and device type. Nothing about the reader is sent. | Only as an ordinary web request |
| Shared cards | Through the phone's own share sheet, to the app the reader chooses | Only where the reader sends it |

There is no account, analytics SDK, crash reporter, advertising SDK or third-party script in the app. The iOS privacy manifest (`ios.privacyManifests` in `mobile/app.json`) declares no tracking and no collected data, plus the required-reason APIs used by React Native, AsyncStorage and Expo.

**Apple App Privacy** (App Store Connect, App Privacy):

- "Do you or your third-party partners collect data from this app?" **No, we do not collect data from this app.**
- Result: the listing shows "Data Not Collected".
- Tracking: **No**.

**Google Play Data safety**:

- "Does your app collect or share any of the required user data types?" **No.**
- (If the form still asks) data encrypted in transit: **Yes** (every request is HTTPS). Way to request data deletion: **not applicable, nothing is collected**. The app's own "Erase this device" clears everything on the phone.
- Account creation: **No accounts**, so no deletion URL is needed.

**Google Play other declarations**: Ads: **No**. Government app: **No**. Financial features: **No**. Health: **No**. News app: **No** (educational reference). Permissions: only `INTERNET` and `VIBRATE`, neither sensitive.

**Export compliance** (Apple): the app uses only standard HTTPS. `ITSAppUsesNonExemptEncryption` is already `false` (`ios.config.usesNonExemptEncryption` in `mobile/app.json`), so App Store Connect will not ask.

## Review notes

Paste into App Store Connect (App Review Information, Notes) and Google Play (App access: "All functionality is available without special access").

```text
Lumen is a reading app: a feed of short, sourced facts, one per swipe.

No sign-in. The app has no accounts, so no demo account is needed. Every feature is available from the first launch: tap "Start reading" on the welcome screen.

What the app does on the phone, beyond the website:
- The whole card library is stored inside the app, so it works fully offline. To test, turn on Airplane Mode and relaunch: every card, picture and feature still works.
- Native share sheet: the share button on any card opens the system share sheet.
- Haptic feedback when liking (double-tap a card) or saving a card.
- Android: the system Back button closes panels and then leaves the app.
- Reading progress is kept on the device, with a native backup copy, and never leaves it.
- "Test yourself": every so often, a multiple-choice question on a card read a few swipes earlier.

Content updates: when online, the app may download updated card content and corrections for its next launch. These updates add and correct facts; they never add features or change what the app does. New features are submitted as App Store updates.

Privacy policy and help open in the device's browser from the "You" page (person icon, top right).
```

## Screenshots

Take them on a real build (TestFlight, or the simulator build from `eas build --profile simulator`). In the iOS simulator, read a dozen cards first so the You page has a week chart and favourite topics.

**Sizes:** Apple needs the 6.9-inch iPhone set (1320 x 2868 or 1290 x 2796); the app is iPhone-only (`supportsTablet: false`), so no iPad screenshots. Google Play needs at least two phone screenshots (1080 x 1920 or larger, 9:16), a 512 x 512 icon (`public/icon-512.png`) and a 1024 x 500 feature graphic.

| # | Screen | How to reach it | Caption |
| --- | --- | --- | --- |
| 1 | A card with a picture | Swipe until a card with a picture appears. Good ones: Lake Baikal (`geo-lake-baikal`), Jupiter's storm (`space-great-red-spot`), mitochondria (`sci-mitochondria-origin`), Australia wider than the Moon (`geo-australia-wider-than-moon`) | One true idea per swipe |
| 2 | Test yourself, answered | Comes after the fifth new card in most runs of ten; keep swiping if it does not. Answer it. | Remember what you read |
| 3 | Topic picker | Sliders button, top right | Read what you are curious about |
| 4 | You page | Person button, top right, after some reading | Your streak and favourite topics |
| 5 | Ten-card checkpoint | After the tenth new card | Built to stop, not to keep you scrolling |
| 6 | A card from India or Asia | For example the Rajya Sabha, Hampi or Ramappa cards | The whole world, not only the West |

Do not screenshot: the end-of-deck card (it counts cards read today, which invites questions about deck size), any website-only screen (sign-in, People like you, Request a feature), or a card with no picture as the first screenshot.

## Before each submission

1. `main` holds the build to submit. The production build (`eas build --profile production`) bundles the deck from the repository at build time.
2. Check the policy and help pages load: https://intelligence-app-nine.vercel.app/privacy and https://intelligence-app-nine.vercel.app/support
3. If anything in "Privacy answers" has changed (a new storage, a new network service, an SDK), update the forms, `public/privacy.html` and this file together.
4. After release, keep to the over-the-air rule in AGENTS.md: content and fixes only. A feature change is a new store build with `BRIDGE` raised.
