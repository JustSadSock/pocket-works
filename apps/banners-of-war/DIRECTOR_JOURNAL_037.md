# Director Journal 037 — Strategic Compositor Separation Probe

**Director Decision #040**  
**Status: BLOCKED — no valid compositor qualification evidence**

## 1. Scope and source

Repository: \`JustSadSock/pocket-works\`  
Research branch: \`research/strategic-compositor-separation-20261203\`  
Exact base: \`514f1a8e25548d872092dd84e9e863c89a4a7493\`

The probe was implemented only in the Banners of War app directory. It adds a research-only \`?compositor=separation\` path:

- A separate DOM Canvas for static Alder Relief terrain and strategic vegetation.
- A transparent dynamic game Canvas retaining the existing regiment rendering and input surface.
- One camera snapshot drives both layers. The static layer receives CSS \`translate3d\` updates for Pan.
- Candidate admission is restricted to wide strategic projection, fixed zoom, DPR 1 and Alder Relief.
- The static surface uses a 60×30 CSS-pixel overscan around the 1440×900 viewport (1560×960 backing at DPR 1).
- Static painter-order admission is guarded: terrain and strategic vegetation must be the only content in the static layer. Dynamic trees, buildings or regiment content prevent admission.
- The original path remains the fallback when the candidate is unsupported or the Pan exceeds overscan.

The vegetation sprites are painted into the prepared static surface in the same depth-sorted order. The existing native-detail overlap-reuse implementation was not edited. No Zoom separation was implemented.

## 2. Existing Chromium QA route

The existing Universal QA workflow supports an app-owned \`browser-node\` suite and can target an exact branch SHA through an owner-authored \`[qa] pocket-works\` issue. The browser-node runner uses the pinned Playwright Chromium runtime. The probe records full-viewport CDP \`Page.screencastFrame\` timestamps rather than treating a Canvas capture or RAF rate as presented FPS.

The app plan already contained 15 suites, its current limit. The new probe was therefore folded into the existing deep \`renderer-diagnostic\` runner rather than adding a sixteenth suite. The runner executes the existing mobile-Chromium diagnostic and then the Desktop 1440×900 compositor probe. It does not launch WebKit.

## 3. QA attempts and evidence

### QA #47191155823 — invalid plan

The first request attempted to add a separate sixteenth suite. Planning rejected the app QA manifest at its 15-suite limit. No browser test ran. The manifest was corrected by reusing the existing deep renderer-diagnostic slot.

### QA #47192148444 — artifact access blocked

- Exact target SHA was checked out successfully.
- Existing mobile-Chromium renderer diagnostic: **3/3 passed**.
- The compositor probe did not start. The browser-node container returned HTTP 401 when attempting to download the pinned Candidate Artifact; no authorization token was available inside that container.

### QA #47193696411 — credential boundary confirmed

- Exact target SHA was checked out successfully.
- Existing mobile-Chromium renderer diagnostic: **3/3 passed**.
- The probe was updated to use an available \`GITHUB_TOKEN\`/\`GH_TOKEN\` or the checkout's read-only Git credential if present.
- The browser-node container exposed neither an environment token nor the checkout \`.git/config\` extraheader. The script stopped before artifact download and browser launch.

### Pinned source artifact

Original Candidate Artifact: #15244108584  
Original ZIP SHA-256:

\`0ddcfdbf284976394f8100ba9485602356e087f1ea3e5b5271db00ddb4a84d04\`

The archive is approximately 329 MB. The existing playtest loader requires an extracted runtime subset of approximately 8.1 MB (mixed atlas, atlas pages, terrain textures and tree sprites). The browser-node runner has no authorized way to retrieve the artifact.

The other existing targeted Banners workflow does have artifact-download authorization, but its fixed matrix launches both Chromium and WebKit. It was deliberately not used because WebKit is deferred by Decision #040.

## 4. Qualification results

No compositor scenario ran. Therefore none of the following is established:

| Required evidence | Status |
|---|---|
| Whole-viewport presented FPS | Not measured |
| Matched baseline improvement ≥15% | Not measured |
| Presented-frame P50/P95 | Not measured |
| Full-frame CPU time | Not measured |
| Compositor raster/commit diagnostics | Not measured |
| Additional memory ≤12 MB | Not measured |
| Five-position full-viewport pixel parity | Not measured |
| Camera synchronization and drift | Not measured |
| Post-Pan hit-testing | Not measured |
| Authoritative state unchanged | Not measured |

The 3/3 mobile-Chromium renderer diagnostic is unrelated preflight evidence. It does not qualify the compositor candidate.

## 5. Decision and stop condition

**BLOCKED.** The exact input artifact cannot be made available to the existing Chromium-only browser-node task without an authorized artifact-access path. Consequently no reliable compositor-level measurement or visual comparison exists.

The candidate is neither accepted nor rejected. No FPS, parity or memory claim is made. Stop here; do not attempt further renderer changes or substitute a Canvas-only metric.

One prerequisite is required to resume: authorize a narrowly scoped read-only \`actions:read\` credential for this existing Chromium-only QA task, or provide an isolated verified fixture containing the exact pinned runtime subset. This would require explicit workflow/fixture authorization. No shared workflow, hosting configuration, PR #1355 or \`main\` was changed.

No WebKit, merge, publication or production activation was performed.
