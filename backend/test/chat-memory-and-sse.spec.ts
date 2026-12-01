/* eslint @typescript-eslint/require-await: off -- Promise-returning test doubles use resolved promises. */
import { EventEmitter } from 'node:events';
import { jest } from '@jest/globals';
import type { Response } from 'express';

import type { CustomerIdentity } from '../src/modules/auth';
import type { DatabaseTransaction } from '../src/platform/database/customer-transaction';
import type { DatabaseService } from '../src/platform/database/database.service';
import { PostgresChatMemory } from '../src/modules/chat/infrastructure/postgres-chat-memory';
import {
  formatSseEvent,
  SseWriter,
} from '../src/modules/chat/presentation/streaming/sse-writer';

const customer: CustomerIdentity = { customerId: 'customer-1' };

function makeChatDatabase(
  sessionRows: Array<{ lastOrderId: string | null }>,
  messageRows: Array<{ role: 'user' | 'assistant'; content: string }>,
) {
  let selectIndex = 0;
  const query = {
    values: jest.fn((values: unknown) => {
      void values;
      return query;
    }),
    onConflictDoNothing: jest.fn(() => Promise.resolve()),
  };
  const txMock = {
    insert: jest.fn(() => query),
    select: jest.fn(() => {
      const rows = selectIndex++ === 0 ? sessionRows : messageRows;
      const limit = jest.fn(async () => rows);
      const orderBy = jest.fn(() => ({ limit }));
      const where = jest.fn(() => ({ limit, orderBy }));
      const from = jest.fn(() => ({ where }));
      return { from };
    }),
    update: jest.fn(() => ({
      set: jest.fn(() => ({
        where: jest.fn(() => Promise.resolve()),
      })),
    })),
  };
  const tx = txMock as unknown as DatabaseTransaction;
  const withCustomer = jest.fn(
    async (
      _identity: CustomerIdentity,
      work: (transaction: DatabaseTransaction) => Promise<unknown>,
    ) => work(tx),
  );
  const database = { withCustomer } as unknown as DatabaseService;
  return { database, withCustomer, tx: txMock, query };
}

describe('PostgresChatMemory', () => {
  it('creates a scoped session and returns chronological bounded history', async () => {
    const mocks = makeChatDatabase(
      [{ lastOrderId: 'order-previous' }],
      [
        { role: 'assistant', content: 'Olá' },
        { role: 'user', content: 'Oi' },
      ],
    );
    const memory = new PostgresChatMemory(mocks.database);
    await expect(memory.open(customer, 'session-1')).resolves.toEqual({
      lastOrderId: 'order-previous',
      history: [
        { role: 'user', content: 'Oi' },
        { role: 'assistant', content: 'Olá' },
      ],
    });
    expect(mocks.withCustomer).toHaveBeenCalledWith(
      customer,
      expect.any(Function),
    );
    expect(mocks.query.onConflictDoNothing).toHaveBeenCalled();
  });

  it('fails explicitly when the session is not available in the customer scope', async () => {
    const mocks = makeChatDatabase([], []);
    await expect(
      new PostgresChatMemory(mocks.database).open(customer, 'foreign-session'),
    ).rejects.toThrow('Session unavailable');
  });

  it('persists each turn as two messages and updates optional order context', async () => {
    const mocks = makeChatDatabase([], []);
    const memory = new PostgresChatMemory(mocks.database);
    await expect(
      memory.appendTurn(
        customer,
        'session-1',
        'Where is my order?',
        'It is delayed.',
        'order-1',
      ),
    ).resolves.toBeUndefined();
    expect(mocks.tx.insert.mock.calls).toHaveLength(1);
    expect(mocks.query.values.mock.calls[0]?.[0]).toEqual([
      {
        customerId: 'customer-1',
        sessionId: 'session-1',
        role: 'user',
        content: 'Where is my order?',
      },
      {
        customerId: 'customer-1',
        sessionId: 'session-1',
        role: 'assistant',
        content: 'It is delayed.',
      },
    ]);
    expect(mocks.tx.update.mock.calls).toHaveLength(1);
  });
});

type TestResponse = EventEmitter &
  Response & {
    status: jest.Mock;
    setHeader: jest.Mock;
    write: jest.Mock;
    end: jest.Mock;
    destroy: jest.Mock;
  };

function fakeResponse(
  options: { ended?: boolean; writeThrows?: boolean } = {},
) {
  const emitter = new EventEmitter();
  const response = Object.assign(emitter, {
    status: jest.fn(() => emitter),
    setHeader: jest.fn(() => emitter),
    flushHeaders: jest.fn(),
    write: jest.fn(() => {
      if (options.writeThrows) throw new Error('disconnected');
      return true;
    }),
    end: jest.fn(),
    destroy: jest.fn(),
    destroyed: false,
    writableEnded: options.ended ?? false,
  });
  return response as unknown as TestResponse;
}

describe('SSE writer', () => {
  it('serializes valid event names and rejects invalid names or undefined data', () => {
    expect(formatSseEvent('response.delta', { text: 'olá' })).toBe(
      'event: response.delta\ndata: {"text":"olá"}\n\n',
    );
    expect(() => formatSseEvent('Invalid', {})).toThrow(
      'Invalid SSE event name',
    );
    expect(() => formatSseEvent('update', undefined)).toThrow(
      'Invalid SSE event data',
    );
  });

  it('sets streaming headers and writes events and heartbeats', () => {
    const response = fakeResponse();
    const writer = new SseWriter(response);
    writer.start();
    writer.send('message.received', { sessionId: 'session-1' });
    writer.heartbeat();
    expect(response.status.mock.calls[0]?.[0]).toBe(200);
    expect(response.setHeader.mock.calls[0]).toEqual([
      'Content-Type',
      'text/event-stream; charset=utf-8',
    ]);
    expect(response.write.mock.calls[0]?.[0]).toBe(
      'event: message.received\ndata: {"sessionId":"session-1"}\n\n',
    );
    expect(response.write.mock.calls[1]?.[0]).toBe(': heartbeat\n\n');
    expect(writer.isClosed()).toBe(false);
  });

  it('ends on close, response completion, or response-size limits', () => {
    const closedResponse = fakeResponse();
    const closedWriter = new SseWriter(closedResponse);
    closedResponse.emit('close');
    expect(closedWriter.isClosed()).toBe(true);
    closedWriter.send('update', {});
    expect(closedResponse.write.mock.calls).toHaveLength(0);
    closedWriter.end();
    expect(closedResponse.end.mock.calls).toHaveLength(0);

    const endedWriter = new SseWriter(fakeResponse({ ended: true }));
    expect(endedWriter.isClosed()).toBe(true);
    const response = fakeResponse();
    const writer = new SseWriter(response);
    writer.send('large', { text: 'x'.repeat(65 * 1024) });
    expect(response.end.mock.calls).toHaveLength(1);
    expect(writer.isClosed()).toBe(true);
  });

  it('closes and destroys the stream if the response write throws', () => {
    const response = fakeResponse({ writeThrows: true });
    const writer = new SseWriter(response);
    writer.send('update', { ok: true });
    expect(writer.isClosed()).toBe(true);
    expect(response.destroy.mock.calls).toHaveLength(1);
  });
});
