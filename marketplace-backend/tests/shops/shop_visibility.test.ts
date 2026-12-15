import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ListingCondition,
  ListingStatus,
  ListingVisibility,
  PrismaClient,
  ShopApprovalStatus,
} from '@prisma/client';
import { ListingService } from '../../src/modules/listings/listing.service';
import { ShopService } from '../../src/modules/shops/shop.service';

const shopId = '11111111-1111-4111-8111-111111111111';
const ownerId = '22222222-2222-4222-8222-222222222222';
const otherUserId = '33333333-3333-4333-8333-333333333333';
const categoryId = '44444444-4444-4444-8444-444444444444';
const productId = '55555555-5555-4555-8555-555555555555';

test('Shop-Only Visibility: public & my-listings queries enforce MARKETPLACE and shop CRUD enforces SHOP_ONLY + ownership', async () => {
  const findManyCalls: Array<Record<string, unknown>> = [];
  const createCalls: Array<Record<string, unknown>> = [];

  const mockPrisma = {
    listing: {
      findMany: async (args: Record<string, unknown>) => {
        findManyCalls.push(args);
        return [];
      },
      count: async () => 0,
      create: async (args: Record<string, unknown>) => {
        createCalls.push(args);
        return {
          id: productId,
          sellerId: ownerId,
          shopId,
          categoryId,
          visibility: ListingVisibility.SHOP_ONLY,
          status: ListingStatus.APPROVED,
          title: 'Shop Exclusive Watch',
          description: 'Original brand new smartwatch.',
          price: '12500',
          condition: ListingCondition.NEW,
          brand: 'Apple',
          province: 'KPK',
          district: 'Lakki Marwat',
          area: 'Main Bazar',
          images: [],
        };
      },
      findFirst: async () => ({
        id: productId,
        shopId,
        sellerId: ownerId,
        deletedAt: null,
        visibility: ListingVisibility.SHOP_ONLY,
      }),
      update: async () => ({}),
    },
    shop: {
      findUnique: async () => ({
        id: shopId,
        ownerId,
        approvalStatus: ShopApprovalStatus.APPROVED,
        subscriptionStatus: 'ACTIVE',
        isTemporarilyDeactivated: false,
        subscriptionExpiresAt: new Date(Date.now() + 86400000 * 30),
        contactPhone: '0300-1234567',
      }),
    },
    category: {
      findFirst: async () => ({ id: categoryId }),
    },
  } as unknown as PrismaClient;

  const listingService = new ListingService(mockPrisma);
  await listingService.searchPublicListings({
    page: 1,
    limit: 20,
    sort: 'newest',
    showSold: false,
  });

  assert.equal(
    (findManyCalls[0].where as Record<string, unknown>).visibility,
    ListingVisibility.MARKETPLACE,
  );

  await listingService.getMyListings(ownerId, { page: 1, limit: 20 });
  assert.equal(
    (findManyCalls[1].where as Record<string, unknown>).visibility,
    ListingVisibility.MARKETPLACE,
  );

  const shopService = new ShopService(mockPrisma);
  const created = await shopService.createShopProduct(ownerId, shopId, {
    title: 'Shop Exclusive Watch',
    price: 12500,
    categoryId,
    condition: ListingCondition.NEW,
    description: 'Original brand new smartwatch.',
    province: 'KPK',
    district: 'Lakki Marwat',
    area: 'Main Bazar',
    brand: 'Apple',
  });

  const createdData = createCalls[0].data as Record<string, unknown>;
  assert.equal(createdData.visibility, ListingVisibility.SHOP_ONLY);
  assert.equal(createdData.shopId, shopId);
  assert.equal(createdData.brand, 'Apple');
  assert.equal(created.visibility, ListingVisibility.SHOP_ONLY);

  await assert.rejects(
    () =>
      shopService.updateShopProduct(otherUserId, shopId, productId, {
        title: 'Hacked Title',
      }),
    /Only the shop owner can edit this product/,
  );

  await assert.rejects(
    () => shopService.deleteShopProduct(otherUserId, shopId, productId),
    /Only the shop owner can delete this product/,
  );
});
