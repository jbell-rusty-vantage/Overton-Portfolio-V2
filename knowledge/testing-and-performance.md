---
type: "Architecture Concept"
title: "Qualification and performance evidence"
description: "Portable checks cover types, lint, domain/privacy contracts, migration/upload safety, disposable admin editing, accessibility and no-JavaScript reading. Native world gestures, book pages and GPU lifecycle require workstation qualification; software-renderer CI is not equivalent."
tags: ["testing", "and", "performance"]
owner: "release-operations"
implementation_status: "implemented"
validation_status: "source-inspected; release qualification recorded separately"
sources: [{"id": "implementation", "resource": "../scripts/profile-release.mjs", "title": "Qualification and performance evidence implementation"}, {"id": "proof", "resource": "../tests/browser/books.spec.ts", "title": "Relevant verification"}]
---

# Qualification and performance evidence

Portable checks cover types, lint, domain/privacy contracts, migration/upload safety, disposable admin editing, accessibility and no-JavaScript reading. Native world gestures, book pages and GPU lifecycle require workstation qualification; software-renderer CI is not equivalent.

Use matched browser/device/data cold and warm 2D/world measurements before and after refactors. Record wire and script/image bytes, LCP/CLS, entry time and p95 frames. Require no WebGL before entry, no draws while hidden or report-paused, stable active GPU counts and zero contexts after exit. Physical phones and VR remain unqualified unless actually measured. The prior non-plateaued heap trend remains an open limitation.

## Known browser test behavior

The Playwright config starts its own server on port 3077 and refuses to reuse one, so that port must be free. Ask before stopping a server you did not start.

- The six tests in `tests/browser/visitor.spec.ts` also need an office server on port 3078. `npm run admin:local` provides one but uses the configured database. In one run against a throwaway database, three of them (lines 22, 42 and 95) failed because fixture data was missing. They failed the same way on the main branch before the realistic tier was added.
- "resizing an open book" in [books.spec.ts](../tests/browser/books.spec.ts) and "both editable models load" in `tests/browser/travellers-rest.spec.ts` fail intermittently, also on that earlier main branch. So does the mouse-look test in `tests/browser/navigation.spec.ts`: 11 of 12 repeats passed there, and 4 of 5 with the phone version.

Compare a failure in these tests with main before treating it as a regression. Do not skip them.

[Source](../scripts/profile-release.mjs) · [Verification](../tests/browser/books.spec.ts)
