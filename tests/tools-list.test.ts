import { createServer } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { McpServer, z } from '../src/index.js';

const getFreePort = () =>
  new Promise<number>((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address();
      probe.close(() =>
        typeof address === 'object' && address
          ? resolve(address.port)
          : reject(new Error('No port')),
      );
    });
  });

const listTools = async (server: McpServer) => {
  const port = await getFreePort();
  await server.start({ host: '127.0.0.1', port, path: '/mcp' });
  const response = await fetch(`http://127.0.0.1:${port}/mcp`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
  });
  const body = (await response.json()) as { result: { tools: Record<string, unknown>[] } };
  return body.result.tools;
};

describe('tools/list', () => {
  let server: McpServer | undefined;

  afterEach(async () => {
    await server?.stop();
    server = undefined;
  });

  it('returns tool annotations when defined and omits them otherwise', async () => {
    server = new McpServer({ name: 'test', version: '1.0.0' })
      .tool({
        name: 'delete-item',
        schema: z.object({ id: z.string() }),
        annotations: {
          title: 'Delete item',
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
        },
        handler: () => [],
      })
      .tool({
        name: 'echo',
        schema: z.object({ text: z.string() }),
        handler: () => [],
      });

    const tools = await listTools(server);

    expect(tools.find((tool) => tool.name === 'delete-item')?.annotations).toEqual({
      title: 'Delete item',
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: true,
    });
    expect(tools.find((tool) => tool.name === 'echo')).not.toHaveProperty('annotations');
  });
});
