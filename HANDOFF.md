# Current state

## Realistic Travellers Rest: live

It adds photographed surfaces, sky and leaves, real outdoor shadows, a lens finish, regrown planting and new entrance pictures. How it works, falls back and is viewed locally: [realistic tier](knowledge/travellers-rest-realism.md).

**Deployment:** live since December 31, 2026 (UTC) from source commit `c3101cf`, published by the push to main ([Vercel deployment](https://vercel.com/overtons-projects/overton-portfolio-v2/FtqgaN98Zc5fcK3Vek85AegCdP7q)). GitHub's release checks passed on that commit. Checked on the live address: entrance, library, south front, upper landing, cabinet, a phone-size visit, résumé and catalog, with no page errors.

Checks recorded on this branch after the code cleanup:

- Passed: typecheck, lint, 81 domain tests, 5 release-safety tests, docs check and 15 docs tests.
- Passed: production build (`build:local`). Browser suite without `visitor.spec.ts`: 44 of 45 in one run; the mouse-look test failed once and was then repeated on its own.
- Not recorded here: asset inventory (needs ffprobe, which GitHub's checks install), `visitor.spec.ts` after the cleanup, physical phones. [Known browser test behavior](knowledge/testing-and-performance.md) lists tests that also fail on the earlier main.

Known limits: weak phones use painted surfaces; the people are hidden behind one setting; the magnolias are weak; flower heads are drawn. The sky, leaves and entrance pictures show other places or are generated, so they are scenery, not historical evidence.

Do not run the image jobs (`pack-scans`, `pack-posters`) without the owner's agreement; see the memory rule in [authoring tools](knowledge/authoring-tools.md).

## Realistic look on phones: published December 31, 2026

Phones load a small set of the photographs (about 0.7 MB) with real outdoor shadows, and keep the painted scene when they are weak or on a slow connection. See [realistic tier](knowledge/travellers-rest-realism.md). The owner approved the release.

Passed: typecheck, lint, 82 domain tests, 5 release-safety tests, docs check and 15 docs tests. Browser suite without `visitor.spec.ts`: 44 of 45; the mouse-look test failed once, as it does now and then on earlier versions. [Known browser test behavior](knowledge/testing-and-performance.md) lists the unsteady tests. Not done: a measured visit on a physical phone.

## Previous release

The one-world cleanup of November 14, 2026 came before this one at [the portfolio](https://overton-portfolio-v2.vercel.app). Its source commit, deployment ID, checks, limitations and rollback are in [its release receipt](docs/releases/2026-11-14-cleanup/README.md).

Still true from that release: live voice is disabled, physical phone and VR are unqualified, and the heap trend after repeated visits is unresolved. All Travellers Rest files and prototype tools, including the earlier house prototype, must remain. Preserve the owner's untracked local files and private recovery baselines.

## Parallel owner work

Personal-world research continues separately in ignored local notes. None of it is part of this branch. Preserve those notes.

Documentation starts at [docs](docs/README.md); originals are in [the archive](docs/archive/README.md).
