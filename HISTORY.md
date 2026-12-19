# Project history

For each meaningful iteration, record the prompt or a representative excerpt, what changed and why, the evidence checked, and whether the result is local, published, or owner-accepted. Dates below are Pacific time; evidence directory names use UTC.

## W1 — Lock Nine: Last Shift

The original kickoff for the first iteration:

```text
/fleet Read ./GAME-ENGINE-PLAYBOOK.md. Plan and implement W1, Lock
 Nine: Last Shift, in this directory. Use the long W1 kickoff as your brief
 without launching a second orchestrator.
 First give me a short plan: who owns each part, what will run locally at each
 checkpoint, and what evidence would make QA reject it. Then execute in this
 same session; don't stop at the plan or wait for feedback on the graybox.
 Sequence: playable graybox -> working basin optics -> dressed room -> independent
 review of the release build. Keep each checkpoint playable. Fix failed shots
 before adding scope. Only the owner can approve W1; don't infer approval or move
 on to actors, a second genre, W2/W3 or publishing. Those prompts are backlog.
```

### 2026-12-13 — Graybox to first release candidate

The kickoff prioritized a playable room over a reusable engine in the abstract. The graybox established the first-person route, collision, pause/reset, and exactly one relay activation in a 60 Hz C# simulation running in browser WASM. TypeScript and Three.js handled input and presentation; Kestrel served the game at root or a configured subpath.

The first locked optics pass proved refraction and cast shadows, but rejected weak caustics, an indistinct louver reflection, and barely visible color bounce. We fixed those shots before dressing: focused the transmitted sunlight on the floor, placed the broken louver tooth where its reflected edges could actually be seen, and enlarged the sunlit enamel donor and brought it nearer the shaded stair receiver. The original thresholds stayed in place. The dressed hall used original materials and retained the graybox route.

Independent QA passed the five optical checks, both Kestrel mounts, and a 19.6-second walk. The 720p High test on Chrome 158 and an RTX 3070 measured 16.7 ms median and p95. The local Docker smoke was unmeasured, the Afterlight comparison remained open, and the owner did not approve W1.

### 2026-12-13 — GitHub and GHCR

The owner asked to push to `long2know/game-engine` and get GHCR publishing working with `BASE_URL`, then clarified: “Not :preview... should always publish as :latest”. The initial source landed in `d744470`. The [first successful publication](https://github.com/long2know/game-engine/actions/runs/49200713726) used `:preview` from `0d54bc0`. The [replacement publication](https://github.com/long2know/game-engine/actions/runs/49206053007) used `:latest` from `ddc18da`, plus a commit tag identifying the same image.

The publish job releases the same non-root image tested at `/` and `/games/lock-nine/`; ordinary pushes and pull requests only verify. The public `:latest` digest for that run was `sha256:25b65fae3a3f95613a00b402b3025a884a96f2219d13449490190aca739a0400`. Production uses `/game-engine`; a clean browser confirmed the no-slash request redirects to `/game-engine/` and loads Lock Nine. These checks established deployability, not visual approval of W1.

### 2026-12-13 — Lighting and material iteration

> Continue to work on the W1 sign-off. I'd like way more detail in the textures, lighting, etc more similar to https://afterlight-piscine-des-ormes.openai.chatgpt.site/ in terms of quality.

We replaced hand-tuned material fill with visibility-sampled skylight through the actual openings, then used three diffuse bounces, contact occlusion, and directional probes to light the room and curved props. The same geometry gained chipped enamel, concrete and plaster variation, wet grout, a recessed window, and layered structural details. We fixed the bright roof seam and softened the basin reflection rather than changing the locked proof angles.

The same stair crop gained 11.6 blue-channel levels with bounce enabled, versus 3.4 before; the control barely changed. Independent QA passed every measured check. High timing remained 16.7 ms median and p95, while cold transfer grew from 4.64 MB to 5.90 MB. Same-pose before/after stills are in `artifacts/review/w1-before-after/` (before on the left). This candidate was not published.

### 2026-12-13 — Reactive survey showcase

> We should be working toward GTA 6 realism and open world concepts... and borrow from the various decompilation projects for open world games.
>
> I want a demo that has "wow factor."

The broader brief called for realistic lighting and physics, moving people and animals, and eventual support for flight, racing, FPS, and platforming. We launched Poly Vector Racer's Air Tag Duel and reviewed public world-cell and actor-lifecycle references from ZeldaRET and OpenMW without copying code or assets. The linked IGN roundup was identified, but playback was not verified. Rather than claim the broader engine was built, we used one room to prove actors and physics responding to play.

The relay starts a patrol drone. A survey puck launched with **Q** uses swept collision and transfers momentum to the orange float, and the drone redirects its scan to the contact. Actors have zone-scoped identities and are rendered from managed snapshots. A layered canal vista adds exterior depth without opening a second playable zone. The first action view made the float hard to read, so we added contact grounding and a responsive scan light, then reran the full release checks.

Independent QA passed live survey play, both Kestrel mounts, and all five optical checks. The fixed survey replay registered contact at tick 461 at both 30 and 144 Hz. The separate 720p High walkthrough measured 16.7 ms median and p95; the cast itself was not separately profiled. The final packet includes `survey.webm` (contact near 11 seconds) and `walk.webm`. Deep stair shadows and occasional basin glare still hide detail. The exact Docker image smoke and Afterlight comparison remain open; the owner has not signed off. This work remains local and does not change GHCR `:latest`.

### 2026-12-13 — Canal intake, atmosphere, and .NET 11

> Consider our rendering engine probably needs to support other effects like cloud, fog, water, etc.
>
> When you're done with this pass, update to .NET 11... And go ahead and publish the latest image..

The supplied Afterlight still showed warm shafts through cool space, contrast between near and distant silhouettes, and wear concentrated along used and wet edges. A live Afterlight walkthrough was not verified. We also viewed official stills: [God of War](https://blog.playstation.com/2018/09/28/the-art-of-the-scene-cinematic-challenges-in-god-of-war/) framed a warm focal point through dark foreground material; [Ghost of Tsushima](https://blog.playstation.com/2020/07/09/crafting-the-world-of-tsushima/) used a dominant autumn palette and a clear route; [Hellblade](https://news.xbox.com/en-us/2018/12/19/10-things-hellblade-xbox-one/) separated wet reflecting surfaces from a hazy background; [Okami](https://store.steampowered.com/app/587620/Okami_HD/) used readable silhouettes and selective detail; [The Witcher 3](https://store.steampowered.com/app/292030/The_Witcher_3_Wild_Hunt/)'s updated still separated foreground plants, terrain, and distant mountains. These are art-direction comparisons, not claims about rendering internals. No external reference images ship with the game.

The relay now fills the inspection basin from the canal inlet and settles at a recirculation level. Local sun haze, layered clouds, and maintenance wear give the existing hall more depth. Added fixed-step jumps, hold-to-crouch with overhead clearance, and a fictional handheld survey caster that moves two calibration props. Water and cast state remain replayable; the locked optical proofs and the gameplay walk are tested separately. The managed projects, debug paths, CI SDK pin, and container bases moved from .NET 10 to .NET 11.0.101 / ASP.NET 11.0.1 after the feature checkpoint.

The frozen Kestrel candidate passed both mounts, all five optical checks, the survey run, and the same-pose basin height and inlet measurements. The High preset at 720p on Chrome 158 and an RTX 3070 measured 16.7 ms median and 16.8 ms p95. The matched stills and three fill states are in `artifacts/review/intake-before-after/`. The raw capture is under `artifacts/review/8cb42e3a04d6d9e09200e4786589151b852ff4c700c42560d2dcddbe4533efc7/2026-12-14T07-51-33-286Z-6bea5aac/`. The public image is released separately after a non-root container smoke at both mounts. Neither validation establishes Afterlight parity or owner acceptance.

### 2026-12-14 — Basin jump regression before publishing

Independent play rejected the first intake candidate: jumping over the west rim landed the player on the old invisible walk blocker above the water and could strand them at the south rim. We moved support to the actual shallow floor and kept the visible rims non-step. A new native and WASM replay proves the west rim stops a walking player, a jump lands on the submerged floor, the player can walk there, and a second jump returns to the dry deck. Publication was held until the corrected build.

Independent QA reproduced the original jump and verified walking on the floor, jumping back out, and casting at the float. Both Kestrel mounts, the five optical checks, and the fill, traversal, and survey traces passed. High timing was 16.7 ms median and p95 on the same Chrome/RTX setup. Dark stair detail and sparse reverse views still fall short of the Afterlight still.

The [publish run](https://github.com/long2know/game-engine/actions/runs/49241683604) smoke-tested the corrected `efb377a` image as UID 1654 at both mounts, then published it on .NET 11.0.1. The public `:latest` and commit tag resolved without login to `sha256:a55ac5320a0fd4fa937b4df1107fd348477f1e4a31f474f723c7c058095d2557`. Hosted smoke does not replace the exact local image's High-preset W1 review or the owner's decision.

### 2026-12-14 — Live Afterlight walkthrough

> Walk around and perform a deep inspection of the graphic elements, quality, lighting, etc.

The public [Afterlight demo](https://afterlight-piscine-des-ormes.openai.chatgpt.site/) loaded in headed Chrome this time. Walked the main pool deck, Bassin des Iris, and Filtration. Turning off the bodycam lens, camera movement, and sharpening left the depth and material distinctions intact. The main pool reads at three scales: windows and trusses establish the room; rail bends, tile edges, and trim reveal its construction; water stains, rust, and debris collect where water or people would have reached. Filtration is the closer W1 reference: rust on pipe joints, readable gauge faces and labels, cracked plaster around openings, and a cool lit corridor beyond a dark foreground. The flashlight revealed that detail rather than supplying it.

Paused, same-view comparisons used 1280x720, Native, 0 EV, and SDR. In Iris, a shaded wall crop averaged about 48/23/49 luma levels with bounced light on/off/restored; a bright glass crop stayed around 241-243. Removing the shafts cleared the veil at the back without removing the stained-glass pattern on the columns. Turning off reflections removed the defined scene image from the water, but the floor pattern remained faintly visible. Ripples still changed between restored captures, so those comparisons do not prove a specific refraction or caustics algorithm. The creator's [technical breakdown](https://x.com/Dimillian/status/2131676841048240493) separately describes offline diffuse bounce, live sun and shadow filtering, planar reflections, and ray-marched shafts; the walkthrough verifies appearance, not source or HDR output.

Compared with the sealed intake build, Lock Nine already has strong louver bands and a distinct pump silhouette. The largest gap is the shaded reverse view: give the stair and pump supports readable structure, put wear around actual joins and runoff paths, and separate wet tile highlights from the basin numbers. Private observations and crop measurements are under `artifacts/review/afterlight-live-2026-12-14/`; no reference pixels are shipped. This inspection did not change the renderer, publish an image, or grant art approval.

### 2026-12-14 — Heritage trail, local lighting, and title routing

> The highest-priority gap is still the stair and reverse wall: more readable detail in shadow, without raising exposure across the whole room.

The same prompt asked for museum-scale presentation, connected old and working pool spaces, operable showers, exterior views, sprint and optional body movement, and a title path under `/game-engine/`. We kept the Pump Works and its review route. Normal play now starts in the Water Gallery, an original civic-baths collection with a painted vault and the Water Keeper. A walk through the gallery leads to Cypress Baths and back through the Wash Court, rather than a menu or a teleport. The teaching pool has wading steps, floating toys, reflected arched windows and submerged tiles; the two showers run on occupancy. Windows share one canal landscape with gardens, a bridge, and layered distant trees. The exterior is scenery. Afterlight informed the room sequence, fabric and fixture detail, and sunlight contrast; no reference art was copied.

The first lighting pass improved the stair cement and fittings but left the reverse-wall objects too close to the original exposure. Shielded fixtures now pick out the landing, isolator, and washdown station. At the same locked 0.96 exposure, the landing crop rose from 12.1 to 51.4 and the washdown from 40.6 to 51.7 on the 8-bit luma scale; the bright doorway aperture remained 219.3. The second room pass reduced excess exterior haze, softened ceramic finish, and added window shafts and painted tile panels. The new rooms use their own aperture lighting and an indirect approximation; the original Pump Works bake and optical gates are still checked separately.

Left Shift raises grounded forward speed from 2.45 to 4.05 m/s in the managed 60 Hz simulation. Crouch and jump retain precedence. Walking and running have separate camera strides; **Body movement** can be turned off without slowing the player, and reduced motion overrides it. The shared title catalog and browser boot are separate from Lock Nine's entry, relay and survey rules. `/lock-nine/` and `/game-engine/lock-nine/` are title entries when the host is mounted at the respective base, and the previous entries still work. No second title was added. While integrating, the .NET 11 Debug build served `dotnet.js` without its fingerprinted dependencies; `dev:prepare` now stages the complete Debug publish and checks for WASM before replacing the stage.

Independent QA found first-use stalls despite good median and p95 figures, and striping at the shared Wash Court arch. Reproducing in headed Chrome showed stalls of 1,233 ms at the first turn and 800 ms at the first bath reflection. The browser now compiles shaders and draws the gallery, bath reflection, and shower views behind the loading screen before live play. The bath mirror can see the same exterior as the windows. Removing the duplicate arch fill alone did not clear the striping; offsetting the stone reveal from the structural cutout removed the remaining coplanar faces. The final headed route passed all 16 marks, both showers and motion settings, and measured 16.7 ms median, 16.8 ms p95 and 33.3 ms worst across 1,857 intervals. Raw before and after route traces and stills are in `artifacts/review/heritage/2026-12-14T16-32-40-684Z-f70c3cfd/` and `artifacts/review/heritage/2026-12-14T16-44-50-069Z-369c5a4b/`.

The final headed candidate passed the five original optical proofs, local mounts, basin traversal and survey. Chrome 158 on RTX 3070 at native High measured 16.7 ms median and p95 on the original performance route. The matched crop data is in `artifacts/review/w1-stair-readability/release-comparison.json`. Native replay on the composed scene also reached the new pool floor at -0.66 m and returned to the deck at both 30 and 144 Hz (`artifacts/review/heritage-native/results.json`). Independent QA accepted the corrected arch crop and all eight measured checks. The CI-style Low browser smoke passed against the local publish, not a Docker image. The sealed packet is blocked only on exact-image Docker review. This review did not publish an image, and W1 remains the owner's decision.

### 2026-12-14 — Heritage image on GHCR

On the owner's request to publish, [the Container run](https://github.com/long2know/game-engine/actions/runs/49361893990) built `832f33b` and tested the image as UID 1654 at both mounts, including the named title entries. The public `:latest` and `:sha-832f33b633dcaf8ce3e658667ee7bb72bfa7af84` tags both resolved without login to `sha256:444d51465a90c42fe7af13ef9ebc21c07a4467a30bbded8410288fad319490cd` (.NET 11.0.1). Hosted smoke does not substitute for the local High-preset Docker review or owner sign-off.

### 2026-12-14 — Visible shower flow and walk/run motion

The owner reported that the showers looked frozen and the walk and sprint looked steady. In the published build, reduced motion stopped the shared bath animation clock. Two fixed-camera shower crops were pixel-identical under that setting even as the managed simulation advanced. Shower flow now follows live simulation time independently of ambient animation; reduced motion softens the turbulence and glints, while a locked proof still holds the exact frame. Larger droplets and moving highlights make the flow easier to see.

Walk sway and the lowered sprint stride are stronger without changing input, eye-height rules, or movement speed. The game still respects the system preference by default; the pause menu now permits an explicit, persistent override without changing the OS setting. Headed Chrome confirmed about 5.4 cm of vertical walk motion and 9.1 cm while sprinting. Disabling Body movement held the camera steady at the same 4.05 m/s sprint speed. The live reduced-motion shower crop changed in 35,545 pixels, versus zero in the locked proof. All 16 trail marks and five original optical checks passed. The report and paired images are in `artifacts/review/heritage/2026-12-14T19-38-50-444Z-33dde9cd/`. This fix was held for the next image.

### 2026-12-14 — Windows ANGLE startup compatibility

The owner reported `X3067: 'vec3_ctor_int_int': ambiguous function call`, WebGL context loss, and a graphics warm-up error on the deployed image. The bath water used mixed float/integer arguments in two wall-normal constructors. ANGLE's Direct3D translator can give those different argument orders the same HLSL constructor name. The bath shader now uses explicit float components. Startup reports shader compilation failure or context loss directly instead of confusing either with a slow GPU fence.

The corrected local production build passed the full headed heritage route, five W1 optical proofs, and deliberate shader-failure and context-loss checks on Linux. Matching bath stills were identical apart from four pixels changing by one color level. The route and startup results are in `artifacts/review/heritage/2026-12-14T21-29-09-222Z-62f5dae5/heritage.json`. This host cannot run Windows Direct3D 11; the GPU-specific retest remains separate from the local checks.

On the owner's request, [Container run 49397934237](https://github.com/long2know/game-engine/actions/runs/49397934237) published the shader, shower, and camera fixes from `8eb6e6f` after non-root smoke tests at both mounts. The public `:latest` and commit tags both resolved without login to `sha256:ebec015e9efb5693abd4c2f3ef33b6413fdfdb048eacf82bec1016880937428a`. This is not W1 sign-off.

### 2026-12-14 — Light and movement across the existing walk

> Look at the history of the project and see if you can move the needle further to get us toward the goals I have laid out in terms of realism.

The live Afterlight observations and the last release's stills exposed a mismatch: the old pump hall transported diffuse light between surfaces, while the newer galleries used a hand-tuned approximation. The same C# solver now samples arched openings and transports three bounces from sky, sun and interior lamps through a coarse model of the connected rooms. Four directional grids add 317,511 compressed bytes; the original Pump Works bake is unchanged. The browser takes a separate one-time shadow map of the detailed interior and projects the fanlight colors from the actual windows. The stained panes, deck highlights, water and shafts use the same pattern. No room-wide exposure change was made.

The fleet reworked the Water Keeper sculpture and its drapery, painted two original bridge studies and ceramic murals, and fitted the windows and pool furniture. The first integrated views caught a cornice across the fanlights and raised inserts in the south garden path. We cleared the arches and removed the overlapping stones. Outside, layered trees, wind-driven leaf sprays, flower beds and the bridge cast shadows onto the terrace. Inside, wet tile and polished metal catch window highlights. The pump's gauge rises during filling, then backs off as the bypass opens; the reading illustrates the existing fill state, not a new pressure simulation.

The three-fish mosaic is sampled on the pool floor through refraction. Crossing the waterline or planting a foot now sends out a short-lived wave; the ring and ball ride the same field. A wet exit leaves alternating prints which dry in simulation time. Optional sound uses the same footfalls, with separate shower, splash, pump and intake layers. We inspected unplanned close-ups from a submerged step and the dry deck, then replaced square noise on the terrazzo and submerged glaze and stopped raised step stripes from breaking through the shallow water.

On the final native High build (Chrome 158, RTX 3070, 1280x720, DPR 1, exposure 0.96), the gallery plaster crop measured 69.5 / 34.4 / 69.5 mean RGB levels with bounce on / off / restored, with zero change in the window control. Waiting before and after wading produced the same player pose at tick 318 but a 5.79-level mean absolute difference in the water crop. All 16 trail marks, both shower settings, dial movement and the locked W1 optics passed. Median / p95 were 16.7 / 16.7 ms on the extended route and 16.7 / 16.8 ms on the original 30-second walk. The original route transferred 6,091,078 bytes cold.

The 39-second uncut tour and inputs are in `artifacts/review/realism/heritage-tour/`. The matched `*-before-after.png` pairs one directory above put the previous release on the left. The final headed supplemental measurements are in `artifacts/review/heritage/2026-12-14T22-27-11-268Z-cbf57598/heritage.json`. Independent QA inspected the headed W1 packet and used a separate hardware headless browser for live input and sound-signal checks. Eight measured checks passed. Distant foliage still looks stylized, and no Windows Direct3D retest was possible here. The local Docker daemon was unavailable, so exact-image qualification remains **BLOCKED**. This is a local candidate, not a publication, a claim of reference parity, or W1 approval.

To play this exact build at `http://127.0.0.1:5091/game-engine/lock-nine/`, or replay its original review walk:

```sh
PORT=5091 BASE_URL=/game-engine npm run review:serve -- artifacts/review/d7d32547aa898fc6f331b9f2394041f4eeaab23ece0b7f6478fd704ed395dcaa/build
npm run review:w1 -- replay artifacts/review/d7d32547aa898fc6f331b9f2394041f4eeaab23ece0b7f6478fd704ed395dcaa/2026-12-14T22-29-29-384Z-7283472a/manifest.json
```

### 2026-12-14 — Opening the canal gardens

> Let's also make it so the user can open the doors and go outside to explore. Publish new image once this is available.

The Water Gallery's middle east bay and the middle south bay at Cypress Baths now open onto the same walk. Face the glazed doors and press **E** from either side. The managed simulation chooses the reachable target, moves the leaves over 48 ticks and lets the player reverse them. It keeps the opening solid until clear and refuses to close on an occupant. Door events do not count as relay uses. The moving leaves, shafts, direct sunlight and highlights share the same travel; the diffuse bake uses the new floor-height openings with average glazing transmission. The original Pump Works bake did not change.

The old raised backdrop became a level fountain court, two shallow steps onto a curved quay, a promenade beside the baths and a south garden. Placements drive both the outdoor meshes and player contacts. Railings, end walls and the closed bridge gate bound the walk; the opposite shore remains scenery. The courtyard fountain runs five streams over refracted tiles, with separate collision for the rim, shallow floor and spout. Optional sound follows the fountain and door rollers. There is no level load, teleport or second game.

At walking height the first build exposed a bare back wall, a canal that ended in sky, and broad stripes where the old distant water approximation failed. The revised exterior has clad returns and roofs, terminal locks and a live planar reflection near the bank. The reflection renders the actual bridge, foliage and quay, without recursing through the indoor water passes. The first scripted sprint also came up 53 cm short on the way down the quay: sprint is grounded only. The route now walks down the risers rather than assuming sprint speed in the air.

On native High (Chrome 158, RTX 3070, 1280x720) the continuous 2,233-tick outdoor replay reached all ten waypoints, opened and closed both pairs, and returned dry to the baths. The full managed scene matched at 30 and 144 Hz. Normal play also crossed the first door with keyboard input and the on-screen prompt. The closed glass and quay rail stopped the player. A jump into the fountain landed at 0.355 m, below its 0.458 m waterline, and the player could step back out.

The gallery floor crop rose from 138.4 to 193.6 mean RGB levels as the doors opened, while the clear transom stayed fixed. With the same camera and phase, the live canal reflection differed from the fallback by 19.75 levels; advancing the waves changed the water by 13.59 levels against the fixed bridge. Median / p95 frame intervals were 16.7 / 16.7 ms outdoors, 16.7 / 16.8 ms on the indoor trail and 16.7 / 16.7 ms on the original 30-second route. The cold W1 transfer was 6,110,481 bytes.

`artifacts/review/heritage/2026-12-14T22-56-00-775Z-3de2c7f3/heritage.json` records the two walks and controls. `artifacts/review/canal-gardens/61111d53/` contains the uncut 49.56-second `walk.webm`, inputs, area changes and observed resource hashes for the longer walk from the gallery entrance. All 40 observed resources matched the frozen build.

Independent review checked the optical crops, both raw walks and a reverse trip through the frozen browser WASM, including a reversal at half travel, an attempted close while crossing and a jump at the south rail. Eight measured categories passed. Both `/game-engine/` and `/game-engine/lock-nine/` also passed the Low-preset browser smoke against the frozen host. No Docker daemon was available for the separate local, exact-image High review, so that gate remains **BLOCKED**. Publication through the non-root container workflow is authorized separately; it is not W1 art approval.

[Container run 49416031048](https://github.com/long2know/game-engine/actions/runs/49416031048) published the combined lighting and canal gardens release from `099818d428b695306d701c6188e34952ee969f0b`. On the hosted runner the Linux AMD64 container ran as UID 1654 on port 8080. At both `/` and `/games/lock-nine/`, Chromium opened the gallery doors on the default entry and the baths doors on the named entry, reached outdoor ground and reset both doors. The public `ghcr.io/long2know/game-engine:latest` and `:sha-099818d428b695306d701c6188e34952ee969f0b` tags both resolved anonymously to `sha256:0869c0249b4cefdec72ba367729fa00cfc0d41eab82b751a6eed43b19ba11da3`. The image configuration matched the tested image ID and revision. Publishing did not recreate the owner's running service.

### 2026-12-14 — Final W1 walkthrough

> The final walkthrough on the shadowed stairs, the reverse wall and how the water looks in motion, and only reopen W1 for issues that stand out there.

An independent reviewer walked the frozen canal gardens candidate, not the new title under development. All 40 observed responses matched the frozen build. The 65.28-second live walk covers the approach and stair climb, high reverse view, restored relay, moving water from both lips, basin entry, dry exit and return wall. In two matched views, the water changed by 25.98 mean RGB levels and the dry rim by zero. The reviewer found no standout defect requiring a change to Lock Nine's art or layout.

`artifacts/review/w1-final-walk/` contains the movie, inputs, 23 eye-height captures and comparison notes. The stair climb is at 10.24 s, the two flow shots at 37.92 and 39.72 s, and the reverse wall at 53.84 s. This was a visual check on hardware-rendered headless Chrome 160, not a replacement for the headed Chrome 158 packet. It does not close the local image gate or grant owner approval.

### 2026-12-14 — Across the bridge to Starfall Vale

> For Lock Nine, why can't open the gate and walk across the bridge? This could maybe lead to an enhcanted area like Rivendale.

The gate was a static grille backed by a permanent collision box. The arch had no walkable deck and the far bank had no floor in the simulation. The new 20.1 m stone crossing uses the same tread positions for rendering and collision. The diagonal gate uses the existing **E** interaction, with reach, aiming and player clearance measured in the opening's rotated frame. It lifts over 48 simulation ticks, can reverse in motion and cannot close through a player. It works from both sides without restoring the relay.

Starfall Vale is an original forest court on the opposite bank, part of the same continuous walk. The star on the gate repeats in the paving and the dial at the end of the hall. The two paths pass a planted waterfall and a lantern arcade. Reduced motion steadies the hanging armillary and fireflies while the falls continue to flow. The sound of the falls comes from filtered noise positioned at the pool.

The larger landscape exposed an expensive reflection looking back through the baths. The inspection basin now renders its mirror only on the main view from rooms with a sightline to the water. A first cutoff at the intake doorway dropped a visible sliver of reflection on the walk back, so the gallery and west passage retain it too. The first intake view warms separately. The ten-second deadline for a stalled graphics batch is unchanged.

Independent QA rejected `0e337824` for a shallow diagonal approach to the hall. The X movement touched a rotated riser, then Z moved off it in the same tick, leaving the player briefly airborne. An ordinary walk produced 21 jolts instead of climbing the three steps. The south approach to the gate showed the same problem. Both movement axes now test support from the tick's starting foot height, so only a supported rise survives. The recheck ran the same 330 inputs plus 62 more cases. Both rejected approaches stayed grounded at 30, 60 and 144 Hz. All 17 additional walking-height views matched the requested poses. Results are in `artifacts/review/starfall/play-recheck/`, `view-recheck/` and `step-angles/`.

The corrected local build is `artifacts/review/218b0aae2e95211f1770d46194dc0f4b15bd45c59778987889f992771f60d09f/build/`. The 223.3 m walk reached all 30 marks, opened and closed the gate from both sides and returned to Cypress Baths on tick 8,359 with all three openings shut. Desktop replays at 30 and 144 Hz matched the browser. The normal title also reached **STARFALL VALE** from the Water Gallery using the keyboard and on-screen prompts. A running jump failed to cross the closed gate. The waterfall changed 89,739 pixels in full motion and 85,053 in reduced motion, versus zero at a locked phase. The armillary changed 26,384 pixels in full motion and none in reduced motion.

The uncut 143.84 s `walk.webm`, decoded `sequence.jpg`, input and measurements are in `artifacts/review/heritage/2026-12-15T03-19-48-588Z-eca8df66/`. All 42 recorded resource responses matched the frozen host. In a separate High run without recording, headed Chrome 158 on the RTX 3070 at 1280×720 measured 16.7 ms median, 16.7 ms p95 and 16.8 ms worst on the outdoor walk. The six locked Pump Works images remained pixel-identical and the Vatican walk reached its previous endpoint on tick 10,782. This is a source update, not a GHCR publication or W1 approval.

### 2026-12-14 — Phone controls

> Publish a new image
>
> Also, can someone play this on their phone with touch controls? If not, we need that..

Vatican City already had touch movement. Lock Nine needed a keyboard even to open the first garden door. Both titles now use the same left-thumb movement and right-thumb look gestures. The fingers can move at the same time and keep their roles when they cross the center. Lock Nine adds tap targets for the current interaction, jump, crouch, flashlight, survey and pause menu. It uses Low by default on touch-first devices unless the player chooses `?preset=High`. Desktop keyboard, mouse and review defaults stay the same.

In Chrome phone emulation, the normal Lock Nine entry reached Starfall Vale in portrait and landscape. The longer walk closed the gate behind the player, visited the falls and hall, reopened the gate on the way back, then restarted, restored the relay and recorded a survey contact using touch alone. These runs used a desktop GPU, not a physical phone.

Testing both titles exposed residual camera sway while sprinting across St. Peter's Square despite reduced motion being on. The shared setting now returns the same effective state that the menu displays. On the corrected build `2ff2551e`, lifting or cancelling both fingers stopped movement, turning the phone cleared an active walk, and the Vatican guide, magnifier and photographs worked without a mouse. Desktop mouse capture and keyboard input still worked. Captures and input traces are under `artifacts/review/touch/`.

The final touch, keyboard and 8,359-tick outdoor runs are in `artifacts/review/heritage/2026-12-15T04-29-38-530Z-69e619dc/`. [Container run 49463483607](https://github.com/long2know/game-engine/actions/runs/49463483607) published the bridge and phone controls together from `a430557420b359f4f1311feb1c28dbb1bac33bbc`. The Linux AMD64 image ran as UID 1654 at `/` and `/games/lock-nine/`, including the gate and all four Vatican destinations. The public `ghcr.io/long2know/game-engine:latest` and `:sha-a430557420b359f4f1311feb1c28dbb1bac33bbc` tags both resolved anonymously to `sha256:f8814259989d4d6ba21496c1a80bf52610f00ad457828f8a71be1cad5c7b444b`. Publishing did not update the running Compose service.

### Local review packets

Each path is relative to `artifacts/review/` and contains `manifest.json`. The first component is the exact build ID (`B`); `P` identifies the independently reviewed packet. These generated artifacts are not tracked in Git.

| Candidate | Packet directory | Evidence ID (`P`) |
|---|---|---|
| First W1 | `69fbb49822e6a41cb5eeba7f8967667298eb1920cb1b9f09a0f1403ec80c2eb1/2026-12-14T00-37-38-642Z-6b019293` | `5a14cf345a1c193ff6da75a2e646d96d52db797c57773079fa36b01889cb1443` |
| Lighting and materials | `90a517d092eecedbc689784c22d12f6c44b75c656bb1c16d4a163c3b25dd549c/2026-12-14T04-12-38-055Z-a4f5a7ac` | `fbbff44d49f1ff8a56d27c0610feb37d059aecc1dc82e38128db92fbe9a88435` |
| Reactive survey | `8f8b16088f6368a9c60bb37967be0cd6cf99824f5fb07a53568549127f2e117a/2026-12-14T04-43-31-431Z-be8a65b5` | `b7013e796677c038aad13dde25c9e067109b65ce0ea33090bf0e6b54ad038373` |
| Intake with old support (rejected) | `8cb42e3a04d6d9e09200e4786589151b852ff4c700c42560d2dcddbe4533efc7/2026-12-14T08-00-14-642Z-a1a142a2` | `3d809a0b4a56fd2e664848f4962c7cc3f0198ff06f190ba8c78d40205454d2e8` |
| Corrected .NET 11 intake | `998e0483876674c6b727164fc34cea8301d33954da278a897f7a264b8ded26bb/2026-12-14T08-12-43-875Z-b40a1c9c` | `463191c9d3c2f3be90abb4a38ca1bf31e3fc334ef01e1b029125524cb5c5a51f` |
| Heritage trail (Docker unmeasured) | `8d768d75680c5f42af851623f39454f50a80875e5a86029506d329b8cf0b937f/2026-12-14T16-51-25-189Z-1f15c49e` | `937141bc82f0da1317d90a9933c7e476c984517c09840d07354d1043e977fe5d` |
| Heritage light and movement (Docker unmeasured) | `d7d32547aa898fc6f331b9f2394041f4eeaab23ece0b7f6478fd704ed395dcaa/2026-12-14T22-29-29-384Z-7283472a` | `3361e7fee4b9fa0d36e526a12927dbb7aab4795c87e0e6e87a090d2fc1385bf4` |
| Canal gardens (local Docker unmeasured) | `61111d53ae4c2151d34e69622b67380d4d99408640192fdad68ce77a42067aab/2026-12-14T23-07-01-513Z-c2b51bfd` | `3fe3333a913cd101dfb0f8119e1eced8d9469d6bf73243d749da7395c6c8a512` |

## Vatican City: A Walk in Rome

### 2026-12-14 — A separate exploration title

> I still think you could add Vatican City with St. Peter's Basiclica, the Vatican Museum, and the Sistine Chapel... that would be pretty incredible. Maybe make that separate from the game-engine/lock-nine endpoint..
>
> I am thinking you could host under the BASE_URL/vatican perhaps? This could be a new scope just for exploration

The square, basilica, museum wing and chapel were built in parallel on one walkable floor plan. This is a compressed artistic route, not a full city model or a guide to the real pedestrian entrances. The square has two animated fountains, an obelisk and four rows of columns in each arm. Walk under the dome and back through the side arcade to the sculpture court, then follow the fourteen original maps to the chapel. The visitor guide provides orientation, optional direct visits, sound and motion settings. Magnifying a map or fresco identifies the visible work under the reticle.

The owner supplied [a virtual tour](https://www.youtube.com/watch?v=-Ixba_jQGqM) and [a Getty collection](https://www.gettyimages.com/photos/vatican) as references. Only the tour's public metadata and thumbnail were accessible for reference; the Getty collection returned 403. Neither is a game asset. The official basilica and museum descriptions informed the dome, wall cycles and vault. The chapel incorporates 32 local reproductions of public-domain paintings, individually documented in `ASSETS.md`. The surrounding architecture, figures, decorative details, illustrated maps and sound are procedural.

`BASE_URL/vatican/` has its own entry, separate from the unchanged Lock Nine entry and default alias. The shared host mounts Vite chunks and the managed runtime beneath each title. The 60 Hz walking rules support explicit exploration scenes without importing the pump objective or requiring a dummy relay. Existing scenes still require their original relay. Both titles share camera motion code with separate preferences.

The first pass washed out the square when looking out of the nave. We constrained the shaft integration to the indoor part of the sightline, reduced long-distance haze, and added view-dependent reflections from the real interior geometry to the polished floors. Close views through the museum windows exposed missing ground and bare building backs; the revised courts have enclosing loggias, planted beds and layered foliage. On software WebGL the original canvas path delayed the first frame by over two minutes. Drawing the one-time texture sheets on CPU before upload brought the local Low-preset startup and four-stop smoke run down to about seven seconds.

Independent route QA drove 110 managed replays (122,021 ticks) on an integration build, including walking and sprinting back from the altar, off-axis doorways, the six arcades and perimeter challenges. No escape, trap or required-route blockage was found. The diagonal line into the wing end at the first bay meets solid masonry; backing away or entering through the next opening works. The challenge inputs and results are in `artifacts/review/vatican/qa-paths/paths.json`.

The two-title local production build is `artifacts/review/2d73bdd065f19777f06a2c54bf022bcfee94b63e9dd8117f18f4993491c3fca1/build/`. All 67 checked Vatican entry, asset and framework responses matched that build at both `/vatican/` and `/game-engine/vatican/`. A continuous High replay reached all ten marks on foot and finished in the chapel on tick 5,571. At 1280x720 in headed Chrome with RTX 3070 WebGL2 the separate no-video run measured 16.7 ms median, 16.7 ms p95 and 16.8 ms worst. The uncut 96.12-second `walk.webm`, screenshots, replay and raw measurements are in `artifacts/review/vatican/2026-12-15T00-04-16-783Z-c36a455b/`.

All six locked Lock Nine frames on this host were pixel-identical to the canal gardens release, including the stair, reverse and basin. All five optical comparisons and the keyboard walk passed in `artifacts/review/checkpoints/dressed/2026-12-15T00-07-57-350Z-47a36343/`. This is a coexistence check, not a new W1 sign-off. The new title is included in the source build and container checks; this pass did not move the public `:latest` tag.

The first [hosted build](https://github.com/long2know/game-engine/actions/runs/49426440167) then exposed a startup issue on the existing `/lock-nine/` entry, before Chromium reached the new tour. With SwiftShader on two CPU cores we reproduced the ten-second graphics timeout. One GPU fence covered all five views and their first-use uploads together. The shared browser host now checks completion after compilation and after each view. The same 1,453 draws completed without changing rendering quality; no individual batch took more than 6.3 seconds in the reproduction. A deliberately stalled fence still failed after ten seconds. Both titles booted in sequence; the stair, reverse and basin frames remained identical, and the separate shader-error and lost-context checks passed. The startup-fix build is `artifacts/review/6eb8a81293fc905a191ff22670deeb09428f34b1438f7e59885d9efa49786770/build/`.

### 2026-12-14 — Matching the actual landmarks

> Well, I still expect it to look like the >real< Vatican.
>
> It is a city, museum, and basilica, and chapel that is open to the public I have my own photos from my trip there if you need/want them as well.

The first walk misplaced the obelisk, compressed the square and nave, omitted the transverse portico, invented the geography of the maps and separated the Sistine ceiling into unrelated frames. We compared the walking views against open photographs and the institutions' descriptions, not just a floor plan. The owner did not need to supply trip photos for this pass. The façade, nave, map gallery and chapel were rebuilt in parallel while the site plan, stairs, lighting, captions and photographic comparisons were integrated.

The square now uses the published 196 × 149 m proportions. Its 284 columns line up in four rows from the two marked centers. There are 140 rooftop figures made from ten profiles, not 140 individually reconstructed saints. The obelisk is on the axis between the fountains. The reverse view looks down Via della Conciliazione. Twenty-one 15 cm risers climb from the setts to Maderno’s 116 m front. The walk crosses a 71 m vaulted portico with the central door leaves open and daylight through the four side grilles. The model, its collision boxes and the guide share the same placement. The approach length, surrounding blocks, stair geometry and several connections remain estimates.

The nave uses photographed coffer, revetment, sculpture and altarpiece details, a bronze baldachin, the Cathedra window and the sixteen mosaic sectors of the cupola. The museum’s 120 × 6 m gallery has 32 regional/general map positions and eight end panels. Liguria and Ilva are partial views. Twenty-five painted fields follow the barrel. Michelangelo’s ceiling now wraps continuously across the vault above the lunettes, wall histories and draperies. The new magnifier resolves the subject at the actual ray intersection rather than the name of an entire atlas. The connecting antiquarium and the direct walk from basilica to museums to chapel are adaptations, not the real visitor circulation.

The optional **P / Real views** viewer opens at the current landmark without moving the player. Six photographs pan and zoom as flat images. Only the genuine panorama of the square at night turns through 360 degrees. The seven files are local and stay out of the initial scene load. The guide links to three shipped credit records with individual sources, licenses and edits; `ASSETS.md` indexes the collection.

Native review exposed black cutout edges on the façade and later in reflected statues. Removing the height map from the masked materials, while retaining sculpted geometry, eliminated the bad derivatives: the matched portal went from 6,412 pure-black pixels to zero and the nave from 40,190 to zero. Fixed views now reject large black patches, wrong artwork labels, a static fountain, missing textures and eager loading of the optional photographs. The same two-core SwiftShader setup that had exposed the earlier timeout completed an integrated Low boot in 8.65 s, with a longest measured GPU batch of 3.15 s. This pass makes no change to Lock Nine’s content, rules or approval state.

The local candidate is `artifacts/review/c2b0af43262b981de4ceaa744d935cff852f55b537d770255b7dcb56bf662744/build/`. At both `/vatican/` and `/game-engine/vatican/`, the 88 checked entry, asset and framework responses matched the frozen files. The High walk reached all 15 marks at the intended elevation and ended on tick 10,782. At 1280×720 in headed Chrome on the RTX 3070, the non-recording replay measured 16.7 ms median, 16.8 ms p95 and 22.8 ms worst. The fountain's moving region changed by 13.96 mean RGB levels with no change in the dry control. The replay, stills and side-by-side `comparison.jpg` are in `artifacts/review/vatican/2026-12-15T01-10-43-919Z-4e7bb4ad/`. Touch, magnification, reference pan and rotation, credits and the `#chapel` deep link are recorded in `artifacts/review/vatican/c2b0af43-mobile/`.

The 184.60 s uncut `walk.webm` in the same evidence directory reproduces the 625 m route. `sequence.jpg` samples the decoded video, not the inspection poses. Both mounts passed the Low software-rendering run. A failed reference photograph was recoverable; a missing required sky plate visibly stopped loading. With the changed shared Three.js bundle the six locked Lock Nine images were still pixel-identical to the prior two-title build, and all five optical checks and the live keyboard route passed (`artifacts/review/checkpoints/dressed/2026-12-15T01-18-13-349Z-fe6cc892/`). This is a source and container-verification change, not a GHCR publication. The public `:latest` remains the canal gardens build.

### 2026-12-14 — Independent return walk and corrections

The [container check for `dcbf630`](https://github.com/long2know/game-engine/actions/runs/49437224051) passed on both mounts. The independent walk on the first local candidate (`artifacts/review/vatican/site-qa/`) reached all 20 return marks from the altar back to the original spawn and traversed all six arcade lanes. It also found things the forward walk missed: at x = ±50.8 m on the belfry landings the player could step off a 3.15 m drop. The belfry arches terminated in flat dark infills and the view along Via della Conciliazione ended in featureless green mounds. The museum hint still directed returning visitors to the chapel.

The two landings now have modeled stone balustrades with continuous collision, and handrails guard the exposed stair sides. The belfry gates look into vaulted passages. The reverse view uses rectified elevations from the actual street, varied shop bays, lamps and a distant view of Rome beyond the trees. The end monuments in the portico use individual horse-and-rider depth fields and a separate carved setting. They remain reliefs, not fully reconstructed statues. The shadow pass uses the rear faces of solid masonry to reduce the diagonal stripes visible near the foot of the stairs. Guidance follows travel direction, including backing out of the chapel.

The corrected local build is `artifacts/review/b3be59c8a52588b7539a2f334930efbfc9060d9db6efa4be707a3b6822d5e232/build/`. Both mounts returned 89 byte-matched resources and passed the Low smoke run. The original independent 7,935-tick reverse input reproduced all 20 positions in the WebAssembly simulation, ending grounded at (27.5, −3.15, 250). The captures, return positions and side-by-side photographic comparisons are in `artifacts/review/vatican/2026-12-15T01-32-53-534Z-2683624b/`.

Independent recheck repeated 27 input sequences. Both original 47-tick falls now stay grounded on the landing; the jump challenges, gates, street perspective and reliefs passed. The remaining issue was a serrated shadow beneath three narrow ledges. Those mouldings are less than two outdoor shadow texels deep, so their contact shadows now project along the same sun vector at the wall's own resolution. The reviewer cleared the last rejection on the exact same camera at (50.8, −3.15, 25), recorded in `artifacts/review/vatican/site-qa-recheck/wall-final.png` alongside `wall-below-N.png` and `before-after.jpg`.

Final local build: `artifacts/review/8f2eede8d28923403ba89e23a081d66b077fa347a3f45b4bb469d81f89bc1fdd/build/`. All 906 serialized solid placements match the rechecked version, as do the 20 return positions. The interior comparison frames remain pixel-identical. The final walkthrough evidence and `comparison.jpg` are in `artifacts/review/vatican/2026-12-15T01-41-29-013Z-21907bdb/`. The changes are confined to the Vatican title, its review and documentation. No deployment or package publication was requested in this pass.

### 2026-12-14 — First two-title GHCR release

> go publish

[Container run 49444917795](https://github.com/long2know/game-engine/actions/runs/49444917795) published `18ad456bf1c5f23c31f18612ed702030e3949a16` after running Lock Nine and all four Vatican destinations at both `/` and `/games/lock-nine/`. The public `ghcr.io/long2know/game-engine:latest` and `:sha-18ad456bf1c5f23c31f18612ed702030e3949a16` tags both resolved anonymously to `sha256:1bf094e962e73a5399dbf6fde86e699e6e70975f61a5a25c7ec3762bf2c40274`. The Linux AMD64 image configuration matched the tested image ID, revision and non-root UID 1654. Publishing did not update the owner's running service.

### 2026-12-15 — Around the walls and through the museums

> Looks good - although the way the different areas connect doesn't seem accurate. You can look at these free sources to refine your layouts and graphics/paintings/sculptures, etc.

The owner’s [Vatican City maps](https://stpetersbasilica.info/vaticancity-map.htm) and the [January 2025 museum plan](https://m.museivaticani.va/content/dam/museivaticani/pdf/visita_musei/servizi_visitatori/mappa_musei_vaticani.pdf) exposed two mistakes. The basilica aisle was not a public museum entrance, and the Gallery of Maps and Sistine Chapel were not adjoining rooms on one floor. We chose the plan’s **short itinerary** rather than the longer route through the Raphael Rooms. The walk does not use a tour-group exit in reverse.

The owner also pointed to [Brian Trepanier’s city model](https://sketchfab.com/3d-models/vatican-city-state-rome-italy-b35b1e866ead4fb385e48dd3f2a99663), [St. Peter’s on Arts & Culture](https://artsandculture.google.com/asset/st-peter-s-basilica/5wE5ReO0RdxtaA?hl=en) and a [Sistine Chapel model](https://sketchfab.com/3d-models/sistine-chapel-0782ce447bd2467183586660cc230e84). The previews helped with placement and proportions; no meshes were imported. The [CGTrader listing](https://www.cgtrader.com/free-3d-models/exterior/historic-exterior/vatican-city-3d-model) presented an access challenge. The [Hall of Maps ceiling model](https://sketchfab.com/3d-models/vatican-museum-hall-of-maps-ceiling-fd46798d9efd4c19b0b870bea13a7eab) carried a NoAI restriction, so the vault work used the museum description and existing open photographs instead.

The route now returns through the portico to the square, threads the north colonnade and follows Via di Porta Angelica, Piazza del Risorgimento, Via Leone IV and Viale Vaticano. The bronze entrance and old marble exit are separate. The ascent leads to the glass-covered Cortile delle Corazze, the Four Gates and a sculpture passage. A second flight takes visitors south through Candelabra (6), Tapestries (7) and Maps (8). The short route descends to the chapel (12). First-floor collections (13–16) run north beneath the same wing to the Momo spiral and back onto Viale Vaticano.

The guide plots the player on a north-up schematic. Its nine stops appear in walking order without renumbering the four original hotkeys or breaking their links. Scene placement now rotates the managed collision boxes with the visible building. Floor height distinguishes the two overlapping walks for lighting, reflections and directions. The streets, arrival, 85 m Tapestries gallery, palace passages, lower collections and spiral are interpretations, not surveyed dimensions. The walk uses the historic east chapel door and allows retracing. It does not claim to reproduce current one-way restrictions, admission procedures or the entire city.

The right aisle now has the *Pietà*, St. Sebastian and the tomb of John Paul II, the Blessed Sacrament grille, papal monuments and the Gregorian Chapel. The six sections of the 70 m Candelabra gallery lead to twelve historical tapestries and the 120 × 6 m Gallery of Maps. The latter now has a continuous row of windows on each side, 51 recessed scenes in 25 ceiling fields and a central doorway between Genoa and Venice. In the Sistine Chapel the singers’ balcony sits below the *Sermon on the Mount* on the north wall. The screen, gates, paving, drapery and entrance captions were corrected. The lower walk includes the *Aldobrandini Wedding*. The five new plates and their adaptations are documented in `ASSETS.md` and the shipped credits.

Independent navigation review rejected the first build. Two successive jumps could wedge the player against the side of the Scalinata for all 351 escape ticks; five ticks’ difference could instead cause a 3.1 m fall. The paired handrails now enclose the stone coping with continuous collision. The original failures, mirrored drop and timing variations passed the independent rerun: 80 cases, 167,060 managed ticks (`artifacts/review/vatican/navigation-qa/` and `navigation-recheck/`). The old shortcut stops at the Sacrament grille. Both levels, off-center gate entries, reverse walks and the spiral guards were checked separately.

Visual review moved St. Jerome to the east face of the Longinus pier, opposite the approach to Our Lady of Succour. It also caught a detached spiral landing, a sign without supports, a sign behind a window grille and figures hovering over their plinths. The corrected Four Gates figures stand in recessed niches. Both turns have directional arrows. The independent reviewer cleared the remaining findings on `1223e2e8`; the walking views are in `artifacts/review/vatican/circuit-1223e2e8/`.

The frozen local build is `artifacts/review/1223e2e8d6a8bc700b40ffe4569f4d8cd33624fb6bb5216644483af113bc6ec2/build/`. Its 1,758 solids, 58 poses and managed runtime are byte-identical to the independently rechecked navigation build. Desktop 30/144 Hz and WebAssembly replay reached the same spot outside the entrance on tick 40,958. All 81 checked responses matched the frozen files at both `/vatican/` and `/game-engine/vatican/`. Low software rendering passed all nine starts on both mounts. Chrome touch emulation at 320×640, 390×730 and 844×390 covered all nine stops, the locator, two-thumb movement, magnification, photos and the High override (`artifacts/review/vatican/1223e2e8-mobile/`). These were not physical handset tests.

The continuous 2,448 m walk reached all 46 marks on foot. In headed Chrome on the RTX 3070 at High, 1280×720, the separate no-video run measured 16.7 ms median and p95, 33.3 ms worst. The uncut 688.88 s `walk.webm`, decoded `sequence.jpg`, 58 inspection views, live guide, replay and timings are in `artifacts/review/vatican/2026-12-15T16-03-11-924Z-65b929dc/`. The six locked Pump Works images matched the phone-controls release pixel for pixel (`artifacts/review/checkpoints/dressed/2026-12-15T15-50-40-069Z-5f5dc4be/`). This is a Vatican source update, not W1 approval, a GHCR publication or a deployment.

### 2026-12-15 — Vatican visitor route on GHCR

> Push the latest image... when you make major changes like this, go ahead and push latest image!

[Container run 49605634224](https://github.com/long2know/game-engine/actions/runs/49605634224) published `00bef7beb81a9a2ff4e09028bb36a8f2d76e7159` after exercising Lock Nine and all nine Vatican destinations at `/` and `/games/lock-nine/`. Both `ghcr.io/long2know/game-engine:latest` and `:sha-00bef7beb81a9a2ff4e09028bb36a8f2d76e7159` resolved anonymously to `sha256:52b89a2ff1eafdb16fc83b39e324d8579c28daed92aa8132ad82100671282c41`. The Linux AMD64 image reports that revision and runs as UID 1654.

Major game or engine changes now include dispatching **Container** on `main` without waiting for a separate request. Ordinary pushes still verify only. Publishing does not replace the running Compose service.

### 2026-12-15 — Through the bollards and into Rome

> Why do we have this area blocked off too? We could open this up and allow walking around Italy ..
>
> You could include the Roman Coloseum, Palpatine HIll, and all sorts of other cool places and venues to visit.
>
> There should be publically available information showing roads, topology, the sites, and sounds, etc.

The railing in the screenshot marked the end of playable St. Peter’s Square. Beyond it was a short stage set ending in a picture of the Rome skyline. The center now opens onto Via della Conciliazione, with the street and two Tiber crossings in the same managed world as the square. The owner’s album required sign-in and the open tab was unavailable here. No private album photos were used. Geofabrik’s central Italy extract, a Mapzen elevation tile, public plans, open photographs and original artwork supplied the references and local assets. `ASSETS.md` records the data sources, credits and offline export.

This is a bounded walk through **central Rome**, not a model of the whole country. The OSM-derived plan contains 670 distinct street names and 1,090 simplified blocks, with selected monument outlines replaced by custom geometry. The terrain suppresses individual roof spikes and levels the main sites. The walk uses modeled, sometimes condensed access to selected interiors, excavations and overlooks; most other buildings are street fronts. There is no map, photo or sound service dependency at runtime.

From Piazza Pia you can take Ponte Sant’Angelo past the angels, or return by Ponte Vittorio Emanuele II. The route through Via dei Coronari and Piazza Navona passes cafés and three working fountains. It leads into the Pantheon under the open oculus, then to Trevi, Via del Corso, the Vittoriano, Trajan’s Column and Markets, the Imperial Fora and the Via Sacra. On the far side of the Arch of Titus, climb the western passage of the Colosseum above the hypogeum. The Arch of Constantine leads towards the Palatine ascent, the palace courtyards, stadium and Farnese overlook. The hill rises 26.4 m above the approach.

The guide keeps the nine Vatican keys and adds a Rome tab, Shift+1–9, direct URLs, a heading marker, nearby streets and nine more on-demand photographs. Sound is opt-in. Original Web Audio layers position café conversation and crockery, bells, traffic, swifts, river and fountain water, insects and ruin echoes. The listener moves with the same camera on foot and when jumping between stops.

The city needed two changes to shared walking. A spatial grid indexes rotated solids with the player radius included, and a shared triangle height field keeps rendered grades and walking support aligned. Independent QA found two traps: it was possible to jump onto a fragment in the Forum or a Colosseum plinth, then fall through the edge while still overlapping the side. Floor support now uses the same radius as wall contact. Both original inputs moved 3.46 m from the stuck position before the recovery jump. Moving one sign clear of the alternate bridge approach also restored the original loop without retiming. All 24 independent probes passed (`artifacts/review/vatican/rome-independent-rc/`).

The route review also caught a fragment of the old mapped Vittoriano across the monumental steps, a disconnected trail line, an incorrect compass heading and duplicate inspection poses. The corrected scene has 97 unique starts and 23,552 colliders. The managed Rome circuit reaches 100 marks over 5,499 m in 88,109 ticks. Its 30 and 144 Hz desktop results match WebAssembly. The original 46-mark Vatican replay and eight additional reverse, branch and terrace routes also passed (`artifacts/review/vatican/roma-rc/`). Lock Nine’s 8,359-tick garden and bridge walk and touch controls passed in `artifacts/review/heritage/2026-12-15T18-50-11-536Z-f9261bdf/`. The six locked Pump Works images remained pixel-identical. This is not W1 approval.

### 2026-12-15 — Identify the running image

> we need versioning somewhere so we know which version of the image we are running/viewing.

The release pipeline passes the full Git SHA through Docker to the OCI revision label, both HTML entries and `BASE_URL/version.json`. Lock Nine’s pause menu and the Vatican / Rome Guide show a twelve-character Build ID. The host sends `no-store` for the HTML and version response; the page displays its own embedded revision, not a later fetch that could refer to different bytes. Local development and unstamped builds say `local`. Hosting checks cover root, both common prefixes, the alias, both entries and the full revision without requiring WebGL.

### 2026-12-15 — Rome release review

The first 5.5 km native walk reached all 100 marks on foot. The guide worked, but clicking two of its source links exposed a packaging defect: Vite had inlined the smaller Rome and Forum sheets as data URLs, which Chrome would not open in a tab. The first dispatch was stopped before publication. The six credit sheets now have their own addresses and an explicit UTF-8 response type so the browser also renders accented names correctly. All six opened with the original text. The downloaded ODbL database matched the packaged file, and exporting from the two public data sources again reproduced both the ground mask and street database byte for byte.

Matched High views also exposed thin black seams. Bump-mapped materials now evaluate derivatives before discarding cutout fragments. The Trevi spillway guards the square root at the lip where multisampling can extrapolate outside the mesh. The Tiber, angel bridge, Trevi and Palatine stadium views went from 381, 361, 202 and 1,453 black pixels respectively to zero. The review checks those four views and the mounted credit links. The 20 corrected comparison frames and unchanged simulation scene are in `artifacts/review/vatican/roma-banks/`.

### 2026-12-15 — Central Rome and Build 1d16a69cec99 on GHCR

The local release is frozen at `artifacts/review/94a8b9da75794f3198e067814c06ef73fb050e3204b8c3b0df6906a59b969ba2/build/`. At both `/vatican/` and `/game-engine/vatican/`, 123 responses matched the frozen bytes, including all six credit sheets and 81 WebPs. The stamped WebAssembly replay reproduced all ten movement traces. Chrome touch emulation showed the Build label in both games at widths of 320, 390, 844 and 1280 pixels (`artifacts/review/vatican/roma-1d16a69c/`). These were not physical handset tests.

The two continuous Rome walks on this build reached the same Forum overlook on the Palatine after 88,109 ticks and 100 checks each. The separate no-video run in headed Chrome at High, 1280×720 on the RTX 3070, measured 16.7 ms median and p95. Two frames took 350 ms, about ten minutes apart; the cause was not isolated. The uncut 1,478.16 s `walk.webm` decoded in full. The recording, timestamped `sequence.jpg`, 97 inspection views, guide, controls, replay and timings are in `artifacts/review/vatican/2026-12-15T19-25-45-068Z-22c4b467/`.

[Container run 49626988721](https://github.com/long2know/game-engine/actions/runs/49626988721) tested Lock Nine and all eighteen Vatican / Rome starts at `/` and `/games/lock-nine/`, then published the same Linux AMD64 image. Both `ghcr.io/long2know/game-engine:latest` and `:sha-1d16a69cec99552da2cf52204f7276dc266e9d9b` resolved anonymously to `sha256:4ac3f83c597d1b7cc1b3d292a77e3a3ccb51de8280fb9253765ed16b28d242a4`. The image runs as UID 1654. The public `/game-engine/`, `/game-engine/lock-nine/`, `/game-engine/vatican/` and `/game-engine/version.json` subsequently reported that same revision with `Cache-Control: no-store`.

### 2026-12-15 — Two districts, one walk

> You could also split this from Vatican City as /base_url/rome ... and somehow link it to the vatican city area once you attempt to cross out of the area that I pointed out as being blocked.
>
> Maybe... not a necessity, but it might be worth considering how these modular places can be linked to each other without have a monolithic sort of area or modules

The existing Three.js / WebGL 2 renderer and .NET WebAssembly session now serve two independent entry documents. `rome/` opens on Via della Conciliazione; `vatican/` keeps the original square start. Guide choices, shortcuts and old bookmarks resolve to the owning district. The address changes in place, preserving the deployment prefix and query. The separate Lock Nine entry and root alias are unchanged.

Both districts render the real outdoor square and first stretch of the avenue. Small distance models keep the dome and the street visible without building the other district. A Vatican start loads 49 WebPs and no street database; Rome loads 28 WebPs and the map. The twelve shared plates are counted in each total. Choosing the Rome map in the Guide loads the map but not the 3D city. Neither start loads the sixteen optional photographs.

At the former railing the view holds while the other district opens. The managed session checks for matching ground and a clear landing before changing collision geometry. Walking preserves position, facing, crouch, jumps, queued input and the replay clock. Only an explicit destination selection resets the walk. The old district is detached and kept for a turn back, then its graphics resources are released more than 32 m from the crossing.

The two scenes contain 1,811 and 22,342 solids, with 601 in common. Together they match all 23,552 original colliders. All ten pre-split input logs reproduced the original 50,579 position and orientation samples and 281 marks over 303,501 ticks. The forward route changed districts on tick 116. The two return paths crossed back on ticks 23,104 and 62,953 (`artifacts/review/vatican/district-link/split-replays.json`). In Chrome touch emulation, a single uninterrupted thumb drag moved from the avenue into the square and back. The Guide then switched between the basilica and Colosseum in landscape with sound still enabled, all in the same document (`artifacts/review/vatican/district-touch-hold/`).

### 2026-12-15 — Linked districts on GHCR

Independent QA completed eight scenarios and sixteen crossings on frozen candidate `dc5baabf`. They included walking backward, entering 18 m off center on each side, sidestepping clear of the rail, immediately turning around, returning after unload and reloading an old Colosseum bookmark. Releasing the key during a cold return held position for 75 ticks without drift (`artifacts/review/vatican/district-qa/dc5baabf/summary.json`). The full High walk kept the original 100 marks and end pose. The first crossing visibly paused during loading; the longest frame interval was 2.22 s during that handoff. Median and p95 were 16.7 and 16.8 ms on the RTX 3070 (`artifacts/review/vatican/2026-12-15T20-36-59-853Z-c0ef2f4e/`).

The stamped local build is `artifacts/review/5ad61cc2c8f075b95d1bc6f816d76158f84f60e457608428a96f9cdca6654a7e/build/`. Its client and artwork matched the independent candidate apart from the revision text. The stamped managed code reproduced the same ten walks. [Container run 49644385222](https://github.com/long2know/game-engine/actions/runs/49644385222) exercised Lock Nine, both district cold starts and the crossing at `/` and `/games/lock-nine/`, then published the tested image. `ghcr.io/long2know/game-engine:latest` and `:sha-2d31023c2341d02e91fdc1dc37256fff96ce9356` both resolved anonymously to `sha256:546af707164fc34caafee32aaa5d06cc66bda5e3a8d6111bfc33097920d6cb11`. This records publication, not a Compose deployment.

### 2026-12-15 — Street level in Rome

> The streets and where the buldings connmect to the ground/street is way too clean and uniform We should be supporting uneven, broken areas... debris that can blow around (trash, leaves, weeds that have grown, etc) should be present.
>
> are you using topograhical / elevation data to help with realism?
>
> You can see how we kind of did this in "poly-vector-racer."

The former streets already used OpenStreetMap outlines and smoothed Mapzen surface heights. Those heights included roof returns and did not describe individual paving faults. The owner’s [Rome topographic map](https://en-ie.topographic-map.com/map-f8cz/Rome/) provided context. The new offline export uses the original Geofabrik extract with INGV’s 10 m TINITALY 1.1 GeoTIFF. Both generated files reproduced byte for byte. The historical centre still has authored flat approaches at monuments and bridges. The album still required sign-in and the open browser tab was unavailable; no private photos were read. Open photographs of the Coronari and Gabrielli streets informed the joint, drainage and doorway details. `ASSETS.md` lists sources, licenses and the export command.

The useful precedent in [poly-vector-racer](https://github.com/long2know/poly-vector-racer/tree/c8e4d923999a379c984e00014628a96e4227ae4f) was keeping road geometry on the same triangles as the simulation. The Rome renderer and managed movement now share a second, sparse layer: 5,888 local patches with samples 25 cm apart and a zero-height rim. Their displacements range from 50 mm below the base surface to 32 mm above it. These are modeled ruts and repairs, not survey claims. Cobble sockets, patched asphalt, cracks, damp low spots, raised kerbs and grates sit alongside grade-following masonry, sills, drainpipes, splash staining and chipped plaster.

Wind affects clusters of rooted weeds, loose leaves, receipts and wrappers. The moving pieces use gravity, drag, friction, surface contacts, collisions and local wakes. They are simulated near the viewer rather than across the whole city. Pausing holds them still; reduced motion suppresses wind movement. Matched old and new street views are in `artifacts/review/vatican/rione-before/` and `rione-four/`. The first integrated shader failed because the extra tint read a fourth channel from a three-channel sample. Correcting the channel fixed High and Low startup.

### 2026-12-15 — First rideable vehicle

> For our game-engine, we definitely want to introduce the ability to drive vehciles. If you're not working on that, introduce, at minimum, a Vespa Scooter that has a decent top speed with braking and acceleration capabilities.

Rome opts into the new 60 Hz scooter mode. The turquoise step-through scooter has an original modeled body, animated wheels, levers, stand and speedometer, and synthesized engine, tyre and braking sounds. The rider controls steering independently of the direction of view. Throttle, grade, coasting, braking, slow reverse and five chassis probes govern travel. The avenue run reached 18.5 m/s (66.6 km/h). Stop before parking; the player needs a clear route to the seat or to a safe space beside it. **E** rides or parks, **V** calls the scooter on a clear street. Phone controls include **Ride Vespa**, **Brake**, **Park** and **Guide → Bring Vespa**. The scooter stays in Rome. Lock Nine and Vatican City remain walks.

The initial arrival framed too little of the vehicle and the first parking filter excluded the open road west of the Colosseum. The scooter now sits just outside the main walking line, and the open road accepts a call. Live desktop and touch-emulated rides covered acceleration, braking, dismount, pause, summit of the speed range and calling the scooter back (`artifacts/review/vatican/rione-three/` and `rione-rc/`). Independent QA reached 163 marks over 7,465 m, including 210 footsteps on displaced terrain. There was no unexplained loss of ground, clipping or stall. Both full-speed angled impacts stopped short of the obstacle and allowed retreat or dismount. The held brake stopped the scooter in 16.96 m near the district limit (`artifacts/review/vatican/street-qa/rione-three.*.json`).

### 2026-12-15 — Rome streets and scooter on GHCR

The High walkthrough reached all 100 marks over 5,499 m, finishing on tick 88,109 at the Palatine overlook. Median and p95 frame intervals were both 16.7 ms on the RTX 3070. The first district crossing still paused visibly: the longest interval was 1,816.7 ms. A fixed view on Via dei Coronari measured a mean pixel difference of 0.846 on the street during a gust, zero on the wall and zero after reset. The normal Guide, keyboard ride, stop and return to the square also passed (`artifacts/review/vatican/2026-12-15T21-53-18-260Z-1cdbc505/`).

The stamped build (`artifacts/review/c192a341f17491ec1845ce2a5c7e8a2aff53e0149aa5795c9d512d47602b0479/build/`) matched the reviewed client and art apart from the revision text. Its WebAssembly replay reached 66.6 km/h and reproduced the same parked scooter and player poses on tick 896 at 30, 60 and 144 Hz. The phone-sized Guide showed `968f0a67774f` and the touch controls boarded and parked the scooter (`artifacts/review/vatican/rione-stamped/`).

[Container run 49657585122](https://github.com/long2know/game-engine/actions/runs/49657585122) exercised Lock Nine, all 18 district starts, the crossing and a short ride at `/` and `/games/lock-nine/`. It published the tested image as `ghcr.io/long2know/game-engine:latest` and `:sha-968f0a67774f73ac1d7b61a15b22be5f7dadd07f`. Both tags resolved anonymously to `sha256:e35d1ed374a31159ff9d97978a214ea71487ef687538bd173031a3e4fa7d0451`.

The public service still reported `2d31023c2341` at 22:14 UTC. By 22:21 UTC both `version.json` and the [Rome Guide](https://games.long2know.com/game-engine/rome/) showed `968f0a67774f`. The live city module matched the frozen client byte for byte.

### 2026-12-15 — Comparing Rome from the same camera

> They do have GPS EXIF data, so you should be able to validate their locations...
>
> Yes, Rome album open in Chrome. Continue with the improvements as you previously described:

With the owner’s confirmation, four originals were available for private comparison: the Pantheon from two directions, Trevi across the pool, and a cobbled street. The coordinates were useful starting points, not surveyed camera poses. The compass headings disagreed with the subjects. Local alignment used the lens information, column axes, pediments and cornices instead. The street was outside the playable area, so the grilles, stone plinths, vent spacing and paving informed a material study on Via dei Coronari, not a claim to have reconstructed that street. The original images, metadata and comparison sheet stayed out of the repository and image.

Comparing the old and new game from the same viewpoints exposed a shallow-looking portico, overly pink columns, uniform spillway cylinders and overly bright blue water. The second pass darkened the covered porch, cut the cornice and repaired shafts, modeled wet fractured ledges and thin falls, and refracted the water over a mottled bed. In the matched pool crop the median sRGB changed from (124, 183, 171) to (115, 142, 128), against (124, 143, 134) in the daylight reference. This is a color check, not a photorealism score. The foreground obelisk still differs in apparent distance.

`#pantheon-front`, `#pantheon-corner`, `#trevi-pool` and `#coronari-door` are walkable starts alongside the original 97 poses. The photo-only candidate retained all 22,391 colliders, the same terrain and all 85 published media files byte for byte. The independent street routes reproduced the previous inputs and reached all 163 marks. This checkpoint was frozen locally as `c00885e75a30ea9dc0358f2fce38883ac180436cba1a89289bd593cca66114b8` ahead of the requested street-life work.

### 2026-12-15 — Life in the streets and a walk through the castle

> We need to have the ability to add traffic, moving cars, parked cars, people/npcs walking around, maybe city animals (stray cats, birds) .. and the graphics need some more life-like "grit" ...
>
> ... allowing the user to go inside some of the famous sites.. like being able to go inside the Colisseum (if not already there), or the Castel Saint Angelo ...
>
> We should also be able to change the view perspective... like overhead, behind (3rd person like GTA6), and the current first person perspective.

The photo checkpoint `253172cbe550` completed the 5.5 km native High walk with all 100 marks, a 16.7 ms p95 and a 1,816.6 ms worst frame at the first handoff. It was pushed separately while the next iteration was in progress (`artifacts/review/vatican/2026-12-15T23-29-14-576Z-f5f8e1c1/`).

The street references showed small groups around the fountain and columns, occupied sidewalks and vehicles along the kerb. The figures are original, with articulated hands and feet, casual clothes and bags. Walking paths, groups and seated customers are separate from collision. Pigeons react to approaches; cats move between resting spots. There is a local limit of 80 nearby visitors on High or 38 on Low. The corners of the city now have more worn paint, roof ridges, grilles, bins, benches, planters, wicker chairs and table settings. A separate local shadow pass on High follows moving silhouettes without rebaking the fixed city shadows.

The simulation accepts optional traffic lanes. Rome supplies four closed routes with 73 moving vehicles plus 82 parked cars. The first traffic run exposed an oncoming car in the Plebiscito walking line, a late yield on a pedestrian crossing and a blocked scooter turn. The corrected lane, predictive braking and wider turnaround restored all 163 street marks and all four high-speed scooter controls. Fixing the leaf-detail random sequence also made trunk collision identical on High and Low. The model has no live traffic feed or citywide driver routing.

The Colosseum already had a west entrance and a walk up to the arena overlook. The Rome Guide now offers direct access there and to the new Castel Sant’Angelo visit. The castle follows a public plan through the Dromos, helical ramp, Hall of Urns, Angel Courtyard and terrace. The threshold meets the walkable ground rather than dropping below the terrain, and the passage beside the papal residence shortens the upper route. The walk does not reproduce every room.

The camera button or **B** cycles first person, chase and overhead. The boom checks a local subset of the actual rendered architecture and the current vehicle bounds, receding to eye level when there is not enough room. It does not move the player or steer the Vespa. A touch-emulated ride in portrait and landscape also exercised parking, the rooftop, the arena and returning to the square.

### 2026-12-15 — Populated Rome release

The continuous bridge-to-terrace round trip reached 108 marks in 23,905 ticks over 988 m, climbing 40.299 m and returning to the original bank (`artifacts/review/vatican/2026-12-16T00-13-05-043Z-6620772c/`). The stamped WebAssembly reproduced all 108 marks and the same end pose at 30 and 144 Hz. The final terrace pass added weathered coping, pitched roofs and anchored stays, with a clear westward view of St. Peter’s. The stamped High and Low scenes matched across 23,103 colliders, 108 poses, the traffic plan and the road surface.

The stamped High walk reached all 100 original Rome marks over 5,499 m and finished on the Palatine on tick 88,109. On the RTX 3070 median and p95 were 16.7 ms. The worst frame was 3,549.9 ms during the initial district handoff, up from 1,816.6 ms in the photo-only pass. This is still a visible loading pause, not seamless streaming. The camera changes kept the traffic clock fixed. The pool moved while the adjacent wall remained stationary. See `artifacts/review/vatican/2026-12-16T00-25-03-627Z-bbbbe0b0/`, `street-qa/vita-stamped.*` and `vita-shipped/` under the same review root.

Source `edfb73476c685cc8d83d8f1aa08f867aa7c8c4be` produced local frozen build `2c2761159a58f19c1eb782c20f5c882b744a321f5d9fc1a502e0d17a593d6738`. The first runner hit an upstream package feed 403 before building. [Container run 49682971174, attempt 2](https://github.com/long2know/game-engine/actions/runs/49682971174/attempts/2) verified the same source, including Lock Nine and all 9 Vatican and 20 Rome starts at `/` and `/games/lock-nine/`, then published `ghcr.io/long2know/game-engine:latest` and `:sha-edfb73476c685cc8d83d8f1aa08f867aa7c8c4be`. Both resolved anonymously to `sha256:36ac1f79501a749845cadf5cc8d6d02aecdf69ffc92bfeaaaa1f0b3aebee7dbc`. The public site reported `edfb73476c68` at 00:51 UTC. The live walk and city scripts matched the frozen client. All 85 shipped media files were unchanged from before the private photo study.

### 2026-12-15 — A lower promenade at Trevi, two bikes and the first crossing

> Your Trevi Fountain really needs work though... It should look more like this: [...] But your version doesn't have the steps and such around it...
>
> ... we need more vehicles besides just the Vespa .. or at least make the Vespa top speed higher. And work on that "rough edge" that you mentioned: The biggest remaining rough edge is the first Vatican-to-Rome crossing, which paused for about 3.5 seconds.

The two reference views showed a sunken court and a long straight water edge with curved returns. The game screenshot exposed a piece of photographed foliage stretched across the right end and the uphill block projecting above the left roof. The reconstruction uses the mapped basin, central stair and retaining wall, an estimated ten 15 cm risers, a lower cobbled walk, stone seating, lamps, rails and the two-spout Fontanella degli Innamorati. The front, corners and side stairs share a height profile in the renderer and simulation. The sculpture teams, rock shelves and both palace returns now have separate geometry. The shopfronts follow five actual street edges rather than closing off the lanes. See the Rome credits and `ASSETS.md` for the mapping and public plate sources. No reference screenshot entered the release.

Early shots caught an exposed roof edge, oversimplified crags, missing relief at the horses and cobbles tiled at the scale of the entire square. The corrected High and Low starts in `artifacts/review/vatican/travertino-f/` and `travertino-f-low/` have byte-identical scene data: 112 poses and 23,225 colliders. The native walk descended 1.5 m, went round both ends, climbed and returned down the two side flights, and came back up the centre: 38 marks over 133.8 m in 3,546 ticks. All 163 independent street marks still passed with the prior release’s inputs. The Trevi, castle and central Rome replays also reached all 38, 108 and 100 marks respectively on the candidate WebAssembly at 30 and 144 Hz.

The Vespa went from 66.6 to 90 km/h. The new 126 km/h sport motorcycle has its own fairing, suspension, digital instruments, wheel radius and engine sound. The Guide switches the parked bike without moving it. Replay version 1 defaults to the Vespa and can record a new profile or summons between ticks. The first full-speed sport run caught a moving car near z=495; the physics stopped the bike but this did not demonstrate braking. The corrected run steers onto a clear line and checks sustained braking nearly to zero before parking.

The prior 3,549.9 ms figure was a single stalled frame. On a separate cold sprint from the square, the old loading message actually covered 5.11 s, including construction, first draws and parsing roughly 6.8 million characters of collision data. Simply deferring the same work blocked animation, and the first cooperative scheduler still starved frames. The final approach loads the street ahead of the landmarks, transfers numeric terrain arrays directly, stages validated collision and a spatial index, and warms only the incoming street view offscreen. The application still waits if the player would outrun the available scenery. It keeps one neighbouring district for turning back.

Cold Chrome High on the RTX 3070, 1280×720, local `/game-engine/`: the same square run crossed at tick 448, z=273.70, without a loading hold. The interval at the address change was 45.6 ms; worst over the approach was 169.3 ms versus 2,346.1 ms before. Starting only 4.7 m from the opening, the crossing interval was 33.2 ms and the longest interval over 840 ticks was 95.4 ms. Both started with 49 WebPs and no city module or street data. These are local observations, not promises for phones or slow networks. Timing traces: `artifacts/review/vatican/travertino-streaming/`. Frozen candidate `e0da65a70d7fb19825fbc70534f554851faf0e454af22ac2e398a46f39ba58c4` retained all 85 shipped media files byte for byte.

### 2026-12-15 — Trevi and street streaming release

The native High walk used the previous release’s identical input file and reached all 100 marks in 88,109 ticks. The longest frame in the opening 11 seconds fell from 3,549.9 to 83.4 ms. Median and p95 remained 16.7 ms. The worst frame over the whole route was 200.0 ms, about 6½ minutes later. Both bikes reached their advertised speeds, braked through the low-speed range and parked. See `artifacts/review/vatican/2026-12-16T01-54-40-916Z-eca21913/`, including `trevi-walk.json`, `scooter.json`, `motorbike.json` and `walk.json`. Independent touch emulation exercised both vehicles and Trevi steps at 390×844 and 844×390 (`travertino-touch/acceptance.json`); this was not a physical phone test.

Source `5758dbf6759ef9c735706f204fb8dd5b4738b67d` produced stamped build `50d8d5ad94325f4118575d01b4c85513b689d5d717647e6c99a4bc6429793f94`. Fresh Chrome sessions on that build crossed in 66.2 ms from the square and 31.6 ms from the short approach, with no loading overlay. The worst frame during those approaches was 103.7 ms. A third session reversed into the Vatican and crossed again without a loading hold. These measurements include the work before and after the boundary (`travertino-streaming/shipped-*.json`).

[Container run 49699646949](https://github.com/long2know/game-engine/actions/runs/49699646949) verified both mounts, including all 9 Vatican and 24 Rome starts, and published `ghcr.io/long2know/game-engine:latest` and `:sha-5758dbf6759ef9c735706f204fb8dd5b4738b67d`. Both tags resolved anonymously to `sha256:8215209f2b59d7a60bec9cc66626648fe5ad854b154f656845b1cb6a9d62d12a`. At 02:30 UTC on December 16, the public `/game-engine/version.json` and both walking entries reported the new revision. The deployed city and walk scripts matched the stamped files byte for byte.

### 2026-12-15 — Sidewalks, drifting, car interiors and optional street games

> ... neither my Vespa Scooter or I, while walking or running, can even walk up onto side walks... [...] The Vespa Scooter should also have a higher top speed. ANd it should support drifting a bit/losing traction ...
>
> ... the car windows look really janky like there's not really a person inside. We should be able to open car doors and pull people out and punch them/fight them [...] and then steal their car and drive it around.

The released walker lost ground contact stepping off a low island, so a quick reversal into the curb was blocked. Wheels treated even the low sidewalk as stairs. Turning the whole island around the road centre also opened a seam at the bend. The new street geometry uses shared end stations and marks the 46 islands and four bridge pavements explicitly. A 15 mm contact patch samples their tops independently of the full body clearance against a lamp, rail or wall. The walker follows a low descent without losing sprint. Low sidewalks support tires; ordinary stairs do not.

Public references: [desktop controls](https://keymap.io/controls/gta-v/), [Rockstar’s drift tuning announcement](https://www.rockstargames.com/newswire/article/o39k8ka94348a9/add-drift-tuning-to-select-new-vehicles-including-the-brand-new-shitzu) and [observed console drift behavior](https://howtovideogame.com/gta-6-drift/). These describe controls and behavior, not the internal model or confirmed GTA VI PC bindings. The original 60 Hz handling separates chassis heading from momentum. Small inputs and low speeds keep grip. Deep steering at speed builds outward slip, the handbrake increases it, and countersteering brings the tires back into line. The Vespa now reaches 31 m/s (111.6 km/h), with a 120 km/h dial. The sport bike still reaches 35 m/s. Tire noise, wisps and fading marks follow lateral speed.

Nearby cars have a glass pass, modeled cabins, seated drivers, animated steering, gauges and hinged driver doors. Four body styles share the same traffic identities from occupied to player-driven to parked. Parking moved from 82 fixed walls to the vehicle simulation alongside the 73 moving cars. The 23,143 remaining static colliders include the tagged curbs. A driver-side path check accounts for intervening objects and a passing car at exit. The first occupied-car drive ran straight into a sign in the parking strip; the sign was moved to the outer sidewalk. A first-person shot also exposed gaps at the wrists and fingers through the steering wheel. The hands now grip the rotating rim.

`rome/#car` starts at an empty estate. `rome/#driver` starts beside a waiting driver. Explore stays non-combat by default. **G** starts Street brawl; **F** opens a door, **Q** punches in the arcade bout, and winning allows entry. **N** changes a bounded local crowd into zombies, using the walkers’ paths at the current simulation tick and filling gaps on quiet streets. The player can cure them with a close arcade punch or a fictional vehicle pulse. The round tracks stamina, nearby opponents, victory, defeat and restart. **Guide → Explore** leaves the game. No external game code or assets are used.

The old independent checker initially reported curb overlaps because it treated the walker’s outer body radius as the sole of a foot. The separate curb-aware run retained the prior inputs, ordinary wall clearance and all 163 navigation marks over 182,991 ticks. It reported zero air gaps, clips or support mismatches. Independent vehicle QA found that changing modes or restarting after defeat awarded the car without winning. The corrected handoff returns a contested vehicle to the driver. All four failure replays, including one with moving traffic, now reject unearned access at 30, 60, 144 and 240 Hz. See `artifacts/review/vatican/street-qa/strada-b.*`, `strada-car-qa/` and `strada-b-ui/` under the same review root.

### 2026-12-15 — Share cards and first-person grips

> ... when we share a link to the game-engine, like in Teams or Messages, it doesn't attach any meta data icon ...
>
> ... when driving the vespa in first person perspective,m shouldn't we see our handles on the handlebar grips?

The shared Vatican link had a title, description and inline SVG, but no image for a messaging client to fetch. Vite now emits title-specific Open Graph and Twitter metadata, 1200 x 630 game renders and 180 px PNG icons from the title catalog. The host resolves the public URLs against the current title and `BASE_URL`, without query parameters. Local serving retains the frozen HTML. A proxy-style HTTP check fetches the documents and images for all three titles and the root alias at three mounts without JavaScript.

The first-person camera previously hid the entire rider. Reusing the full third-person sleeves put a shoulder across the dial at full lean. The cockpit now draws only forearms and hands, following the same axle height, grip axes and steering pivots as the Vespa and sport bike. The index and middle fingers travel with the brake levers. Portrait framing keeps both hands in view. The first full-lock close-ups exposed an open wrist seam; the revised wrist closes inside the cuff.

Local evidence: `artifacts/review/vatican/strada-e-high/` covers both bikes, steering limits, a half-mounted curb, brake, look, chase, overhead, parking and phone-sized views. `strada-touch/` covers emulated touch driving, braking, exit, driver challenges and pulses in both orientations, not a physical phone. `street-qa/strada-e.inputs.json` matches the previous Trevi release's independent route byte for byte.

The 100-stop native Rome walk passed on the driving candidate before adding share cards (`2026-12-16T05-11-03-889Z-8284746b/`). The stamped `f060238f606c` browser simulation reproduced all 88,109 ticks of the prior release's Rome walk and passed all 15 independent car scenarios, including cancellation, passing traffic at the door and escape from a blocked exit (`strada-stamped-car-qa/`). The keyboard run completed a driver challenge, cured the crowd and reached 112 km/h on the Vespa (`strada-stamped-ui/`). Touch emulation drifted under simultaneous steering and braking on both bikes and returned to Explore (`strada-stamped-touch-clear/`).

[Container run 49727559129](https://github.com/long2know/game-engine/actions/runs/49727559129) published `f060238f606c` at digest `sha256:a3423dad934d5a654ba4be970459b4cc85e990208ee9e63c6567d4e0489436cd`. The headless check passed, but the longer headed check rejected a cross-mount request: Chrome resolved the Rome tab icon against the Vatican URL after the address changed in place. The follow-up switches both icons to the new district before changing the address, keeping the files under the original document's mount. Both directions and repeated switches passed in headed Chrome (`strada-icons-fixed/icons.json`).

The corrected source `12f6c0212a4fd70b4b71ac28e6d8bfd7c17eaab4` produced local build `1a55859a9e389a732db0e2d310b7866fbddee1f4dacf1f427491078765e2242e`. The native High review passed both crossings, the Guide and all 108 Castel Sant'Angelo stops. The stopped Vespa's finger patches changed by 10.48 and 15.40 intensity levels under braking while the dial stayed unchanged. The castle replay measured 16.7 ms median and p95; the longest interval was 2,883 ms during the initial switch from the Vatican inspection to the castle start. A separate cold walk from the normal square entrance reached Rome without a loading hold. Starting just 4.7 m from the boundary instead showed the loading overlay for about 0.3 seconds. See `artifacts/review/vatican/2026-12-16T05-54-06-251Z-8d056ec7/`.

[Container run 49730078620](https://github.com/long2know/game-engine/actions/runs/49730078620) ran the non-root image at both mounts, covering Lock Nine and all 9 Vatican and 26 Rome starts. `ghcr.io/long2know/game-engine:latest` and `:sha-12f6c0212a4fd70b4b71ac28e6d8bfd7c17eaab4` resolved to `sha256:3b9ac350380342932cb6295ec47331a871d02eb07c12f6c596e5029791d0e2ae`. At 06:15 UTC on December 16, the public host reported the same revision. All four entry pages exposed absolute HTTPS card images, and the JPEGs, icons and entry scripts matched the frozen files (`strada-live-12f6c0212a4f/cards.json`). This confirms what a preview client can fetch, not the contents of a particular Teams or Messages cache.

### 2026-12-15 — Vespa rear-view mirrors

> Oh, I noticed that the mirrors on the vespa didn't really show a mirror image of what was behind us... it should.

The previous lenses reflected a sky-to-ground gradient. Each now uses a camera at the moving glass, aimed by reflecting the eye ray about that lens's normal. A 44-degree field approximates convex glass. The image reverses horizontally once, with separate angles for each lane. The same traffic batches include cars behind the rider, even when they are outside the main view. Water in the mirrors uses the simpler surface shader to avoid recursively rendering the street. Distant, hidden and back-facing mirrors skip the extra passes.

The first version sometimes rendered both lenses to catch up after a slow frame. The revised version refreshes the older lens first, with up to 30 updates per second per side on High and 15 on Low. Both synchronize on first appearance, replay ending and pause. On a 766-tick hardware ride the 95th percentile dropped from 33.3 ms to 16.7 ms (`artifacts/review/vatican/specchi-a-timed/` and `specchi-b-timed/`).

An independent replay compared each lens to a separate look back at the identical vehicle positions. In the old `12f6c0212a4f` build neither lens changed as a hatchback crossed behind the stopped rider. In the local candidate the car moved through the left lens, both inner edges and the right lens at ticks 380, 410 and 440. Farther along the avenue a red classic receded on the left while a green estate approached on the right. The repeated frame matched pixel for pixel inside both discs. See `artifacts/review/vatican/vespa-mirror-qa/{baseline,budgeted}/comparison.png`.

The stamped `a240d75eaf658e48525f85e8bd3976d4210b6ebe` release froze as `ac37030507b2d591f2596c0d50e57db3eb27746f25dde560560cf8af54d65da7`. The native review reproduced both mirror crops at all four ticks, checked the Guide and completed the 108-stop castle walk (`artifacts/review/vatican/2026-12-16T06-36-41-687Z-f34b188b/`). A separate 390 x 844 touch-emulated run on Low, without the replay interface, showed the same crossing at 0 km/h, switched cameras and parked (`specchi-live-low/`).

[Container run 49736286143](https://github.com/long2know/game-engine/actions/runs/49736286143) ran all three titles at both mounts and published `ghcr.io/long2know/game-engine:latest` and `:sha-a240d75eaf658e48525f85e8bd3976d4210b6ebe` at `sha256:6372d0c32e8d1c31a918a2bcb710b4460b4153efceb81537201026a8340e698c`. At 07:00 UTC on December 16 the public Rome and Vatican entries reported this revision and served the same walk and city scripts as the frozen game.

### 2026-12-15 — A few Volkswagen classics in Rome

> I would expect to see some well known car types too... like VW Beetle here and there would be awesome..

Seven Beetles and five split-window Microbuses take existing parking spaces and traffic slots instead of increasing traffic density. Four circulate; eight are parked. Both models have near and distant geometry, working driver's doors, whitewalls and low-backed seats. The Beetle has a curved bonnet, separate fenders, inset headlights, running boards and a vented engine lid. The two-tone Microbus has roof lights, corner windows and three seating rows. These are original interpretations without imported assets.

The first cockpit shots showed headrests blocking the rear windows. Lowering the seat backs restored the view. The Microbus door also sits above the front wheel, not at the passenger bench. The simulation and the entry animation now use each vehicle's door position. `rome/#beetle` and `rome/#microbus` face empty vehicles whose driver doors open onto the pavement.

The exported High and Low scenes matched. Clearance sweeps excluded a narrow circuit for the bus. A comparison against 48 archived inputs over 206,283 ticks preserved the previous routes and traffic apart from the two intentional parking orientations. Each of the eight parked classics could be approached, entered and exited on foot. The Guide starts also worked with keyboard and emulated touch, including leaving and re-entering after driving. Local evidence: `artifacts/review/vatican/maggiolino-qa/`, `maggiolino-street-b/`, `maggiolino-street-b-low/` and `maggiolino-player-b/` under the same review root.

Source `7dca416ba797578a7ef3ec299d7d40b2bf2fda21` produced frozen build `203ca62acc17bdf98901b7e64ef166c5f4f2a93fed1997deebc17144dc5bee9f`. The native High review drove both models, exited beside the same cars, reproduced the Vespa mirror crossing and completed all 108 castle marks and the Guide (`artifacts/review/vatican/2026-12-16T07-27-53-178Z-b7b6b0b1/`). [Container run 49743866890](https://github.com/long2know/game-engine/actions/runs/49743866890) exercised all 28 Rome and 9 Vatican starts at both mounts. The `:latest` and `:sha-7dca416ba797578a7ef3ec299d7d40b2bf2fda21` tags both resolved to `sha256:e56eceb22d29af5565ae54b40064efe7065f8ba581b80f4d9a9bb427f2d7a995`. At 07:45 UTC on December 16, both public walking entries served the two new shortcuts and the same city and walk scripts as the frozen game.

### 2026-12-16 — Bus 40, Metro B and the airport train

> So, are we able to ride the train to the airport yet? ... Well, go implement it ... People, especially, look very cartoony... cars, though, look pretty cartoony as well.

The 40 loop crosses the Tiber on Ponte Vittorio Emanuele II and the new Ponte Principe Amedeo. The extended OSM and TINITALY map reaches Piazza dei Cinquecento and Roma Termini. Bus 40 and the underground Colosseo–Cavour–Termini section of B/B1 use dated Roma Servizi per la Mobilità stop times. At Termini, change for the nonstop Leonardo Express to Fiumicino, or take the return train. The offline winter schedule includes half-hour gaps and two December exceptions. This is a subset, not live tracking. The geometry uses simplified transfers, short trains and bounded stretches of scenery along a straightened track.

New facial geometry, independently moving eyes and lids, CC0 facial detail, clothing and gait replace the previous close-up figures. Cars gained clearcoat, tire and upholstery detail, glazing and dirt. Street lighting samples sky visibility across surrounding rooftops. These are still rendered models, not photographic likenesses or a claim of AA+ quality. Paired views are in `artifacts/review/vatican/transit-a404246bf0fa/`, old on the left.

The first checks found trees inside the station, a stop pole in the arriving bus and a beam across the Colosseo sign. Expanding the city had also moved the litter and doorway at Via dei Coronari. Street detail now uses local coordinate seeds. In the corrected High candidate, the gust changed the road crop by 0.59 intensity levels while the wall and reset controls stayed at zero. The native review covered both bikes and mirrors, cars, transit, the Guide and 108 castle marks on the RTX 3070. Median and p95 were 16.7 ms; an initial district load reached 3 seconds. See `artifacts/review/vatican/2026-12-16T19-09-52-707Z-6ed254ec/`.

The exported scene passed a full bus clearance sweep, all 100 Rome walk marks, every 40 stop, both Metro directions and both airport connections. Without skipping, the airport ride moved for 115,200 ticks in each direction, then opened its doors. The 09:05 service from Sassia reached Termini at 09:36. From Colosseo the 09:07:45 Metro connected with the 09:20 Leonardo Express, arriving at 09:52.

Revision `a404246bf0fadc463657419e2fa872042d149be8` froze as `ebb0bee1bca95b3b985c3557b49794ee3e1598d4df826e9a6ecbd71070024f8d`. High keyboard and Low 390 × 844 emulated touch play on that build both reached the airport from Sassia via the 09:50 train and exited at Cavour after boarding underground at Colosseo. The keyboard run also restarted on the Christmas timetable. See `transit-a404246bf0fa-key-play/` and `transit-a404246bf0fa-touch-play/` under `artifacts/review/vatican/`.

[Container run 49881763441](https://github.com/long2know/game-engine/actions/runs/49881763441) exercised both mounts, including all 38 Rome and 9 Vatican starts. GHCR `:latest` and `:sha-a404246bf0fadc463657419e2fa872042d149be8` both resolved to `sha256:9757e874947763b0739392e54d504619dde803be8fe08da431bf721ccc6231c7`. At 19:30 UTC the public host reported that revision; both walk pages and 14 hosted asset checks matched the release (`transit-a404246bf0fa/deployment.json`).

### 2026-12-17 — Four passes on people and the streets of Rome

The owner requested a critic after two or three visual passes, then a stop at 8/10 or after four passes. The stack remains Three.js/WebGL2, .NET WebAssembly and ASP.NET Core. `rwrife/racing-game` was a reference for surface wear, material layering and motion, not a source of code or artwork.

1. Fitted six CC0 head shapes and eight face-region textures to the existing rig. Added more natural hair, clothing and trees, and recessed the street facades.
2. Reworked posture, gaze, lighting, close focus on foot, street wear and the five station environments.
3. Added garment and hair variants, a raised phone in the hand, beard detail, cabin and vehicle finishes. The independent critic rated this build **4.5/10** (people 3.5, environment 6).
4. Added facial muscle controls, gaze convergence, conversational gestures, crowd separation and storefront variety. A lighter articulated shadow mesh replaced the second full-detail figure draw. The same critic rated this build **4.9/10** (people 4.0 weighted 60%, environment 6.2 weighted 40%). The four-pass limit was reached, not the target. Glassy eyes, molded hair, rigid clothing, hand poses, lighting artifacts and repetitive open spaces still give the scene away.

Source `90291ea44f270d7386f34e7d1d95352aae5db7fa` froze as `c9f0ebbbce6a073419c19f5034d690f11e705aaf7471cb710cd4b07bf01396f9`. The high-preset comparisons against `a404246bf0fa` use 54 matched replays, with 24 repeated on Low. Local evidence: `artifacts/review/vatican/realism/manifest.json`, `overview.jpg` and `portraits-before-after.jpg` in the same directory. The 108-mark castle route, Guide, transit, mirror crossing and brake grips completed on the RTX 3070 (`artifacts/review/vatican/2026-12-17T03-08-49-852Z-4a08fb56/`). Median frame time was 16.7 ms; p95 went from 16.7 to 33.3 ms and the longest initial transition reached 3.68 seconds.

Both mounts passed in [push verification](https://github.com/long2know/game-engine/actions/runs/49965794736). The [first publishing run](https://github.com/long2know/game-engine/actions/runs/49965820811) logged the last of the same 38 Rome destinations just before the 20-minute job limit, then was cancelled before archiving. The verification job now has 35 minutes for both software-rendered mounts and archival. No checks were removed.

### 2026-12-16 (Pacific) — Driving, GPS and crashes in Rome

> The car/vehcicle turning radiuses kind of suck. Improve that... and we still can't really drift. ... it would be great if we had a GPS to get directions and maybe even a full self driving mode. ... Cars/vehicles also can't seem to crash.

The 60 Hz driver now separates the direction of travel from the direction the vehicle faces. Cars, vans and both bikes can turn through 90 degrees in 0.9 seconds at 8 m/s. A brake tap while accelerating into a hard turn starts a slide that lasts beyond the tap. Countersteering brings the tires back into line. The chase camera follows the slide, and the HUD reports the measured angle.

[Nintendo's driving tips](https://www.nintendo.com/us/whatsnew/get-a-head-start-on-mario-kart-world-with-a-few-tips/) and the throttle, handbrake and countersteering sections of a [GTA V driving guide](https://www.youtube.com/watch?v=VorXTcWJZUk&t=499s) informed the controls. The result uses momentum, not a kart boost. [Rockstar's trailer](https://www.rockstargames.com/VI/trailer-2) doesn't establish GTA VI's physics or tuning. [Arcade racing damage techniques](https://www.gameindustry.com/news-industry-happenings/wrecked-car-ongoing-race-how-vehicle-damage-systems-work-in-arcade-racing/) informed the split between stable collision and deforming bodywork. Contact speed perpendicular to the surface drives local damage, glass fractures, loose and detached parts, power loss and eventual wrecks. Fragments and fire are bounded visual effects, not a soft-body solver.

GPS takes a destination or map pin without teleporting. Inspired by [poly-vector-racer](https://github.com/long2know/poly-vector-racer), the planner uses Rome's street survey, traffic lanes, bridge landings and collision objects. Self-drive records ordinary steering, throttle and brake inputs. The first runs crossed an oncoming lane, swerved down a side street at Via dei Pastini and stayed stopped after a bus pulled away. The revised driver favors the correct carriageway, slows for distant bends and waits through scheduled stops. An impact or persistent obstruction hands control back to the player.

Local evidence in `artifacts/driving/`: the 15 destinations from four starts, 48 staggered departures and 22 consecutive legs arrived without damage (`full.log`, `sport.log`, `vespa.log`, `consecutive.log`). These cover selected routes and traffic phases, not every pin. Keyboard and 390 × 844 emulated touch play covered map pins, manual takeover, a powered slide, three impacts, automatic exit and restart. On touch, tapping Brake used to strand keyboard focus on the button. It now returns to the street. See `production-High/` and `release-Low/`.

The integration review on the RTX 3070 recorded a 41-degree slide, intact curb and braking runs, cracked glass, ignition and all 108 castle marks (`artifacts/review/vatican/2026-12-17T04-42-28-976Z-d930f622/`). The higher steering rate needed shorter steering holds for the same maneuvers. Both braking runs now also require no impact damage. Subsequent route and touch adjustments were checked against the browser export and normal player controls. Container publication is tracked by the Container workflow for the release commit.

### 2026-12-17 — Second four-pass study of people and street lighting

> Perform 2-3 loops improving the photorealism of the people and graphics in general. ... continue iterating until the critic scores an 8/10 or until you've done 4 loops.

This study starts from the driving release `7de0e7aafb9e`. We kept Three.js/WebGL2, .NET WebAssembly and ASP.NET Core. The side-by-side reference frames in [rwrife/racing-game](https://github.com/rwrife/racing-game) informed the comparison method. No Godot code or art was imported.

1. Reshaped cheeks, eyes, clothing and hair on the existing rig. Fitted travellers' hands to the luggage handles instead of posing them beside the cases.
2. Refined eyelids, collars, seams and hairlines. Replaced the uniform platform fill with lighting tied to the station fixtures and varied the light returning from the streets.
3. Added pose-dependent self-shading, glances, phone photography, window reflections at Trevi, commuters at Termini and trees on the grassy slopes around the Colosseum. An independent critic rated High **5.4/10** and Low **4.5/10**, citing vacant expressions, stiff arms, repeating surfaces and angular rocks.
4. Linked cheek, mouth and eyelid motion, rotated the irises and fitted the fingers around the phone. Reworked the paving, stone, wheel and glass details. Low now smooths edges in a single colour pass. The opaque canvas needed RGB8 storage; the initial RGBA copy returned a WebGL error and a black frame. The browser review now rejects a startup GL error.

The same critic weighted people at 60% and the environment at 40%. The final scores were **5.7/10 High** (5.1 people, 6.6 environment) and **4.7/10 Low** (4.3, 5.3). The phone grip, expressions and luggage pose improved. Fixed gazes, sculpted hair, shoulders and fingers still read as synthetic. The airport close-up lost background separation, the bun looks more angular in profile and Low trades some detail for smoother edges. We stopped at four passes, below 8/10.

Each pass used the same 54 High and 24 Low replays in Chrome on the RTX 3070. The tick, camera and player pose matched the control in all four sets. Local comparisons are under `artifacts/review/vatican/realism/serie-b/`, with the control on the left of `study4/control-study4-faces.jpg` and `study4/control-study4-figures.jpg`. The reviewed build is `5ae631598fdab65f467b41656e86a78be6a3c62fd4fd66528d89e0b5f025d264`. Short 720p High samples at nine views had 16.7 ms medians; the slowest p95 was 33.4 ms. These are not sustained driving benchmarks.

The exported scene retained all existing collision and population records. The 139 new trees cleared 60 previously sampled GPS routes by at least 58 m, and 37 new pedestrian paths or waiting positions cleared the bus centreline by over 5 m. Native replays reached the Forum overlook and returned from the Trevi steps. Both mounted walk entries passed their browser smoke routes. Publication of the release commit is tracked by the Container workflow; the scores are not owner approval.

### 2026-12-17 — Zombie rush after dark

> When I asked you to add zombies and allow fighting people, I did also imagine something more like this ..

The [Belgrade reference](https://www.reddit.com/r/threejs/comments/1ymfbms/i_recreated_belgrade_after_a_nuclear_apocalypse/) describes a bodycam survival game. Reddit's embed supplied the title, not playable footage. A [related developer post](https://news.ycombinator.com/item?id=50923894), its gameplay thumbnail and cover art informed the switch from dusty daylight to cold rain, warm local fires and reflected light. No external game code, media or models were imported.

Pressing **N** changes the current Roman street, not the map or the simulation. The starting avenue has shuttered shops, a torn *Zona Rossa* banner and smouldering debris. The infected keep their own faces, with discoloured skin, cloudy eyes, worn clothing and uneven reaches in place of the green masks. A first-person punch now shows the player's hands. The rain, wind and directional breathing use Web Audio. High traces reflections of visible objects through the existing depth buffer; Low uses moonlight and local light sources instead. The debris and street fires are scenery, not new colliders or damage sources.

The local comparison against `077ad7d71501` is in `artifacts/review/vatican/aftermath/`. At each preset, 23 matched input replays kept the same player positions, ticks and round results. The daylight, street brawl, no-room and restored Explore frames matched the previous pixels. `comparison.jpg` shows the old and new encounters side by side. `zombie-rush.mp4` records play on the avenue and the bridge. Keyboard and emulated 390 × 844 touch play covered entering the mode, cycling the camera, punching, mounting, pulsing and returning to daylight. The touch run used Reduced motion. The audio check found one rain loop during play and after resume, and none in Explore.

The frozen local build `b25d9d62cbf33ba188a2b010100964eb2a04c353eb20f84be947e127cf6a174d` also passed the street suite (12 of 12 cured from the car), 108 castle marks, both district crossings and the Guide. The castle route included a 2.37-second stall, not a measurement of switching on Zombie rush. Publication is tracked by the Container workflow for the release commit.

### 2026-12-17 — Studi Aurora breakaway set

> We eventually want to have destrutible buildings and environments. This will lead to better experiences in open world games that we want to use game-engine with.

The [Three.js post](https://www.reddit.com/r/threejs/comments/1ymsky8/destructible_buildings_robot_bugs_rocket_blades/) suggested the idea. Its public embed exposed the title, not the footage or implementation. We built a fictional film set at `rome/?demo=backlot` to try opening a route through a building without changing Rome's landmarks, traffic or transit.

The car and Vespa can damage 24 authored pieces across three bays, four crates and five fence sections. A cracked panel still blocks movement and the chase camera. When it breaks, the loft above it falls. The roof over that bay stays up until it loses both supports. The 60 Hz simulation owns damage and collision for each session. Three.js draws timber, plaster and tile fragments from the impact tick, with matching Web Audio. Loose debris is cosmetic; this is not arbitrary mesh fracture or citywide destruction.

High and Low reproduced the same ten takes on local build `bd638a6ebcfa8807fcacaef17ae47240e9bbefc6a5efd3f9de701ad5bc580db8`. The front gave way at tick 233, the rear and roof at 270. The driver got out beyond the fence and walked back through the opening to within 3 cm of the original viewpoint. Both resets matched the intact pixels. Keyboard and emulated touch play covered the car, bike, sound and reset. Six ordinary Rome views kept the same player poses and did not load the set. Local evidence: `artifacts/review/backlot/breakaway.jpg`, `studi-aurora.mp4`, `play/` and `normal-rome.json`. Publication is tracked by the Container workflow for the release commit.

### 2026-12-17 — Rain at dusk in Rome

> This demo really shows how achieving photo-realism with rain, reflections, etc walking through city streets can be achived with threejs: ... Look at their prompts and see if you can use some of what is described to improve game-engine realism.

The useful contrast in [Frednlo's prompts](https://github.com/Frednlo/after-rain-alley/blob/f6265dec9cb10927a97734b81beb69c924c3ef03/prompts.md) and [stills](https://github.com/Frednlo/after-rain-alley/blob/f6265dec9cb10927a97734b81beb69c924c3ef03/media/stills/review.jpg) was between rough pavement and clear reflections, and between a cool sky and warm, occupied rooms. The [reference road](https://github.com/Frednlo/after-rain-alley/blob/f6265dec9cb10927a97734b81beb69c924c3ef03/ame/road.js) uses a reflected camera. We applied those ideas to the existing Roman streets without importing the reference's code, media or audio. **Guide → Rome → Rain at dusk** works without starting a street game or changing the service clock.

1. The first pass paired a late sky and lit windows with an irregular water film, darkened stone and rain rings. Screen-space reflections alone missed the parts of the sky and roofs above the frame.
2. High now shares a single mirrored view between nearby level patches. Where the road rises away from that level it falls back to the depth trace. Low uses the skyline and nearby lights. Via dei Coronari gained window boxes, grates and service cables. The lighting follows the actual lanterns and selected windows.
3. The final pass added light from passing cars, streaks on damp plaster and finer rain. The normal Guide caught a GPS lookup broken by promoting the avenue camera to a bookmark. GPS now uses the complete pose list. Web Audio mixes wet footfalls with rain, softens it under cover and switches to the separate storm for Zombie rush.

The 24 matched High/Low replays on local build `769c2eea8ce2b5f75051fc2f489a5395b621ed69b86dd512e0b1cf18e101fb56` retained the baseline poses and ticks. Of 16 daylight and Zombie rush controls, only the four showing the new lane details changed. Switching the mirror off in the final resolve changed the puddles but not the sky above them (`artifacts/review/rain/optics/`). The shaded part of Vicolo Domizio still has much less visible reflection than the avenue. Trees and people remain visibly stylized.

Keyboard and emulated touch covered rain, sound, pause and daylight restoration. A short High walk on the RTX 3070 measured 16.7 ms median and 16.8 ms p95, not a citywide benchmark. The separate daylight regression passed 108 castle marks and the Guide (`artifacts/review/vatican/2026-12-17T19-54-41-649Z-a0ebf75b/`). Local comparisons: `artifacts/rain-study/release/contact.jpg`, `artifacts/review/rain/rome-before-after.jpg` and `artifacts/review/rain/rome-rain.mp4`. Publication is tracked by the Container workflow for the release commit.

### 2026-12-18 — People in the piazzas, streets and stations

> Spend 2-3 loops going through all of the posts on the reddit feed to figure out what else you can do. I do like the water/sunset features, but the people and other elements that cold be made more realistic need more work.

**What was actually available.** Direct Reddit access returned a rate limit or a verification page. The first sweep indexed 405 r/threejs posts from [Arctic Shift](https://arctic-shift.photon-reddit.com/) (345 with descriptions). The second looked for character, motion and rendering techniques across those records. The third cross-checked public [New](https://www.reddit.com/r/threejs/new/), [Hot](https://www.reddit.com/r/threejs/) and [weekly Top](https://www.reddit.com/r/threejs/top/?t=week) listings via Redlib and followed the strongest leads to creator notes, media or source. After deduplication: 451 posts dated December 4–18 UTC, through 22:28:53 on the 18th, plus two older pinned release announcements. This is a snapshot, not a claim that every video, comment or running demo was inspected. Local link index: `artifacts/review/people-c/coverage.json`.

| Reference | What transferred to this build |
|---|---|
| [Rocketbox conversion](https://www.reddit.com/r/threejs/comments/1yjdbar/), [dual quaternion skinning](https://www.reddit.com/r/threejs/comments/1yi567q/), [face animation](https://www.reddit.com/r/threejs/comments/1yo0alo/) | Use a small licensed cast with measured bind poses. Blend rigid joint motion, then drive blink, cheek, brow and jaw shapes from the same clock as the body. No projected face video. |
| [Model XD](https://www.reddit.com/r/threejs/comments/1yn3sj4/), [mobile textures](https://www.reddit.com/r/threejs/comments/1ykbetl/), [WebGPU crowd](https://www.reddit.com/r/threejs/comments/1yk3miz/) | Budget textures separately from triangles. The reported 92% saving on one car and the million-soldier count aren't Rome benchmarks. Keep WebGL2 instancing, one sampled pose per person and two index sets per model. |
| [Ridgeline MTB](https://www.reddit.com/r/threejs/comments/1yo4x08/), [Apex Drift Zero](https://www.reddit.com/r/threejs/comments/1ynt3rd/), [pose comparisons](https://www.reddit.com/r/threejs/comments/1yiuhdv/) | Keep a stable lens while props move. Pace footsteps by ground distance rather than frame count. Measure hand-to-grip error through the pose, not just at rest. |
| [Light Through the Storm](https://www.reddit.com/r/threejs/comments/1ynwt27/), [its source](https://github.com/theo-bod/light-through-the-storm), [PEPEO](https://www.reddit.com/r/threejs/comments/1ymfbms/) | Treat light, surface and contact as separate problems. Retain the existing water, sunset and wet streets. The storm demo requires WebGPU; neither its renderer nor the Belgrade scene was imported. |
| [Rally forest](https://www.reddit.com/r/threejs/comments/1ymco79/), [Maplewood](https://www.reddit.com/r/threejs/comments/1yfy25z/), [instanced trees](https://www.reddit.com/r/threejs/comments/1yo682h/) | Preserve the branch silhouette as the camera moves away and drop the smaller sprays in batches. Reuse the credited local pine texture. |

1. Replaced the ambient crowd with twelve [MIT-licensed Rocketbox adults](ASSETS.md#vatican-city-and-rome). The first pass removed travel from the clips so walkers didn't move twice. The player, vehicle controls and street-game actions keep the original procedural rig. The pines gained layered branch tips and distance tiers.
2. Linked the two skeletons to the existing gaze and hand targets. The first eye pass sampled a neighboring atlas tile and the first arm solve overextended some elbows. Correcting the UVs and fitting reach to the wrist improved the platform and luggage views. The critic still saw duplicate passengers and splayed phone fingers: **6.1 High, 4.9 Low**.
3. Added distinct chair and café poses, glances, brows, glasses and bags, and brought the fingers around the phone. Low loads smaller maps. The critic gave **6.4 High, 5.1 Low** and flagged a neck seam and floating pairs on the steps. Isolating the lighting passes showed the neck patch came from a moving shadow using triangle normals, not the face texture. The HDR pass now uses the skin's direct light fraction. The seats now follow the three actual stone ledges; nearby seated visitors get different faces before camera culling.

The same critic rated the corrected frames **6.6/10 High** (people 6.3, surroundings 7.0) and **5.2/10 Low** (5.0, 5.5), weighting people at 60%. The neck patch and paired duplicates were gone. Glassy eyes, restrained expressions, hair, phone fingers and upright seating still give the figures away. Low also loses grounding and edge detail. Neither preset reached photographic realism or owner approval.

The comparison against `4f7672143c8e` used 40 High and 20 Low Chrome replays on the RTX 3070 per pass. The corrected build `87bcca7558b56e9864b2addf0bf31cbc21e7c0ebc0abaf480484e2c27062735b` matched the original player poses, camera positions, visitor counts and ticks. Local evidence under `artifacts/review/vatican/realism/serie-c/`: `manifest.json`, `c3-fix/baseline-c3-fix-faces.jpg`, `c3-fix/resolve.png` and the earlier `c3-fit/motion/street-life.mp4` (day and rain).

The mounted Low smoke covered 40 Rome and 9 Vatican starts. The 24 day, rain and Zombie rush replays retained the weather release's poses (`artifacts/rain-study/c3-fix/`). The High castle walk reached all 108 marks and the Guide passed (`artifacts/review/vatican/2026-12-18T23-43-13-865Z-cedb3837/`). Median and p95 frame intervals were 16.7 ms; the worst interval was 2.1 seconds, not a stutter-free run. Publication is tracked by the Container workflow for the release commit.
