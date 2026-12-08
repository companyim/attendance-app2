import { Router } from 'express';
import * as messagesController from '../controllers/messages.controller';
import { requireAdmin } from '../middleware/auth.middleware';
import { requireStudent } from '../middleware/studentAuth.middleware';

const router = Router();

router.get('/my', requireStudent, messagesController.getMyMessages);
router.post('/my', requireStudent, messagesController.sendMyMessage);
router.get('/my/sent', requireStudent, messagesController.getMySentMessages);
router.get('/my/unread-count', requireStudent, messagesController.getUnreadCount);
router.put('/:id/read', requireStudent, messagesController.markMyMessageRead);

router.get('/student/:studentId', messagesController.getStudentMessages);
router.post('/student/:studentId', messagesController.sendStudentMessagePublic);
router.get('/student/:studentId/sent', messagesController.getStudentSentMessages);
router.get('/student/:studentId/unread-count', messagesController.getUnreadCount);
router.put('/:id/read-public', messagesController.markStudentMessageRead);

router.get('/', requireAdmin, messagesController.getAllMessages);
router.post('/', requireAdmin, messagesController.sendMessages);
router.put('/:id/read-admin', requireAdmin, messagesController.updateMessageReadByAdmin);
router.delete('/:id', requireAdmin, messagesController.deleteMessage);

export default router;
