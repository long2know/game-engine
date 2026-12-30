# Game Engine

Thirteen games share a .NET WebAssembly simulation, a Three.js renderer and an ASP.NET Core host.

**[Browse Sideline Sports](https://games.long2know.com/game-engine/sideline-sports/)** to pick one of ten sports. On a local server, open **[the sports menu](http://127.0.0.1:5173/sideline-sports/)**. You can also find it in **Pause** in Lock Nine or **Guide** in Rome and Vatican City.

Choose a tile by touch or mouse, use the arrow keys and **Enter**, or use the D-pad and **A**. **Controls** explains the inputs. **Random game** launches a sport for you. In a match, select **Pause → Sports menu** to pick another game. On a controller press **Start**, **D-pad up**, then **A**. On wider screens the game title also takes you back.

| Title | Path relative to `BASE_URL` | Experience |
|---|---|---|
| Lock Nine: Last Shift | `lock-nine/` or the root | Restore a pumping station, wade in the civic baths and cross the canal to Starfall Vale. |
| Vatican City: A Walk in Rome | `vatican/` | Start in St. Peter’s Square and explore the basilica, museums and Sistine Chapel. |
| Rome: A Walk Through the Eternal City | `rome/` | Walk, ride a scooter or sport motorcycle, or drive a car through central Rome. Visit landmarks on foot or opt into two arcade street games. |
| Sideline Football | `football/` | Play 11-on-11 American football as the Harbor Tide against the Mesa Comets. Switch between the broadcast sideline and a view behind the offense. |
| Sideline Boxing | `boxing/` | Step into the blue corner as Eli Brooks against Nico Reyes. Win a three-round bout by knockout or on points. |
| Sideline Soccer | `soccer/` | Play a three-minute match as Harbor Athletic against Mesa United. Build an attack, win the ball back and replay goals from a different angle. |
| Sideline Basketball | `basketball/` | Play five-on-five as the Harbor Breakers. Float a runner over the defense, bank a layup or sprint for a dunk. |
| Sideline Hockey | `hockey/` | Skate with five skaters and a goalie per side. Win the draw, deke and shoot a one-timer. |
| Sideline Rugby Sevens | `rugby/` | Find a support runner, fight for the ball in a ruck and convert a try. |
| Sideline Beach Volleyball | `volleyball/` | Time your pass, set and spike in a two-on-two rally on the sand. |
| Sideline Lacrosse | `lacrosse/` | Play ten-a-side field lacrosse. Dodge behind the cage or feed a cutter. |
| Sideline Team Handball | `handball/` | Break through a six-player defense and jump shoot past the keeper. |
| Sideline Baseball | `baseball/` | Bat, pitch, run the bases and call throws in a two-inning exhibition. |

## Play locally

Use Node **26.13.1**, npm **12.2.3**, the **.NET 11.0.101 SDK**, and Chrome or Edge with WebGL2. The browser build uses the prebuilt .NET 11 interpreter and does not require the `wasm-tools` workload. FFmpeg and ffprobe are needed for review video and re-exporting the source textures, not to play.

```sh
npm ci
npm run dev
```

### Touch and controllers

All thirteen games support keyboard, touch and one standard gamepad. On a phone, use the left side to move and the right side to look in the walks. In the Sideline games, drag the stick to move and aim. Push farther to sprint where available. Touch controls also work on a touchscreen with a mouse attached.

Pair a controller with your device, open the game over **HTTPS or localhost**, then press a button in the game tab. The browser needs to expose the controller with the Gamepad API's `standard` mapping. Labels below use Xbox positions: **A** bottom, **B** right, **X** left, **Y** top. **R3** means click the right stick. Use **Start/Menu** to pause or open the Guide, **D-pad** to navigate, **A** to select, **B** to go back. In a selector, use left/right to change the value. Disconnecting a controller in use pauses play.

| Game | Gamepad controls |
|---|---|
| All walks | Left stick moves, right stick looks. **RT** runs, **A** jumps, **B** crouches. |
| Lock Nine | **X** doors, bridge gate or relay, **Y** flashlight, **RB** cast. |
| Vatican City and Rome | **R3** camera, **LT** magnify, **View** photos. **X** bike or horse, **Y** car, left stick steers and accelerates or reverses, **A** brakes. On horseback **B** walks and **RT** gallops. **RB** punches or pulses in arcade mode. |
| Rome navigation | **LB** GPS, **D-pad down** self-drive or take over, **left/up/right** first/second/third transit action, **RT** speed up as a passenger. |
| All Sideline games | Left stick moves or aims, **RT** sprints where available, **R3** changes camera and **View** replays. **A** starts, continues or exits replay. |
| Boxing | **A/X/Y/B** jab, cross, hook, uppercut. Or flick the right stick up/right/left/down. **RT** guard, **LT** body, **RB** power, **LB** slip. |
| Football | **X/Y/B/RB** choose plays 1–4 and pass to the matching receiver. **A** snaps, jukes or switches. On defense **X** dives and **Y** jumps. **LB** punt, **LT** field goal or extra point. Aim with the stick and press **A** twice for power and kick. |
| Soccer | **A** pass or switch, **X** shoot or tackle, **Y** through ball or slide, **B** cross. |
| Basketball | **A** pass or switch, **Y** crossover or steal, **B** screen. Tap **X** on a drive, add **RT** to dunk, or hold **X** and release on green for a jumper. Tap **X** on defense to block or rebound. |

### Sideline exhibitions

The menu is at `sideline-sports/` under `BASE_URL`. Each sport works there and at its original path above: for example, `sideline-sports/hockey/` and `hockey/` launch the same game. You play Harbor in teal against the computer-controlled Mesa team. Hockey, Rugby Sevens, Lacrosse and Team Handball use three-minute exhibition clocks. Beach Volleyball is scored in rallies and Baseball in innings.

Use **WASD / arrows** to move and aim, **Shift** to sprint, **B** to change the camera and **Esc** for controls and restart. Use **R** when Replay appears and **Space** to exit the replay. On a controller the four actions below are **A / X / Y / B** respectively. Touch buttons change with possession.

| Sport | Space / A | E / X | Q / Y | C / B |
|---|---|---|---|---|
| [Hockey](http://127.0.0.1:5173/hockey/) | Drop puck, pass, switch | Draw, shoot, check | Deke | Stop |
| [Rugby Sevens](http://127.0.0.1:5173/rugby/) | Kick off, pass, switch, convert | Sidestep, tackle, bind | Punt | Skip pass |
| [Beach Volleyball](http://127.0.0.1:5173/volleyball/) | Serve, pass, dig, soft return | Spike | Set | Block |
| [Lacrosse](http://127.0.0.1:5173/lacrosse/) | Face off, pass, switch | Shoot, check | Dodge | Protect stick |
| [Team Handball](http://127.0.0.1:5173/handball/) | Pass, switch | Shoot, steal | Jump shot, block | Dribble, gather, press |
| [Baseball](http://127.0.0.1:5173/baseball/) | Start pitch, swing, send, throw to third | Power swing, fastball, first | Curve, second | Changeup, home |

**Hockey:** release the stick to glide. Use the boards and queue a shot before a pass arrives for a one-timer. On a contested draw, press E as the puck drops.

**Rugby Sevens:** pass sideways or back. After a tackle, press E in the target window to win the ruck. Ground the ball for five points, then press Space to line up the conversion and again to kick for two. A try near the posts gives a wider target.

**Beach Volleyball:** aim during the toss. Follow the landing cue and time each contact. On the second touch set your teammate up with Q, then aim and press E to spike. On defense choose between a block at the net and a dig farther back. First to seven, win by two.

**Lacrosse:** aim in the indicated direction at the faceoff. Run behind the goal to draw the defense, then pass toward a teammate in front. Protect the stick through a challenge or dodge into space. Your keeper handles saves.

**Team Handball:** you can hold the ball for three seconds or move three steps. Start a dribble with C and press it again to gather. Pass or shoot before dribbling again. Launch a jump shot from outside the solid six-metre arc.

**Baseball:** Harbor bats first. Press Space to start the pitch, then swing in the target band or take the pitch. E trades a smaller timing window for power. Runners advance automatically; Space risks another base. On defense choose the pitch, aim and press Space. Call the throw before release or leave the choice to the fielder. Three outs change sides.

### Sideline Boxing

Open **[Sideline Boxing](http://127.0.0.1:5173/sideline-sports/boxing/)**. You're Eli Brooks in teal. Press **Space** to start. Use **WASD / arrows** to move relative to the camera. **Space** jabs, **E** crosses, **Q** hooks and **C** throws an uppercut. Start at range with a jab, then step inside to land a hook or uppercut.

Hold **Shift** to guard. Hold **Z** to guard or punch low and **X** for a slower power punch. Tap **F** as a head punch comes in, then counter. Long combinations drain the gold stamina bar. Back out of range to recover. On touch, hold **Guard**, tap **Body** or **Power** to switch them on or off, and steer with the other thumb.

Each round lasts one minute. Clean punches and knockdowns determine the ten-point score for each round. Tap **Space / A / Get up** repeatedly to beat the count of ten. Three knockdowns in one round end the bout by TKO. If both fighters finish three rounds, the total score decides the fight; ties stand. **B** cycles Ringside, Corner and Wide. Press **R** at a stoppage to watch the exchange from another angle without advancing the count.

### Sideline Football

Open **http://127.0.0.1:5173/football/**. You're Harbor in teal. Press **Space** or tap **Receive** to start the opening kickoff. Your returner fields it automatically. The gold ring marks your player, blue is the line of scrimmage and yellow is the line to gain. Get ten yards in four downs or Mesa takes over. This is a three-minute exhibition with fictional teams and simplified rules, not a licensed league simulation.

**Offense:** choose **1 Cross**, **2 Verticals**, **3 Sweep** or **4 Dive**, then **Space** to snap. On a pass, watch the numbered receivers and press **1–4** again to throw, or run across the blue line to scramble. On a run the quarterback hands off automatically. Use **WASD** or the **arrow keys** to steer, **Shift** to sprint. On touch, tap a play, **Snap** and the receiver; drag the stick to run, farther to sprint.

**Returns and evasions:** kickoffs, punts and interceptions stay live. Steer after the catch. Press **Space** or **Juke** as a tackler arrives and steer to cut away. A well-timed move can beat one tackler, not a whole pile, and needs time to recover. In the pocket you can still pass after an evasive step behind the blue line.

**Defense:** choose **1 Match** to follow receivers, **2 Blitz** for edge pressure, **3 Deep** to protect against long passes or **4 Stack** to crowd the run. Snap to start the opponent's play. Press **Space** or **Switch** to change defenders. Close in to tackle, press **E** to dive for a runner or low pass, or **Q** to jump for an interception. Miss and the runner can get past you. After the whistle **R** replays the snap from the other angle. **Space** exits replay or lines up for the next play.

**Kicking:** choose **5 Punt** or **6 Field goal**. Aim with **A/D** or the slider. Press **Space** to start the power bar and again to kick. The white mark is the minimum power to reach the posts, up to 60 yards. A field goal scores three and a safety two. A touchdown scores six, followed by an untimed try: kick for one or select a run or pass for two. After scoring, use the same meter to kick off.

**Personnel:** **Pause → Depth charts & substitutions** lists the 53-player Pro or 105-player College squad for each team. Before the snap, choose **Sub in** to change a Harbor starter. Pace affects movement and route timing. Your choices override the automatic power back and defensive line rotations.

**Camera and options:** **B** or the camera button cycles Auto, Line and Sideline. Auto widens on the dropback and follows the pass. It switches behind the offense before short-yardage plays, near the goal line or on your Dive call. **Esc** or Pause opens sound and new-game options. **College** uses wider hashes and a one-foot rather than two-foot boundary margin. Start there directly with `football/?rules=college`. Touch starts on Low; add `?preset=High` for live shadows.

### Sideline Soccer

Open **http://127.0.0.1:5173/soccer/**. Harbor Athletic plays in teal and attacks to the right in the sideline view. The pitch map shows both elevens. The lime ring and arrow mark your player. Press **Space** or tap **Kick off** to start. Use **WASD** or the arrows to move and aim, **Shift** to sprint. On touch, drag the stick farther to sprint and tap the action buttons.

| Control | Attacking | Defending |
|---|---|---|
| **Space** | Pass to feet | Switch player |
| **E** | Shoot | Standing tackle |
| **Q** | Play a through ball | Slide tackle |
| **C** | Loft a cross | |

Aim toward a teammate or release the stick for an assisted pass. Shoot as a cross arrives to try a header. The keepers react automatically. Play stops for throw-ins, goal kicks, corners, offside, free kicks and penalties. Press **Space** to restart for either side; the clock waits for you. After a goal, press **R** for a slow-motion replay or **Space** to continue. **B** cycles Sideline, End (attack up the screen) and Wide. **Esc** or Pause opens sound, restart and links to the other Sideline games.

### Sideline Basketball

Open **http://127.0.0.1:5173/basketball/**. Press **Space** or tap **Start**. You're the Harbor Breakers in teal, attacking right in Sideline and Wide or up in Baseline. The gold ring marks your player. Move and aim with **WASD** or the **arrow keys**. Hold **Shift** to sprint. On touch, drag the stick farther for a sprint.

**Drive to the basket:** keep moving toward the hoop and tap **E** (**X** on a controller) or the highlighted shot button. Watch the cue above your player. **Runner** floats a shot over the defense. **Layup** takes the last steps to the hoop, using the outside hand and banking angled shots. Sprint into the lane with **Shift**, **RT** or a full touch-stick push for **Dunk**. The player gathers, jumps and releases automatically. Defenders can still block the shot.

**Set shot:** stop moving, hold **E / X / Shoot**, then release on green. Aim and press **Space** to pass, **C** to call a screen or **Q** to cross over.

**On defense:** **Space** switches players, **Q** reaches for a steal and **E** challenges a shot. Get under the basket and press **E** as a miss comes down to rebound. After a basket or whistle use **R** for the alternate-angle replay and **Space** to exit replay or inbound. **B** cycles cameras. **Esc** opens sound, restart and links to the other games.

This is a single three-minute exhibition. A possession has 24 seconds to shoot, with 14 seconds after an offensive rebound off the rim. Backcourt and out-of-bounds violations turn the ball over. There are no personal fouls, free throws or overtime.

### Vatican City

Open **http://127.0.0.1:5173/vatican/**. Walk past the obelisk between the two fountains. The two stone discs marked **Centro del Colonnato** are the spots where Bernini’s four rows of columns line up. Climb the 21 steps and pass through the central gate. Look along the vaulted portico, then enter St. Peter’s and walk towards the bronze canopy. Look up into the cupola.

**The museums have a separate entrance.** The right aisle of St. Peter’s leads past the *Pietà*, St. Sebastian and the Blessed Sacrament chapel, not into the museums. Return through the portico to the square. Facing the basilica, take the **Musei Vaticani** opening in the right colonnade. Follow the walls along Via di Porta Angelica, across Piazza del Risorgimento and up Via Leone IV to Viale Vaticano. Enter the rectangular bronze doorway beside the old marble arch.

Cross the glass-roofed court and turn right at the **Four Gates**. Beyond the sculptures, climb to the second floor and walk south through **Candelabra → Tapestries → Maps**. Take the red **Percorso breve** signs down to the first floor. Enter the Sistine Chapel, pass the marble screen and look up for the *Creation of Adam*. Back in the antechamber, follow **Biblioteca · Uscita** under the upper galleries. The bronze spiral stair leads down to the old arch on Viale Vaticano.

Use **WASD** and the mouse or arrow keys. Hold **Shift** to run or **Z** to magnify and identify artwork. **Space** jumps and **C** crouches. **H** hides the interface and **R** returns to the current district’s start: the square or the avenue. On touchscreens, drag on the left to move, farther forward to run and on the right to look. Tap **Jump** or **Crouch** while moving; tap **Crouch** again to stand. Tap the lens to magnify. Touch-first devices start on Low; use `?preset=High` for more detail or `?preset=Low` for lighter rendering on desktop.

**Software rendering.** If the browser uses the CPU instead of a GPU, choose `?preset=Low`. On recognized software renderers, Low uses a smaller drawing buffer and a single color pass instead of the floating-point effects. Hardware-accelerated Low and High keep their normal rendering settings.

**Camera in Rome and Vatican City:** press **B** or tap the camera button to cycle through first person, third person and overhead. This works on foot, on either bike and in a car. The camera pulls in near walls and returns to eye level in tight passages or while magnifying. Your selected view returns when there is room.

**Esc** or **Guide** opens the two north-up maps, destinations, sound and motion controls, and art credits. Jump to any Vatican stop by key or URL, for example `vatican/#entrance`:

| Key | Start | Key | Start | Key | Start |
|---|---|---|---|---|---|
| 1 | `#square` | 4 | `#chapel` | 7 | `#tapestries` |
| 2 | `#basilica` | 5 | `#entrance` | 8 | `#library` |
| 3 | `#museums` (Maps) | 6 | `#candelabra` | 9 | `#borgo` (walls) |

Press **P** or choose **Guide → Real views** to compare the walk with fifteen photographs and a 360° night panorama of the square. Drag or use the arrow keys to pan, scroll or use **+** / **−** to zoom and use **Page Up** / **Page Down** to change photographs. **P** or **Esc** closes the viewer without moving you. The photographs load only on request.

This is a walkable interpretation of the [museum plan’s short itinerary](https://m.museivaticani.va/content/dam/museivaticani/pdf/visita_musei/servizi_visitatori/mappa_musei_vaticani.pdf), not a survey or live visitor directions. It skips the Raphael Rooms, condenses the approaches and transfers, uses the historic chapel doorway and allows retracing. Historic originals and photographed details inform the architecture, mosaics and paintings, including classical painted nudity. Some sculptural reliefs and wall details repeat. See `ASSETS.md` for sources and adaptations.

### Rome

Open **http://127.0.0.1:5173/rome/** or, from St. Peter’s Square, **turn away from the basilica** and walk through the central opening in the bollards. Walk back toward the dome to return. The address changes at the crossing without a page reload or a teleport. The avenue now loads as you approach. You can turn straight back without rebuilding the square. On a slow connection you may still see a loading message before entering an unfinished area.

**Rain at dusk.** Open `rome/?weather=rain#coronari` to walk Via dei Coronari under the lanterns, or `rome/?weather=rain#avenue` for the sunset behind St. Peter’s. In **Guide → Rome**, toggle **Rain at dusk** without moving or restarting. Try **Sound** to hear rain on stone and your wet footsteps. The weather choice stays in the URL. Daylight is the default; Zombie rush has its own storm. Vatican City, the rail routes and the film set keep their normal lighting. Weather does not change the timetable or vehicle handling.

With floating-point render targets, puddles on level streets reflect the city, including windows and clouds outside the main view. **Low** renders a smaller reflection. **High** also traces reflections on slopes using the visible scene. Devices without floating-point targets use the evening sky and nearby lights. **Reduced motion** keeps the wet surfaces but removes rain streaks, moving ripples and lens drops.

**Horseback riding.** Choose **Guide → Rome → Horseback riding** or open `rome/?demo=horse`. This opens a separate, fictional 300 × 300 m pasture in the Campagna Romana, not a real trail map. Start beside the saddled horse. Press **E** to mount. Hold **W** to trot, add **C** to walk or **Shift** to gallop. Use **A/D** to steer and **S** to slow down or back up. Hold **Space** to stop, then **E** to dismount. The horse waits where you leave it. **B** cycles through chase, overhead and saddle views.

Ride straight between the fences for the muddy crossing. Fast turns slide outwards and stopping takes longer in mud. Follow either loop or cut through the wheat and wildflowers. The Guide shows your position and the horse. **R** resets at the stables; **Return to Rome** leaves the ride. On touch, tap **Mount**, drag on the left to steer and ride, push farther to gallop, and look with the right thumb. Hold **Stop** before tapping **Dismount**. **Reduced motion** turns off wind animation, camera bob and flying mud.

**Ride to the airport.** Press **T** in Rome or open **Guide → Rome → Public transport**. Start at **Sassia** (`rome/#bus`) for bus **40**, or at **Colosseo** (`rome/#metro`) for underground **B/B1** via Cavour. Both connect at Roma Termini. Choose **Leonardo Express** there, or start at `rome/#termini` for the nonstop train to **Fiumicino Aeroporto**. At the airport you can walk out to the terminal windows, see the apron and take the train back.

Facing the airport, look left after Ostiense for the Gazometro and Ponte dell'Industria as the train crosses the Tiber. On the right through Magliana and Muratella, look for hillside terraces, roadside steps and freight yards. Beyond Ponte Galeria, watch for the drainage canals, exhibition halls, Parco Leonardo and the elevated airport approach. The people waiting under the shelters at the nine intermediate stations are local passengers. The Express passes without stopping.

On foot in Explore, tap the labelled actions or use **T**, **Y** and **U**. **Wait** advances to the next service. **Board** gets you inside. Look around, or press **B** for a window or aisle view. **T** requests the next stop or gets off through open doors. Hold **Shift** in motion for 6× time, press **Y** to skip ahead to the next approach or **U** to go to the end of a longer route. At the terminus you get off automatically. Use **Y** at either Termini bus or Metro stop for the airport platform.

The game starts at **09:04:46 on 16 December 2026**, Rome time. Choose another day and time in the Guide, or link to e.g. `rome/?service=2026-12-25&time=08:00#bus`. The selectable dates (15–30 December) include weekend and holiday changes, previous-night trips and the following day's connections. These are **offline timetables**, not live arrivals. `~` marks estimated calls. The train takes 32 service minutes; the stations, transfers, straightened tunnels and countryside are interpretations, not a full network or a navigable copy of the airport.

**Choose a bike.** At `rome/` or **Shift+1**, open **Guide → Rome** while parked. Choose the turquoise **Vespa** (111.6 km/h, displayed as 112) or the red **Sport bike** (126 km/h). The selection changes the parked bike in place and survives a restart or visit during the walk. **E** rides or parks the bike. **V** or the **Bring** button looks for a clear spot on the street.

**Drive a car.** Try **Guide → Rome → Parked car** (`rome/#car`). Stand beside the front left door and press **F** or tap **Enter car**. Stop with room on the driver’s side, then press **F** or tap **Exit car**. You can walk back and get into the same car. Visits and **R** reset the street. Park before the bollards to enter Vatican City on foot.

**Volkswagen classics.** Look for the rounded fenders and whitewalls of a Beetle or the two-tone nose and split windshield of a Microbus. Both turn up in traffic and at the curb. For an empty one, use **Guide → Rome → VW Beetle** (`rome/#beetle`) or **VW Microbus** (`rome/#microbus`). Press **F** or tap the entry button to drive.

**Driving and drifting.** **W** accelerates, **A/D** steer, and **S** brakes then reverses. To drift, get above 30 km/h on an open stretch, keep holding **W**, steer hard and tap **Space**. Hold it for a longer slide. Ease off the steering or briefly steer the other way to catch the slide. Hard turns at speed can also break traction without the handbrake. **Drift** shows the angle between the vehicle and its direction of travel. Press **B** for a chase view of the skid.

**GPS.** Press **J** or tap **GPS**. Choose a destination or tap the map to drop a pin. **Directions** draws a bright green route and gives turn distances without moving you. If you go off course, it replans. A route can stop short of an inaccessible pin, leaving the last stretch on foot.

**Self-drive.** In Explore, get into a working car or onto a bike. Choose **Self-drive** in GPS or press **K** on an active route. The driver steers, accelerates, brakes, waits for traffic and stops on arrival. Looking around doesn't steer. Take over with **W/A/S/D**, **Space**, the touch stick, **Brake** or **K**. The directions stay on until you clear them. If a street is blocked or you hit something, move clear manually before resuming.

**Crashes.** Walk, run or drive across low curbs. Stairs, walls, lamps and parked cars still stop vehicles. Watch the **Body** gauge: a scrape does less damage than a head-on collision. Repeated hits can crumple panels, break glass, tear off trim, cut engine power and leave a burning wreck. The driver tries to get out automatically when there is room. Wrecked vehicles can't be driven. **R** or a Guide visit resets the street. **Reduced motion** suppresses camera jolts, flying debris and moving flames.

Look around with the mouse or arrow keys independently of steering. In a first-person car, the centre mirror shows the road through the rear window. On either bike, your hands stay on the grips and your fingers pull the brake levers. The Vespa's two mirrors show live views of the road and traffic behind you, even while stopped. Turn the handlebars to change their angle. Hold **Space** to stop without reversing, then press **E** to dismount.

**On a phone**, tap **Ride** or **Enter car** and drag on the left to accelerate, steer or back up. The right thumb looks around. Tap **Brake** while turning to slide, or release the throttle and hold **Brake** to stop. **Guide → Sound** enables engine and tire noise.

**Optional street games.** Start in **Explore** for normal sightseeing. **Guide → Rome → Explore** ends a round without moving you. Switching games or abandoning a bout does not award the car.

| Game | How to play |
|---|---|
| Street brawl (**G**) | Try **Waiting driver** (`rome/#driver`). From the driver’s door, **F** pulls the driver out. Face the rival, use **Q** or **Punch**, and step away to dodge. After winning, press **F** to drive. Occupied cars on the traffic routes also participate. |
| Zombie rush (**N**) | Rome goes dark in a rainstorm. Cure the infected before your stamina runs out. Face a zombie and use **Q** for a close punch on foot or a turquoise cure pulse from a car or bike. On touch, use **Punch** or **Pulse**. With mouse look captured, the left button works too. |

**Zombie rush at night.** Start at `rome/#via` and press **N** for the quarantined avenue, or try `rome/#castel` for an encounter on the bridge. First person on foot becomes a wide-angle bodycam. **B** still switches views. Enable **Guide → Sound** to hear the nearest zombie breathing through the rain. High reflects nearby scenery in the wet road; Low uses the moon and nearby lights. **Reduced motion** removes falling rain, lens drops and camera jolts, and holds the street fires and smoke still. Press **N** again during play or choose **Guide → Rome → Explore** to restore the selected weather. After a round, **N** starts another one.

**Breakaway film set.** In Rome, choose **Guide → Rome → Breakaway film set** or open `rome/?demo=backlot`. Press **F** to enter the car and hold **W** straight through the red doors of Teatro 3. Watch the roof over that bay fall when the rear wall gives way. Release **W**, hold **Space** to stop, then press **F** to get out and walk back through the gap. Try **Guide → Reset at bike** and **E** for a different run. A cracked wall still blocks you; reverse and try again. **R** or **New take** rebuilds the set. **Guide → Return to Rome** leaves it. Only the film set has destructible scenery.

Follow Via della Conciliazione toward Castel Sant’Angelo. Three bridges cross the Tiber. Take the one lined with angels for Via di Panico and Via dei Coronari. Leave Piazza Navona on the east side, cross to the Pantheon and head through Via dei Pastini to the Trevi Fountain. Turn south along Via del Corso for the steps of the Vittoriano, the Imperial Fora and the ruins along the Via Sacra.

**Trevi Fountain:** from **Shift+5**, walk straight down ten travertine steps to the cobbled promenade. Follow either curve around the pool and take the side stairs back to street level. The little two-spout fountain is on the right as you face Palazzo Poli. Try **Guide → Rome → Trevi steps** for the view across the pool or **Poolside walk** to start below street level.

**Castel Sant’Angelo:** from **Shift+2**, walk toward the castle along the bridge, enter the open gate and turn right at the scale model. Take the spiral ramp to the Hall of Urns. Continue through the chamber and up to the Angel Courtyard. The passage beside the angel and three switchback flights lead to the rooftop terrace. Look west for St. Peter’s, then take the fenced stairs back down. The approach and upper connections are condensed, not a complete floor plan.

At the Colosseum, **walk through the western opening** and climb to the view over the underground chambers. Outside, pass the Arch of Constantine and turn west off Via di San Gregorio for Palatine Hill. The garden stairs lead up to the stadium and the overlooks.

The **Rome** map also has shortcuts to the castle gate, Hall of Urns, Angel Terrace and arena overlook. For direct links use `#castel-gate`, `#castel-ramp`, `#castel-chamber`, `#castel-court`, `#castel-terrace` or `#arena-overlook` under `rome/`.

**Guide → Rome** shows the whole route or the streets around you. The gold and teal lines are suggestions; you can leave them to explore side streets and return by the other bridge. **Guide → Sound** enables bells, passing traffic, birds, cafés, fountains and the river. On desktop, hold **Shift** with a number to visit a Rome stop. **1–9** still select Vatican stops. Links such as `rome/#colosseum` go directly to a landmark. Older `vatican/#colosseum` bookmarks open the same place and update the address.

| Shift + | Start | Shift + | Start | Shift + | Start |
|---|---|---|---|---|---|
| 1 | `#via` | 4 | `#pantheon` | 7 | `#forum` |
| 2 | `#castel` | 5 | `#trevi` | 8 | `#colosseum` |
| 3 | `#navona` | 6 | `#venezia` | 9 | `#palatine` |

Try `rome/#pantheon-front` for the portico behind the obelisk, `rome/#pantheon-corner` for the columns against the curved drum or `rome/#coronari-door` for the old stone thresholds. For Trevi, use `#trevi-square`, `#trevi-steps`, `#trevi-pool`, `#trevi-right` or `#trevi-seats` under `rome/`. You can move and look around from each one.

Watch cars queue and yield on Via della Conciliazione, or visit `rome/#navona-cafe` for the occupied terraces and a wandering cat. Cars follow four local circuits, separate from scheduled bus service. Taking a car removes it from the queue; its parking place is no longer an obstacle. In Explore, pedestrians, café patrons, cats and pigeons are ambient characters. At `rome/#trevi-seats`, visitors raise their phones to frame the fountain and lower them to check the shot. Look over a photographer’s shoulder to see the live viewfinder on the nearest visible screen. At `rome/#colosseum`, a visitor waves for a photo, walks over to see it and heads back for another. At `rome/#termini` and `rome/#fiumicino`, travellers shift their weight while holding their luggage.

On GPUs with floating-point render targets, both presets show local moving shadows and can soften the background when you look at a nearby subject on foot. Driving, riding, magnifying, external cameras and **Reduced motion** keep the whole view in focus. **Low** uses smaller crowd textures, fewer visitors and a shorter shadow range. It keeps native resolution up to 1280×720 and scales down larger views. **High** adds light shafts and more detailed reflections.

The walk covers a bounded part of central Rome, not all of Italy. Street alignments and building outlines use [OpenStreetMap contributors’ data](https://www.openstreetmap.org/copyright) (ODbL). The terrain uses [INGV’s TINITALY 1.1](https://doi.org/10.13127/tinitaly/1.1) 10 m elevation data, smoothed and levelled at selected landmarks. Smaller ruts and heaves are modeled separately. Feet, wheels and nearby windblown litter follow the same pavement. Try Via dei Coronari for chipped thresholds, weeds and loose leaves. **Reduced motion** freezes wind effects. These are simulated streets, not real traffic or access guidance.

### Lock Nine: Last Shift

Open **http://127.0.0.1:5173/lock-nine/** (the original **http://127.0.0.1:5173/** also works). Click for mouse look or use the arrow keys. **WASD** walks, hold **Left Shift** to sprint forward, **Space** jumps, hold **C** to crouch, **E** operates the garden doors, bridge gate or relay, and **F** toggles the flashlight. **G** toggles bounced light, **M** toggles reduced motion, **Esc** pauses, and **R** resets. **Body movement** in the pause menu controls camera sway without changing sprint speed. **Reduced motion** follows the system by default; change it in the pause menu to override it for this game. When on, it keeps the view steady.

**On a phone**, drag on the left half to move and swipe on the right to look. Push farther forward to run. Face a door, gate or relay and tap the action that appears below the aiming dot. **Jump** and **Crouch** are at the bottom right; tap **Crouch** again to stand. The flashlight and pause menu are at the top right. **Cast** appears in the Pump Works after you restore the relay. Lock Nine starts on **Low** when touch is the primary input. For more detail on a capable device, use `lock-nine/?preset=High`.

Leaving the tab pauses live play. Ctrl+C stops only the Vite and Kestrel processes started by this run.

**To go outside**, look left as you enter the Water Gallery. Walk up to the green glazed doors marked **Garden Court**, face them and press **E**. Turn right past the fountain. The path along the building wraps around to a second pair of doors at the far end of **Cypress Baths**.

**To reach Starfall Vale**, head towards the arched stone bridge instead. Face the gold star on the iron gate and tap **Open bridge gate** or press **E**. Walk across to the lantern court. Take the left path past the waterfall, circle the star dial and return through the vaulted hall. The gate and both sets of garden doors work from either side; step clear of the threshold to close them. No relay or loading screen interrupts the walk. The canal itself and the mountains beyond the railings are scenery.

Indoors, walk straight through the gallery to Cypress Baths or take the west passage for the Wash Court. Step into a stall to run its shower. The water still flows in reduced-motion mode, with calmer spray. Wade across the three-fish mosaic, turn to see the wakes, then climb the gallery-end steps and look back for wet prints on the deck. The Wash Court also opens onto the bath deck.

Turn back from the gallery for the Pump Works. Its pump draws canal water into the inspection basin to test the intake and return circuit. Restore the relay and watch the delivery gauge rise as water enters at the inlet, fills the basin by 12 cm, and settles into recirculation. Walk around the rim, or jump into the shallow basin and jump back out. The same relay starts the inspection drone and enables the handheld survey caster. Press **Q** (or click while the mouse is locked) to cast a puck at the orange float or the smaller teal return drum. On impact the prop rolls and the drone scans it. **Esc → Enable sound** adds footsteps, wading, shower spray, door rollers, the courtyard fountain, the falls and a pump and inlet you can locate by ear.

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

The title catalog in `web/titles.json` maps each slug to its entry directory. Lock Nine keeps the web-root bundle and `/` alias. Entries marked `sport` supply the **Sideline Sports** menu and share their existing bundles with their `sideline-sports/<slug>/` routes. Each game loads scripts, CSS, artwork and shared `_framework` from beneath its own entry. The menu does not start the renderer or WebAssembly runtime. `BASE_URL` prefixes all entries and the host’s `/healthz`; requests outside the prefix return 404. Entry URLs without the final slash redirect with their query intact; unknown titles, other nested titles, API routes and missing assets do not fall back to a game.

Vatican City and Rome share one walking shell and the outdoor square. `web/src/games/vatican/districts.ts` loads `interiors.ts` or `rome/city.ts` on demand. A lightweight view preserves the sightline. Approaching the opening from the Vatican prepares the road, vehicles and a second collision index first. Distant geometry and collision arrive in batches while the street stays playable. The switch preserves the player, view, controls and replay clock. Only one neighbouring district is retained for reversal; after preparation, moving 32 m into Rome or 54 m back into the Vatican releases its graphics and collision. The Rome map can still open without constructing the city.

`WalkMode` advances movement and collision at 60 Hz. In `exploration` scenes no relay, survey or basin is loaded. Vatican City uses direct sun through architectural openings, local window lighting and animated fountains. High adds polished floor reflections, screen-space contact shading and light shafts when floating-point render targets are available. To capture a production walk, serve the build and run:

```sh
npm run review:vatican -- http://127.0.0.1:5080/vatican/ --record
npm run review:vatican -- http://127.0.0.1:5080/rome/ --rome
npm run review:vatican -- http://127.0.0.1:5080/rome/ --castle
npm run review:backlot -- http://127.0.0.1:5080/rome/
npm run review:country -- http://127.0.0.1:5080/rome/
npm run review:football -- http://127.0.0.1:5080/football/
npm run review:boxing -- http://127.0.0.1:5080/sideline-sports/boxing/
npm run review:soccer -- http://127.0.0.1:5080/soccer/
npm run review:basketball -- http://127.0.0.1:5080/basketball/
npm run review:exhibition -- http://127.0.0.1:5080/hockey/
```

The exhibition review also accepts `rugby/`, `volleyball/`, `lacrosse/`, `handball/` or `baseball/`. It plays through a scoring opportunity, watches a replay from a different angle and restarts the match. Screenshots and gameplay snapshots go to `artifacts/review/<sport>/`.

The countryside review saves mounted and on-foot views, terrain contacts and replay inputs in `artifacts/review/country/`. Append `?preset=Low` to review Low. The `country` exploration scene uses the same height samples and mud footprints for the WebAssembly simulation and the rendered bridleways. The `horse` scene field is for standalone terrain without traffic or transit.

The backlot review records the intact set, impacts, return on foot and reset in `artifacts/review/backlot/`. Append `?preset=Low` to the Rome URL to repeat it on Low. In a standalone `exploration` scene, `breakables` names up to 256 static solids by ID. Each part has an impact resistance and can list earlier parts as supports. Losing the last support breaks the part on the same simulation tick. See `web/src/games/vatican/backlot/plan.ts` for the three independent bays.

Lock Nine's `web/public/scene/w1.json` remains the Pump Works bake/replay fixture; the browser adds the connected rooms, gardens, bridge and vale to the managed scene. C# owns door reach, motion and collision in each opening's local coordinates. The renderer interpolates that motion for the glazed leaves, lifting grille, counterweights and shadows. `LastShiftMode` adds the relay and survey.

Swept sphere contacts and mass-weighted impulses govern the survey props. Flight steering is a game rule; this is not a general rigid-body, fluid or aerodynamic solver. Input records use `[ticks, strafe, forward, yawRadiansPerTick, pitchRadiansPerTick, buttons]`; Lock Nine’s **E**, **F**, **Q**, **Space**, **C**, and **Left Shift** have bit values 1, 2, 4, 8, 16, and 32. Bike and horse exploration scenes accept bit 64 (**E** to mount or dismount). While mounted, the movement axes steer and control pace or throttle, and bit 8 is a held brake. Run `dotnet run --project src/Replay -- --replay tests/activity-replay.json --render-hz 144` to reproduce the survey without graphics.

The offline baker measures diffuse sky visibility through the actual openings, then transports sky and sun energy through three diffuse bounces. UV1 lightmaps store incident light with local contact occlusion; directional probes from the same solve light curved props and give smooth finishes a broad specular response. The receiver applies its surface color once. `npm run bake` regenerates both the blue runtime and red-donor diagnostic assets. The sun and flashlight shade live. Water separately traces the view and the transmitted sun, with an HDR planar reflection and local floor focusing. Output is tone-mapped SDR; native HDR display output is not claimed.

The atmosphere uses procedural cloud layers, exterior distance haze, and opening-masked sun shafts. The gallery, teaching pool, wash court, and west passage have separate directional probe grids computed by the same three-bounce solver. A shared sunburst pattern colors the glass, beams, and direct sunlight; a static shadow map adds the architectural details. The bath water has a planar mirror, refracted tile and mosaic, and a wave field shared by player wakes and the floating toys. These are visual effects, not a full fluid simulation. Inspection-basin proof poses still lock the water to its full level; normal play uses the changing surface height for reflection, refraction, and caustics.

### Outdoor browser module

For another browser game, build `web/src/engine/outdoor.ts` from a clean
committed checkout on Linux with the Node/npm versions in `package.json`,
GNU tar, and `npm ci`:

```sh
npm run build:outdoor
npm run test:outdoor
# Set OUTDOOR_BROWSER=1 after installing the pinned Chromium headless shell
# to also compile and draw the module in WebGL2.
```

The build prints a revision, archive SHA-256, module SHA-256, and exact Three.js
version. Output is `artifacts/outdoor/<revision>/outdoor-<revision>.tar.gz`:
`outdoor.js`, `outdoor.json`, and `CREDITS.txt`. Its one ES module embeds exactly
one Three.js, the procedural figure data and nine local WebPs (4 MiB module,
3 MiB compressed archive limits). It imports no renderer packages or assets
at runtime and does not start any game. Serve all three files
together, same-origin at any mount. The exported `engineRevision` is the full
checkout SHA. [Asset scope and credits](ASSETS.md#outdoor-browser-artifact).

- `createWebGL`, `warmViewports` (optional sixth `AbortSignal`), `createStudio`,
  and `DressingBatch` use the same host and geometry as the games.
- `await loadOutdoorAssets(high, signal?)` decodes the embedded art without
  needing a renderer. `sky` is a hemisphere, `street` is the Borgo façade
  atlas, `grass`, `gravel`, `brick`, `concrete` and `paving` are sRGB, and
  `plaster` is linear mineral data. `nursery(high, assets.wood, assets.leaves)`
  returns the Rome tree batch factory. `sward(high, wheat = false)` returns
  Campagna grass or wheat fans with a mipmapped cutout; the caller owns
  **both** `geometry` and `map`. Use `assets.setQuality(high)` when changing
  presets. Dispose batches first and then call `assets.dispose()`.
- `createOutdoorLighting(scene, renderer, { high, shadowRadius?, assets? })` lends
  `update(camera, target, fogDistance?, seconds?, weather?)`, `bind(root)`,
  `setQuality(high)` and `dispose()`. Supply a world-space focus and call
  `bind` once on newly loaded objects. Mark `renderer.shadowMap.needsUpdate`
  when moving shadow casters need to refresh. The sky and shadow neighborhood
  follow the host. Supplying `assets` gives the sky and polished finishes
  the same sun and scanned lighting. Pigment and clearcoat sample the
  reflected street and sky with their own normals and roughness.
  Without them the procedural sky still works.
  `applyOutdoorGround(material, assets, kind)` uses metre UVs and the shared
  Rome asphalt repairs, Campagna grass and W1 pool concrete. Choose `asphalt`,
  `marking`, `grass` or `concrete`, then `bind` the mesh to lighting. Match
  the UVs of asphalt and markings to share the same de-tiled aggregate.
  `applyOutdoorResponse(material, response, weather?, strength?)` applies
  the shared packed RGB normals and alpha roughness to caller-supplied UVs.
- `buildOutdoorAutomobiles(studio, pause?, assets?)` and
  `createFigures(root, high, capacity)` use the real Rome procedural actors.
  Add the studio to the scene, build actors, then bind the studio's root to the
  outdoor lighting. With a current camera and studio matrix, cars use
  `begin(camera, range, seconds)`, `place(kind, seed, x, y, z, yaw, pitch, roll,
  distance, braking, state)`, and `finish()`. Omit distance for parked cars;
  `automobileSize` lists native bounds and `state.scale` overrides size by
  positive XYZ factors. Figures use `begin(seconds, eye)`, `place(pose)`,
  and `end()`. Engine coordinates are metres, +Y up; actor yaw zero faces
  -Z, positive yaw turns toward +X. These batches are visual only.
  Supply a stable `id`, accumulated `distance` in metres and `speed` in m/s.
  For uneven ground, set `y` at the root and pass `ground(x, z)` in that
  same coordinate system; each foot samples the surface independently.
  Use signed `curvature` (positive left, in 1/m) for moving bends. For a
  standing half turn, set `speed: 0`, hold `distance` still, and advance
  `pivot` from 0 to +1 (right) or -1 (left) with `yaw = startYaw + Math.PI * pivot`.
  `effort` optionally overrides the visual exertion inferred from speed
  on foot (`0` resting to `1` working hard), for example during recovery.
  For a route with stops, `walkProgress(secondsIntoLeg, span, pace, pose)`
  returns metres from the current start and writes `speed`, `legDistance`
  and `legLength` onto the pose so the feet settle before the turn. The leg
  takes `span / pace` seconds including acceleration and braking; add any
  hold to get `legSeconds`. `walked(time, startTime, legSeconds, span, pace)`
  counts total metres since `startTime`, including on the return trip.
- For a custom rig, the engine supplies the same stride and two-link
  solves used by the streets and Campagna horse. A stride is a **full
  cycle** of one limb. Sample from simulation distance, not render time.
  Subtract each limb's touchdown phase: `[0, .5]` for alternating legs or
  `[0, .5, .5, 0]` for a diagonal trot (front left/right, hind left/right).
  `duty` is the grounded fraction, strictly between 0 and 1. For example,
  with -Z forward and all vectors in actor space:

  ```js
  // Allocate once per rig. `outdoor` is the imported browser module.
  const step = { phase: 0, swing: 0, travel: 0 };
  const target = new outdoor.Vector3();
  function leg(distance, stride, phase, duty, rest, hip, pole, lengths, knee, ankle) {
    outdoor.sampleStride(distance / stride - phase, duty, step);
    target.copy(rest); // neutral ankle, relative to the moving root
    target.z += stride * step.travel;
    target.y += .09 * Math.sin(Math.PI * step.swing) ** 2;
    return outdoor.solveTwoLink(hip, target, pole, lengths[0], lengths[1], knee, ankle);
  }
  ```

  `pole` is a preferred bend **direction**, not a point. The solver writes
  both joints and returns `false` for a clamped reach. For stopping walks,
  `fitSteps(pose, stride, alternate, out)` fits whole steps to the leg set by
  `walkProgress`. It returns `undefined` for a missing or sub-stride leg.
  Otherwise use `out.stride` and sample `out.cycle + duty / 2 - phase`
  to start in mid-stance. Set `alternate` to start on the opposite foot.
  `out.second` selects the support foot at the nearer stop. Offset its
  resting footprint by `out.offset` metres rearward and blend toward it
  by `out.lock` as the other foot swings.
  `sampleFooting(rootMatrix, x, z, ground, tilt)` returns local height
  relative to a yawed root and
  writes the surface tilt quaternion. `turnBank(speed, curvature)` returns
  the balanced lean in radians; `pivotFoot(pivot, right, out)` writes
  relative Y rotation (`yaw`) and normalized `lift` for a stepping half turn.
- For breathing and blinks on a custom rig, use a stable per-character
  `seed` in `[0, 1)` and the same simulation clock as the body. These
  samples have no playback history. Accumulated distance in metres adds
  to the breathing rate; `effort` controls depth, not phase.

  ```js
  const breath = { chest: 0, shoulders: 0, exhale: 0, effort: 0 };
  // Per pose, before solving grips or other contacts:
  outdoor.sampleBreath(seconds, seed, distance, effort, breath);
  const lidClosure = outdoor.sampleBlink(seconds, seed); // 0 open, 1 shut
  ```

  Apply `chest` and the slightly delayed `shoulders` as signed offsets
  from the base pose, not as frame-to-frame increments. Use `exhale` as a
  jaw-opening weight and `effort` for skin warmth or sheen. Both are in
  `[0, 1]`. In-tree games can import these helpers directly from
  `web/src/engine/living-body.ts` without loading the Rome models.
- `createOutdoorMirrors(high)` supplies `left`, `center` and `right` glass
  materials (UV origin at bottom left). Pass `[mirrors.view(bodyMatrix)]` as
  the fourth argument to `fleet.begin` to include cars behind the driver.
  `bodyMatrix` is the sprung chassis world transform in metres, +Y up and
  -Z forward. Hide the driver's vehicle, call `mirrors.render(renderer, scene,
  bodyMatrix, seconds * 60, frozen)` before the main draw, then restore the
  vehicle. The three panes reproject a single rear view at most every two
  ticks (four on Low), refreshing on rewind or a final paused pose. Call
  `mirrors.dispose()` when done. `wheelHand` is the shared right-hand grip
  data, not a separate mesh: positions relative to the wrist use 0.1 mm
  units; the wrist offset uses mm. Treat the arrays as read-only.
- `skids` takes a host ground height and fractional 60 Hz ticks.
  `buildStreetLitter` takes ground, blocking/open callbacks and seeded
  points; `buildStreetWeeds` takes curb anchors and an optional exclusion
  callback. Both update at the host's simulation time in seconds. The host
  supplies placements, not a second map or collision world.

The Outdoor workflow checks each change and archives a build from `main`.
For distribution, promote that exact tarball to a public GitHub release tag
`outdoor-<revision>` pointing at the built commit. Do not alias `latest` or
regenerate consumer pins from the release URL. Consumers lock the full build
revision and both digests. The workflow does not create releases.

### Frozen W1 evidence

Review targets **High**, Chrome **158** on a **GeForce RTX 3070**, 1280×720, DPR 1 and native scale. Frame intervals come from a separate 30-second foreground replay without video recording, with a median ceiling of 16.7 ms and p95 below 25 ms.

```sh
npm run review:w1 -- checkpoint optics http://127.0.0.1:5173/
npm run review:w1 -- release
npm run verify:w1 -- <manifest> <P>
npm run review:w1 -- replay <manifest>
```

The release command prints the content-derived build ID `B`, evidence ID `P`, packet path, exact serve commands, and replay command. Under `artifacts/review/<B>/` it retains the publish, HUD-free video and tick inputs, locked stills and controls, mount smoke tests, timing samples, and independent findings. Review protects owner approval: a qualified technical packet is only **AWAITING_OWNER**, never approval. See `scripts/review/README.md` for finding and binding commands.

The release separately records `survey.webm`, input and motion measurements, and same-pose basin captures of standby, fill, and recirculation. The heritage trail is one connected scene, not a streamed world. Its separate regression walks the indoor loop and crosses the bridge in both directions. It checks the doors and gate, canal reflections, waterfall motion, pool entry and exit, showers, window and railing collision, live sprint and motion settings:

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
# Open http://127.0.0.1:8080/sideline-sports/ or a game such as /sideline-sports/hockey/.
```

For a subpath, the same image serves the game, assets, and health check underneath `BASE_URL`:

```sh
docker run --rm -p 127.0.0.1:8081:8080 -e BASE_URL=/game-engine \
  ghcr.io/long2know/game-engine:latest
# Open http://127.0.0.1:8081/game-engine/sideline-sports/ to choose a sport.
# Health is /game-engine/healthz.
```

A reverse proxy must preserve the configured prefix. `-p` can choose any available host port; the container listens on 8080. The same container also serves **`/game-engine/lock-nine/`** (also **`/game-engine/`**), **`/game-engine/vatican/`** and **`/game-engine/rome/`**. To add a new title to a running deployment, pull the updated image and recreate the container with its existing settings.

**Link previews.** Each title serves an Open Graph and Twitter card, gameplay image and PNG icon without running the game. Preserve the public `Host` header and set `X-Forwarded-Proto: https` when the proxy terminates TLS. Kestrel includes the prefix and title in public preview URLs; loopback builds keep relative links. Messaging apps may cache an earlier preview.

**Which image is running?** Open **Pause** in Lock Nine or any Sideline game, or **Guide** in Vatican City / Rome. **Build** shows the first 12 characters of the Git revision embedded in the page. Hover for the full revision. To check the host independently of the game or GPU, open `BASE_URL/version.json` (for example `/game-engine/version.json`). The `revision` matches the image’s `org.opencontainers.image.revision` label and the `:sha-<full-commit>` tag. A different page and host revision means you’re viewing an older page or different backend. Development and unversioned local builds show `local`; pass `--build-arg BUILD_REVISION="$(git rev-parse HEAD)"` to `docker build` to stamp a clean checkout.

GitHub Actions runs the build and headless smoke tests for all thirteen games, the sports menu and the legacy alias, with and without a prefix, for pull requests and pushes to `main`. Dispatch **Container** from `main` (`gh workflow run container.yml --ref main`) to publish the tested Linux AMD64 image as `:latest` and `:sha-<full-commit>`. Only that job can write packages. It checks both tags against the same registry digest and reports the digest in its run summary. Pull `ghcr.io/long2know/game-engine@sha256:<digest>` to pin deployments. Publishing the image is not W1 art or performance approval.
