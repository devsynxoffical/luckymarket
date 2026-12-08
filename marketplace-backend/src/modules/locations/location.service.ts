import { Prisma, PrismaClient } from '@prisma/client';
import { ListLocationsQuery } from './location.validation';

export class LocationService {
  constructor(private readonly prisma: PrismaClient) {}

  async listLocations(query: ListLocationsQuery) {
    const where: Prisma.LocationWhereInput = {
      isActive: true,
      ...(query.province ? { province: query.province } : {}),
      ...(query.district ? { district: query.district } : {}),
      ...(query.city ? { city: query.city } : {}),
      ...(query.q
        ? {
            OR: [
              { province: { contains: query.q, mode: 'insensitive' } },
              { district: { contains: query.q, mode: 'insensitive' } },
              { city: { contains: query.q, mode: 'insensitive' } },
              { area: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    return this.prisma.location.findMany({
      where,
      orderBy: [{ province: 'asc' }, { district: 'asc' }, { area: 'asc' }],
    });
  }

  async listProvincesTree() {
    const locations = await this.prisma.location.findMany({
      where: { isActive: true },
      orderBy: [{ province: 'asc' }, { district: 'asc' }, { area: 'asc' }],
      select: {
        id: true,
        province: true,
        district: true,
        city: true,
        area: true,
        latitude: true,
        longitude: true,
      },
    });

    const grouped = new Map<string, Map<string, typeof locations>>();
    for (const loc of locations) {
      let districts = grouped.get(loc.province);
      if (!districts) {
        districts = new Map();
        grouped.set(loc.province, districts);
      }
      const areas = districts.get(loc.district) ?? [];
      areas.push(loc);
      districts.set(loc.district, areas);
    }

    return Array.from(grouped.entries()).map(([province, districts]) => ({
      province,
      districts: Array.from(districts.entries()).map(([district, areas]) => ({
        district,
        areas,
      })),
    }));
  }
}
