# Original W1 assets

The four image sources below were generated for this project from text only, without reference images, photos, logos, or another game's assets. No third-party image license is required, and no separate downstream redistribution license is granted here. Raw PNGs are kept in `art-source/`; runtime loads only the derived files in `web/public/materials/`.

| Runtime asset | Original source and prompt brief | Physical scale and use |
|---|---|---|
| `concrete.webp` | Image generation, `416dad14d508a8a0f1c945d98d74e886065a4b6e10d62b9061fec2d4cabb16f4`. One flat diffuse square of cool ivory-gray spalled poured concrete, fine aggregate and sparse small chips, no directional lighting or baked highlights, seamless edges. | 1 m source swatch repeated at 1.36 m on the sheltered pier, 1.53 m on the floor, and 1.74 m on large walls. |
| `paint.webp` | Image generation, `e0aed4a9275375734805c289916cc1954ac677cf64ee6c7580f800deb8e04e28`. One flat diffuse square of marine blue enamel with clustered small chips exposing primer, subdued rust, and fine stipple, with no reflections, lettering, or objects. | 1 m source swatch, 1.04 m repeats on the pump cover and worn paint detail on the metalwork. |
| `tile.webp` | Image generation, `bbd7babbfeb34702577e612f583f7a0a2c07ae150fbbdc561ec2aec78c4ede61`. Flat stoneware glaze in pale sage-gray and ivory, cement freckles and mineral color variation; no grout, lettering, shadows, or highlights. | 0.25 m wet-area tile; actual basin joints, numbers, and grate are generated independently in the floor shader. |
| `inspection.png` | Image generation, `48f1e3c00b59eccae9b7976eaa958f9cfe01ef23496adecc4cff785c2ceed60b`. Isolated charcoal grease-pencil note “09 OK” and “16:40”, underlined; no sign, graphic, or background. | 0.266 × 0.184 m transparent ink on the relay placard. |

`node scripts/material-images.mjs` seam-balances opposite edges, downscales and encodes the color maps, extracts the decal coverage, and writes the 3×3 tiling proofs under `artifacts/review/materials/`. The preserved runtime maps need no generation step to boot. Surface roughness and normal variation are authored separately from the image colors. Meshes, joints, handwritten-mark placement, material wear, submerged markers, and all optical passes are original code. `npm run bake` regenerates the lightmaps from the versioned scene and the three-pass diffuse solver.

## Heritage trail

The gallery and baths reuse the local mineral, glaze, and paint swatches above. The new art is original procedural work with no external runtime image or audio dependency:

| Asset | Recipe and scale |
|---|---|
| Leaded fanlights | Twelve radial panes and a diamond border drawn in `heritage-glass.ts`, fitted to each 2.10–2.60 m window. The same transmission texture colors the illuminated surfaces. |
| Three-fish pool roundel | A radial arrangement of three river fish and nine petals in `heritage-mosaic.ts`, sampled as 31 mm stone pieces on a 5.24 m circle at the refracted floor hit. |
| Gallery and bath details | Closed-section sweeps for the draped Water Keeper, a painted vault, two bridge elevations and ceramic murals drawn by `heritage-dressing.ts` and `heritage-architecture.ts`. |
| Pocket doors and exterior | Paired enamelled leaves, bevelled glass, turned brass handles and runners in `heritage-doors.ts`. The porches, masonry, signage and copper roofs in `heritage-facade*.ts` follow the same openings as the rooms. |
| Canal gardens | Seeded branch and leaf masks, flower sprays, chipped paving, quays, guards and projected shadows in `heritage-vista*.ts`. The court and bank placements in `heritage-gardens.ts` also generate the walkable surfaces and barriers. |
| Starfall Bridge | A 20.1 m stepped span with balustrades in `heritage-vista-architecture.ts`. `heritage-bridge-gate.ts` builds the rising grille, compass rose, enamel sign, lamps, pulleys and counterweights. The treads and gate share dimensions with the simulation. |
| Starfall Vale | A 30 × 22 m court, branching arches, vaulted hall, rotating armillary and star dial in `starfall.ts` and `starfall-architecture*.ts`. `starfall-landscape.ts` generates the ridges, evergreen belts, flowering trees and drifting lights. |
| Cascade | `starfall-water*.ts` builds the planted rock ledges and lily pool. Eight falling sheets accelerate into the pool, with animated foam, refraction, spray and mist. |
| Outdoor water | Five arcs above a shallow tiled bowl in `heritage-fountain.ts`. The canal uses a planar reflection of the actual bridge, trees and banks disturbed by flowing multiscale ripples in `heritage-vista-materials.ts`. |
| Room and garden sounds | Filtered deterministic noise and an oscillator mixed in Web Audio for the pump, door and gate rollers, fountain, falls, spray and foot contacts. No recorded samples. |

## Vatican City: A Walk in Rome

The walk combines modeled architecture with details taken from open photographs, surface scans and public-domain reproductions. All assets are local to `web/src/games/vatican/` and served under the title's mount. No Getty, YouTube, official Vatican site or visitor imagery is fetched at runtime. The linked credit sheets ship in the game under **Guide**; they identify the individual sources, authors, modifications and applicable licenses. Adaptations of share-alike photographs retain the license indicated for that image or atlas.

| Collection and shipped credits | Adaptations |
|---|---|
| [Square, portico and stonework](web/src/games/vatican/credits.txt) | Two façade plates and 16 surface maps. Rectified fragments include Maderno's clocks, attic figures, the balcony, heraldry, the obelisk eagle, the palace windows, Via della Conciliazione, the stucco vault and the Filarete door. The roof uses ten repeated statue profiles, not individual portraits of all 140 saints. The *Navicella* uses Berretta's painted copy after Giotto. The equestrian monuments use masked depth reliefs. Poly Haven CC0 stone channels were normalized, tiled or mirrored. The hemisphere is a daytime sky scan, not a view of Rome. |
| [Basilica](web/src/games/vatican/basilica/CREDITS.txt) | Seven plates for sixteen mosaic sectors, evangelists, nave coffers, marble revetment, sculpture, the Cathedra window and ten works in side chapels. Some period paintings stand in for later mosaics made after them. |
| [Gallery of Maps](web/src/games/vatican/gallery/CREDITS.txt) | Four atlases: 32 regional/general panels, eight port and island positions, 25 fields of vaulted painting and architectural details. Liguria and Ilva are partial views; some surrounds were reconstructed. The adjoining antiquarium and courtyard are interpretive spaces. |
| [Sistine Chapel](web/src/games/vatican/credits.txt) | The [complete ceiling](https://commons.wikimedia.org/?curid=77460165) is mapped to a continuous curved mesh. A second plate includes the fourteen lunettes, ten repeated papal studies, drapery, painted architecture and entrance histories. An additional [unobstructed detail](https://commons.wikimedia.org/?curid=15463394) replaces the foreground candles in the altar reproduction. The 13 individual wall paintings below retain their Commons IDs. |
| [Real views](web/src/games/vatican/credits.txt) | Six rectilinear photos from Commons and Andreas Mischok's [St Peters Square Night](https://polyhaven.com/a/st_peters_square_night) panorama, resized and encoded as WebP. Only the genuine 360° photograph is projected on a sphere. Each image has an on-screen photographer, source and license. |

The scene uses 44 WebPs (23,216,758 bytes); the seven optional photographs add 7,148,892 bytes if all are opened. The colonnades, fountains, stair, portico, chapel screen and other solid features are geometry rather than photographic backgrounds. Web Audio generates the fountain, footfalls and reverberation.

Architectural references: [Bernini’s square](https://www.basilicasanpietro.va/en/san-pietro/the-square), [Maderno’s façade](https://www.vatican.va/content/vatican/it/ra/facciata-basilica.html), [obelisk inscriptions](https://www.vatican.va/content/vatican/en/ra/obelisco/altre-informazioni.html), [portico](https://www.stpetersbasilica.info/Interior/Portico/Portico.htm), [dome](https://www.basilicasanpietro.va/it/san-pietro/la-cupola), [Gallery of Maps](https://www.museivaticani.va/content/museivaticani/en/collezioni/musei/galleria-carte-geografiche.html), [chapel history](https://www.museivaticani.va/content/museivaticani/en/collezioni/musei/cappella-sistina/storia-cappella-sistina.html) and [ceiling program](https://www.museivaticani.va/content/museivaticani/en/collezioni/musei/cappella-sistina/volta/storie-centrali.html).

| Painted cycle | Artist and Commons file records in display order |
|---|---|
| Altar wall | Michelangelo, [The Last Judgment](https://commons.wikimedia.org/?curid=16143987) (1536–1541) |
| Stories of Moses | Perugino, [Journey into Egypt](https://commons.wikimedia.org/?curid=3828361); Botticelli, [Trials of Moses](https://commons.wikimedia.org/?curid=15460973); [Crossing of the Red Sea](https://commons.wikimedia.org/?curid=4539476) (attribution disputed); Rosselli, [Descent from Mount Sinai](https://commons.wikimedia.org/?curid=5008635); Botticelli, [Punishment of Korah](https://commons.wikimedia.org/?curid=6889466); Signorelli and workshop, [Testament and Death of Moses](https://commons.wikimedia.org/?curid=6725054) |
| Life of Christ | Perugino, [Baptism of Christ](https://commons.wikimedia.org/?curid=3828358); Botticelli, [Temptations of Christ](https://commons.wikimedia.org/?curid=16002985); Ghirlandaio, [Calling of the Apostles](https://commons.wikimedia.org/?curid=6636269); Rosselli, [Sermon on the Mount](https://commons.wikimedia.org/?curid=4539495); Perugino, [Delivery of the Keys](https://commons.wikimedia.org/?curid=38902703); Rosselli, [Last Supper](https://commons.wikimedia.org/?curid=4539502) |
