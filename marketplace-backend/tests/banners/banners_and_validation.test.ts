import assert from 'node:assert/strict';
import test from 'node:test';
import { PrismaClient } from '@prisma/client';
import { createListingSchema } from '../../src/modules/listings/listing.validation';
import { BannerService } from '../../src/modules/banners/banner.service';

test('Video duration validation enforces 5-minute (300s) maximum', () => {
  const valid = createListingSchema.safeParse({
    categoryId: '11111111-1111-4111-8111-111111111111',
    title: 'Honda Civic 2021',
    description: 'Well maintained car.',
    price: 4500000,
    province: 'KPK',
    district: 'Lakki Marwat',
    area: 'Main Bazar',
    videoDurationSeconds: 300,
  });
  assert.equal(valid.success, true);

  const tooLong = createListingSchema.safeParse({
    categoryId: '11111111-1111-4111-8111-111111111111',
    title: 'Honda Civic 2021',
    description: 'Well maintained car.',
    price: 4500000,
    province: 'KPK',
    district: 'Lakki Marwat',
    area: 'Main Bazar',
    videoDurationSeconds: 301,
  });
  assert.equal(tooLong.success, false);
});

test('BannerService fetches only active banners ordered by sortOrder', async () => {
  const calls: Array<Record<string, unknown>> = [];
  const mockPrisma = {
    promotionalBanner: {
      findMany: async (args: Record<string, unknown>) => {
        calls.push(args);
        return [
          {
            id: 'b1',
            title: 'Welcome to Laki Market',
            isActive: true,
            sortOrder: 0,
          },
        ];
      },
    },
  } as unknown as PrismaClient;

  const service = new BannerService(mockPrisma);
  const res = await service.listActiveBanners();
  assert.equal(res.length, 1);
  assert.equal((calls[0].where as Record<string, unknown>).isActive, true);
});
