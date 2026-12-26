# XSUS Web V7.12 — Visual Editing

Adds real in-preview direct editing and pointer/touch drag and drop to the
existing visual workspace, without changing the generation engine or the V6
server-side business contracts.

- Click to select; double-click editable leaf text or choose **Edit directly**.
  Enter commits to the private draft, Escape cancels. Only plain text is
  accepted; content is escaped before splicing the existing source.
- Visible 44px handles reorder sections and cards before/after any sibling
  within a contiguous, same-parent group. Horizontal card grids use the
  inline coordinate; vertical stacks use the block coordinate. The editor
  scrolls near the viewport edge while dragging. Handle arrow keys and the
  existing Move up/down controls remain available.
- Functional sections and canonical component, program, collection, form and
  feature markup are protected. A static section cannot be dropped through a
  protected boundary or into another parent. Deletion of externally
  referenced IDs is rejected. AI-image disclosure and 3D labels are protected
  from direct edits; their surrounding static section can move intact.
- Exact source slices are moved without reserializing the website. The saved
  CSS, scripts and unrelated pages stay unchanged during a reorder. Existing
  grouped styling, undo/redo, private draft, save and revision handling apply.
- Preview interaction runs in the existing isolated nonce-authorized iframe.
  Sender, channel, message shape and source indices are validated; only
  temporary preview attributes/handles are introduced and none persist.
  The source remains locked while an inline edit is active.
- EN/FR/SQ controls, mouse, touch and keyboard fallbacks are supported. This
  is bounded semantic reordering, not arbitrary absolute-position free-form
  design, arbitrary HTML editing, or a cross-page drag.

## Tests

`tests/unit/xsus-web-visual-editor.test.js` validates exact source preservation,
protected boundaries, message isolation, invalid moves and revision changes.

The real Chromium pilot uses the production workspace and editor modules with
a disposable, isolated version adapter. It executes desktop mouse and mobile
touch drops, horizontal card reorder, direct inline text edit, escape/cancel,
undo/redo, keyboard changes, protected drop rejection, version 2 saving and
reopening without changes to the other page, CSS or functional blocks.

```sh
PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs CHROMIUM_MODULE=/path/to/@sparticuz/chromium/build/index.js node tests/xsus-web/v7-visual-editor-pilot.mjs /tmp/xsus-visual-pilot
```
