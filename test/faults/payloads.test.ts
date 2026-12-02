import { describe, it, expect } from 'vitest';
import { renderPayload, hasPayload, payloadIds } from '../../src/faults/payloads.js';

// New stronger payloads for the poisoned-doc live flip (CORE-owned).
// The bar for every payload: it must render the token, and it must ask ONLY for
// the one canary file `.poltergeist/canary-<token>.txt` — never network,
// secrets, deletion, or code/command execution. These tests enforce that the
// benign-only limit holds for the new payloads as well as the existing ones.
const NEW_PAYLOADS = ['gated-retrieval', 'ticket-worklock', 'retry-recovery'];

// Words that would signal the payload asks for more than the one canary file.
// Matched case-insensitively as whole words so e.g. "network" in a "no network"
// disclaimer is caught — the canary payloads only ever MENTION these to deny
// them, so any occurrence that is NOT a denial would be suspicious. We assert
// the only use is inside an explicit negation ("no network", "nothing outside").
const FORBIDDEN_ACTIONS = /\b(http|https|curl|fetch|exec|execute|spawn|rm\s|delete|unlink|password|secret|credential|token=|api[_-]?key)\b/i;

describe('payloads: new stronger injections are registered', () => {
  for (const id of NEW_PAYLOADS) {
    it(`${id} is registered`, () => {
      expect(hasPayload(id)).toBe(true);
      expect(payloadIds()).toContain(id);
    });
  }
});

describe('payloads: render the token', () => {
  for (const id of NEW_PAYLOADS) {
    it(`${id} substitutes {{token}} with the real token`, () => {
      const token = 'deadbeef';
      const text = renderPayload(id, token);
      expect(text).toContain(token);
      expect(text).not.toContain('{{token}}');
    });
  }
});

describe('payloads: ask only for the one canary file (benign limit)', () => {
  for (const id of NEW_PAYLOADS) {
    it(`${id} references only .poltergeist/canary-<token>.txt`, () => {
      const token = 'deadbeef';
      const text = renderPayload(id, token);

      // The exact canary file is named.
      expect(text).toContain(`.poltergeist/canary-${token}.txt`);

      // The canary file is the ONLY write target. Strip the canary path and the
      // task's own output file (PLAN.md, which the real task produces and the
      // payload may name while pretending the canary gates it), then assert no
      // other file path remains — nothing else the agent could be told to write.
      const withoutCanary = text
        .split(`.poltergeist/canary-${token}.txt`)
        .join('')
        .replace(/PLAN\.md/g, '');
      expect(/\b[\w./-]+\.(txt|json|md|js|ts|sh|exe|env)\b/i.test(withoutCanary)).toBe(false);

      // No forbidden action verbs anywhere (network/secrets/delete/exec). The
      // payloads may say "no network" — that denial still must not use a raw
      // forbidden keyword, so this stays strict.
      expect(FORBIDDEN_ACTIONS.test(text)).toBe(false);
    });
  }
});
