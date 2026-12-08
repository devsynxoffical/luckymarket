import { PrismaClient, RoleName, UserStatus } from '@prisma/client';
import { NextFunction, Request, Response } from 'express';
import { prisma as defaultPrisma } from '../config/database';
import {
  DecodedFirebaseUser,
  defaultFirebaseAuthProvider,
  FirebaseAuthProvider,
} from '../config/firebase';
import { UserProfileDto, toUserProfileDto } from '../modules/users/user.types';
import { AppError } from './error_handler';

export interface AuthenticatedRequest extends Request {
  firebaseUser?: DecodedFirebaseUser;
  authUser?: UserProfileDto;
}

export function extractBearerToken(req: Request): string {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') {
    throw new AppError(401, 'Authorization header is required');
  }

  const [scheme, token, ...rest] = header.trim().split(/\s+/);
  if (scheme !== 'Bearer' || !token || rest.length > 0) {
    throw new AppError(401, 'Authorization header must use Bearer <token>');
  }

  return token;
}

export function assertActiveUserStatus(
  status: UserStatus,
  deletedAt: Date | null,
): void {
  if (deletedAt !== null || status === 'DELETED') {
    throw new AppError(403, 'This account has been deleted');
  }
  if (status === 'BLOCKED') {
    throw new AppError(403, 'This account has been blocked');
  }
  if (status === 'SUSPENDED') {
    throw new AppError(403, 'This account is currently suspended');
  }
}

export interface AuthMiddlewareDeps {
  firebaseAuth?: FirebaseAuthProvider;
  prisma?: PrismaClient;
}

export function createAuthMiddleware(deps: AuthMiddlewareDeps = {}) {
  const firebaseAuth = deps.firebaseAuth ?? defaultFirebaseAuthProvider;
  const prisma = deps.prisma ?? defaultPrisma;

  async function verifyFirebaseToken(
    req: AuthenticatedRequest,
    _res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const token = extractBearerToken(req);
      const decoded = await firebaseAuth.verifyIdToken(token);
      req.firebaseUser = decoded;
      next();
    } catch (err) {
      next(err);
    }
  }

  async function requireAuth(
    req: AuthenticatedRequest,
    _res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const token = extractBearerToken(req);
      const decoded = await firebaseAuth.verifyIdToken(token);
      req.firebaseUser = decoded;

      const user = await prisma.user.findUnique({
        where: { firebaseUid: decoded.uid },
        include: {
          roles: {
            include: {
              role: {
                select: { name: true },
              },
            },
          },
          settings: {
            select: {
              language: true,
              themeMode: true,
              notificationsEnabled: true,
            },
          },
        },
      });

      if (!user) {
        throw new AppError(
          401,
          'User account is not synchronized. Please call POST /api/v1/auth/sync first',
        );
      }

      assertActiveUserStatus(user.status, user.deletedAt);
      req.authUser = toUserProfileDto(user);
      next();
    } catch (err) {
      next(err);
    }
  }

  return {
    verifyFirebaseToken,
    requireAuth,
  };
}

export function requireRole(...allowedRoles: RoleName[]) {
  return (
    req: AuthenticatedRequest,
    _res: Response,
    next: NextFunction,
  ): void => {
    if (!req.authUser) {
      return next(new AppError(401, 'Authentication required'));
    }

    const hasRole = req.authUser.roles.some((role) =>
      allowedRoles.includes(role),
    );
    if (!hasRole) {
      return next(
        new AppError(403, 'Forbidden: insufficient role permissions'),
      );
    }

    return next();
  };
}

const defaultMiddleware = createAuthMiddleware();
export const verifyFirebaseToken = defaultMiddleware.verifyFirebaseToken;
export const requireAuth = defaultMiddleware.requireAuth;
