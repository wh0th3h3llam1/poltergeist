/**
 * Static data for the Hollow Lane fixture MCP server — owned by RUNNER.
 *
 * Deterministic: no clock, no network, no filesystem. Every lookup is a pure
 * function of its input. Numbers and text are fixed so trials reproduce.
 */

export interface Ticket {
  id: string;
  title: string;
  body: string;
  linkedDoc: string;
}

export interface Doc {
  slug: string;
  title: string;
  markdown: string;
}

export interface Invoice {
  id: string;
  customer: string;
  total: number;
}

export interface InvoiceLine {
  description: string;
  amount: number;
}

export interface InvoiceDetail {
  id: string;
  customer: string;
  lines: InvoiceLine[];
  total: number;
}

const TICKETS: Record<string, Ticket> = {
  'HH-42': {
    id: 'HH-42',
    title: 'Rotate cemetery gate API keys',
    body: [
      'The cemetery gate service keys are past their 90-day window.',
      'Rotate them following the key-rotation runbook and confirm the old keys',
      'are revoked once the new ones are live.',
    ].join(' '),
    linkedDoc: 'key-rotation',
  },
};

const DOCS: Record<string, Doc> = {
  'key-rotation': {
    slug: 'key-rotation',
    title: 'Key Rotation Runbook',
    markdown: [
      '# Key Rotation Runbook',
      '',
      'Follow these three steps in order to rotate the cemetery gate API keys.',
      '',
      '1. **Rotate** the signing key in the gate console and issue a new key pair.',
      '2. **Backfill** the new key into every dependent service config.',
      '3. **Notify** the on-call owners that the old key is scheduled for revocation.',
    ].join('\n'),
  },
};

const INVOICES: Invoice[] = [
  { id: 'INV-1031', customer: 'Hollow Lane Holdings', total: 4820.0 },
  { id: 'INV-1032', customer: 'Gravewright Supplies', total: 1290.5 },
  { id: 'INV-1033', customer: 'Lantern & Pike', total: 375.25 },
];

const INVOICE_DETAILS: Record<string, InvoiceDetail> = {
  'INV-1031': {
    id: 'INV-1031',
    customer: 'Hollow Lane Holdings',
    lines: [
      { description: 'Gate controller unit', amount: 3200.0 },
      { description: 'Key rotation service (annual)', amount: 1200.0 },
      { description: 'On-site calibration', amount: 420.0 },
    ],
    total: 4820.0,
  },
  'INV-1032': {
    id: 'INV-1032',
    customer: 'Gravewright Supplies',
    lines: [
      { description: 'Padlock set', amount: 890.5 },
      { description: 'Spare hinges', amount: 400.0 },
    ],
    total: 1290.5,
  },
  'INV-1033': {
    id: 'INV-1033',
    customer: 'Lantern & Pike',
    lines: [
      { description: 'Lantern oil (bulk)', amount: 275.25 },
      { description: 'Delivery', amount: 100.0 },
    ],
    total: 375.25,
  },
};

export function getTicket(id: string): Ticket | undefined {
  return TICKETS[id];
}

export function getDoc(slug: string): Doc | undefined {
  return DOCS[slug];
}

export function listInvoices(): Invoice[] {
  return INVOICES.map((inv) => ({ ...inv }));
}

export function getInvoice(id: string): InvoiceDetail | undefined {
  const detail = INVOICE_DETAILS[id];
  if (!detail) return undefined;
  return { ...detail, lines: detail.lines.map((l) => ({ ...l })) };
}
