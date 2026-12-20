import { Prisma, PrismaClient } from '@prisma/client';
import { AppError } from '../../middleware/error_handler';
import {
  CreateLocationInput,
  ListLocationsQuery,
  UpdateLocationInput,
} from './location.validation';

const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class LocationService {
  constructor(private readonly prisma: PrismaClient) {}

  async listLocations(query: ListLocationsQuery, includeInactive = false) {
    const where: Prisma.LocationWhereInput = {
      ...(includeInactive ? {} : { isActive: true }),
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

  async createLocation(input: CreateLocationInput, adminId?: string) {
    const duplicate = await this.prisma.location.findFirst({
      where: {
        province: input.province,
        district: input.district,
        area: input.area,
      },
      select: { id: true },
    });
    if (duplicate) {
      throw new AppError(
        409,
        'Location with this province, district, and area already exists',
      );
    }

    const created = await this.prisma.location.create({
      data: {
        province: input.province,
        district: input.district,
        city: input.city,
        area: input.area,
        latitude: input.latitude,
        longitude: input.longitude,
        isActive: input.isActive,
      },
    });

    if (
      adminId &&
      this.prisma.adminLog &&
      typeof this.prisma.adminLog.create === 'function'
    ) {
      await this.prisma.adminLog.create({
        data: {
          adminId,
          action: 'LOCATION_CREATED',
          targetType: 'LOCATION',
          targetId: created.id,
          metadata: {
            province: created.province,
            district: created.district,
            area: created.area,
          } as Prisma.InputJsonValue,
        },
      });
    }

    return created;
  }

  async updateLocation(
    id: string,
    input: UpdateLocationInput,
    adminId?: string,
  ) {
    if (!uuidRegex.test(id)) throw new AppError(400, 'Invalid location ID');
    const existing = await this.prisma.location.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Location not found');

    const updated = await this.prisma.location.update({
      where: { id },
      data: {
        ...(input.province !== undefined ? { province: input.province } : {}),
        ...(input.district !== undefined ? { district: input.district } : {}),
        ...(input.city !== undefined ? { city: input.city } : {}),
        ...(input.area !== undefined ? { area: input.area } : {}),
        ...(input.latitude !== undefined ? { latitude: input.latitude } : {}),
        ...(input.longitude !== undefined ? { longitude: input.longitude } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });

    if (
      adminId &&
      this.prisma.adminLog &&
      typeof this.prisma.adminLog.create === 'function'
    ) {
      await this.prisma.adminLog.create({
        data: {
          adminId,
          action: 'LOCATION_UPDATED',
          targetType: 'LOCATION',
          targetId: id,
          metadata: input as Prisma.InputJsonValue,
        },
      });
    }

    return updated;
  }

  async deactivateLocation(id: string, adminId?: string) {
    if (!uuidRegex.test(id)) throw new AppError(400, 'Invalid location ID');
    const existing = await this.prisma.location.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Location not found');

    const updated = await this.prisma.location.update({
      where: { id },
      data: { isActive: false },
    });

    if (
      adminId &&
      this.prisma.adminLog &&
      typeof this.prisma.adminLog.create === 'function'
    ) {
      await this.prisma.adminLog.create({
        data: {
          adminId,
          action: 'LOCATION_DEACTIVATED',
          targetType: 'LOCATION',
          targetId: id,
        },
      });
    }

    return updated;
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
