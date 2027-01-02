# Masai Mara

[**Play in your browser**](https://ishita.space/masai-mara/) · [Follow the lioness](https://ishita.space/masai-mara/#hunt) · [Meet the elephant family](https://ishita.space/masai-mara/#elephants) · [Prompts on Astra Games](https://astra-games.ycombinator.com/g/masai-mara-1ra#prompt)

[![View from the jeep in Masai Mara](studio/public/land/opening.jpg)](https://ishita.space/masai-mara/)

I went on safari in Kenya in 2016. Ten years later I tried to build the trip I remembered with GPT-6.3 Astra in Codex. I wanted you to be able to miss the animals. I got so lost looking for them that I eventually asked Codex where they were.

We kept the herds on a shared clock and changed the map. You can follow a lead, drive off on your own or ride with Naserian. The roads, elevation and land cover draw on geographic data. The people, dialogue, camp interior and encounters are imagined. This is an independent recreation for storytelling.

| [The lioness hunt](https://ishita.space/masai-mara/#hunt) | [Elephants and calf](https://ishita.space/masai-mara/#elephants) | [Mara River](https://ishita.space/masai-mara/) |
|---|---|---|
| ![Hunt](studio/src/frames/hunt.jpg) | ![Family](studio/src/frames/replay-family.jpg) | ![River](studio/src/frames/river.jpg) |
| Switch between the hunter and the first zebra to see her. | Orbit the moment the mother and calf touch trunks. | Choose **Step into a photograph** to reframe the crossing. |

## Wildlife in motion

[See the controlled animal comparisons and reproduce the measurements](Fieldwork/wildlife-light.md). The study follows ten animals through six replays and looks at how the skin moves over the joints. It also separates model changes from the effect of the camera and time of day.

## What changed after the first safari

I used Three.js and Web Audio to build the first version over five days and at least 68 builds. The second pass focused on what happens between animals and what happens between footfalls. Here are two experiments against the [December 26](https://github.com/ijindal1/masai-mara/tree/d046d56) and [December 30](https://github.com/ijindal1/masai-mara/tree/3faff4f) snapshots. The hunt is new in the latter.

### One zebra got the warning 330 ms earlier

[Watch the 17-second overhead comparison](https://github.com/ijindal1/masai-mara/raw/main/Fieldwork/Hunt.mp4) · [Experiment](Fieldwork/hunt-range.mjs) · [Pursuit solver](studio/src/hunt-sim.js)

At 5.20 s, zebra 1 spots the lioness. A neighbour can react to a change in posture within a fixed radius. The reaction delay depends on distance, orientation and individual phase. We vary that radius while keeping the same ten zebras, terrain, initial poses and chase rules.

| Neighbour radius | Who warned zebra 6 | Time of warning | Final target | Smallest gap to current target |
|---|---|---:|---|---:|
| 11.0 m | Zebra 3 | 6.144 s | Zebra 8 | 5.13 m |
| **11.3 m (shipped)** | Zebra 3 | 6.144 s | Zebra 6 | **3.88 m** |
| 11.5 m | Zebra 1 | 5.813 s | Zebra 1 | 9.23 m |
| 12.0 m | Zebra 1 | 5.813 s | Zebra 1 | 9.23 m |

Zebras 1 and 6 start 11.427 m apart. At 11.5 m the warning can go directly from 1 to 6. At 11.3 m it travels through 3. Both runs alert the last zebra at 7.097 s. Only zebra 6 changes its warning time.

The lioness weighs predicted intercepts and pays a penalty for switching. At 11.3 m she switches at 10.383 s. At 11.5 m she stays with zebra 1. Block only the directed link 1 → 6 in the wider run and all 1,201 sampled states match the original. Enable just that extra link in the original and the wider run is reproduced.

We measure horizontal distance between the origins of the lioness and her current target at 60 Hz over the full 20 seconds, including deceleration. The minimum can occur after the chase starts winding down. It says nothing about physical contact. This is a sensitivity test of a staged encounter. At half range some zebras never get the cue and return invalid coordinates. We excluded that run. The video plots simulation data, including an experimental setting the game UI does not expose.

### A planted foot can still look wrong

[Watch the side-by-side stride study](https://github.com/ijindal1/masai-mara/raw/main/Fieldwork/Stride.mp4) · [Measurement](Fieldwork/stride-study.mjs) · [Gait checks](Fieldwork/tests/elephant-steps.mjs)

Both rigs walk at 1.5 m/s on level ground over a 2.35 m stride. Measure each pad bone in world space over 600 equal intervals. The biggest change is in the swing. The newer rig gives the feet more time to move forward and reshapes acceleration and braking.

| Peak forward pad speed | Dec 26 | Dec 30 | Reduction |
|---|---:|---:|---:|
| Forefeet | 9.42 m/s | 7.78 m/s | 17.4% |
| Hindfeet | 8.36 m/s | 6.62 m/s | 20.8% |

The clip renders both skinned meshes with neutral shading at the same slowed pace. Dots mark the near pads. The graph shows the faster of the two forefeet at each interval. These measurements describe one adult walk cycle. They are useful for regression testing and do not establish biological accuracy.

## Reproduce the measurements

After installing dependencies as described below, run these from the repository root in a clone with history. Choose an unused sibling directory for the earlier checkout.

```sh
node Fieldwork/hunt-range.mjs
git worktree add --detach ../mara-dec26 d046d56b7772f86e4070df5d0cd17c3a6ff6ff69
(cd ../mara-dec26 && npm ci)
node Fieldwork/stride-study.mjs ../mara-dec26
```

The hunt experiment compiles variants in memory. It checks the shipped version against the unmodified module, verifies both single-link interventions and rejects non-finite positions. To export the trajectories, append an output path to the hunt command.

## The brief I gave Astra

From the [public prompt](https://astra-games.ycombinator.com/g/masai-mara-1ra#prompt), combined from four prompts and edited for clarity.

> Open in daylight at the height of the migration. I’m in a jeep entering the reserve, on my way to check in. There are animals on both sides of the road. In the first fifteen seconds, give me a reason to ask the driver to stop.

<details>
<summary>Field guide and controls</summary>

## Play

Use a browser with WebGL 2 and hardware acceleration. Drag or swipe to look around. As a passenger, use the arrow keys to look in any direction. R faces forward. Open the map to travel instantly or follow a road. Try **Menu → Activities → Wait for a crossing** to visit the Mara River. If you pass a visible herd, **Look back at the herd** turns the view and **Watch the crossing** raises binoculars.

With sound on, you can hear individual footfalls, alarm calls and the splash of the first wildebeest. Wind moves through the grass and carries dust from the herd. Naserian occasionally speaks during drives and wildlife replays. Her short recorded reactions use a fictional voice generated with OpenAI Sound. Dialogue remains captioned. The two films on the opening screen have no narration.

Open **Menu → Wildlife replays** to watch an encounter. Drag the timeline to follow a gesture again. In **Elephants and calf**, listen for the mother’s low rumble when the calf lingers in the grass.

- In [**Male lion**](https://ishita.space/masai-mara/#lion), watch the ear closest to you as he wakes. Look for his forepaws folding under his chest before he stands.
- In **Lioness and cub**, watch the mother’s ear after the first tap. In **Zebra and foal**, watch where the mare steps when she sees the vehicle.
- In **Leopard in the branches**, follow the cat’s eyes before she drops. Try **A browsing giraffe** for a close view of the branch and **Giraffes at dusk** for a glance between companions.
- In **A leaping gazelle**, look behind the gazelle as it comes to a stop. In **Hippos at the bend**, listen for the second animal to answer across the water.

Progress and journal photographs stay in the current browser. A visit saved in the offline file and a visit on the website use separate browser storage.

Follow the lioness through the grass in [Lioness and zebra](https://ishita.space/masai-mara/#lioness-and-zebra) or watch the bull turn to meet her in [Lioness and wildebeest](https://ishita.space/masai-mara/#lioness-and-wildebeest). Choose **Play** after opening either link. These two replays follow a moving camera.

## Explore a wildlife replay

Choose **Elephants and calf** on the opening screen or in Wildlife replays. You can also open [the herd](https://ishita.space/masai-mara/#elephants) and choose **Play**. Watch the calf’s ears when its mother calls. Listen for the smaller animal’s reply as their trunks meet.

Choose **Orbit** or press **O** to pause. Drag sideways to circle the pair, drag vertically to change height, or use the arrow keys. Scrub the timeline from that angle. **Take photo** keeps the view in your field journal, where **Return to this moment** opens the same instant. **Copy link** lets someone explore that instant on their own screen. The link contains only the time and camera position in this encounter.

Choose **Resume** to follow the pair again. Choose **Orbit** a second time or press **Escape** to return to the original angle while paused. **Drive here** takes you to this stretch of road on your own safari, with its own time of day and wildlife.

You can use the same controls for these sightings. Each link opens at rest so you can choose when to begin.

- [Zebra and foal](https://ishita.space/masai-mara/#zebra-and-foal), [lioness and cub](https://ishita.space/masai-mara/#lioness-and-cub) and [male lion](https://ishita.space/masai-mara/#lion)
- [Leopard in the branches](https://ishita.space/masai-mara/#leopard) and [a leaping gazelle](https://ishita.space/masai-mara/#gazelle)
- [A browsing giraffe](https://ishita.space/masai-mara/#giraffe), [giraffes at dusk](https://ishita.space/masai-mara/#giraffes-at-dusk) and [hippos at the bend](https://ishita.space/masai-mara/#hippos)

After building the offline game run `npm run test:elephants` and `npm run test:wildlife` to exercise the camera, journal, links and return to the drive. Add `-- --phone` to either command for touch controls.

## Step into a photograph

Choose **Step into a photograph** on the opening screen. The camera follows the first wildebeest from the bank into the water in real time. Choose **Sunset** or press **L** to switch the light without changing the camera angle. Choose **Daylight** to return to the afternoon light of the river drive.

**Take photo** pauses the crossing and keeps your framing. Choose **Resume** to keep watching or **Pull back** to see the herd from above. Drag to orbit, pinch or scroll to zoom, or scrub the timeline to follow the same animal through the water. **First leap** pauses at the jump. Tap or click a wildebeest to follow it, even while time is running. In the aerial view, choosing another animal brings you down to its level. **Next animal** cycles through the full herd of 210. With reduced motion enabled, the scene starts paused and **Pull back** changes views immediately.

**View photo** returns to the captured frame. Download the JPEG or use **Copy link** before taking another photo or closing the scene. The link opens the interactive moment on the website. The address records only the version of the crossing, lighting, time, subject and camera controls. Older links still open at sunset. The camera adjusts its framing for the screen. No photograph or trip data is uploaded. This replay is separate from the journal and leaves your saved drive alone.

For an unobstructed view press H, then tap the scene to bring the controls back. Space toggles playback, P takes a photo, R returns to the first leap, M controls sound and Escape goes back. Arrow keys orbit the camera.

## The lioness hunt

Choose **The lioness hunt** on the opening screen or open [the hunt](https://ishita.space/masai-mara/#hunt). The film runs for 20 seconds. **Lioness** tracks her at ground level. **Zebra** replays the encounter from the first observer’s eye height. Switch angles at any time, drag to look around and use the timeline to rewind. After the film ends, choosing a perspective replays it. Reduced motion starts paused and skips camera transitions.

**How it happened** shows the encounter from above at half speed. Jump to the first alarm, the chase, the target change or the escape. Tap a zebra to see which animal it reacted to and the slope of its route. Solid lines trace recent movement. Dotted lines show the spread of the alarm and the routes ahead. The gold line connects the lioness to her target. The controls let you change speed again, down to a quarter of real time.

This is one repeatable, fictional encounter west of Sekenani. The starting positions are staged. The simulation uses sight direction and distance to identify the first alert, relays it to nearby animals, then scores escape paths for slope, obstructions and space between zebras. The lioness compares predicted positions and the turn needed to intercept each animal. The cameras, overhead tracks and dust all use the same simulation time. The model illustrates a possible chase and makes no claim to predict real wildlife behaviour. Both opening encounters leave your saved drive alone.

</details>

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

Run `npm run test:people` and `npm run test:people -- --phone` to meet Daniel and Naserian, follow Sian through Talek, finish a bead loop and take the group photo. In the workshop, **Watch for a while** brings the camera closer to Sian’s hands. The wardrobe uses the existing cast and new fabric patterns. [The fitting tool](tools/fit-wardrobe.py) explains how to regenerate the additional geometry from MakeHuman data. The regular build uses the included meshes.

Run `npm run test:photo` and `npm run test:photo -- --phone` against the offline build to test the opening, shutter, camera, link restoration and return to the safari. Use `npm run test:hunt` and `npm run test:hunt -- --phone` for the film, perspectives, route inspection, replay, reduced motion and return to the opening screen. The simulation is for storytelling and is unsuitable for real-world navigation. The map, sky, terrain, character assets, fonts and Three.js credits are in **About the route and credits** and in the generated **dist/NOTICE.txt**. The two accompanying data exports retain their respective licences.

Run `npm run test:playback -- --full` to watch the river, the hunt and each wildlife replay through to the end on the normal browser clock. The check restarts, rewinds and resumes each one. Use `npm run test:interruptions` to test cancelled gestures, resuming a paused frame after a graphics interruption, retrying a sighting interrupted during loading and rewinding a personal drive. Add `--phone` after the double dash for touch. Direct wildlife links start paused so the viewer can choose **Play**.

Use `npm run test:drive` to follow the ride to camp at regular speed and check the drop-off. Add `-- --full` to follow the entire road or `-- --phone` to test touch controls. Use `--reduce` to check the ride with reduced motion enabled. Add `--frames` to either check to sample the picture for blank or frozen views as well as tracking the clock. Use `--webkit` with a local Playwright WebKit installation to check a second browser engine. The ride and playback checks report frame times in milliseconds. Their results describe the browser and machine used for that run.

Reading the canvas can make the browser wait for the GPU. With `--frames`, `readMax` is the longest picture check in milliseconds. `afterRead` counts gaps above 100 ms immediately after a check. `otherMax` is the longest gap following a frame without a picture check. The overall peak includes both. Repeat without `--frames` to test the same route without readback.

Run `npm run test:rotation` to switch between portrait and landscape during a hunt, a crossing and several replays. Add `-- --reduce` to repeat the check with reduced motion and storage blocked.

After a web build, `npm run test:downloads` serves the package locally. It interrupts two downloads, checks automatic recovery, and verifies the reload button when a required file stays unavailable.

## Website play counts

The production web build adds a first-party counter in `tools/website.mjs`. The site accepts anonymous snapshots at `/api/mara/visit` through a Pages Function in the website repository. There is no statistics service required to play and the standalone game never loads the counter.

Each page opening has its own in-memory key. Reloading starts a new visit. A safari starts after input leads to a rendered play frame. The preview does not count. The clock excludes hidden tabs, blocking dialogs and inactivity after three minutes without input. A fresh action resumes the clock. It also records binocular raises, whether an animal came into focus, photos taken, night drives, balloon rides and river encounters. The source is a short category from a known campaign tag or the referring domain. No photos, notes, usernames or raw URLs are sent. Global Privacy Control, Do Not Track and `?analytics=off` disable collection.

Interactive starts from the opening screen or a photo link use the entry categories `river-photo` and `river-link` when supported by the website. The hunt uses `hunt` and both the opening-screen elephant scene and direct links to the herd use `elephants`. Other direct wildlife replays share the category `wildlife`. The counter never reads the photo fragment, camera settings or animal selections. A restored photo counts only after interaction, and only a new capture increments the photo counter.

Run `node tools/visit.test.mjs` with Node 24 or newer to verify the counter. Use `?mara_check=1` when testing a web build against the Pages Function. This flags the run for exclusion from all play reports. The server and SQL checks are in the website repository.
