import { Prisma, PrismaClient } from '@prisma/client';
import { AppError } from '../../middleware/error_handler';
import {
  CreatePackageInput,
  UpdatePackageInput,
} from './package.validation';

const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class PackageService {
  constructor(private readonly prisma: PrismaClient) {}

  async listPackages(includeInactive = false) {
    const rows = await this.prisma.package.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: [{ price: 'asc' }, { durationDays: 'asc' }],
    });
    return rows.map((pkg) => ({
      ...pkg,
      price: Number(pkg.price),
    }));
  }

  async getPackageById(id: string) {
    if (!uuidRegex.test(id)) {
      throw new AppError(400, 'Invalid package ID');
    }
    const pkg = await this.prisma.package.findUnique({ where: { id } });
    if (!pkg) {
      throw new AppError(404, 'Package not found');
    }
    return {
      ...pkg,
      price: Number(pkg.price),
    };
  }

  async createPackage(input: CreatePackageInput) {
    const existing = await this.prisma.package.findUnique({
      where: { name: input.name },
      select: { id: true },
    });
    if (existing) {
      throw new AppError(409, 'Package with this name already exists');
    }

    const created = await this.prisma.package.create({
      data: {
        name: input.name,
        description: input.description ?? null,
        price: new Prisma.Decimal(input.price),
        durationDays: input.durationDays,
        maxListings: input.maxListings ?? 1,
        isFeatured: input.isFeatured ?? false,
        isActive: input.isActive ?? true,
      },
    });
    return {
      ...created,
      price: Number(created.price),
    };
  }

  async updatePackage(id: string, input: UpdatePackageInput) {
    if (!uuidRegex.test(id)) {
      throw new AppError(400, 'Invalid package ID');
    }
    const existing = await this.prisma.package.findUnique({
      where: { id },
      select: { id: true, name: true },
    });
    if (!existing) {
      throw new AppError(404, 'Package not found');
    }

    if (input.name && input.name !== existing.name) {
      const conflict = await this.prisma.package.findUnique({
        where: { name: input.name },
        select: { id: true },
      });
      if (conflict) {
        throw new AppError(409, 'Package with this name already exists');
      }
    }

    const updated = await this.prisma.package.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
        ...(input.price !== undefined
          ? { price: new Prisma.Decimal(input.price) }
          : {}),
        ...(input.durationDays !== undefined
          ? { durationDays: input.durationDays }
          : {}),
        ...(input.maxListings !== undefined
          ? { maxListings: input.maxListings }
          : {}),
        ...(input.isFeatured !== undefined
          ? { isFeatured: input.isFeatured }
          : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });
    return {
      ...updated,
      price: Number(updated.price),
    };
  }

  async deactivatePackage(id: string) {
    if (!uuidRegex.test(id)) {
      throw new AppError(400, 'Invalid package ID');
    }
    const existing = await this.prisma.package.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      throw new AppError(404, 'Package not found');
    }
    const updated = await this.prisma.package.update({
      where: { id },
      data: { isActive: false },
    });
    return {
      ...updated,
      price: Number(updated.price),
    };
  }
}
