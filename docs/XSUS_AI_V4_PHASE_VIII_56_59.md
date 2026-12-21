# XSUS AI V4 · VIII.56–59

## VIII.56 · Answers with references

ConversationMemory.answer_question renders active integrated approvals and corrections with retained receipts. The host supplies the owner, project, date and authorized history. Each call exports a fresh read-only view over a local pipe. The renderer never receives a database path, credentials or raw source documents. It excludes expired edges, missing receipts, manual entries and families that no longer meet the review threshold. The result is a snapshot at read time.

## VIII.57 · Context and reasoning

SQ, EN and FR questions support requirements, support relationships and directed paths of up to three edges. The renderer shows each hop without assuming transitivity. For a direct question, at most six matches are listed. M0.1 means the first statement in the current request. M1.1 indicates the first statement of the most recent selected user turn. A reference such as r6/D1 identifies a revision and document. User assertions remain distinct from reviewed records. Conflicts prompt clarification.

## VIII.58 · Service integration

The Node dispatcher accepts only a validated query and server-selected context. It falls back to the existing AI engine for unrecognized questions. It uses a generated vocabulary shared with the Python experiment. Public requests cannot supply memory. The Python host uses the same renderer through scripts/v4/answer.mjs. A production project graph requires its own authorized persistent store. No private project data is bundled with this release.

## VIII.59 · Validation

Run from the repository root with Node 20 and Python 3.11 or later.

```sh
node scripts/v4/conversation-check.mjs
node scripts/v4/private-check.mjs
python -S -m unittest discover -s training/xsus -p test_conversation_v4.py -v
python -S training/xsus/conversation_v4_study.py
```

The cross-runtime study uses 42 directed pairs in three languages. The private test uses the real handler and simulated authorization and persistence. The 3,000-call loop measures in-process rendering only. No throughput guarantee follows from it. The controlled grammar covers app concepts and selected policy questions. It does not evaluate arbitrary prose or authenticate a source.
