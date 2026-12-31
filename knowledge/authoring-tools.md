---
type: "Architecture Concept"
title: "Artwork and scene authoring tools"
description: "Runtime builds consume checked-in derivatives and imported manifests. Blender, Python and FFmpeg are authoring dependencies, not browser dependencies. pack-kit validates named nodes, pivots, dimensions and both tiers; pack-estate validates house anchors. Keep source masters and provenance with the corresponding asset root."
tags: ["authoring", "tools"]
owner: "asset-authoring"
implementation_status: "implemented"
validation_status: "source-inspected; release qualification recorded separately"
sources: [{"id": "implementation", "resource": "../scripts/pack-kit.mjs", "title": "Artwork and scene authoring tools implementation"}, {"id": "proof", "resource": "../tests/kit.test.ts", "title": "Relevant verification"}]
---

# Artwork and scene authoring tools

Runtime builds consume checked-in derivatives and imported manifests. Blender, Python and FFmpeg are authoring dependencies, not browser dependencies. pack-kit validates named nodes, pivots, dimensions and both tiers; pack-estate validates house anchors. Keep source masters and provenance with the corresponding asset root.

The old hall packer is a historical text artifact, not a supported npm command. Do not rerun one-off seeds against their old targets. Read the estate program and immutable-media rules before changing manifests. The world-lab fixture remains useful for current renderer inspection; the standalone Travellers Rest prototype remains preserved at the owner’s request.

## Scene surfaces and entrance pictures

| Output | Command | Needs |
|---|---|---|
| `public/travellers-rest/scans` | `node scripts/pack-scans.mjs <originals folder>`; add `plants` for leaves and hedge only | Poly Haven originals (not in this repository; see `assets/travellers-rest/scans/README.md`) and Chrome |
| Entrance pictures and `content/library/entrance-delivery.json` | `node scripts/pack-posters.mjs <folder>` | `south-front.png` and `cabinet.png` (not in this repository) |

**Memory rule for image jobs.** An earlier version of the surface job used up all of the computer's memory while it was in use. Ask the owner before running a heavy image job, close other programs, and run one at a time. Keep the guard in [pack-scans](../scripts/pack-scans.mjs) that stops below 2 GB free, and keep its reuse of tinted leaves; filtering each leaf separately is what exhausted memory. To check an edit, use `node --check`; do not run the job just to test it.

[pack-posters](../scripts/pack-posters.mjs) writes a fixed provenance sentence. Update it when the pictures change. The entrance pictures are generated and must stay labelled interpretive. The old script that captured the entrance from the live scene has been removed.

[Source](../scripts/pack-kit.mjs) · [Verification](../tests/kit.test.ts)
