import { Router } from 'express';
import {
  deleteConversation,
  getHealth,
  listConversations,
  sendMessage,
} from '../controllers/chatController.js';

const router = Router();

router.get('/health', getHealth);
router.get('/conversations', listConversations);
router.delete('/conversations/:id', deleteConversation);
router.post('/chat', sendMessage);

export default router;
