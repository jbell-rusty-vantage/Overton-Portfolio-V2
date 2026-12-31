# Scanned surfaces, sky and leaves

Every image in `public/travellers-rest/scans` is derived from [Poly Haven](https://polyhaven.com)
assets, released under [CC0](https://polyhaven.com/license). No attribution is required;
the sources are recorded here so they can be found again.

| Delivered | Source asset |
|---|---|
| `lawn` | leafy_grass (regraded greener) |
| `gravel` | gravel_floor_02 (warmed) |
| `brick` | red_brick |
| `bark` | bark_brown_02 (desaturated; species colour comes from the vertices) |
| `boards` | wood_floor_worn |
| `plaster` | painted_plaster_wall |
| `walnut` | black_walnut_veneer_01 |
| `sky`, `sky-light` | autumn_park (upper part of the photograph, with its own thicket grown over a modern sports field, a house and a mast; whole image, small, for light) |
| `leaves` | island_tree_01, shrub_04 and grass_medium_01, arranged on drawn twigs; flower heads and tall blades are drawn |
| `hedge` | island_tree_01, laid leaf over leaf |

The photographs show other places. They are scenery, not evidence of what grows or stood
at Travellers Rest.

They are loaded by [scans.ts](../../../components/estate/world/engine/scans.ts). Wide screens take the
full set, about 5 MB. Phones take `small/`, about 0.7 MB: the same pictures reduced, without relief.
Weak phones, phones on slow or data-saving connections, and any visit where a file fails to load use
the painted surfaces instead.

## Rebuild

`node scripts/pack-scans.mjs <folder of originals>` rebuilds everything; add `plants` to redraw only
`leaves` and `hedge`. The originals are not in this repository. Put these in one flat folder:

- `<asset>_diff_2k.jpg` and `<asset>_nor_gl_2k.jpg` for each of the seven surfaces
- `autumn_park.jpg`, 8192 pixels wide
- `island_tree_01_leaves`, `shrub_04` and `grass_medium_01`, each as `_diff_1k.png` and `_alpha_1k.png`

After a rebuild, run `node scripts/pack-scans-small.mjs`. It makes `small/` from the delivered files in a
few seconds, needs no originals and is light on memory.

`pack-scans.mjs` once used up all of the computer's memory. Ask the owner first, close other programs, and keep
the guard that stops it below 2 GB free.
