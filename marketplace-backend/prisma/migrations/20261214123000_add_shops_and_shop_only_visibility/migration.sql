-- CreateEnum
CREATE TYPE "ListingVisibility" AS ENUM ('MARKETPLACE', 'SHOP_ONLY');

-- CreateEnum
CREATE TYPE "ShopApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "shops" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "address" TEXT,
    "description" TEXT NOT NULL,
    "contact_phone" TEXT NOT NULL,
    "logo_url" TEXT,
    "cover_url" TEXT,
    "approval_status" "ShopApprovalStatus" NOT NULL DEFAULT 'PENDING',
    "is_verified" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shops_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "listings"
ADD COLUMN "visibility" "ListingVisibility" NOT NULL DEFAULT 'MARKETPLACE',
ADD COLUMN "shop_id" UUID,
ADD COLUMN "brand" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "shops_owner_id_key" ON "shops"("owner_id");
CREATE INDEX "shops_approval_status_category_idx" ON "shops"("approval_status", "category");
CREATE INDEX "listings_visibility_status_created_at_idx" ON "listings"("visibility", "status", "created_at");
CREATE INDEX "listings_shop_id_visibility_status_idx" ON "listings"("shop_id", "visibility", "status");

-- AddForeignKey
ALTER TABLE "shops" ADD CONSTRAINT "shops_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "listings" ADD CONSTRAINT "listings_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE SET NULL ON UPDATE CASCADE;
