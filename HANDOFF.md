# Current state

## Realistic Travellers Rest: built, not deployed

Branch `claude/travellers-rest-realism`. It adds photographed surfaces, sky and leaves, real outdoor shadows, a lens finish, regrown planting and new entrance pictures. How it works, falls back and is viewed locally: [realistic tier](knowledge/travellers-rest-realism.md).

**Deployment:** not deployed. When it is, replace this line with the source commit, deployment ID, date and a link to the new release receipt.

Checks recorded on this branch after the code cleanup:

- Passed: typecheck, lint, 81 domain tests, 5 release-safety tests, docs check and 15 docs tests.
- Passed: production build (`build:local`). Browser suite without `visitor.spec.ts`: 44 of 45 in one run; the mouse-look test failed once and was then repeated on its own.
- Not recorded here: asset inventory (needs ffprobe, which GitHub's checks install), `visitor.spec.ts` after the cleanup, physical phones. [Known browser test behavior](knowledge/testing-and-performance.md) lists tests that also fail on the earlier main.

Known limits: phones use painted surfaces; the people are hidden behind one setting; the magnolias are weak; flower heads are drawn. The sky, leaves and entrance pictures show other places or are generated, so they are scenery, not historical evidence.

Do not run the image jobs (`pack-scans`, `pack-posters`) without the owner's agreement; see the memory rule in [authoring tools](knowledge/authoring-tools.md).

## In production now

The previous release, the one-world cleanup of November 14, 2026, is live at [the portfolio](https://overton-portfolio-v2.vercel.app). Its source commit, deployment ID, checks, limitations and rollback are in [its release receipt](docs/releases/2026-11-14-cleanup/README.md).

Still true from that release: live voice is disabled, physical phone and VR are unqualified, and the heap trend after repeated visits is unresolved. All Travellers Rest files and prototype tools, including the earlier house prototype, must remain. Preserve the owner's untracked local files and private recovery baselines.

## Parallel owner work

Personal-world research continues separately in ignored local notes. None of it is part of this branch. Preserve those notes.

Documentation starts at [docs](docs/README.md); originals are in [the archive](docs/archive/README.md).
