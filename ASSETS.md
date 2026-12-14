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
| Outdoor water | Five arcs above a shallow tiled bowl in `heritage-fountain.ts`. The canal uses a planar reflection of the actual bridge, trees and banks disturbed by flowing multiscale ripples in `heritage-vista-materials.ts`. |
| Room and garden sounds | Filtered deterministic noise and an oscillator mixed in Web Audio for the pump, door rollers, water, and foot contacts. No recorded samples. |
