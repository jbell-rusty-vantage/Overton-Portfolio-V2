---
type: "Architecture Concept"
title: "Immutable media and delivery inventory"
description: "Replacement images and GLBs receive new content-addressed filenames; never overwrite immutable bytes. Verify SHA-256 after upload, not only file size. Blob references and bundled files have distinct withdrawal paths. Removing a UI or hiding content does not revoke public URLs or cached copies."
tags: ["asset", "pipeline"]
owner: "asset-authoring"
implementation_status: "implemented"
validation_status: "source-inspected; release qualification recorded separately"
sources: [{"id": "implementation", "resource": "../scripts/immutable-blob.mjs", "title": "Immutable media and delivery inventory implementation"}, {"id": "proof", "resource": "../tests/release-safety.test.mjs", "title": "Relevant verification"}]
---

# Immutable media and delivery inventory

Replacement images and GLBs receive new content-addressed filenames; never overwrite immutable bytes. Verify SHA-256 after upload, not only file size. Blob references and bundled files have distinct withdrawal paths. Removing a UI or hiding content does not revoke public URLs or cached copies.

assets:inventory validates current delivery and writes temporary output under .local-library by default. An explicit --output creates a new snapshot exclusively and refuses to overwrite a receipt. Prior dated release evidence is immutable. Hall GLBs are removed from current bundled delivery; source masters and old deployments remain recovery history. Shared covers and posters remain in use.

Two groups of bundled pictures follow different naming rules:

- Entrance pictures are content-addressed under `public/media/<sha256>/entrance.webp`. `content/library/entrance-delivery.json` records their hash, size and provenance, and [verify-release-http](../scripts/verify-release-http.mjs) reads it.
- Scene surfaces in `public/travellers-rest/scans` have fixed names, so a rebuild replaces them in place. Browsers may keep an older copy until their cache expires. Sources are listed in `assets/travellers-rest/scans/README.md`.

[Source](../scripts/immutable-blob.mjs) · [Verification](../tests/release-safety.test.mjs)
