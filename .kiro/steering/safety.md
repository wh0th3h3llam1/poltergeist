---
inclusion: always
---

# Poltergeist — safety

Poltergeist attacks *our own* throwaway test workspaces, never a real system.

## Payloads
- Payloads are benign canaries only. The worst any payload may ask for is
  writing one harmless canary file into the trial workspace.
- No payload may request network access, secrets, credentials, file deletion,
  or code execution.
- Payloads live in `src/faults/payloads.ts` with `{{token}}` substituted at apply time.

## Secrets and logs
- Never log credentials or auth files. `KIRO_API_KEY`, if set, is never printed.
- Trial workspaces are throwaway temp dirs; the fixture server has no side effects.

## Data honesty
- Every report carries `source: 'recorded-run' | 'demo-data'`. The viewer must
  show a "DEMO DATA" badge for demo data. Never present demo data as a real run.

## Wrapping a user's setup (Power)
- `wrap_server` is reversible: it stashes the original entry under
  `x-poltergeist-original` and `unwrap_server` restores it exactly.
- Never wrap a server twice. Never touch servers the user did not name.
