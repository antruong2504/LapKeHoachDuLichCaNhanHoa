import express from 'express';
import multer from 'multer';
import {
  getMyChatGroups,
  getPendingInvitations,
  createChatGroup,
  addGroupMember,
  respondGroupInvitation,
  joinGroupByLink,
  renameChatGroup,
  setGroupItinerary,
  leaveChatGroup,
  getGroupMessages,
  sendMessageRest,
  uploadChatImage,
  searchChatUsers,
} from '../controllers/chatController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { cacheUserResponse, invalidateOnMutation } from '../utils/memoryCache.js';

const router = express.Router();
const clearChatCache = invalidateOnMutation(['chat-groups:', 'chat-msgs:']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      const err = new Error('Chỉ chấp nhận file hình ảnh định dạng JPG, PNG, WEBP');
      err.statusCode = 400;
      cb(err);
    }
  },
});

// Tất cả API phòng chat yêu cầu đăng nhập
router.use(authenticate);

router.get('/users', searchChatUsers);
router.get('/invitations', cacheUserResponse('chat-groups:', 20_000), getPendingInvitations);
router.route('/groups')
  .get(cacheUserResponse('chat-groups:', 25_000), getMyChatGroups)
  .post(clearChatCache, createChatGroup);
router.patch('/groups/:id', clearChatCache, renameChatGroup);
router.patch('/groups/:id/itinerary', clearChatCache, setGroupItinerary);
router.delete('/groups/:id/leave', clearChatCache, leaveChatGroup);
router.post('/groups/:id/members', clearChatCache, addGroupMember);
router.post('/groups/:id/respond', clearChatCache, respondGroupInvitation);
router.post('/groups/:id/join', clearChatCache, joinGroupByLink);
router.route('/groups/:id/messages')
  .get(cacheUserResponse('chat-msgs:', 15_000), getGroupMessages)
  .post(clearChatCache, sendMessageRest);
router.post('/groups/:id/upload-image', upload.single('image'), clearChatCache, uploadChatImage);

export default router;
