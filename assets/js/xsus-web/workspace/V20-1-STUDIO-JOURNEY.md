# XSUS Web V20.1 – first-use and open-project experience

The existing Studio, not a parallel demo: the engine and its authorization,
source/version, proposal, business logic and publishing contracts remain intact.

* One active-project card shows the authenticated catalog name and current
  saved revision, working state, unsaved draft or proposal awaiting approval.
  Saving is not publishing. Shortcuts navigate to the existing AI field,
  proposal review, preview, publication options, or saved projects. They
  never invoke a generation, save, approval, publish or deletion.
* The same preview DOM instance now appears before the advanced sections.
  Editing the active project is the primary CTA; creating another project
  is distinct and cannot silently replace a pending proposal. Opening or
  generating moves focus to the current-project card.
* Search filters the existing authenticated non-trashed project list by
  normalized title, preserves the visible selection, and disables an open
  or trash target if there are no matches. No new request is sent on typing.
* Action status is adjacent to the prompt, not under advanced tools. A
  storage quota failure retains the request and offers navigation to saved
  projects, without raising quota or deleting anything.
* Only successful generation/acceptance clears its unchanged submitted
  instruction. The last successful instruction is available in More
  options; unsent text is kept per project for the current browser session.
  Nothing new is stored in localStorage or sent to the server for this.
* EN/SQ/FR labels for project settings, more options, export, and the new
  controls; 44px minimum shortcut targets including 320px widths.

Verification: existing scoped Studio tests plus four V20.1 tests. The
browser pilot loads actual repository page, styles and ES modules with a
disposable local API-shaped fixture (302 completed projects including a
searchable accent-bearing name, one trashed project). Twelve combinations
of EN/SQ/FR and 320/390/768/1280px verify no horizontal overflow, exact
search/open, primary preview navigation, proposal approval guard, quota
notification and retained draft, creation and publication navigation
without a publish operation. Before/after comparison at 390px uses
V19.9 commit 727d06f9cb5450c97ffb22fd561ce7c798502283; the action status
moves from roughly 2012px to 448px, ahead of the prompt. This is measured in
the controlled frontend fixture, not a claim about every user device.

Run `node tests/browser/xsus-web-v20-journey-pilot.mjs` with playwright-core
and @sparticuz/chromium available and the baseline commit available locally.
The live Studio smoke check is separate. No engine redeploy, new paid
service, quota expansion, public QA site, or online payments.
