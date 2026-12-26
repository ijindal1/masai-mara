# Masai Mara

A first-person safari inspired by a visit to Kenya in 2016. Start at Sekenani Gate, take the wheel or ride with Naserian, visit camp, and watch the river from the jeep or from the air. The animals move on a shared clock. Encounters change with light, rain and season. The people, dialogue, camp interior and wildlife encounters are imagined.

## Play

Use a browser with WebGL 2 and hardware acceleration. Drag or swipe to look around. As a passenger, use the arrow keys to look in any direction. R faces forward. Open the map to travel instantly or follow a road. Try **Menu → Activities → Wait for a crossing** to visit the Mara River. If you pass a visible herd, **Look back at the herd** turns the view and **Watch the crossing** raises binoculars.

Progress and photographs stay in the current browser. A visit saved in the offline file and a visit on the website use separate browser storage.

## Run locally

Use Node 24, npm and a recent browser.

```sh
npm ci
npm run dev
```

## Build

- `npm run build` produces both versions.
- `npm run build:offline` creates **Play Masai Mara.html**. The older file name is also written for existing bookmarks.
- `npm run build:web` writes the static version to **dist/**. The target is **https://ishita.space/masai-mara/**. Copy the contents of this directory to **public/masai-mara/** in the personal site. The rest of the website is a separate project.
- `npm run preview` runs the production game at **/masai-mara/**.

Only the web output belongs on the public site. It has a noindex directive for playtesting. Anyone with the URL can open the game. The build includes no user saves, reference photos, videos or project notes. It needs no credentials.

## Verify

`npm test` exercises the camera and crossing simulation. After building, use `npm run test:desktop`, `npm run test:mobile` and `npm run test:journey` with Google Chrome installed. The isolated browser tests cover looking behind the jeep, wildlife focus, Naserian’s replies, controls and resuming a visit. Mobile testing emulates touch and viewport size.

The simulation is for storytelling and is unsuitable for real-world navigation. The map, sky, terrain, character assets, fonts and Three.js credits are in **About the route and credits** and in the generated **dist/NOTICE.txt**. The two accompanying data exports retain their respective licences.

## Website play counts

The production web build adds a first-party counter in `tools/website.mjs`. The site accepts anonymous snapshots at `/api/mara/visit` through a Pages Function in the website repository. There is no statistics service required to play and the standalone game never loads the counter.

Each page opening has its own in-memory key. Reloading starts a new visit. A safari starts after input leads to a rendered play frame. The preview does not count. The clock excludes hidden tabs, blocking dialogs and inactivity after three minutes without input. A fresh action resumes the clock. It also records binocular raises, whether an animal came into focus, photos taken, night drives, balloon rides and river encounters. The source is a short category from a known campaign tag or the referring domain. No photos, notes, usernames or raw URLs are sent. Global Privacy Control, Do Not Track and `?analytics=off` disable collection.

Run `node tools/visit.test.mjs` with Node 24 or newer to verify the counter. Use `?mara_check=1` when testing a web build against the Pages Function. This flags the run for exclusion from all play reports. The server and SQL checks are in the website repository.
