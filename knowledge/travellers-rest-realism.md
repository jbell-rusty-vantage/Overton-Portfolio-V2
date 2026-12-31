---
type: "Architecture Concept"
title: "Realistic Travellers Rest tier"
description: "How the scene gets its photographed surfaces, real outdoor shadows and lens finish on wide screens and phones, and how each falls back to the painted scene. Covers where each part lives, the people setting, viewing it locally without a database, and known limits."
tags: ["realism", "shadows", "photographed-surfaces", "people", "world"]
aliases: ["photographed surfaces", "painted fallback", "lens bloom vignette", "show people on the grounds", "sun shadow map", "world lab"]
owner: "estate-engine"
implementation_status: "implemented"
validation_status: "source-inspected; a unit test covers which phones take photographs; no automated test covers the look"
sources: [{"id": "implementation", "resource": "../components/estate/world/engine/scans.ts", "title": "Photographed surfaces and their fallback"}, {"id": "lens", "resource": "../components/estate/world/engine/lens.ts", "title": "Lens finish"}, {"id": "grounds", "resource": "../components/estate/world/engine/grounds.ts", "title": "Grounds in both forms"}, {"id": "phone-proof", "resource": "../tests/world-environment.test.ts", "title": "Which phones take photographs"}, {"id": "proof", "resource": "../tests/readiness.test.ts", "title": "Shared scene readiness and cleanup checks"}]
---

# Realistic Travellers Rest tier

Wide screens get the `high` tier; narrow screens (phones) get `low`. Both use the photographs. The canvas carries attributes that say what is in use.

## Phones

`low` differs from `high` in these ways:

- It loads the small set in `public/travellers-rest/scans/small` (about 0.7 MB, no relief maps).
- `canCarryScans()` in scans.ts keeps the painted scene when the browser reports under 4 GB of memory, a 2G or 3G connection or data saving, or when textures cannot reach 4096 pixels. Safari reports neither memory nor connection, so iPhones are taken to be able.
- The outdoor shadow map is 2048 pixels, half the width of the wide-screen one. There is no lens.
- The plot of standing grass is 9 m wide, not 19 m.
- A slow phone lowers its own resolution, as before.

Add `?surfaces=painted` to an address to see the fallback on any phone.

## Parts and fallbacks

| Part | Where | Falls back when |
|---|---|---|
| Photographed surfaces, sky, leaves | [scans.ts](../components/estate/world/engine/scans.ts), files in `public/travellers-rest/scans` | Any file fails to load: the whole set is dropped and painted surfaces are used. `data-surfaces` is `photographed` or `painted`. |
| Contact shading, bloom, vignette (`high` only) | [lens.ts](../components/estate/world/engine/lens.ts) | The renderer is slow: `dropLens()` in the engine turns it off for the visit and sets `data-lens="off"`. |
| Sun shadows | `SUN_FRAMES` and `frameSun()` in [engine.ts](../components/estate/world/engine/engine.ts), `castShadows()` in [grounds.ts](../components/estate/world/engine/grounds.ts) | Indoors, or when a phone uses painted surfaces: the ground uses painted shade. |

The lens marks its render target as an XR target on purpose. Three.js then tone-maps materials exactly as it does on the canvas, so held paper matches the DOM page laid over it. It has nothing to do with a headset; do not remove it.

The sun has one shadow map. It is framed closely on the library indoors, and on the house and near trees outdoors.

## Where to change things

- Library, hall and furniture finishes: `finishes()` and `dressShell()` in `components/estate/world/engine/room.ts`. `layFlat()` in `components/estate/world/engine/props.ts` gives the kit's room shell the texture coordinates it lacks.
- House exterior, glass, lawn, garden soil and sky: [grounds.ts](../components/estate/world/engine/grounds.ts).
- Trees and the continuous hedge: `spreading()` and `hedgeRun()` in `components/estate/world/engine/grounds/flora.ts`.
- Grass round the visitor's feet: `components/estate/world/engine/grounds/turf.ts`.
- Positions, obstacles, hedge shape and people: `components/estate/world/engine/grounds/plan.ts`.
- Leaf atlas, painted or photographed: `plantAtlas()` in `components/estate/world/engine/grounds/surfaces.ts`.
- Entrance and loading pictures: `components/estate/Entrance.tsx`, `components/estate/world/World.tsx` and `content/library/entrance-delivery.json`.

To rebuild surfaces or entrance pictures, read [authoring tools](authoring-tools.md) first; it holds the memory rule.

## People

The figures are hidden. `SHOW_PEOPLE` in plan.ts is the one setting; `peopleShown()` reads it. Add `?people=1` or `?people=0` to the address to see either version without a change. Visitors' obstacles follow the same setting.

## See it locally without the owner's database

Run `node scripts/test-browser-server.mjs`. It builds a throwaway database and serves port 3077. If a server is already running there, use it; do not stop one you did not start.

- `http://127.0.0.1:3077/dev/travellers-rest#walk`: the visit, starting outside. `#library` and `#cabinet` go straight indoors.
- `http://127.0.0.1:3077/dev/world-lab`: the engine alone with stand-in books. `?still` holds motion and `?instant` skips travel.
- `http://127.0.0.1:3077/library?entrance=live`: development only; draws the live scene (compact tier) over the entrance picture.

## Known limits

- The phone version has been run in an emulated phone on a computer, not measured on a physical one.
- The people are hidden because the figures do not match the photographed surroundings.
- The magnolias are still weak. Flower heads and tall grass blades are drawn, not photographed.
- The sky, leaves and surfaces were photographed elsewhere, and two entrance pictures are generated. They are scenery, not [historical evidence](historical-evidence.md).
