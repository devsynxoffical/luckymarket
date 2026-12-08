import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApp } from '../src/app';

test('GET /api/v1/health returns 200 and service metadata', async () => {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));

  try {
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const res = await fetch(`http://127.0.0.1:${address.port}/api/v1/health`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      success: boolean;
      data: { service: string; firebaseProjectId: string };
    };
    assert.equal(body.success, true);
    assert.equal(body.data.service, 'lakki-market-backend');
    assert.equal(body.data.firebaseProjectId, 'lakki-market');
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});

test('GET /api/v1/unknown returns 404 JSON error', async () => {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));

  try {
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const res = await fetch(`http://127.0.0.1:${address.port}/api/v1/unknown`);
    assert.equal(res.status, 404);
    const body = (await res.json()) as { success: boolean };
    assert.equal(body.success, false);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});
