const express = require('express');
const router = express.Router();
const controller = require('../controllers/chatController');

// Webhook endpoint: accept payloads (POST)
router.post('/webhook', controller.processPayload);

// Get all chats (aggregated)
router.get('/chats', controller.getChats);

// Get messages for a user
router.get('/chats/:wa_id', controller.getMessagesByUser);

// Send message (demo) — stored in DB only
router.post('/send', controller.sendMessage);

module.exports = router;
