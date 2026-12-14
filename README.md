# Lock Nine: Last Shift

One first-person walk through a canal pumping station. Find the relay, restore the pump, and watch the inspection basin from the west and south lips.

## Play locally

Use Node **26.13.1**, npm **12.2.3**, the **.NET 11.0.101 SDK**, and Chrome or Edge with WebGL2. The browser build uses the prebuilt .NET 11 interpreter and does not require the `wasm-tools` workload. FFmpeg and ffprobe are needed for review video and re-exporting the source textures, not to play.

```sh
npm ci
npm run dev
```

Open **http://127.0.0.1:5173/**. Click for mouse look or use the arrow keys. **WASD** walks, **Space** jumps, hold **C** to crouch, **E** operates the relay, and **F** toggles the flashlight. **G** toggles bounced light, **M** toggles reduced motion, **Esc** pauses, and **R** resets. Leaving the tab pauses live play. Ctrl+C stops only the Vite and Kestrel processes started by this run.

The pump draws canal water into the inspection basin to test the intake and return circuit. Restore the relay and watch water enter at the inlet, rise by 12 cm, and settle at the recirculation level. Walk around the rim, or jump into the shallow basin and jump back out. The same relay starts the inspection drone and enables the handheld survey caster. Press **Q** (or click while the mouse is locked) to cast a puck at the orange float or the smaller teal return drum. On impact the prop rolls and the drone scans it. Pump and water sound can be enabled in the pause menu. The canal beyond the north opening is scenery, not a second playable zone.

In VS Code, stop the CLI stack first and select **Play** for F5. The compound runs `dev:prepare` once, then starts the Debug host on 5080, Vite on 5173, and a source-mapped Chrome on the Vite origin. **Play / Host** debugs the ASP.NET Core `/healthz` handler. **Play / Browser** can break in the TypeScript `useRelay` handler. **Debug replay** runs the shared C# rules on desktop CLR; break in `LastShiftMode.Step` on tick 9 of the default relay fixture. It is not a browser-managed breakpoint.

CSS updates through Vite. TypeScript updates via HMR or reload. For C# edits stop/relaunch, or run `npm run dev:prepare` and reload after restaging the browser bundle; restart the host for host changes. Checked in the running browser: the TypeScript controls label changed without restarting, and a temporary C# speed edit changed the 60-tick walk from 2.45 m to 2.05 m after restaging. The original speed was restored and both ports released on stop.

## Build and review

```sh
npm test
npm run check
npm run bake -- --verify
node --test tests/Review/*.test.mjs

npm run review:release
PORT=5081 BASE_URL=/games/lock-nine/ npm run review:release
```

Run the last two commands separately. Both serve a production build with Kestrel alone; neither uses Docker or Vite at runtime. A prefix mount only serves at that prefix, including its `/healthz`. `npm run build -- <directory>` publishes without serving. `npm run review:serve -- <directory>` serves that exact publish without rebuilding. Set `PORT` and `BASE_URL` on the serving command.

The managed world steps at 60 Hz. The browser batches inputs, interpolates the compact managed snapshot, and handles rendering only. `web/public/scene/w1.json` defines the geometry, colliders, relay, timed filling, optical fixture, lights, cameras, and actor spawns for zone `lock-nine`. Swept sphere contacts and mass-weighted impulses govern the survey props. Flight steering is a game rule; this is not a general rigid-body, fluid or aerodynamic solver. Input records use `[ticks, strafe, forward, yawRadiansPerTick, pitchRadiansPerTick, buttons]`; **E**, **F**, **Q**, **Space**, and **C** have bit values 1, 2, 4, 8, and 16. Run `dotnet run --project src/Replay -- --replay tests/activity-replay.json --render-hz 144` to reproduce the survey without graphics.

The offline baker measures diffuse sky visibility through the actual openings, then transports sky and sun energy through three diffuse bounces. UV1 lightmaps store incident light with local contact occlusion; directional probes from the same solve light curved props and give smooth finishes a broad specular response. The receiver applies its surface color once. `npm run bake` regenerates both the blue runtime and red-donor diagnostic assets. The sun and flashlight shade live. Water separately traces the view and the transmitted sun, with an HDR planar reflection and local floor focusing. Output is tone-mapped SDR; native HDR display output is not claimed.

The atmosphere uses procedural cloud layers, distance haze outside, and louver-masked sun shafts inside. Basin proof poses lock the water to its full level; normal play uses the changing surface height for reflection, refraction, and caustics.

### Frozen W1 evidence

Review targets **High**, Chrome **158** on a **GeForce RTX 3070**, 1280×720, DPR 1 and native scale. Frame intervals come from a separate 30-second foreground replay without video recording, with a median ceiling of 16.7 ms and p95 below 25 ms.

```sh
npm run review:w1 -- checkpoint optics http://127.0.0.1:5173/
npm run review:w1 -- release
npm run verify:w1 -- <manifest> <P>
npm run review:w1 -- replay <manifest>
```

The release command prints the content-derived build ID `B`, evidence ID `P`, packet path, exact serve commands, and replay command. Under `artifacts/review/<B>/` it retains the publish, HUD-free video and tick inputs, locked stills and controls, mount smoke tests, timing samples, and independent findings. Review protects owner approval: a qualified technical packet is only **AWAITING_OWNER**, never approval. See `scripts/review/README.md` for finding and binding commands.

The release separately records `survey.webm`, input and motion measurements, and same-pose basin captures of standby, fill, and recirculation. This is one active room. Streaming more rooms and waking persistent actors across zone boundaries remain separate work.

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
# Open http://127.0.0.1:8080/
```

For a subpath, the same image serves the game, assets, and health check underneath `BASE_URL`:

```sh
docker run --rm -p 127.0.0.1:8081:8080 -e BASE_URL=/game-engine \
  ghcr.io/long2know/game-engine:latest
# Open http://127.0.0.1:8081/game-engine/; health is /game-engine/healthz.
```

A reverse proxy must preserve the configured prefix. `-p` can choose any available host port; the container listens on 8080.

GitHub Actions runs the build and a headless WASM gameplay smoke test at both mounts for pull requests and pushes to `main`. Dispatch **Container** from `main` (`gh workflow run container.yml --ref main`) to publish the tested Linux AMD64 image as `:latest` and `:sha-<full-commit>`. Only that job can write packages. It checks both tags against the same registry digest and reports the digest in its run summary. Pull `ghcr.io/long2know/game-engine@sha256:<digest>` to pin deployments. Publishing the image is not W1 art or performance approval.
