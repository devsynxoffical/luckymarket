import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../src/app';

test('WhatsApp Open Graph share page renders og:title, og:description, og:image & fallback', async () => {
  const mockListings: Record<string, any> = {
    'post-with-image': {
      id: 'post-with-image',
      title: 'Honda Civic 2022',
      price: 5500000,
      description: 'First owner, bumper to bumper genuine condition.',
      area: 'Satellite Town',
      district: 'Sargodha',
      images: [{ url: 'https://cdn.lakkimarket.pk/posts/civic.jpg' }],
    },
    'post-without-image': {
      id: 'post-without-image',
      title: 'Used Office Desk',
      price: 12000,
      description: 'Solid wood study and office table.',
      area: 'Lakki City',
      district: 'Lakki Marwat',
      images: [],
    },
  };

  const mockPrisma = {
    listing: {
      findFirst: async ({ where }: any) => mockListings[where.id] ?? null,
    },
  } as unknown as PrismaClient;

  const app = createApp({ prisma: mockPrisma });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    const withImgRes = await fetch(`${baseUrl}/listing/post-with-image`, {
      headers: { 'x-forwarded-host': 'lakkimarket.pk' },
    });
    const withImgText = await withImgRes.text();
    assert.equal(withImgRes.status, 200);
    assert.match(withImgText, /property="og:type" content="product"/);
    assert.match(
      withImgText,
      /property="og:title" content="Honda Civic 2022 — PKR 5,500,000"/,
    );
    assert.match(
      withImgText,
      /property="og:image" content="https:\/\/cdn\.lakkimarket\.pk\/posts\/civic\.jpg"/,
    );
    assert.match(
      withImgText,
      /property="og:url" content="https:\/\/lakkimarket\.pk\/listing\/post-with-image"/,
    );
    assert.match(withImgText, /property="og:image:width" content="1200"/);

    const noImgRes = await fetch(`${baseUrl}/share/post/post-without-image`, {
      headers: { 'x-forwarded-host': 'lakkimarket.pk' },
    });
    const noImgText = await noImgRes.text();
    assert.equal(noImgRes.status, 200);
    assert.match(
      noImgText,
      /property="og:image" content="https:\/\/lakkimarket\.pk\/assets\/promo-default\.png"/,
    );
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});
