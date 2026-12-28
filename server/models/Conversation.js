import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    text: { type: String, required: true },
    createdAt: { type: Number, default: () => Date.now() },
  },
  { _id: false },
);

const conversationSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    mode: {
      type: String,
      enum: ['tech-mentor', 'friendly-companion'],
      default: 'tech-mentor',
    },
    messages: { type: [messageSchema], default: [] },
    createdAt: { type: Number, default: () => Date.now() },
    updatedAt: { type: Number, default: () => Date.now() },
  },
  { versionKey: false },
);

const Conversation = mongoose.model('Conversation', conversationSchema);

export default Conversation;
