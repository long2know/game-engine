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

### Local review packets

Each path is relative to `artifacts/review/` and contains `manifest.json`. The first component is the exact build ID (`B`); `P` identifies the independently reviewed packet. These generated artifacts are not tracked in Git.

| Candidate | Packet directory | Evidence ID (`P`) |
|---|---|---|
| First W1 | `69fbb49822e6a41cb5eeba7f8967667298eb1920cb1b9f09a0f1403ec80c2eb1/2026-12-14T00-37-38-642Z-6b019293` | `5a14cf345a1c193ff6da75a2e646d96d52db797c57773079fa36b01889cb1443` |
| Lighting and materials | `90a517d092eecedbc689784c22d12f6c44b75c656bb1c16d4a163c3b25dd549c/2026-12-14T04-12-38-055Z-a4f5a7ac` | `fbbff44d49f1ff8a56d27c0610feb37d059aecc1dc82e38128db92fbe9a88435` |
| Reactive survey | `8f8b16088f6368a9c60bb37967be0cd6cf99824f5fb07a53568549127f2e117a/2026-12-14T04-43-31-431Z-be8a65b5` | `b7013e796677c038aad13dde25c9e067109b65ce0ea33090bf0e6b54ad038373` |
| Intake with old support (rejected) | `8cb42e3a04d6d9e09200e4786589151b852ff4c700c42560d2dcddbe4533efc7/2026-12-14T08-00-14-642Z-a1a142a2` | `3d809a0b4a56fd2e664848f4962c7cc3f0198ff06f190ba8c78d40205454d2e8` |
| Corrected .NET 11 intake | `998e0483876674c6b727164fc34cea8301d33954da278a897f7a264b8ded26bb/2026-12-14T08-12-43-875Z-b40a1c9c` | `463191c9d3c2f3be90abb4a38ca1bf31e3fc334ef01e1b029125524cb5c5a51f` |
