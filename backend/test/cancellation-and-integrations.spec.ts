/* eslint @typescript-eslint/require-await: off -- Promise-returning test doubles use resolved promises. */
import { jest } from '@jest/globals';

import type { CustomerIdentity } from '../src/modules/auth';
import type { OrderQuery } from '../src/modules/orders';
import type { CancellationContext } from '../src/modules/cancellation/application/cancellation-workflow';
import type { CancellationStore } from '../src/modules/cancellation/application/ports/cancellation-store.port';
import type { CancellationGateway } from '../src/modules/cancellation/application/ports/cancellation-gateway.port';
import { CancellationService } from '../src/modules/cancellation/application/cancellation.service';
import { cancellationReply } from '../src/modules/agent/application/cancellation-reply';
import { HttpCancellationGateway } from '../src/modules/cancellation/infrastructure/http-cancellation.gateway';
import { HttpOrderReader } from '../src/modules/orders/infrastructure/http-order-reader';

const customer: CustomerIdentity = { customerId: 'customer-1' };
const context: CancellationContext = {
  customer,
  sessionId: 'session-1',
  correlationId: 'correlation-1',
};
const order = {
  id: 'order-1',
  status: 'processing',
  estimatedDelivery: null,
  total: 25,
  canCancel: true,
};
const claimed = {
  kind: 'claimed' as const,
  requestId: 'request-1',
  orderId: 'order-1',
  idempotencyKey: 'key-1',
};

function service(
  orderQuery: OrderQuery,
  store: CancellationStore,
  gateway: CancellationGateway,
) {
  return new CancellationService(orderQuery, store, gateway);
}

describe('CancellationService', () => {
  it('prepares only existing eligible orders and handles unavailable dependencies', async () => {
    const prepare = jest.fn(async () => ({
      kind: 'confirmation_required' as const,
      confirmation: {
        requestId: 'request-1',
        orderId: 'order-1',
        expiresAt: '2026-12-01T10:00:00Z',
      },
    }));
    const store: CancellationStore = {
      prepare,
      decide: async () => ({ kind: 'not_found' }),
      finish: async () => {},
    };
    const gateway: CancellationGateway = { request: async () => {} };

    await expect(
      service({ execute: async () => null }, store, gateway).prepare(
        context,
        'missing',
      ),
    ).resolves.toEqual({ kind: 'not_found' });
    await expect(
      service(
        { execute: async () => ({ ...order, canCancel: false }) },
        store,
        gateway,
      ).prepare(context, 'order-1'),
    ).resolves.toEqual({ kind: 'not_eligible' });
    await expect(
      service({ execute: async () => order }, store, gateway).prepare(
        context,
        'order-1',
      ),
    ).resolves.toMatchObject({ kind: 'confirmation_required' });
    expect(prepare).toHaveBeenCalledWith(context, 'order-1');
    await expect(
      service(
        { execute: async () => Promise.reject(new Error('offline')) },
        store,
        gateway,
      ).prepare(context, 'order-1'),
    ).resolves.toEqual({ kind: 'unavailable' });
  });

  it('returns store decisions without dispatching non-claimed outcomes', async () => {
    const gatewayRequest = jest.fn(async () => {});
    const store: CancellationStore = {
      prepare: async () => ({ kind: 'not_found' }),
      decide: async () => ({ kind: 'expired' }),
      finish: async () => {},
    };
    await expect(
      service({ execute: async () => order }, store, {
        request: gatewayRequest,
      }).decide(context, 'request-1', 'confirm'),
    ).resolves.toEqual({ kind: 'expired' });
    expect(gatewayRequest).not.toHaveBeenCalled();
  });

  it('revalidates eligibility after confirmation and marks stale requests failed', async () => {
    const finish = jest.fn(async () => {});
    const store: CancellationStore = {
      prepare: async () => ({ kind: 'not_found' }),
      decide: async () => claimed,
      finish,
    };
    const gateway: CancellationGateway = { request: async () => {} };
    await expect(
      service({ execute: async () => null }, store, gateway).decide(
        context,
        'request-1',
        'confirm',
      ),
    ).resolves.toEqual({ kind: 'not_found' });
    await expect(
      service(
        { execute: async () => ({ ...order, canCancel: false }) },
        store,
        gateway,
      ).decide(context, 'request-1', 'confirm'),
    ).resolves.toEqual({ kind: 'not_eligible' });
    expect(finish).toHaveBeenCalledTimes(2);
    expect(finish).toHaveBeenCalledWith(context, 'request-1', 'failed');
  });

  it('distinguishes upstream failure from successful cancellation dispatch', async () => {
    const finish = jest.fn(async () => {});
    const store: CancellationStore = {
      prepare: async () => ({ kind: 'not_found' }),
      decide: async () => claimed,
      finish,
    };
    await expect(
      service(
        { execute: async () => Promise.reject(new Error('order API down')) },
        store,
        { request: async () => {} },
      ).decide(context, 'request-1', 'confirm'),
    ).resolves.toEqual({ kind: 'unavailable' });
    await expect(
      service({ execute: async () => order }, store, {
        request: async () => Promise.reject(new Error('gateway down')),
      }).decide(context, 'request-1', 'confirm'),
    ).resolves.toEqual({ kind: 'processing' });
    await expect(
      service({ execute: async () => order }, store, {
        request: async () => {},
      }).decide(context, 'request-1', 'confirm'),
    ).resolves.toEqual({ kind: 'requested' });
    expect(finish).toHaveBeenLastCalledWith(context, 'request-1', 'requested');
    await expect(
      service(
        { execute: async () => order },
        {
          ...store,
          decide: async () => Promise.reject(new Error('database down')),
        },
        { request: async () => {} },
      ).decide(context, 'request-1', 'confirm'),
    ).resolves.toEqual({ kind: 'unavailable' });
  });
});

describe('cancellation replies', () => {
  it.each([
    ['requested', 'cancellation_requested'],
    ['rejected', 'cancellation_rejected'],
    ['expired', 'cancellation_expired'],
    ['processing', 'cancellation_processing'],
    ['not_eligible', 'cancellation_not_eligible'],
    ['not_found', 'not_found'],
    ['conflict', 'cancellation_conflict'],
    ['failed', 'cancellation_failed'],
    ['unavailable', 'unavailable'],
  ] as const)('maps %s into a deterministic response', (kind, status) => {
    expect(cancellationReply({ kind })).toMatchObject({ status, sources: [] });
  });

  it('includes the pending request for confirmation without claiming it was sent', () => {
    const reply = cancellationReply({
      kind: 'confirmation_required',
      confirmation: {
        requestId: 'request-1',
        orderId: 'order-1',
        expiresAt: '2026-12-01T10:00:00Z',
      },
    });
    expect(reply.status).toBe('confirmation_required');
    expect(reply.confirmation?.requestId).toBe('request-1');
    expect(reply.answer).toContain('ainda não foi enviada');
  });
});

describe('HTTP cancellation gateway', () => {
  afterEach(() => jest.restoreAllMocks());

  it('sends an encoded, customer-scoped idempotent request and accepts 202', async () => {
    const fetch = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(null, { status: 202 }));
    const gateway = new HttpCancellationGateway(
      'https://orders.example/api/',
      'service-secret',
    );
    await expect(
      gateway.request(customer, 'order/1', 'idempotency-1'),
    ).resolves.toBeUndefined();
    const request = fetch.mock.calls[0];
    expect(request).toBeDefined();
    if (!request) throw new Error('Expected cancellation request');
    const [url, options] = request;
    expect(url).toBeInstanceOf(URL);
    if (!(url instanceof URL)) throw new Error('Expected URL request target');
    expect(url.pathname).toContain('/orders/order%2F1/cancellation-request');
    expect(options?.method).toBe('POST');
    expect(options?.redirect).toBe('error');
    const headers = new Headers(options?.headers);
    expect(headers.get('X-Customer-Id')).toBe(customer.customerId);
    expect(headers.get('Idempotency-Key')).toBe('idempotency-1');
  });

  it('rejects non-202 responses and transport failures', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(null, { status: 503 }));
    const gateway = new HttpCancellationGateway(
      'https://orders.example',
      'token',
    );
    await expect(gateway.request(customer, 'order-1', 'key')).rejects.toThrow(
      'Cancellation provider unavailable',
    );
    jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('timeout'));
    await expect(gateway.request(customer, 'order-1', 'key')).rejects.toThrow(
      'timeout',
    );
  });
});

describe('HTTP order reader', () => {
  afterEach(() => jest.restoreAllMocks());

  it('returns validated order data and scopes the request to the customer', async () => {
    const fetch = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          id: 'order-1',
          customerId: 'customer-1',
          status: 'processing',
          estimatedDelivery: null,
          total: 25,
          canCancel: true,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );
    await expect(
      new HttpOrderReader(
        'https://orders.example',
        'token',
      ).findByIdForCustomer('order/1', customer.customerId),
    ).resolves.toMatchObject({
      id: 'order-1',
      canCancel: true,
    });
    const request = fetch.mock.calls[0];
    expect(request).toBeDefined();
    if (!request) throw new Error('Expected order request');
    const [url, options] = request;
    expect(url).toBeInstanceOf(URL);
    if (!(url instanceof URL)) throw new Error('Expected URL request target');
    expect(url.pathname).toContain('order%2F1');
    expect(new Headers(options?.headers).get('X-Customer-Id')).toBe(
      customer.customerId,
    );
  });

  it('returns null for 404 and rejects provider, content-type, schema, and JSON errors', async () => {
    const reader = new HttpOrderReader('https://orders.example', 'token');
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(null, { status: 404 }));
    await expect(
      reader.findByIdForCustomer('missing', customer.customerId),
    ).resolves.toBeNull();
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(null, { status: 503 }));
    await expect(
      reader.findByIdForCustomer('order-1', customer.customerId),
    ).rejects.toThrow();
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('{}', {
        status: 200,
        headers: { 'content-type': 'text/plain' },
      }),
    );
    await expect(
      reader.findByIdForCustomer('order-1', customer.customerId),
    ).rejects.toThrow();
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('{}', {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
    await expect(
      reader.findByIdForCustomer('order-1', customer.customerId),
    ).rejects.toThrow();
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('{', {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
    await expect(
      reader.findByIdForCustomer('order-1', customer.customerId),
    ).rejects.toThrow();
  });

  it('rejects oversized response bodies and network timeouts', async () => {
    const reader = new HttpOrderReader('https://orders.example', 'token');
    const oversized = JSON.stringify({ value: 'x'.repeat(17_000) });
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(oversized, {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
    await expect(
      reader.findByIdForCustomer('order-1', customer.customerId),
    ).rejects.toThrow();
    jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('aborted'));
    await expect(
      reader.findByIdForCustomer('order-1', customer.customerId),
    ).rejects.toThrow();
  });
});
