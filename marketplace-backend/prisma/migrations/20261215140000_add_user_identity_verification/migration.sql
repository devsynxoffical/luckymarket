-- Add identity verification status fields to users
ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "verification_status" "ShopVerificationStatus" NOT NULL DEFAULT 'NOT_SUBMITTED',
  ADD COLUMN IF NOT EXISTS "verification_rejection_reason" TEXT;

-- Create private user_verifications table (stores private storage keys, never public URLs)
CREATE TABLE IF NOT EXISTS "user_verifications" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "cnic_front_key" TEXT NOT NULL,
  "cnic_back_key" TEXT NOT NULL,
  "selfie_key" TEXT NOT NULL,
  "status" "ShopVerificationStatus" NOT NULL DEFAULT 'PENDING',
  "rejection_reason" TEXT,
  "reviewed_by_id" UUID,
  "reviewed_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "user_verifications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "user_verifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "user_verifications_user_id_status_idx"
  ON "user_verifications"("user_id", "status");
