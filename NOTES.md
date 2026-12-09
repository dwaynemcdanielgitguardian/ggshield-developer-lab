# GitGuardian Developer Lab (formerly Hooked) — build notes

Folder: `~/Documents/ggshield-developer-lab/` · Lab: `lab.html` · Landing: `index.html` · Project docs: `games/hooked-game.html`, `games/hooked.html` · Simulates ggshield 1.57.0 (source checked at GitGuardian/ggshield main, 2026-12-03).

## Why it changed (2026-12-09)
Hooked was judged "too cutesy". The lab drops the pixel art, characters, medals, scores, company-name drift and level screens. It's a plain terminal/agent emulation with a dashboard where it makes sense, aimed at new developers at a company that already rolled out GitGuardian: learn safely, with no local environment to set up. Developer-facing only.

## Flow (follows the CSM rollout deck: Monitor → Detect → Remediate → Prevent)
1. Set up — `ggshield --version`, `auth login`, `api-status` (stale env var), `quota`
2. Monitor — open incident #1004 sent to you (Dashboard); `secret scan repo .`; `secret scan path -r .`
3. Detect — `--exclude "**/node_modules/**/*"`; `--json`; `secret ignore --last-found` on a test fixture; dashboard feedback "test credential" on #1007 (workshop 02 dials: exclusions, detectors, severity)
4. Remediate — feedback "real and in use"; revoke at GitHub (simulated) and re-check validity; rotate into CI secrets as `GH_TOKEN`, resolve with a note (resolve-before-revoke is refused); priority quick check (public valid → valid prod internal → new → backlog) (workshops 03 and 04)
5. Prevent — pre-commit install, blocked commit, fix, the two bypasses, Husky `--append`, pre-push, pre-receive breakglass (contractor laptop), `machine setup`, four AI hook steps (prompt, .env read, command output, failure policy + `machine doctor`), service account, GitHub Actions, GitLab, non-blocking `--exit-zero`

32 steps. A module opens when the previous one is done.

## Layout
- Quick checks open as a modal ("Quick check") once a step's task is done, or when a quiz step opens; "Answer later" closes it and the instructions panel keeps an "Answer the quick check" button. Wrong answers are struck out; the right one shows why and a "Finish the step" button.
- Module reviews: finishing a module opens "Module review: <module>" in a modal, 4 questions (5 for Prevent) from `MQUIZ` in `src/p4_steps.js`, one at a time. Wrong answers are struck out, the right one shows why. The end screen gives the first-try score with Continue and Retake. Reviews don't gate progress. Each finished module gets a "Module review" item at the end of its list in the steps outline, to retake it. When the last module finishes, its review opens before the summary.
- Header: Steps (drawer under 1250px), title, workspace "Lossy Inc. (simulated)", progress count, Summary / Save code / Load code / Help / Start over.
- Left: step outline by module. Centre: tabs Terminal, Claude Code, Dashboard (light GitGuardian look), Pipeline. Right: instructions panel (module banner, step, task, first-encounter "type this" box, hints, "what you just did", collapsible "From a real rollout (anonymized)", docs and blog links).
- A step switches to its tab; a dot marks the tab a step uses. Modals only for the sign-in page, the file editor, save/load, help and the summary.
- Welcome is a terminal MOTD. Simulator lines start with `[lab]`.

## Command line (1:1 with ggshield 1.57.0)
Unchanged from Hooked: click 8.1.8 port (`src/p3b_click.js`) and data (`src/p3a_clickdata.js`) built from ggshield's source with `tools/`; 1,545 generated cases match real click.

## Saving
localStorage key `gg-developer-lab:v1` ({code, seen}). Save codes start `DL-`: done bits, hinted bits, 6-bit current step, 5 module-review bits, checksum. Codes from before the reviews existed still load (reviews come back unanswered). Old `HK-` codes don't load.

## Build and test
```
./build.sh
python3 test_lab.py   # full playthrough at 1400x900, 1100x800, 800x900
```
`src/p3_sim.js` is the Hooked simulator with range wording changed to lab wording. Last run: 32/32 at all three sizes, no console errors, save code round trip and reload persistence OK, page never scrolls.

## Constraints
No real ggshield runs. Fake keys are assembled at runtime. Customer stories anonymized. Real links only, no tracking parameters. WCAG contrast, keyboard tabs (arrow keys), focus-trapped dialogs, no blinking, reduced motion respected.

## Sources
- Flow: GitGuardian CSM onboarding deck (pillars Monitor, Detect, Remediate, Prevent; Internal Monitoring and Endpoint Protection action plans; workshops 02 to 04).
- Docs: docs.gitguardian.com/ggshield-docs (reference, git hooks, AI coding tools, CI pages) and the internal monitoring remediation pages. Output strings checked against ggshield source (install.py, ai/hooks.py, secret_text_output_handler.py, prepush.py, prereceive.py, status.py, quota.py, ignore.py).
- Rollout notes: CSM call notes, anonymized (no customer names in the lab).

## Doc vs. source discrepancies found
- Pre-push docs say pushes over 50 commits aren't scanned; prepush.py prints "Too many commits. Scanning last 50 commits" and scans the last 50.
- Secret ignore docs say `secrets.ignored_matches`; ggshield prints `secret.ignored_matches`. The lab prints the source's message.

## Gaps marked [lab]
Server-side default remediation messages, `machine doctor` output, the `auth login` browser page, commands parsed but not simulated (config, hmsl, honeytoken, plugin, ai, other scan targets), app and engine versions in api-status, the whole Dashboard and GitHub token page.
