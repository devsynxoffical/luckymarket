import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ListingCondition,
  ListingStatus,
  NotificationType,
  PaymentStatus,
  Prisma,
  ReportReason,
  ReportStatus,
  RoleName,
  UserStatus,
} from '@prisma/client';

test('Generated Prisma client exposes all required models and enums', () => {
  const modelNames = Object.values(Prisma.ModelName);
  const expected = [
    'User',
    'Role',
    'UserRole',
    'UserSetting',
    'Location',
    'Address',
    'Category',
    'Listing',
    'ListingImage',
    'Favorite',
    'ListingAttribute',
    'Conversation',
    'Message',
    'Notification',
    'DeviceToken',
    'AdminLog',
    'ListingReport',
    'UserReport',
    'ModerationHistory',
    'UserBlock',
    'Review',
    'Package',
    'Payment',
    'AppSetting',
  ];
  for (const name of expected) {
    assert.ok(modelNames.includes(name as Prisma.ModelName), `Missing model ${name}`);
  }

  assert.equal(ListingStatus.PENDING, 'PENDING');
  assert.equal(ListingStatus.APPROVED, 'APPROVED');
  assert.equal(ListingStatus.REJECTED, 'REJECTED');
  assert.equal(ListingStatus.SOLD, 'SOLD');
  assert.equal(ListingStatus.PAUSED, 'PAUSED');
  assert.equal(ListingStatus.EXPIRED, 'EXPIRED');

  assert.equal(RoleName.SUPER_ADMIN, 'SUPER_ADMIN');
  assert.equal(UserStatus.ACTIVE, 'ACTIVE');
  assert.equal(ListingCondition.USED, 'USED');
  assert.equal(NotificationType.MESSAGE, 'MESSAGE');
  assert.equal(ReportReason.FRAUD, 'FRAUD');
  assert.equal(ReportStatus.OPEN, 'OPEN');
  assert.equal(PaymentStatus.VERIFIED, 'VERIFIED');
});
