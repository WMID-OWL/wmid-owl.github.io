# OWL Website & Control Room Operations Guide

**Status:** Active internal operations guide  
**Last revised:** December 20, 2026<br>
**Applies to:** OWL website data flow, Control Room operation, tournament processing, rankings, Landscape sync, GitHub automation, and repository publishing

---

## 1. Purpose

This document is the technical and operational source of truth for the OWL website and Control Room.

It governs:

- Canonical data ownership
- Local Control Room operation
- Match booking and result processing
- Tournament match linking and advancement
- Power Rankings
- The Landscape
- GitHub Actions that derive or publish site data
- GitHub Desktop / main-branch workflow
- Public-page data flow
- Recovery and reconciliation rules

It does not redefine simulation rules or media-production standards.

Those remain governed by:

```text
docs/OWL-SIMULATION-RULEBOOK.md
docs/OWL-MEDIA-PRODUCTION-GUIDE.md
```

---

## 2. Core Data Principle — Enter Once

OWL uses an **enter data once** operating model.

A fact should be entered at its canonical source and reused by every downstream system that needs it.

The user should not normally have to enter the same match winner, event completion state, ranking result, tournament result, or Landscape result in multiple places.

When a downstream page fails to reflect canonical data, the preferred fix is to repair the data flow rather than create a second manual-entry requirement.

---

## 3. Production Repository Workflow

The production branch is:

```text
main
```

The normal local workflow is:

```text
1. Pull main in GitHub Desktop.
2. Open control-room.html locally in desktop Google Chrome.
3. Connect the local OWL repository folder.
4. Use the appropriate Control Room tool.
5. Review the files changed locally.
6. Commit and push through GitHub Desktop.
7. Allow GitHub Actions to complete.
8. Verify the public site or generated data.
```

The Control Room requires a Chromium browser with File System Access support.

When a script version changes but the browser appears to run old code, update the cache-busting query string in `control-room.html` and fully reload the page.

---

### Control Room tool layout (329A-1)

The sidebar categories and all 23 tools are retained. Inside each tool, a workflow
bar follows the working order and stays with the tool heading on desktop. Use it
to jump directly to setup, editing, review, or supporting tools. Conditional
checkpoints appear only when their existing tool is visible. On small screens the
bar remains horizontally scrollable without covering the form.
The small-screen category bar keeps its labels and tools in compact horizontal
groups, leaving room for the active form below it.

The layout moves existing controls rather than replacing them. It does not change
saves, validation, field locks, tournament advancement, data files, or automation.
It initializes after the folder is connected, including sections added by other
managers during connection. Reloading data does not duplicate the layout.

| Tool | Working order / audit result |
|---|---|
| Runbook | Week selection → task board → optional custom task. |
| Events | Select/create → identity → presentation → media → review/save. |
| Match Booker | Event/match selection → match setup → applicable special rules/competitors → review/save. |
| Results | Event/broadcast and match → outcome → rating/time → applicable special results → review/save. |
| Segments | Event/title → participants → notes → save → recorded history. |
| Wrestlers | Select/create → identity → brand/division → moves/story → photo → review/save. |
| Parameter Editor | Select wrestler → skills/durability/movement → offense/defense → point audit → save. Existing live order retained. |
| Teams | Select/create → identity → lineup → moves → logo → review/save. |
| Factions | Select/create → identity → leadership/membership → story/logo → review/save. |
| Injuries | Pending evaluations now precede the record-creation form; active cases and history follow. |
| Endurance | Profile → milestones → conditional High Endurance Restoration. |
| Tournaments | Select tournament/bracket → optional creation → requirements → eligible/selected field → review/save/lock → matchups/results → booking queue → broadcasts → artwork → cleanup. |
| Signature Series | Active selection → add holder → complete entry; Proving Ground field → round-robin results → final results. |
| Generator | Mode/type → applicable preset inputs → context/pool → draw/confirm → history. |
| Media | Type/target → source image or match source → preparation → review/import/save. Navigation follows the selected media mode. |
| Trophy Room | Select/create → recipient → accomplishment → presentation → review/save → archive. |
| Annual Covers | Edition → scoring → leaderboards → draw/ballots → save draft → confirm stars → artwork → publish. |
| After Dark Fallback | Episode identity → recaps → match of week → developments → closing → lower third → review/publish. |
| Sunday Fallback | Edition → argument → praise/criticism → editorial view → references → closing → review/publish. |
| Media Status | Existing Innanet/WWoW/After Dark/Sunday/World Memory/pipeline sections retained with direct navigation. |
| Innanet Accounts | Select/create → identity → voice → review/save → browsable directory. Directory edit buttons still open the selected account. |
| The Landscape | Existing show entry/championships/rankings/archive/Bragging Rights/calendar tools retained with direct navigation. |
| Data Health | Existing check list retained. |

Tournament creation and adding a competition are clearly labeled optional,
expandable setup sections. They retain every original control. Tournament artwork
is no longer nested inside the creation section. Eligible and selected participant
lists sit together on wide screens and stack on smaller screens. Existing
broadcast add, replace, remove, reorder, and save actions remain available.

For tools with a visible change preview, **Review & save** lands on the preview
before the save controls, rather than skipping the review.

After pulling this update in GitHub Desktop, reopen or reload the local
`control-room.html` and reconnect the OWL folder. Both layout assets have versioned
URLs. Seeing the in-tool workflow bar confirms the new layout has loaded.

---

## 4. Canonical vs. Derived Data

### Canonical source examples

| Data | Canonical source |
|---|---|
| Wrestlers | `data/wrestlers.json` |
| Teams | `data/teams.json` |
| Events | `data/events.json` |
| Announced matches | `data/announced-matches.json` |
| Completed matches | `data/matches.json` |
| Segments | `data/segments.json` |
| Title history | `data/title-reigns.json` |
| Tournaments and bracket state | `data/tournaments.json` |
| Fire Pro parameter reference | `data/owl-parameter-reference.json` |
| Wrestler parameter profiles | `data/owl-parameter-profiles.json` |
| Endurance state | `data/endurance-profiles.json` |

### Derived or synchronized examples

| System | Derived from |
|---|---|
| Power Rankings | Wrestlers, teams, events, completed matches, title reigns |
| OWL entries in The Landscape | Completed weekly events, matches, segments, wrestlers, teams, Landscape show/location config |
| Tournament next-round participants | Tournament bracket sources plus official match winners |
| Public event results | Canonical completed match records |

Derived data should not become a second independent source of truth.

---

## 5. Match Booker

Match Booker writes announced matches to:

```text
data/announced-matches.json
```

A booked tournament match should also carry a `tournamentLink` containing:

```text
tournamentId
bracketId
bracketMatchId
roundId
roundOrder
```

Tournament Match Intake is the preferred booking path when deliberately booking from a bracket because it creates this relationship at booking time.

If a tournament match is promoted from a supplemental Championship Series broadcast onto Ascension, Revolt, or another normal event card, saving that tournament match through Match Booker removes the same bracket-match reference from any supplemental broadcast lineup. The bracket matchup itself remains canonical in `data/tournaments.json`; only its presentation location changes.

The stable announced-match ID remains the match identity as the record later becomes a completed result.

---

## 6. Results Wizard

Results Wizard is the canonical place to record official match results.

The **Event / Broadcast** selector can use either:

- A normal announced event card
- A Championship Series supplemental broadcast

For a normal announced event match, a successful save normally:

1. Creates the completed record in `data/matches.json`.
2. Removes the announced record from `data/announced-matches.json`.
3. Preserves the stable match ID.
4. Preserves attached match-card media.
5. Applies supported championship consequences.
6. Applies supported tournament consequences.
7. Reloads repository data for the next result.

For a supplemental Championship Series broadcast match, Results Wizard builds the result-entry record directly from the canonical bracket matchup. It does **not** create or require a duplicate announced match in `data/announced-matches.json`.

A successful supplemental-broadcast save:

1. Creates the official completed record in `data/matches.json`.
2. Leaves `data/announced-matches.json` untouched.
3. Updates the exact bracket match in `data/tournaments.json`.
4. Advances the winner through the bracket.
5. Resolves supported byes.
6. Leaves the completed bracket match attached to its broadcast for public result display.
7. Marks the supplemental broadcast `Completed` when every assigned match has finished.

The save operation is designed as a coordinated write. If a dependent write fails, the wizard attempts to roll back files already changed during that save.

---

## 7. Tournament Result Auto-Linking and Advancement

Tournament results must not require a second manual winner entry after Results Wizard.

### Primary path

When a booked match already has a valid `tournamentLink`, Results Wizard uses that exact relationship.

### Fallback path

If the link is missing, Results Wizard attempts to identify an unresolved tournament match using the exact canonical participants.

The fallback only links when there is **exactly one** safe unresolved candidate.

It does not guess when:

- No bracket matchup matches
- Multiple unresolved bracket matchups match
- A bracket match already has a different completed record
- A bracket match is already completed
- A bracket match is a bye
- The participants cannot be resolved to the bracket participant type

When a tournament match is recognized, Result Type is forced to:

```text
Win
```

and cannot be changed to a draw or no-contest through the normal tournament result path.

### Advancement

After a valid tournament result:

- The bracket match receives `winnerId`.
- Its status becomes `completed`.
- The event ID and completed match record ID are stored.
- The winner is propagated into the appropriate next-round source slot.
- Automatic byes resolve when a source winner fills the bye path.
- A final-round winner becomes the bracket winner.

### Historical reconciliation

If an older completed match predates correct tournament linking, repair the tournament database from the existing completed match record.

Do **not** re-enter the official result a second time merely to advance the bracket.

The completed match remains the source of truth.

---

## 8. Power Rankings

Power Rankings are calculated by the public page from canonical OWL data.

The page loads:

```text
data/wrestlers.json
data/teams.json
data/events.json
data/matches.json
data/title-reigns.json
```

Rankings begin once completed event data exists.

Current supported views include:

```text
Monthly
Year-to-date

Men's Singles
Women's Singles
Men's Tags
Women's Tags
```

The ranking engine applies its documented scoring rules in `js/power-rankings.js`.

There is no normal manual ranking-entry step after every show.

If official match data changes, the ranking page recalculates from the updated canonical records.

---

## 9. The Landscape — OWL Auto Sync

Completed OWL weekly shows are synchronized into The Landscape automatically.

The automation is:

```text
.github/workflows/sync-owl-landscape-events.yml
```

The sync script is:

```text
scripts/sync-owl-landscape-events.mjs
```

The workflow runs on relevant pushes to `main` and may also be dispatched manually.

It reads canonical OWL data including:

- Events
- Completed matches
- Segments
- Wrestlers
- Teams
- Landscape show configuration
- Landscape location rules

A weekly Ascension or Revolt event is eligible when its event status is:

```text
completed
```

The user does **not** need to wait until both weekly shows are complete.

Each completed eligible show can sync when its own canonical data is ready.

Auto-synced OWL records are written into:

```text
data/landscape/events.json
```

Existing non-auto Landscape records are preserved.

A completed OWL weekly event must have completed matches and valid rating data; otherwise the sync intentionally fails rather than publishing an incomplete Landscape event.

---

## 10. Tournament Public Pages

Tournament data is stored in:

```text
data/tournaments.json
```

Public presentation is split across:

```text
one-off-tournaments.html
tournament.html
tournament-bracket.html
```

The tournament directory, tournament detail page, and bracket page must use the standard OWL site header/logo system rather than maintaining a separate text-only OWL identity.

Tournament pages read bracket progress from the canonical tournament database. They should not maintain a second hard-coded bracket result list.

### Championship Series Broadcast Manager

Supplemental Championship Series cards are stored in each tournament's `broadcasts` array.

The Control Room Broadcast Manager supports:

- Editing broadcast title, description, status, and YouTube URL
- Viewing the current ordered bracket-match lineup
- Adding an eligible bracket match
- Removing a bracket match
- Moving a match up or down
- Replacing a selected match in-place without disturbing the rest of the broadcast order

A bracket match may belong to only one supplemental broadcast at a time.

The available-match selector excludes:

- Byes
- Matchups whose participants are not yet resolved
- Matches already assigned to another supplemental broadcast
- Matches already booked onto a normal event
- Completed matches

Long lineup labels use a local horizontal scroll area in Control Room so the full matchup text remains readable without making the full page scroll sideways.

### Public supplemental-broadcast results

The public tournament page reads each broadcast match from the canonical bracket.

Pending matches display as upcoming.

Completed matches display the canonical winner as:

```text
RESULT
Winner def. Loser
```

The broadcast match list also displays a completed-progress count such as:

```text
3/16 COMPLETED
```

The public page does not maintain a separate manual results list.

---

## 11. Shared Site Header Standard

Public feature pages should use the approved OWL logo asset and shared header language consistently.

This standard applies to feature areas including:

- Trophy Room
- The Innanet
- WWoW
- OWL After Dark
- Sunday Disservice
- One-Off Tournaments
- Tournament detail pages
- Tournament bracket pages

A feature page should not substitute a plain text `OWL` treatment where the shared branded header uses the official logo asset.

---

## 12. GitHub Actions Safety

GitHub Actions are part of the site workflow, not disposable build files.

Before changing a source file that feeds an automation:

1. Identify workflows that watch that path.
2. Confirm whether the workflow writes derived data back to `main`.
3. Avoid creating circular triggers.
4. Preserve concurrency protections where present.
5. Verify that generated files are not also being manually treated as canonical.

Existing audit workflows should remain enabled unless deliberately replaced.

---

## 13. Control Room Change Discipline

For site-development work, use the established OWL validation pattern:

```text
One change
One test
PASS / FAIL
Then continue
```

Do not stack unrelated fixes before the previous behavior is verified.

For production data, prefer reversible and source-driven corrections.

Do not invent replacement data when the canonical record already exists.

---

## 14. Current Verified Operations Status

As of September 22, 2026:

| System | Status |
|---|---|
| Results Wizard standard match completion | Verified |
| Tournament Result auto-link fallback | Verified |
| Tournament winner advancement | Verified |
| Tournament bye propagation | Verified |
| Ascension Episode 1 tournament reconciliation | Verified |
| Power Rankings canonical-data auto calculation | Verified |
| Landscape completed-weekly-event auto sync | Verified |
| One-Off Tournament shared header/logo | Verified |
| Tournament detail shared header/logo | Verified |
| Tournament bracket shared header/logo | Verified |
| Championship Series Broadcast lineup add/remove/reorder | Verified |
| Championship Series in-place match replacement | Verified |
| Tournament event-promotion cleanup from supplemental broadcasts | Verified |
| Results Wizard supplemental broadcast source | Verified |
| Supplemental broadcast tournament advancement | Verified |
| Public supplemental broadcast result display | Verified |
| Broadcast completion progress display | Verified |
| Main-branch GitHub Pages workflow | Active |

---

## 15. Revision Log

### December 20, 2026

#### Producing a show

1. Pull main, open the local Control Room in Chrome and connect the repository. Active Show opens the earliest upcoming card the first time and remembers the last selection on this browser.
2. Choose the event once. The checklist opens Event Manager, Match Booker, match graphics, Results Wizard, Segments and Weekly Runbook with the same show wherever eligible. Completed matches keep their slots. Drag the announced matches or use the arrows, then save the order.
3. Event Manager keeps a draft per event in the browser. Restore or discard it after a reload. Save writes to the connected folder. Review inherited ratings in Parameter Editor before saving a replacement wrestler’s profile.
4. Use a normal YouTube watch or share link for the replay. Enter the results when ready. Confirm the card is finished and the show is marked completed before pushing. Segments can be entered for completed shows.
5. Push through GitHub Desktop and use Check GitHub runs to see the latest workflow results. Pull generated changes before starting the next edit. Publication indicators reflect files in the connected folder.

#### What updates automatically

- Month and Week come from the event. Sortable week keys identify show order inside a week. They are separate from recording timestamps.
- A completed show with results and no remaining bookings can publish Innanet coverage. Landscape syncs eligible completed weekly shows individually.
- After Dark requires Ascension and Revolt in the same OWL week. Sunday Disservice follows the weekly edition. The monthly WWoW workflow checks the closed month and preserves frozen history.
- Standard text coverage uses stored results and ratings. It works offline and makes no paid calls. The separate Sunday audio workflow keeps its existing enable switch.
- Portrait and finisher previews are regenerated from changed originals. The Pages build omits the wrestler GIF directory. Profile videos fall back to the original GIFs in the repository. Team finishers stay on Pages.
- The production checks run a synthetic week in a temporary folder and use memory for Chrome saves. Run `node scripts/test-publishing.mjs` from the repository root to rehearse publication locally without modifying the live data.


### September 22, 2026

Created the Website & Control Room Operations Guide.

Documented:

- Enter-once data-flow rule
- Production `main` workflow
- Canonical and derived data ownership
- Match Booker and Results Wizard responsibilities
- Tournament `tournamentLink` behavior
- Exact-participant tournament fallback detection
- Tournament winner and bye advancement
- Historical tournament reconciliation rule
- Power Rankings automatic calculation
- Landscape per-show completed-event sync
- Tournament public-page data ownership
- Championship Series Broadcast Manager lineup editing
- In-place supplemental broadcast match replacement
- Automatic removal of promoted tournament matches from supplemental broadcasts
- Results Wizard support for Championship Series broadcasts
- Direct broadcast-to-`matches.json` result recording without duplicate announced records
- Supplemental broadcast bracket advancement and completion handling
- Public broadcast result/progress rendering
- Shared header/logo standard
- GitHub Actions safety
- PASS/FAIL change discipline
