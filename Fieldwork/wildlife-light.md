# What makes a moving animal look real?

The biggest change shows up as the elephant turns. Her forehead flows into the trunk and the wrinkles follow the bend. The calf’s trunk passes between her tusks. The lower lobe of the ear now keeps moving for a moment after the upper edge turns back. The upper legs still look stiff from behind.

The animals are live, skinned Three.js meshes. You can pause, orbit and walk away. All pictures below come from the game. The game renders the animals directly. The comparison films and test captures stay outside the shipped game.

[Watch all eight game comparisons](wildlife/Comparison.mp4)

| Original game | New animals in the original light |
|---|---|
| ![Mother passing, original view](wildlife/mother-before.jpg) | ![Same pose with revised head, ear and trunk](wildlife/mother-fixed.jpg) |
| ![Old zebra stripes](wildlife/mare-before.jpg) | ![New neck, barrel and foal stripes](wildlife/mare-fixed.jpg) |
| ![Original browsing giraffe](wildlife/browse-before.jpg) | ![New patch pattern and muzzle at the same instant](wildlife/browse-fixed.jpg) |
| ![Original leopard](wildlife/leopard-before.jpg) | ![Leopard with the revised muzzle and eyes](wildlife/leopard-fixed.jpg) |

For those pairs I used the same seeded replay, time, lens settings, camera path and hour of day as [the starting build](https://github.com/ijindal1/masai-mara/commit/9a909fc48e1980c676fd094ef604a78cb3b24f96). They test the revised animals and their contact with the ground. The views below include the new cinematography.

| Meeting at 10.3 seconds | The grazing height at 7.1 seconds |
|---|---|
| ![Elephants meeting in morning light](wildlife/greeting.jpg) | ![The giraffe feeding under the thorn tree](wildlife/leaves.jpg) |

## What I learned from other Astra projects

I screened 223 entries tagged [open source](https://astra-games.ycombinator.com/browse?tag=open-source) and 187 tagged [nature](https://astra-games.ycombinator.com/browse?tag=nature) in the YC gallery. The lists overlapped on 48 entries with source links. YC classified 31 of those as games, 13 as scenes and four as videos. [Masai Mara](https://astra-games.ycombinator.com/g/masai-mara-1ra) was in the scene group. I used the titles and descriptions to choose projects, then read selected implementations and maker notes.

| Project | Technique | Experiment in the Mara |
|---|---|---|
| [Monsoon](https://astra-games.ycombinator.com/g/monsoon-the-islands-we-caught-2om) | The developer [relaxes weights across neighbouring triangles](https://github.com/gowtham0992/monsoon/blob/9ac86f5f0b4cec89f9a556f6d915a0a1cb9428aa/src/mio.mjs#L54) and [measures stretch after posing](https://github.com/gowtham0992/monsoon/blob/9ac86f5f0b4cec89f9a556f6d915a0a1cb9428aa/tools/checkPose.mjs). | Sweep the full replay. Keep the middle of the belly attached to the torso when opposite knees compete for the fourth available joint. |
| [Bloom](https://astra-games.ycombinator.com/g/bloom-1xj) | Its [offline lighting tool](https://github.com/PallavAg/bloom-woolen-world/blob/be6d376e87b141282d7ee442d70b2b8987cfa9a0/BuildTools/soak.cpp#L22-L61) traces the sky, reflected light and sun through a woollen scene. | Trace short rays on the resting animal. Use the result to shade the skylight under the jaw, legs and ear. Direct sunlight and cast shadows stay live. |
| [Birdwatching at Pallikaranai Marsh](https://astra-games.ycombinator.com/g/birdwatching-at-pallikaranai-marsh-1zi) | The project [models species at two resolutions](https://github.com/venkatchm/birdwatching/blob/c7e17ae2371ff655e87faccb7b6b314f04cfd913/docs/ASSETS.md#L28) and [filters fine marks in screen space](https://github.com/venkatchm/birdwatching/blob/c7e17ae2371ff655e87faccb7b6b314f04cfd913/src/render/shaders/bird.frag.glsl#L18-L26). | Keep the silhouette in geometry and soften the high-frequency trunk creases as they get smaller than a pixel. |
| [Hundeskoven](https://astra-games.ycombinator.com/g/hundeskoven-22s) and [Midnight Meow](https://astra-games.ycombinator.com/g/midnight-meow-25z) | The [dog game's maker](https://github.com/scyheidekamp/hundeskoven) describes adjusting paws and tail. The [cat game](https://github.com/xjack913/jiufen-meow/blob/main/src/actors.js#L329-L346) samples the terrain at the moving paw. | Read the same joints used by the footprints. Fade the tight contact shadow on lift and test the raised paw at 5.5 and 8 seconds. |

The most useful idea was to test the mesh through the whole motion. Shading can hide a crease at one angle. Measuring the edges caught the same crease when the leg swung through the other side. The close-ups also exposed problems that better lighting could not solve, especially the leopard’s jaw and the junction between the elephant’s forehead and trunk.

The code and artwork in this experiment were built for this game. The repositories above are technical references. The new coat maps are original generated texture studies mapped to the resting surfaces.

## What changed in the animals

- **Elephant.** A continuous forehead leads into a jointed trunk. The fold spacing draws on [Schulz and colleagues’ measurements](https://pmc.ncbi.nlm.nih.gov/articles/PMC11461087/). Their African elephants averaged about 83 major dorsal creases, packed closer near the tip. The shader varies the spacing and softens the calf’s skin. The ear, nails, eyelids, tusks and tail have separate geometry.
- **Zebra.** The foal gets a different silhouette and warmer stripes. [San Diego Zoo](https://animals.sandiegozoo.org/animals/zebra) describes the soft brown stripes and unusually long legs of a young foal. The biggest remaining issue is the transition between the flank and the procedural leg stripes.
- **Giraffe.** The jaw, brow, ears and muzzle carry more detail. The irregular patch edges follow the [Giraffe Conservation Foundation’s Masai pattern guide](https://giraffeconservation.org/wp-content/uploads/2016/03/GCF-Spot-Pattern-Poster-2022-LR.pdf). A second replay keeps both animals in the distance to test the silhouette.
- **Cats.** The cub has softer, longer hair and its own spots. Light follows the direction of the mane. The face still needs finer short hair in shadow. The first attempt at the leopard used only the shared shading and had little effect. The second gave her a longer bridge, a narrower chin, curved whiskers and a fuller wrist. I tried nine views of the same approach and jump, then picked one that keeps both paws in frame at the start.
- **Hippo.** The eyelids close on the way up. Both eyes open again as the head clears the surface. The lower camera shows the muzzle and the reflection around it.

## Does the skin move better?

I compared two ways of assigning vertices to joints on **the same revised geometry**. The control uses the original five smoothing passes. The candidate gives shorter edges more influence, keeps the centre of the belly with the torso and relaxes the weights over 43 passes. The solver preserves the low joints and normalises the four largest influences. This is a test of the combined change.

Each sample measures one edge of a moving triangle against its own resting length. An extreme event means the length dropped below half or rose above double. At 30 samples per second, across six encounters and ten animals, the count fell from **929,668 to 206,068 out of 204,507,682 samples** per run. That is a **77.8% reduction**. The samples repeat across frames. This is a deformation diagnostic and gives no perceptual realism score.

| Subject | Five passes | Revised weights | Peak stretch, control → revised |
|---|---:|---:|---:|
| Mother elephant | 0.359% | 0.047% | 5.07× → 2.98× |
| Calf | 0.431% | 0.080% | 5.60× → 3.19× |
| Mare | 0.194% | 0.025% | 4.08× → 2.05× |
| Foal | 0.273% | 0.139% | 3.17× → 2.01× |
| Male lion | 1.247% | 0.262% | 9.41× → 4.72× |
| Lioness | 1.548% | 0.599% | 3.49× → 2.14× |
| Cub | 1.012% | 0.359% | 23.01× → 3.87× |
| Browsing giraffe | 0.003% | 0% | 1.69× → 1.40× |
| First giraffe at dusk | 0.364% | 0.002% | 4.32× → 2.34× |
| Second giraffe at dusk | 0.302% | 0.001% | 4.35× → 2.36× |

The [measurement tool](../tools/measure-skin.mjs) uses the largest continuous surface of each animal. It excludes detached hair, eyes, claws and edges shorter than 8 mm in model space. A remaining outlier occurs on the male lion at 6.07 seconds. The [elephant gait test](tests/elephant-gait.mjs) separately measures approximate clearance between cross sections of the mother's tusks and calf's trunk. The minimum sampled gap during the greeting was 9.2 cm.

## Does the lower ear follow the flap?

The first rig flexed each fan at three joints. The outer edge moved almost in unison with the lobe. I split the fan into upper and lower rows. I kept the same surface and bind pose throughout this test and tracked the mother and calf in the family replay. A six-joint trial moved the lower edge more freely but pulled too hard near the jaw. Moving the fixed region up toward the temple and spreading the rotation across the width of the fan gave a better result.

This test measures **only the ears**, including the rolled edge. The threshold is tighter here. A large change means an edge fell below 80% or rose above 120% of its resting length. I sampled 20,276,074 edge lengths at 30 Hz, with the same 8 mm cutoff as the body test.

| Trial | Large changes |
|---|---:|
| [Three joints per ear](https://github.com/ijindal1/masai-mara/commit/7b15fbb2bde9b676525a70e6bdd283d465321717) | 12,273 |
| First six-joint trial | 47,499 |
| Final six-joint rig | 1,176 |

The first six-joint trial was discarded. To compare the two saved versions, run `SAMPLES=30 npm run measure:skin -- --ears` in each checkout. The gait test also tracks two vertices relative to the head in the flaps near 5.6 and 11.7 seconds. The lower edge reaches its forward limit four and five frames after the upper edge, respectively. Those timings are an animation choice. They do not establish biological accuracy.

## What it costs

The [offline bake](../tools/bake-skins.mjs) uses [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) to test visibility. It sends 64 cosine-weighted rays per eligible surface point, 12 on dense locks of mane. The browser reads one byte per vertex for local shade. The packed file covers 19 meshes and 691,116 vertices plus five tables of joint weights. It is about 721 KiB compressed. The complete web package grew from 50.2 to 54.8 MiB, mostly from the new textures.

Baked shade has a limit. It follows the moving skin, so an ear that swings away cannot uncover every patch of its own resting shadow. The limited ray distance and live sun help. I tried six times of day, eight camera positions and three aperture settings on the elephant encounter. A side view gave the mother a strong profile but hid part of the calf behind the tusk. I kept the original horizontal position, raised the camera from 1.09 to 1.74 metres and moved the encounter from 17:15 to 07:38. The final replays use a simulated f/2.05 for pairs and f/1.78 for a single subject. Ordinary driving keeps the existing lens.

Opening a replay used to ask the GPU to prepare shaders for the camp and jeep as well. In a Mac WebKit test at 390 × 844, I opened the elephant link and advanced to 10.3 seconds. I counted 201 WebGL program links with the original loading sequence and 47 when I skipped the opening shaders. This measures the amount of work requested. Startup times varied with the cache. The regular title screen still prepares the opening scenes.

## Reproduce the tests

Run from the game root with Node 24 or newer. Install Chrome for the interactive checks.

```sh
npm ci
npm run test:skins
SAMPLES=30 npm run measure:skin -- --control
SAMPLES=30 npm run measure:skin -- --check
SAMPLES=30 npm run measure:skin -- --ears --check
npm test
npm run build
npm run test:elephants
npm run test:elephants -- --phone
npm run test:wildlife
npm run test:wildlife -- --phone
npm run test:hunt
npm run test:photo
npm run test:playback -- --full --frames
npm run test:playback -- --full --frames --phone
```

Use `npm run bake:skins` after a mesh or weighting change. Use `npm run bake:skins -- --force` to trace every surface again. The default regression test samples at 8 Hz. For one encounter, run `SAMPLES=30 npm run measure:skin -- family`.

Open `Play Masai Mara.html` and choose the elephant encounter. Pause at 10.3 seconds, swing the camera to the other side of the pair and rewind. For the other subjects, use the wildlife replays in the trip menu. The phone checks emulate touch and viewport size.
