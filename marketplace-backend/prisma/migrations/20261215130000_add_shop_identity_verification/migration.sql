-- Create ShopVerificationStatus enum
DO $$ BEGIN
  CREATE TYPE "ShopVerificationStatus" AS ENUM ('NOT_SUBMITTED', 'PENDING', 'VERIFIED', 'REJECTED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Add verification status & rejection reason to shops (separate from subscription status)
ALTER TABLE "shops"
  ADD COLUMN IF NOT EXISTS "verification_status" "ShopVerificationStatus" NOT NULL DEFAULT 'NOT_SUBMITTED',
  ADD COLUMN IF NOT EXISTS "verification_rejection_reason" TEXT;

-- Create private shop_verifications table (stores private storage keys, never public URLs)
CREATE TABLE IF NOT EXISTS "shop_verifications" (
  "id" UUID NOT NULL,
  "shop_id" UUID NOT NULL,
  "owner_id" UUID NOT NULL,
  "cnic_front_key" TEXT NOT NULL,
  "cnic_back_key" TEXT NOT NULL,
  "selfie_key" TEXT NOT NULL,
  "status" "ShopVerificationStatus" NOT NULL DEFAULT 'PENDING',
  "rejection_reason" TEXT,
  "reviewed_by_id" UUID,
  "reviewed_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "shop_verifications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "shop_verifications_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "shop_verifications_shop_id_status_idx"
  ON "shop_verifications"("shop_id", "status");
CREATE INDEX IF NOT EXISTS "shop_verifications_owner_id_status_idx"
  ON "shop_verifications"("owner_id", "status");
