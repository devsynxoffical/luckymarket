import { PrismaClient } from '@prisma/client';
import { AppError } from '../../middleware/error_handler';
import {
  CreateCategoryInput,
  UpdateCategoryInput,
} from './category.validation';

const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class CategoryService {
  constructor(private readonly prisma: PrismaClient) {}

  async listCategories(includeInactive = false) {
    const categories = await this.prisma.category.findMany({
      where: {
        parentId: null,
        ...(includeInactive ? {} : { isActive: true }),
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: {
        subcategories: {
          where: includeInactive ? {} : { isActive: true },
          orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        },
      },
    });
    return categories;
  }

  async listSubcategories(idOrSlug: string) {
    const where = uuidRegex.test(idOrSlug)
      ? { id: idOrSlug }
      : { slug: idOrSlug };

    const parent = await this.prisma.category.findFirst({
      where: { ...where, isActive: true },
      select: { id: true, name: true, slug: true },
    });

    if (!parent) {
      throw new AppError(404, 'Category not found');
    }

    const subcategories = await this.prisma.category.findMany({
      where: { parentId: parent.id, isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });

    return {
      parent,
      subcategories,
    };
  }

  async createCategory(input: CreateCategoryInput) {
    const existingSlug = await this.prisma.category.findUnique({
      where: { slug: input.slug },
      select: { id: true },
    });
    if (existingSlug) {
      throw new AppError(409, 'Category slug already exists');
    }

    if (input.parentId) {
      const parent = await this.prisma.category.findUnique({
        where: { id: input.parentId },
        select: { id: true },
      });
      if (!parent) {
        throw new AppError(404, 'Parent category not found');
      }
    }

    return this.prisma.category.create({
      data: {
        parentId: input.parentId ?? null,
        name: input.name,
        slug: input.slug,
        iconName: input.iconName ?? null,
        imageUrl: input.imageUrl ?? null,
        sortOrder: input.sortOrder ?? 0,
        isActive: input.isActive ?? true,
      },
    });
  }

  async updateCategory(id: string, input: UpdateCategoryInput) {
    if (!uuidRegex.test(id)) {
      throw new AppError(400, 'Invalid category ID');
    }

    const existing = await this.prisma.category.findUnique({
      where: { id },
      select: { id: true, slug: true },
    });
    if (!existing) {
      throw new AppError(404, 'Category not found');
    }

    if (input.parentId === id) {
      throw new AppError(400, 'Category cannot be its own parent');
    }

    if (input.parentId) {
      const parent = await this.prisma.category.findUnique({
        where: { id: input.parentId },
        select: { id: true },
      });
      if (!parent) {
        throw new AppError(404, 'Parent category not found');
      }
    }

    if (input.slug && input.slug !== existing.slug) {
      const slugConflict = await this.prisma.category.findUnique({
        where: { slug: input.slug },
        select: { id: true },
      });
      if (slugConflict) {
        throw new AppError(409, 'Category slug already exists');
      }
    }

    return this.prisma.category.update({
      where: { id },
      data: {
        ...(input.parentId !== undefined ? { parentId: input.parentId } : {}),
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.slug !== undefined ? { slug: input.slug } : {}),
        ...(input.iconName !== undefined ? { iconName: input.iconName } : {}),
        ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
        ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });
  }

  async deactivateCategory(id: string) {
    if (!uuidRegex.test(id)) {
      throw new AppError(400, 'Invalid category ID');
    }

    const existing = await this.prisma.category.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      throw new AppError(404, 'Category not found');
    }

    return this.prisma.category.update({
      where: { id },
      data: { isActive: false },
    });
  }
}
