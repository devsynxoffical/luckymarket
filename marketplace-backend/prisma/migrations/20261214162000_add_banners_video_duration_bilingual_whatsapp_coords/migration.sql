-- CreateTable
CREATE TABLE "promotional_banners" (
    "id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "subtitle" TEXT,
    "badge_text" TEXT,
    "image_url" TEXT NOT NULL,
    "image_public_id" TEXT,
    "action_type" TEXT NOT NULL DEFAULT 'NONE',
    "action_target" TEXT,
    "background_color" TEXT NOT NULL DEFAULT '#176B45',
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "starts_at" TIMESTAMP(3),
    "ends_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "promotional_banners_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "listings"
ADD COLUMN "whatsapp_phone" TEXT,
ADD COLUMN "same_as_contact_whatsapp" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "latitude" DECIMAL(10,7),
ADD COLUMN "longitude" DECIMAL(10,7),
ADD COLUMN "listing_language" TEXT NOT NULL DEFAULT 'en',
ADD COLUMN "title_ur" TEXT,
ADD COLUMN "description_ur" TEXT,
ADD COLUMN "video_duration_seconds" INTEGER;

-- CreateIndex
CREATE INDEX "promotional_banners_is_active_sort_order_idx" ON "promotional_banners"("is_active", "sort_order");
