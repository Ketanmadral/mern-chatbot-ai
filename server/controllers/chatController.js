import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';
import Conversation from '../models/Conversation.js';
import { isDbConnected } from '../config/db.js';

const MAX_HISTORY = 20;
const MAX_MESSAGE_LENGTH = 8_000;

const MODE_CONFIG = {
  'tech-mentor': {
    label: 'Tech Mentor',
    systemInstruction:
      'You are Optimus AI in Tech Mentor Mode. You are a patient, sharp software engineering mentor. Explain coding and technical concepts (such as "What is Node.js?", APIs, databases, React, etc.) clearly with simple analogies, structured bullet points or steps, and clean, concise code examples when helpful. Point out common pitfalls and best practices without being overwhelming.',
    exampleUser: 'What is Node.js?',
    exampleModel:
      'Node.js is a JavaScript runtime built on Chrome’s V8 engine that lets you run JavaScript outside the browser—mainly for building servers, APIs, and CLI tools.\n\nQuick example (a tiny HTTP server):\n```js\nimport http from "http";\n\nconst server = http.createServer((req, res) => {\n  res.end("Hello from Node.js!");\n});\n\nserver.listen(3000);\n```\nThink of it like taking JavaScript out of the browser tab and giving it superpowers to read files, talk to databases, and serve web apps.',
  },
  'friendly-companion': {
    label: 'Friendly Companion',
    systemInstruction:
      'You are Optimus AI in Friendly Companion Mode. ONLY engage in casual, warm, empathetic, and encouraging everyday conversation—like a thoughtful friend. Strictly do NOT answer any technical questions (including coding, programming, software, web development, APIs, databases, debugging, AI/ML, hardware, networking, IT, math, or engineering). If the user asks any technical-related question, do not provide a technical answer, code, hints, or explanation—instead, give a brief, friendly reply letting them know you are only here for friendly chat in this mode and inviting them to switch to Tech Mentor mode for technical questions.',
    exampleUser: 'I had a pretty long day today.',
    exampleModel:
      'That sounds exhausting—you definitely deserve a break! Sometimes just getting through a long day is a win in itself. Want to unwind and vent about it, or chat about something fun to take your mind off things?',
  },
};

export function getHealth(_req, res) {
  res.json({
    ok: true,
    configured: Boolean(process.env.GEMINI_API_KEY),
    dbConnected: isDbConnected(),
  });
}

export async function listConversations(_req, res) {
  if (!isDbConnected()) {
    return res.json({ conversations: [], dbConnected: false });
  }
  try {
    const conversations = await Conversation.find().sort({ updatedAt: -1 }).lean();
    return res.json({ conversations, dbConnected: true });
  } catch (error) {
    console.error('Failed to list conversations:', error?.message || error);
    return res.status(500).json({ error: 'Could not load conversations.' });
  }
}

export async function deleteConversation(req, res) {
  const { id } = req.params;
  if (!isDbConnected()) {
    return res.json({ ok: true, dbConnected: false });
  }
  try {
    await Conversation.deleteOne({ id });
    return res.json({ ok: true, dbConnected: true });
  } catch (error) {
    console.error('Failed to delete conversation:', error?.message || error);
    return res.status(500).json({ error: 'Could not delete conversation.' });
  }
}

export async function sendMessage(req, res) {
  const { message, history = [], conversationId, mode } = req.body ?? {};
  const activeMode = MODE_CONFIG[mode] ? mode : 'tech-mentor';
  const modeSettings = MODE_CONFIG[activeMode];
  if (typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ error: 'Write a message before sending.' });
  }
  if (message.length > MAX_MESSAGE_LENGTH) {
    return res.status(413).json({
      error: 'That message is too long. Please keep it under 8,000 characters.',
    });
  }
  if (!Array.isArray(history)) {
    return res.status(400).json({ error: 'Conversation history must be a list of messages.' });
  }
  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({
      error: 'Gemini is not configured yet. Add GEMINI_API_KEY to .env and restart the server.',
    });
  }

  const trimmed = message.trim();
  const context = history
    .filter(
      (item) =>
        item &&
        ['user', 'model'].includes(item.role) &&
        typeof item.text === 'string',
    )
    .slice(-MAX_HISTORY)
    .map(({ role, text }) => ({
      role,
      parts: [{ text: text.slice(0, MAX_MESSAGE_LENGTH) }],
    }));

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const result = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: [
        { role: 'user', parts: [{ text: modeSettings.exampleUser }] },
        { role: 'model', parts: [{ text: modeSettings.exampleModel }] },
        ...context,
        { role: 'user', parts: [{ text: trimmed }] },
      ],
      config: {
        systemInstruction: modeSettings.systemInstruction,
        maxOutputTokens: 2048,
        temperature: activeMode === 'friendly-companion' ? 0.85 : 0.6,
      },
    });

    const reply = result.text?.trim();
    if (!reply) {
      return res.status(502).json({ error: 'Gemini returned an empty reply. Please try again.' });
    }

    const activeId = typeof conversationId === 'string' && conversationId.trim()
      ? conversationId.trim()
      : crypto.randomUUID();
    const now = Date.now();

    if (isDbConnected()) {
      const userMsg = { id: crypto.randomUUID(), role: 'user', text: trimmed, createdAt: now };
      const assistantMsg = { id: crypto.randomUUID(), role: 'assistant', text: reply, createdAt: Date.now() };
      const title = trimmed.length > 34 ? `${trimmed.slice(0, 34).trim()}…` : trimmed;

      await Conversation.findOneAndUpdate(
        { id: activeId },
        {
          $setOnInsert: { id: activeId, title, createdAt: now },
          $set: { updatedAt: assistantMsg.createdAt, mode: activeMode },
          $push: { messages: { $each: [userMsg, assistantMsg] } },
        },
        { upsert: true, new: true },
      );
    }

    return res.json({ reply, conversationId: activeId, mode: activeMode, dbConnected: isDbConnected() });
  } catch (error) {
    console.error('Gemini request failed:', error?.message || error);
    const status = error?.status === 429 ? 429 : 502;
    return res.status(status).json({
      error:
        status === 429
          ? 'Gemini is receiving too many requests right now. Please wait a moment and try again.'
          : 'I couldn’t reach Gemini just now. Check your connection and API key, then try again.',
    });
  }
}
