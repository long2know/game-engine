# Lock Nine diffuse bake

From the project root, run `npm run bake` after changing the static W1 scene,
the room layout in `heritage-layout.ts`, or the offline lighting inputs in `scripts/bake.mjs`.
`npm run bake -- --verify` recomputes and compares every shipped byte;
`npm run bake -- --self-test` checks rectangular and arched aperture visibility, occlusion,
indirect-only separation and color transfer across a second bounce.
`node src/Bake/optics-check.mjs` checks the fixture's sun visibility,
normalized flux and motion. No browser or GPU is required for these checks.

The scene's visible boxes are both transport geometry and occluders; `bake`
selects atlas receivers, and hidden collision volumes do not block light.
The two oriented sky apertures sample incoming diffuse sky with visibility
rays. Patch pairs exchange energy from the sky and directional sun only
when mutually facing and visible. The previous patch's reflectance is
applied at each of three transfers, not the terminal receiver's. Three's
BRDF (or the basin floor shader) applies the receiver color. Short-range
visibility on the atlas resolves contact below the diffuse patch spacing
without changing the real-time shadow map.

`layout.json` v2 binds the bake to the fixture SHA-256 and describes six
non-overlapping rects per receiver in `+X, -X, +Y, -Y, +Z, -Z` order. Face
coordinates use local `ZY`, `XZ` or `XY`; rows address increasing V. The
gzip payload contains little-endian linear RGBA16F atlas texels (`RGB`
for indirect irradiance, `A` for direct diffuse skylight) followed by six
directional irradiance volumes in the same RGBA and axis order. The
trilinear volume lights meshes without atlas UVs and approximates broad
glossy response; it is not a sharp scene-reflection system. Sky stays on
when bounced energy is disabled. The red diagnostic changes only the
enamel input and the resulting transported light. Direct sun remains live
and is never added straight to an atlas receiver.

`scripts/bake.mjs` loads the same TypeScript floor slabs, walls, apertures,
lamp positions and grid definitions used in play and sends them to the C#
solver. The heritage pass uses the enclosing boxes and a coarse roof and pool
surface for diffuse transfer. It clips the skylight samples at the arched
heads, adds local fixture irradiance to the sending patches and solves three
bounces across the connected interiors. `heritage.bin` is one gzip payload
of six-direction RGBA16F volumes in `heritageGrids` order. RGB holds bounced
irradiance and A the direct diffuse sky term. Switching off GI removes RGB,
not the sky. Detailed trim, fanlight pigment, wet sheen, and moving wakes
are shaded in the browser, not baked into these values.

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
