# Lock Nine diffuse bake

From the project root, run `npm run bake` after changing the static W1 scene.
`npm run bake -- --verify` recomputes and compares every shipped byte;
`npm run bake -- --self-test` checks occlusion, indirect-only separation and
color transfer across a second bounce. `node src/Bake/optics-check.mjs` checks
the fixture's sun visibility, normalized flux and motion. No browser or GPU
is required for these checks.

The scene's visible boxes are both transport geometry and occluders; `bake`
selects receivers and hidden collision volumes do not block light. Patch pairs
exchange diffuse energy only when mutually facing and visible. Three passes
transfer reflected energy from the directional source. Both atlases contain
the sum of **indirect irradiance** only. The previous patch's reflectance is
applied at each transfer, not the terminal receiver's; the receiver applies its
own diffuse color in Three's BRDF (or in the submerged-floor shader).

`layout.json` binds the bake to the fixture SHA-256 and describes six rects per
receiver in `+X, −X, +Y, −Y, +Z, −Z` order. Face coordinates use local `ZY`, `XZ`
or `XY` respectively; rows address increasing V. The atlas payloads are gzip
streams of little-endian linear RGBA16F texels. Runtime loads both and switches
only the enamel tint and the atlas binding; neither a rebuild nor a rebake is
needed for the review toggle.

Water uses independent camera and sunlight traces through one analytic wave
field. The caustic texture is a floor-space accumulation of louver-visible sun
rays, normalized by flat unoccluded flux per texel. The water material samples
that density only when its camera ray hits the submerged floor. The reflection
is a clipped planar view of the world, not a screen-color lookup. Lifting the
rail translates its actual casters and invalidates the directional shadow map.

## Stair proof geometry

The original enamel cap and web were about 3.5 m apart, with the web nearly
level with the emitter. The louver-lit sliver gave the web too little indirect
color to register. This alternate fixture met the unchanged on/off, color-swap
and dry-wall crop thresholds in a separately routed WebGL2 test:

| Placement | Tested change |
|---|---|
| `enamel-source` | center `[-.64, .57, -2.85]`, size `[1.65, .10, 1.95]` |
| `shade-stair-web` | center `[-1.216, 1.05, -2.90]`, size `[.13, .72, .90]` |
| `louver-sixth` / `louver-cap` | center Y `4.75` / `5.70`; other dimensions unchanged |
| `stair` proof pose | eye `[-.84, 1.65, -1.49]`, yaw `-.78`, pitch `.07` |

That upper gap lit a broader area of the low cover, and the neutral receiver
remained occluded from direct sun. The crop measured +4 blue with GI enabled,
+6.84 red and −3 blue with the donor swap, and zero color-swap change at the
control. The alternate geometry was not applied to the shared fixture here.
