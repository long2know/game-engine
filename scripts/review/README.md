# Independent W1 review

Run from the repository root after `npm ci` and the game prerequisites. Use
headed Google Chrome 158 on the target RTX 3070 for qualification. The gate
reads the game's unmasked WebGL2 renderer and drawing buffer, not the machine's
advertised GPU. It requires High, 1280×720, DPR 1 and native scale. Playwright
needs its video encoder (`npx playwright install ffmpeg` if missing), and
`ffprobe` must be on `PATH`. Use an idle hardware display for timing.

## Checkpoints

With the dev server running:

```sh
npm run review:w1 -- checkpoint graybox http://127.0.0.1:5173/
npm run review:w1 -- checkpoint optics http://127.0.0.1:5173/
npm run review:w1 -- checkpoint dressed http://127.0.0.1:5173/
```

Each command insists on the named stage and a presented WASM tick. Inspect
the PNGs under `artifacts/review/checkpoints/<stage>/<run>/stills/`. Optics
and dressed additionally retain the raw locked pairs, crops and measurements.
Checkpoint artifacts are not release evidence.

## Freeze, collect and inspect

```sh
npm run review:w1
# Or freeze an already published production output, without rebuilding:
npm run review:w1 -- release artifacts/release/publish
```

The collector copies the complete publish into `artifacts/review/<B>/build/`
and never overwrites an existing candidate. `B` hashes the sorted file
manifest. Both local Kestrel mounts are booted cold with the frozen files.
The packet retains browser-observed body hashes and measured transfer bytes
for matching the served build. Graphics settings, source digest, scene data,
locked exposures/ticks/phase, and the blue/red bake hashes are recorded.

Inspect the raw stills, geometric crops, `optics.json`, `walk.webm`, the
unplanned live view and `root.json`/`subpath.json`. The movie is one
unmodified native-size Playwright recording; `root.json` gives the elapsed
wall-millisecond route cues, including relay use, ripple view and both lip
traversals. `timing.json` comes from a distinct no-video foreground context:
the same input log extended to 1800 simulation ticks, with raw rAF stamps,
median and p95. Read the actual artifacts; do not score unobserved evidence.

The printed serve commands run **B without rebuilding** on both mounts.
`npm run review:w1 -- replay <manifest>` replays the archived live input log in
that build and confirms its relay tick and end state. The desktop C# replay is
also run at 30 and 144 Hz. A collector can return nonzero while preserving a
playable frozen build and a partial or failed packet.

Browser profiles use a private directory in the OS temporary filesystem,
separate from the checkout. If that filesystem cannot preserve private
permissions, set `TMPDIR` to a suitable local directory or use a dedicated,
already-running local Chrome CDP session (`--cdp http://127.0.0.1:<port>`).
Set `LOCK_NINE_REVIEW_CDP` to that loopback origin to use it with the ordinary
checkpoint, release, and replay commands without repeating `--cdp`.
It must still report target Chrome and actual NVIDIA WebGL2. Headless hardware
diagnostics (`--headless`) do not substitute for inspecting the raw walk.

## Connected heritage trail

Serve the same frozen build with `BASE_URL=/game-engine`, and pass its title
entry to the supplemental review:

```sh
npm run review:heritage -- http://127.0.0.1:5080/game-engine/lock-nine/
```

This drives the managed replay through the gallery, into and out of the
teaching pool, past both sensor showers, and back to the Pump Works. It checks
that a bath hall window stops the player. A second continuous route opens
the Water Gallery doors, closes them from outside, raises the Starfall gate
and crosses the bridge. It loops past the falls, dial, arcade and hall, opens
the gate from the bridge side and returns through Cypress Baths. Check the
ground height, area and gate state at each stop. Separate probes sprint into
the closed glass, jump at the rail and closed gate, and reset all three
openings. On the normal title, real keyboard input must trigger both E prompts
and reach **STARFALL VALE** on foot.
At the gallery entrance, compare the moving leaf and sunlit floor with the
fixed transom. At the quay, compare the live mirror, fallback and later
wave phase against unchanged bridge masonry. Compare the grille at ticks
0, 24 and 48 against the fixed enamel sign. Full-motion replays with the
same end pose and tick place a wait before or after wading to separate the wake
from the ambient wave field. A locked gallery on/off/restored comparison
checks the bounce response of shaded plaster against a clear window, and
three dial shots cover the intake's idle, filling and return states.
The showers and waterfall must keep flowing with reduced motion, while the
suspended armillary must stop turning. A locked phase must hold all three still.
During actual keyboard play, camera samples distinguish the walk from the
sprint and verify that turning body movement off steadies the view without
slowing sprint. A separate phone-sized Chrome session checks crouch and the
flashlight in portrait, rotates the pause menu, walks and turns simultaneously,
cancels both touches, taps the door prompt, then jumps while moving outdoors.
It uses normal play, not the replay interface or a physical phone.
Separate startup probes force a shader failure and a lost
WebGL context to verify the game reports the actual problem. The route trace
and stills are in `artifacts/review/heritage/<run>/`. Its frame timings do not
replace the original W1 timing gate.

## Vatican City and Rome (linked districts)

Run against the published host, not Vite, to verify the self-contained title mount:

```sh
npm run review:vatican -- http://127.0.0.1:5080/game-engine/vatican/ --record
npm run review:vatican -- http://127.0.0.1:5080/game-engine/rome/ --rome
npm run review:vatican -- http://127.0.0.1:5080/game-engine/rome/ --castle
```

One continuous managed input log covers 46 marks in 40,958 ticks (about
11 minutes 23 seconds). It goes from the square to the canopy, back through
the portico and round the walls to Viale Vaticano. It crosses the Four Gates,
climbs to Candelabra, Tapestries and Maps, then descends the short itinerary
to the Sistine Chapel. It returns through the first-floor collections under
the same wing, follows the spiral down and finishes outside by the entrance.
Every mark checks the actual location, ground support and floor height.

`--rome` selects a second continuous walk of about 5.5 km (24 minutes
29 seconds). From the old railing in the square it crosses Ponte Sant’Angelo,
walks the lanes via Navona, enters the Pantheon, detours to Trevi, climbs
the Vittoriano, takes the Via Sacra through the Forum and visits the
Colosseum arena overlook. The last climb is to the Palatine terraces.
The 100 marks check position and ground support; the major landings also
have explicit height targets. Neither walk uses direct visits in transit.

`--castle` follows a third continuous route from the bridge, through the
gate, around the spiral and up to the terrace. It returns by the same
stairs to the starting bank: 108 marks, 23,905 ticks, about 988 m. The
landing checks distinguish floors above the same plan coordinates.

Separate starts challenge the obelisk, glazing, blocked shortcut at the
Sacrament grille, belfry landings and side rails. Jumping against either
stair edge must leave room to retreat. The review also captures the art
and joins, checks magnified labels and black cutout artifacts, measures
fountain and Tiber motion, checks the opening to Rome in both directions
and records foreground frame intervals.

The Via dei Coronari check compares a fixed camera before and during a gust,
then repeats the initial phase. The street scraps must move while the wall
stays still. A separate `trevi-pool` pair checks motion on the water below
the spillway against a fixed patch of the palace. `trevi-walk.json` records
a continuous descent, both curved walks, both side stairs and the ascent
back to street level (38 marks). `scooter.json` and `motorbike.json` cover
boarding, reaching 111.6 and 126 km/h respectively on uneven ground, sliding
outward, recovering, braking and dismounting. `vespa-grips.png` and
`vespa-brake.png` compare both hands above the levers against a fixed dial.
In `vespa-rear-{316,380,410,440}.png`, the Vespa is stopped. Compare the
empty road behind with the silver hatch in the left glass, on the inner
edges of both lenses and in the right glass. The dial must not move.
`street-games.json` also checks a sprint onto the sidewalk, riding over both
curb edges, pulling a driver out, winning the bout, driving and parking the
same car, boarding an empty estate and curing a complete local crowd.
The Beetle and Microbus stops each have a street view, a first-person
drive and a stop with the same vehicle available to re-enter.
The normal page checks parked
selection, the mounted lockout and restart, and captures both bikes, chase,
overhead and instrument views. The street-life check compares traffic
travel at fixed ticks, then switches camera around a
frozen player, checks that no car moved and repeats the first tick.

A normal page checks both maps, eighteen destinations, return hints, motion,
sound and all sixteen photographs, including a turn of the 360-degree panorama.
In the Rome Guide it visits Via dei Coronari, switches **Rain at dusk** on and
off in place, and checks the URL, street lighting and restoration of daylight
in `coronari-day.png`, `coronari-rain.png` and `coronari-dry.png`.
The WebP list must match only the starting district and shared outdoor art.
The Vatican boot must not fetch Rome’s map; opening that map in the Guide
must not fetch the 3D city. Optional photos are fetched only when opened.
`--record` adds a separate uncut WebM run
with the same inputs and endpoint. Allow time for **two** complete walks.
Results live under `artifacts/review/vatican/<run>/`, not in a W1 packet.
`smoke:container` also starts each district cold on both mounts. It verifies
the eighteen Guide starts and twenty-one Rome viewpoints, the Trevi descent,
both bikes’ acceleration and parking, driving and braking a car, and the
prefix, URL, tick and footing across the old railing in both directions.

## Container, independent findings and verification

If a local Docker daemon is unavailable, the packet retains `UNMEASURED`
container evidence and cannot verify. Once a local daemon is available:

```sh
docker build -t lock-nine:w1 .
npm run review:w1 -- container <manifest> lock-nine:w1
```

The command uses the existing local image ID, never pulls or pushes, hashes
its `/app` against B, and repeats cold boot, HTTP and live keyboard checks at
both mounts with a non-root UID. If rebuilding the image produces different
publish bytes, use `npm run review:w1 -- release-image lock-nine:w1` to freeze
the image's exact `/app`, then run `container` on that new packet.

Copy the current packet's `qa.json`. Fill in the reviewer and for each
`PASS`/`FAIL` give an actual observation and an evidence reference. Use
`{"file":"optics/<effect>/<crop>.png"}` for each optical result,
`{"file":"walk.webm","seconds":9.2}` with a real route timestamp for motion,
and `root.json` or `subpath.json`, `timing.json` and `docker.json` for the
other respective checks. Keep unavailable checks `UNMEASURED`.

```sh
npm run review:w1 -- findings <manifest> <qa-findings.json>
npm run verify:w1 -- <new-manifest> <printed-P>
node --test tests/Review/verify.test.mjs
```

Container and findings operations create new immutable packets, leaving the
original untouched. `P` binds B, High, and sorted evidence file hashes;
verification rehashes the complete build and packet. `AWAITING_OWNER` only
means the measurements and independent findings qualified. The owner must
explicitly accept B, P and High after playing. There is no approval field.
