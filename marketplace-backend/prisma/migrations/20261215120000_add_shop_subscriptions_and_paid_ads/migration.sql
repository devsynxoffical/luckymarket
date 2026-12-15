-- Add PENDING_PAYMENT to ListingStatus
ALTER TYPE "ListingStatus" ADD VALUE IF NOT EXISTS 'PENDING_PAYMENT';

-- Add Shop Subscription & Paid Ads NotificationTypes
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'SHOP_APPROVED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'SHOP_REJECTED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'SHOP_SUBSCRIPTION_REMINDER';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'SHOP_SUBSCRIPTION_EXPIRED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'SHOP_SUBSCRIPTION_RENEWED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'PAYMENT_REQUIRED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'PAYMENT_SUBMITTED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'PAYMENT_APPROVED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'PAYMENT_REJECTED';

-- Create ShopSubscriptionStatus and PaymentPurpose enums
DO $$ BEGIN
  CREATE TYPE "ShopSubscriptionStatus" AS ENUM ('PENDING', 'ACTIVE', 'EXPIRED', 'SUSPENDED', 'REJECTED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "PaymentPurpose" AS ENUM ('PACKAGE', 'SHOP_APPLICATION', 'SHOP_RENEWAL', 'PAID_AD');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Track user's approved free ads quota permanently against user ID
ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "free_ads_used" INTEGER NOT NULL DEFAULT 0;

-- Add subscription & temporary suspension fields to shops
ALTER TABLE "shops"
  ADD COLUMN IF NOT EXISTS "subscription_status" "ShopSubscriptionStatus" NOT NULL DEFAULT 'PENDING',
  ADD COLUMN IF NOT EXISTS "subscription_started_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "subscription_expires_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "is_temporarily_deactivated" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "deactivated_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "reminder_7day_sent_for" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "reminder_1day_sent_for" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "expired_notice_sent_for" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "rejection_reason" TEXT;

CREATE INDEX IF NOT EXISTS "shops_subscription_status_subscription_expires_at_idx"
  ON "shops"("subscription_status", "subscription_expires_at");

-- Create shop_subscriptions table
CREATE TABLE IF NOT EXISTS "shop_subscriptions" (
  "id" UUID NOT NULL,
  "shop_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "amount" DECIMAL(10, 2) NOT NULL DEFAULT 300,
  "currency" TEXT NOT NULL DEFAULT 'PKR',
  "duration_days" INTEGER NOT NULL DEFAULT 30,
  "status" "ShopSubscriptionStatus" NOT NULL DEFAULT 'PENDING',
  "is_renewal" BOOLEAN NOT NULL DEFAULT false,
  "starts_at" TIMESTAMP(3),
  "expires_at" TIMESTAMP(3),
  "approved_by_id" UUID,
  "approved_at" TIMESTAMP(3),
  "rejected_reason" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "shop_subscriptions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "shop_subscriptions_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "shop_subscriptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "shop_subscriptions_shop_id_status_idx"
  ON "shop_subscriptions"("shop_id", "status");
CREATE INDEX IF NOT EXISTS "shop_subscriptions_user_id_status_idx"
  ON "shop_subscriptions"("user_id", "status");
CREATE INDEX IF NOT EXISTS "shop_subscriptions_expires_at_status_idx"
  ON "shop_subscriptions"("expires_at", "status");

-- Extend payments table for shop applications, renewals, and paid ads + duplicate protection
ALTER TABLE "payments"
  ADD COLUMN IF NOT EXISTS "shop_id" UUID,
  ADD COLUMN IF NOT EXISTS "shop_subscription_id" UUID,
  ADD COLUMN IF NOT EXISTS "purpose" "PaymentPurpose" NOT NULL DEFAULT 'PACKAGE',
  ADD COLUMN IF NOT EXISTS "receipt_hash" TEXT,
  ADD COLUMN IF NOT EXISTS "rejection_reason" TEXT;

DO $$ BEGIN
  ALTER TABLE "payments" ADD CONSTRAINT "payments_shop_id_fkey"
    FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "payments" ADD CONSTRAINT "payments_shop_subscription_id_fkey"
    FOREIGN KEY ("shop_subscription_id") REFERENCES "shop_subscriptions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "payments_reference_code_key" ON "payments"("reference_code");
CREATE UNIQUE INDEX IF NOT EXISTS "payments_receipt_hash_key" ON "payments"("receipt_hash");
CREATE INDEX IF NOT EXISTS "payments_purpose_status_idx" ON "payments"("purpose", "status");
CREATE INDEX IF NOT EXISTS "payments_shop_id_status_idx" ON "payments"("shop_id", "status");
