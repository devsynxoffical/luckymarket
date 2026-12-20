import { ListingStatus, ListingVisibility, PrismaClient } from '@prisma/client';
import { NextFunction, Request, Response, Router } from 'express';

// 1x1 Laki Market green PNG fallback so /assets/promo-default.png is always a valid HTTPS PNG.
const DEFAULT_PROMO_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveHttpsOrigin(req: Request): string {
  const configured = process.env.PUBLIC_SHARE_BASE_URL?.trim();
  if (configured && configured.startsWith('https://')) {
    return configured.replace(/\/+$/, '');
  }
  const host = (req.get('x-forwarded-host') || req.get('host') || 'lakkimarket.pk')
    .split(',')[0]
    .trim();
  return `https://${host}`;
}

function toHttpsImageUrl(rawUrl: string | undefined | null, fallbackUrl: string): string {
  const trimmed = (rawUrl ?? '').trim();
  if (!trimmed) return fallbackUrl;
  if (trimmed.startsWith('https://')) return trimmed;
  if (trimmed.startsWith('http://')) {
    return `https://${trimmed.slice('http://'.length)}`;
  }
  return fallbackUrl;
}

export function createShareRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.get('/assets/promo-default.png', (_req: Request, res: Response) => {
    const buf = Buffer.from(DEFAULT_PROMO_PNG_BASE64, 'base64');
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.status(200).send(buf);
  });

  const handleSharePage = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const id = String(req.params.id ?? '').trim();
      const origin = resolveHttpsOrigin(req);
      const fallbackImage = `${origin}/assets/promo-default.png`;
      const canonicalUrl = `${origin}/listing/${encodeURIComponent(id)}`;

      const listing = id
        ? await prisma.listing.findFirst({
            where: {
              id,
              deletedAt: null,
              visibility: ListingVisibility.MARKETPLACE,
              status: { in: [ListingStatus.APPROVED, ListingStatus.SOLD] },
            },
            include: {
              images: {
                orderBy: [{ isMain: 'desc' }, { sortOrder: 'asc' }],
                take: 1,
                select: { url: true },
              },
            },
          })
        : null;

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('Cache-Control', 'public, max-age=300');

      if (!listing) {
        const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Lakki Market" />
  <meta property="og:title" content="Lakki Market — Buy &amp; Sell Across Pakistan" />
  <meta property="og:description" content="Discover local deals on mobiles, vehicles, property, electronics, and more on Lakki Market." />
  <meta property="og:image" content="${escapeHtml(fallbackImage)}" />
  <meta property="og:image:secure_url" content="${escapeHtml(fallbackImage)}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <title>Lakki Market</title>
</head>
<body>
  <h1>Lakki Market</h1>
  <p>This listing is no longer available.</p>
</body>
</html>`;
        return res.status(404).send(html);
      }

      const priceText = `PKR ${Number(listing.price).toLocaleString('en-US')}`;
      const ogTitle = `${listing.title} — ${priceText}`;
      const rawDesc = (listing.description ?? '').trim().replace(/\s+/g, ' ');
      const shortExcerpt =
        rawDesc.length > 140 ? `${rawDesc.slice(0, 137)}...` : rawDesc;
      const locationPart = [listing.area, listing.district]
        .filter((v) => v && v.trim().length > 0)
        .join(', ');
      const ogDescription = locationPart
        ? `${shortExcerpt} (${locationPart})`
        : shortExcerpt;
      const coverImage = toHttpsImageUrl(
        listing.images?.[0]?.url,
        fallbackImage,
      );

      const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta property="og:type" content="product" />
  <meta property="og:site_name" content="Lakki Market" />
  <meta property="og:title" content="${escapeHtml(ogTitle)}" />
  <meta property="og:description" content="${escapeHtml(ogDescription)}" />
  <meta property="og:image" content="${escapeHtml(coverImage)}" />
  <meta property="og:image:secure_url" content="${escapeHtml(coverImage)}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(ogTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(ogDescription)}" />
  <meta name="twitter:image" content="${escapeHtml(coverImage)}" />
  <title>${escapeHtml(ogTitle)} | Lakki Market</title>
</head>
<body style="font-family:system-ui,sans-serif;max-width:600px;margin:24px auto;padding:16px;">
  <img src="${escapeHtml(coverImage)}" alt="${escapeHtml(listing.title)}" style="width:100%;max-height:360px;object-fit:cover;border-radius:12px;" />
  <h1 style="margin:16px 0 6px;">${escapeHtml(listing.title)}</h1>
  <p style="color:#176B45;font-weight:700;font-size:20px;margin:0 0 8px;">${escapeHtml(priceText)}</p>
  <p style="color:#555;margin:0 0 12px;">${escapeHtml(locationPart)}</p>
  <p style="line-height:1.5;">${escapeHtml(listing.description ?? '')}</p>
</body>
</html>`;
      return res.status(200).send(html);
    } catch (err) {
      return next(err);
    }
  };

  router.get('/listing/:id', handleSharePage);
  router.get('/share/post/:id', handleSharePage);

  return router;
}
