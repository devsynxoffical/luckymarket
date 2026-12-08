import { PrismaClient } from '@prisma/client';
import { NextFunction, Request, Response, Router } from 'express';
import { sendSuccess } from '../../utils/api_response';
import { LocationService } from './location.service';
import { listLocationsQuerySchema } from './location.validation';

export function createLocationRouter(prisma: PrismaClient): Router {
  const router = Router();
  const locationService = new LocationService(prisma);

  router.get('/', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = listLocationsQuerySchema.parse(req.query);
      const locations = await locationService.listLocations(query);
      return sendSuccess(res, locations, 'Locations fetched');
    } catch (err) {
      return next(err);
    }
  });

  router.get(
    '/provinces',
    async (_req: Request, res: Response, next: NextFunction) => {
      try {
        const tree = await locationService.listProvincesTree();
        return sendSuccess(res, tree, 'Provinces and districts fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  return router;
}
