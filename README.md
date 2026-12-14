# Lock Nine: Last Shift

Explore a canal pumping station, its adjoining civic baths and the gardens along the water. Take the outdoor route between the Water Gallery and Cypress Baths, or head into the old Pump Works to restore the relay and test the inspection basin.

## Play locally

Use Node **26.13.1**, npm **12.2.3**, the **.NET 11.0.101 SDK**, and Chrome or Edge with WebGL2. The browser build uses the prebuilt .NET 11 interpreter and does not require the `wasm-tools` workload. FFmpeg and ffprobe are needed for review video and re-exporting the source textures, not to play.

```sh
npm ci
npm run dev
```

Open **http://127.0.0.1:5173/lock-nine/** (the original **http://127.0.0.1:5173/** also works). Click for mouse look or use the arrow keys. **WASD** walks, hold **Left Shift** to sprint forward, **Space** jumps, hold **C** to crouch, **E** opens or closes the garden doors or operates the relay, and **F** toggles the flashlight. **G** toggles bounced light, **M** toggles reduced motion, **Esc** pauses, and **R** resets. **Body movement** in the pause menu controls camera sway without changing sprint speed. **Reduced motion** follows the system by default; change it in the pause menu to override it for this game. When on, it keeps the view steady.

Leaving the tab pauses live play. Ctrl+C stops only the Vite and Kestrel processes started by this run.

**To go outside**, look left as you enter the Water Gallery. Walk up to the green glazed doors marked **Garden Court**, face them and press **E**. Past the fountain, turn right and follow the building along the canal. The path wraps around to a second pair of doors at the far end of **Cypress Baths**. Both pairs work from either side without a loading screen. Step clear of the threshold to close them. The quay is walkable up to the railings; the gated bridge, canal and opposite bank are scenery.

Indoors, walk straight through the gallery to Cypress Baths or take the west passage for the Wash Court. Step into a stall to run its shower. The water still flows in reduced-motion mode, with calmer spray. Wade across the three-fish mosaic, turn to see the wakes, then climb the gallery-end steps and look back for wet prints on the deck. The Wash Court also opens onto the bath deck.

Turn back from the gallery for the Pump Works. Its pump draws canal water into the inspection basin to test the intake and return circuit. Restore the relay and watch the delivery gauge rise as water enters at the inlet, fills the basin by 12 cm, and settles into recirculation. Walk around the rim, or jump into the shallow basin and jump back out. The same relay starts the inspection drone and enables the handheld survey caster. Press **Q** (or click while the mouse is locked) to cast a puck at the orange float or the smaller teal return drum. On impact the prop rolls and the drone scans it. **Esc → Enable sound** adds footsteps, wading, shower spray, door rollers, the courtyard fountain, and a pump and inlet you can locate by ear.

In VS Code, stop the CLI stack first and select **Play** for F5. The compound runs `dev:prepare` once, then starts the Debug host on 5080, Vite on 5173, and a source-mapped Chrome on the Vite origin. **Play / Host** debugs the ASP.NET Core `/healthz` handler. **Play / Browser** can break where `KeyE` queues `buttons.use` in `web/src/games/lock-nine/last-shift.ts`. **Debug replay** runs the shared C# rules on desktop CLR; break in `LastShiftMode.Step` on tick 9 of the default relay fixture. It is not a browser-managed breakpoint.

CSS updates through Vite. TypeScript updates via HMR or reload. For C# edits stop/relaunch, or run `npm run dev:prepare` and reload after restaging the browser bundle; restart the host for host changes. The Debug publish stages the complete fingerprinted WASM bundle; building the project alone can leave just the bootstrap file in its output.

## Build and review

```sh
npm test
npm run check
npm run bake -- --verify
node --test tests/Review/*.test.mjs

npm run review:release
PORT=5081 BASE_URL=/games/lock-nine/ npm run review:release
```

Run the last two commands separately. Both serve a production build with Kestrel alone; neither uses Docker or Vite at runtime. `npm run build -- <directory>` publishes without serving. `npm run review:serve -- <directory>` serves that exact publish without rebuilding. Set `PORT` and `BASE_URL` on the serving command.

The title catalog in `web/titles.json` binds each title slug to its bundle directory (`index.html` and assets). Lock Nine is the only title and keeps its original bundle at the web root. The host serves it at `/lock-nine/` and keeps `/` as the default-title alias. `BASE_URL` prefixes both entries and the host's `/healthz`, and routes outside the prefix return 404. Entry URLs without the final slash redirect with their query intact; unknown titles, deep links, API routes and missing assets return 404 instead of rendering the game.

Shared title mounting, WebGL/.NET boot, and the window-beam renderer are separate from Lock Nine's content. The gallery, baths and garden layout and art live under `web/src/games/lock-nine/`. `web/public/scene/w1.json` remains the Pump Works bake/replay fixture; the browser adds the connected rooms, doors and garden objects to the scene it gives the 60 Hz managed simulation. C# owns door reach, motion and collision; the renderer interpolates that motion for the glazed leaves, shadows and light shafts. Relay, survey, and fill are Lock Nine rules, not requirements for other titles. Adding one would require its own entry, bundle, and game rules; none ships with this pass.

Swept sphere contacts and mass-weighted impulses govern the survey props. Flight steering is a game rule; this is not a general rigid-body, fluid or aerodynamic solver. Input records use `[ticks, strafe, forward, yawRadiansPerTick, pitchRadiansPerTick, buttons]`; **E**, **F**, **Q**, **Space**, **C**, and **Left Shift** have bit values 1, 2, 4, 8, 16, and 32. Run `dotnet run --project src/Replay -- --replay tests/activity-replay.json --render-hz 144` to reproduce the survey without graphics.

The offline baker measures diffuse sky visibility through the actual openings, then transports sky and sun energy through three diffuse bounces. UV1 lightmaps store incident light with local contact occlusion; directional probes from the same solve light curved props and give smooth finishes a broad specular response. The receiver applies its surface color once. `npm run bake` regenerates both the blue runtime and red-donor diagnostic assets. The sun and flashlight shade live. Water separately traces the view and the transmitted sun, with an HDR planar reflection and local floor focusing. Output is tone-mapped SDR; native HDR display output is not claimed.

The atmosphere uses procedural cloud layers, exterior distance haze, and opening-masked sun shafts. The gallery, teaching pool, wash court, and west passage have separate directional probe grids computed by the same three-bounce solver. A shared sunburst pattern colors the glass, beams, and direct sunlight; a static shadow map adds the architectural details. The bath water has a planar mirror, refracted tile and mosaic, and a wave field shared by player wakes and the floating toys. These are visual effects, not a full fluid simulation. Inspection-basin proof poses still lock the water to its full level; normal play uses the changing surface height for reflection, refraction, and caustics.

### Frozen W1 evidence

Review targets **High**, Chrome **158** on a **GeForce RTX 3070**, 1280×720, DPR 1 and native scale. Frame intervals come from a separate 30-second foreground replay without video recording, with a median ceiling of 16.7 ms and p95 below 25 ms.

```sh
npm run review:w1 -- checkpoint optics http://127.0.0.1:5173/
npm run review:w1 -- release
npm run verify:w1 -- <manifest> <P>
npm run review:w1 -- replay <manifest>
```

The release command prints the content-derived build ID `B`, evidence ID `P`, packet path, exact serve commands, and replay command. Under `artifacts/review/<B>/` it retains the publish, HUD-free video and tick inputs, locked stills and controls, mount smoke tests, timing samples, and independent findings. Review protects owner approval: a qualified technical packet is only **AWAITING_OWNER**, never approval. See `scripts/review/README.md` for finding and binding commands.

The release separately records `survey.webm`, input and motion measurements, and same-pose basin captures of standby, fill, and recirculation. The heritage trail is one connected scene, not a streamed world. Its separate regression walks the indoor and outdoor loops, checks both doors, canal reflections, pool entry and exit, showers, window and railing collision, live sprint and motion settings, and captures the rooms and gardens:

```sh
npm run review:heritage -- http://127.0.0.1:5080/lock-nine/
```

Build the container locally and review the exact `/app` it contains:

```sh
docker build --tag lock-nine:w1-local .
npm run review:w1 -- release-image lock-nine:w1-local
```

The image uses a non-root runtime on port 8080. The image review runs it at both mounts on loopback. Missing Docker smoke is `UNMEASURED`, not a pass. These commands do not push an image or publish the game.

## Run the GHCR image

The package `ghcr.io/long2know/game-engine` is public. No login or token is needed to pull it.

```sh
docker pull ghcr.io/long2know/game-engine:latest
docker run --rm -p 127.0.0.1:8080:8080 ghcr.io/long2know/game-engine:latest
# Open http://127.0.0.1:8080/lock-nine/ (or the original /).
```

For a subpath, the same image serves the game, assets, and health check underneath `BASE_URL`:

```sh
docker run --rm -p 127.0.0.1:8081:8080 -e BASE_URL=/game-engine \
  ghcr.io/long2know/game-engine:latest
# Open http://127.0.0.1:8081/game-engine/lock-nine/ (or /game-engine/).
# Health is /game-engine/healthz.
```

A reverse proxy must preserve the configured prefix. `-p` can choose any available host port; the container listens on 8080.

GitHub Actions runs the build and headless WASM smoke tests for both the title entry and the legacy alias, with and without a prefix, for pull requests and pushes to `main`. Dispatch **Container** from `main` (`gh workflow run container.yml --ref main`) to publish the tested Linux AMD64 image as `:latest` and `:sha-<full-commit>`. Only that job can write packages. It checks both tags against the same registry digest and reports the digest in its run summary. Pull `ghcr.io/long2know/game-engine@sha256:<digest>` to pin deployments. Publishing the image is not W1 art or performance approval.
