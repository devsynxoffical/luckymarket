import { PrismaClient } from '@prisma/client';
import { NextFunction, Response, Router } from 'express';
import {
  FirebaseAuthProvider,
  FirebaseMessagingProvider,
} from '../../config/firebase';
import {
  AuthenticatedRequest,
  createAuthMiddleware,
} from '../../middleware/auth.middleware';
import { AppError } from '../../middleware/error_handler';
import { sendSuccess } from '../../utils/api_response';
import { MessageService } from '../messages/message.service';
import {
  listMessagesQuerySchema,
  sendMessageSchema,
} from '../messages/message.validation';
import { NotificationService } from '../notifications/notification.service';
import { ConversationService } from './conversation.service';
import {
  createConversationSchema,
  listConversationsQuerySchema,
} from './conversation.validation';

export function createConversationRouter(
  prisma: PrismaClient,
  firebaseAuth: FirebaseAuthProvider,
  messaging: FirebaseMessagingProvider,
): Router {
  const router = Router();
  const { requireAuth } = createAuthMiddleware({ prisma, firebaseAuth });
  const conversationService = new ConversationService(prisma);
  const notificationService = new NotificationService(prisma, messaging);
  const messageService = new MessageService(prisma, notificationService);

  router.get(
    '/',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const query = listConversationsQuerySchema.parse(req.query);
        const result = await conversationService.listMyConversations(
          req.authUser.id,
          query,
        );
        return sendSuccess(res, result, 'Conversations fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.post(
    '/',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const payload = createConversationSchema.parse(req.body ?? {});
        const result = await conversationService.createOrGetConversation(
          req.authUser.id,
          payload.listingId,
        );
        return sendSuccess(
          res,
          result.conversation,
          result.isNew ? 'Conversation started' : 'Conversation retrieved',
          result.isNew ? 201 : 200,
        );
      } catch (err) {
        return next(err);
      }
    },
  );

  router.get(
    '/:id',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const conv = await conversationService.getConversationById(
          String(req.params.id),
          req.authUser.id,
        );
        return sendSuccess(res, conv, 'Conversation fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.patch(
    '/:id/read',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const result = await conversationService.markConversationRead(
          String(req.params.id),
          req.authUser.id,
        );
        return sendSuccess(res, result, 'Conversation marked as read');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.get(
    '/:id/messages',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const query = listMessagesQuerySchema.parse(req.query);
        const result = await messageService.listMessages(
          String(req.params.id),
          req.authUser.id,
          query,
        );
        return sendSuccess(res, result, 'Messages fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.post(
    '/:id/messages',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const payload = sendMessageSchema.parse(req.body ?? {});
        const result = await messageService.sendMessage(
          String(req.params.id),
          req.authUser.id,
          payload,
        );
        return sendSuccess(
          res,
          result.message,
          result.duplicate ? 'Message already sent' : 'Message sent',
          result.duplicate ? 200 : 201,
        );
      } catch (err) {
        return next(err);
      }
    },
  );

  return router;
}
