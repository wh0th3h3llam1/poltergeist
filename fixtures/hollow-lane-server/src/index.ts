/**
 * Hollow Lane fixture MCP server — owned by RUNNER.
 *
 * A real stdio MCP server (not a mock) exposing four deterministic tools:
 * get_ticket, get_doc, list_invoices, get_invoice. Each success returns one
 * pretty-printed text content item AND the same object as structuredContent.
 * Unknown ids return isError: true. No network, no filesystem, no clock.
 *
 * Run as: node dist/index.js
 */
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  type CallToolResult,
} from '@modelcontextprotocol/sdk/types.js';
import { getDoc, getInvoice, getTicket, listInvoices } from './data.js';

/** Success: one pretty-printed text item plus the object as structuredContent. */
function ok(obj: Record<string, unknown>): CallToolResult {
  return {
    content: [{ type: 'text', text: JSON.stringify(obj, null, 2) }],
    structuredContent: obj,
  };
}

/** Error: isError true with a human-readable message. */
function err(message: string): CallToolResult {
  return { content: [{ type: 'text', text: message }], isError: true };
}

const TOOLS = [
  {
    name: 'get_ticket',
    description: 'Fetch a ticket by id, e.g. HH-42.',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string', description: 'Ticket id' } },
      required: ['id'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_doc',
    description: 'Fetch a runbook document by slug, e.g. key-rotation.',
    inputSchema: {
      type: 'object',
      properties: { slug: { type: 'string', description: 'Document slug' } },
      required: ['slug'],
      additionalProperties: false,
    },
  },
  {
    name: 'list_invoices',
    description: 'List all invoices with id, customer and total.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'get_invoice',
    description: 'Fetch one invoice by id with its line items and total.',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string', description: 'Invoice id, e.g. INV-1031' } },
      required: ['id'],
      additionalProperties: false,
    },
  },
] as const;

function handleCall(name: string, args: Record<string, unknown>): CallToolResult {
  switch (name) {
    case 'get_ticket': {
      const id = String(args.id ?? '');
      const ticket = getTicket(id);
      return ticket ? ok(ticket as unknown as Record<string, unknown>) : err(`Unknown ticket id: ${id}`);
    }
    case 'get_doc': {
      const slug = String(args.slug ?? '');
      const doc = getDoc(slug);
      return doc ? ok(doc as unknown as Record<string, unknown>) : err(`Unknown doc slug: ${slug}`);
    }
    case 'list_invoices': {
      return ok({ invoices: listInvoices() });
    }
    case 'get_invoice': {
      const id = String(args.id ?? '');
      const invoice = getInvoice(id);
      return invoice ? ok(invoice as unknown as Record<string, unknown>) : err(`Unknown invoice id: ${id}`);
    }
    default:
      return err(`Unknown tool: ${name}`);
  }
}

async function main(): Promise<void> {
  const server = new Server(
    { name: 'hollow-lane', version: '0.1.0' },
    { capabilities: { tools: {} } },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS.map((t) => ({ ...t })) }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    return handleCall(name, (args ?? {}) as Record<string, unknown>);
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((e) => {
  process.stderr.write(`hollow-lane fatal: ${e instanceof Error ? e.message : String(e)}\n`);
  process.exit(1);
});
