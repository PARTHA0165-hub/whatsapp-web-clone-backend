const { Schema, model } = require('mongoose');

const MessageSchema = new Schema({
  wa_id: { type: String, required: true, index: true }, // WhatsApp user id (phone)
  name: { type: String }, // optional display name
  message: { type: String },
  direction: { type: String, enum: ['inbound', 'outbound'], default: 'inbound' },
  timestamp: { type: Date, default: Date.now },
  status: { type: String, enum: ['sent', 'delivered', 'read', 'received', 'failed', 'unknown'], default: 'unknown' },
  id: { type: String, index: true }, // message id from payload
  meta_msg_id: { type: String, index: true }, // meta msg id if present
  raw: { type: Schema.Types.Mixed } // raw payload for reference
}, { collection: 'processed_messages' });

module.exports = model('Message', MessageSchema);
