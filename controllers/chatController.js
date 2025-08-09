const Message = require('../models/messageModel');

/**
 * Process a single webhook payload object.
 * This function inspects the payload and either inserts a new message
 * or updates status of an existing message based on id/meta_msg_id.
 */
async function processPayload(req, res) {
  const payload = req.body;
  try {
    const result = await handlePayloadObject(payload);
    res.json({ success: true, result });
  } catch (err) {
    console.error('processPayload error', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

async function handlePayloadObject(payload) {
  // payload shape may vary; try common keys used in sample data.
  // We'll support:
  // - new incoming message -> insert
  // - status update -> update existing message by id or meta_msg_id
  // - bulk arrays -> iterate
  if (!payload) throw new Error('Empty payload');

  // If payload contains an array of events
  if (Array.isArray(payload)) {
    const promises = payload.map(p => handlePayloadObject(p));
    return Promise.all(promises);
  }

  // Identify message fields
  const wa_id = payload?.wa_id || payload?.from || payload?.sender?.id || payload?.contact?.wa_id;
  const msgId = payload?.id || payload?.message?.id || payload?.meta_msg_id || payload?.meta?.id;
  const metaMsgId = payload?.meta_msg_id || payload?.message?.meta_msg_id || payload?.meta?.meta_msg_id;
  const status = payload?.status || (payload?.statuses && payload.statuses[0]?.status) || null;
  const text = payload?.message?.text || payload?.text || payload?.message?.body;
  const name = payload?.contact?.name || payload?.profile?.name || payload?.name;

  // If payload is a status update
  if (status && (msgId || metaMsgId)) {
    const query = {};
    if (msgId) query.$or = [{ id: msgId }, { meta_msg_id: msgId }];
    if (metaMsgId) query.$or = query.$or ? query.$or.concat([{ id: metaMsgId }, { meta_msg_id: metaMsgId }]) : [{ id: metaMsgId }, { meta_msg_id: metaMsgId }];

    const update = { status, raw: payload };
    const updated = await Message.findOneAndUpdate(query, update, { new: true });
    if (updated) return { action: 'updated', updatedId: updated._id, msgId: updated.id || updated.meta_msg_id };
    // If not found, optionally create a placeholder entry
    const created = await Message.create({
      wa_id: wa_id || 'unknown',
      name,
      message: null,
      direction: 'inbound',
      timestamp: new Date(),
      status,
      id: msgId || null,
      meta_msg_id: metaMsgId || null,
      raw: payload
    });
    return { action: 'created_placeholder', createdId: created._id };
  }

  // If this looks like a new message to insert
  if (text || msgId) {
    const msgDoc = {
      wa_id: wa_id || payload?.recipient || 'unknown',
      name,
      message: text || JSON.stringify(payload.message || payload),
      direction: payload?.direction || 'inbound',
      timestamp: payload?.timestamp ? new Date(payload.timestamp) : new Date(),
      status: payload?.status || 'sent',
      id: msgId || null,
      meta_msg_id: metaMsgId || null,
      raw: payload
    };
    const created = await Message.create(msgDoc);
    return { action: 'inserted', createdId: created._id };
  }

  // If none of the above, store as raw record
  const fallback = await Message.create({
    wa_id: wa_id || 'unknown',
    message: JSON.stringify(payload),
    timestamp: new Date(),
    raw: payload,
    status: 'unknown'
  });
  return { action: 'fallback_insert', id: fallback._id };
}

async function getChats(req, res) {
  try {
    // Aggregate messages by wa_id: last message and count
    const chats = await Message.aggregate([
      { $sort: { timestamp: -1 } },
      {
        $group: {
          _id: "$wa_id",
          lastMessage: { $first: "$message" },
          lastTimestamp: { $first: "$timestamp" },
          lastStatus: { $first: "$status" },
          name: { $first: "$name" },
          count: { $sum: 1 }
        }
      },
      { $sort: { lastTimestamp: -1 } }
    ]);
    res.json({ success: true, chats });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: err.message });
  }
}

async function getMessagesByUser(req, res) {
  try {
    const wa_id = req.params.wa_id;
    const messages = await Message.find({ wa_id }).sort({ timestamp: 1 }).lean();
    res.json({ success: true, messages });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: err.message });
  }
}

async function sendMessage(req, res) {
  try {
    const { wa_id, name, message, direction } = req.body;
    if (!wa_id || !message) return res.status(400).json({ success: false, error: 'wa_id and message required' });

    const msg = await Message.create({
      wa_id,
      name: name || null,
      message,
      direction: direction || 'outbound',
      timestamp: new Date(),
      status: 'sent',
      raw: { created_via: 'api_send' }
    });
    res.json({ success: true, message: msg });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: err.message });
  }
}

module.exports = {
  processPayload,
  handlePayloadObject,
  getChats,
  getMessagesByUser,
  sendMessage
};
