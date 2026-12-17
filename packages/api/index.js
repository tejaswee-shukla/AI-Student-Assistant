/**
 * API Server for AI Student Assistant
 * Entry point for the backend service
 */

import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

dotenv.config();

const app = express();

// AI Provider Configuration
const aiEnabled = process.env.AI_ENABLED === 'true';
const aiProvider = process.env.AI_PROVIDER || 'openai';
const groqApiKey = process.env.GROQ_API_KEY || '';
const groqModel = process.env.GROQ_MODEL || '';
const openAiApiKey = process.env.OPENAI_API_KEY || '';
const openAiModel = process.env.OPENAI_MODEL || '';

// Groq client (OpenAI-compatible)
// Falls back to mock mode if no API key is configured
const groq = groqApiKey ? new (require('groq'))({ apiKey: groqApiKey }) : null;

// Zod schemas for function/tool calling
const prisma = new PrismaClient();

// Middleware
app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:3000' }));
app.use(express.json());

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    ai: {
      enabled: aiEnabled,
      provider: aiProvider,
      model: aiProvider === 'groq' ? groqModel : openAiModel
    }
  });
});

// API v1 routes
app.get('/api/v1/status', (req, res) => {
  res.json({
    service: 'AI Student Assistant API',
    version: '0.1.0',
    status: 'running',
    timestamp: new Date().toISOString(),
  });
});

// User routes
app.get('/api/v1/users', async (req, res) => {
  const users = await prisma.user.findMany({
    select: { id: true, email: true, name: true, createdAt: true },
  });
  res.json(users);
});

app.post('/api/v1/users', async (req, res) => {
  const { email, name } = req.body;
  const user = await prisma.user.create({
    data: { email, name },
    select: { id: true, email: true, name: true, createdAt: true },
  });
  res.status(201).json(user);
});

// Chat routes
app.get('/api/v1/chats', async (req, res) => {
  const chats = await prisma.chat.findMany({
    include: { user: { select: { id: true, name: true } } },
  });
  res.json(chats);
});

app.post('/api/v1/chats', async (req, res) => {
  const { title, description, userId } = req.body;
  const chat = await prisma.chat.create({
    data: { title, description, user: { connect: { id: userId } } },
    include: { user: { select: { id: true, name: true } } },
  });
  res.status(201).json(chat);
});

// Message routes
app.get('/api/v1/chats/:chatId/messages', async (req, res) => {
  const { chatId } = req.params;
  const messages = await prisma.message.findMany({
    where: { chatId },
    orderBy: { createdAt: 'asc' },
  });
  res.json(messages);
});

app.post('/api/v1/chats/:chatId/messages', async (req, res) => {
  const { chatId } = req.params;
  const { role, content } = req.body;
  const message = await prisma.message.create({
    data: { role, content, chat: { connect: { id: chatId } } },
  });
  res.status(201).json(message);
});

// Document routes
app.get('/api/v1/documents', async (req, res) => {
  const documents = await prisma.document.findMany({
    include: { chat: { select: { id: true, title: true } } },
  });
  res.json(documents);
});

app.post('/api/v1/documents', async (req, res) => {
  const { filename, originalName, path, size, mimeType, chatId } = req.body;
  const document = await prisma.document.create({
    data: { filename, originalName, path, size, mimeType, chat: { connect: { id: chatId } } },
  });
  res.status(201).json(document);
});

// Groq AI mock endpoint
let mockMode = process.env.NODE_ENV === 'development';

app.post('/api/v1/groq/mock', (req, res) => {
  const { prompt, model } = req.body;

  // Realistic success response
  const successResponses = {
    'mixtral-8x7b': {
      text: `Mock response from Groq using ${model} for: "${prompt.substring(0, 50)}${prompt.length > 50 ? '...' : ''}"`,
    },
    'llama3-8b': {
      text: `Mock Llama3-8b response for: "${prompt.substring(0, 50)}${prompt.length > 50 ? '...' : ''}"`,
    },
    default: {
      text: `Mock Groq AI response for prompt (model: ${model || 'unknown'}): "${prompt.substring(0, 50)}${prompt.length > 50 ? '...' : ''}"`,
    },
  };

  const modelKey = model || 'default';
  const response = successResponses[modelKey] || successResponses.default;

  setTimeout(() => {
    if (mockMode) {
      res.json({
        success: true,
        response: response.text,
        model: modelKey,
        timestamp: new Date().toISOString(),
      });
    } else {
      // In non-mock mode, would call real Groq API
      res.status(503).json({ error: 'Groq API not configured, use mock mode' });
    }
  }, 500 + Math.random() * 1000);
});

// Groq streaming endpoint
app.post('/api/v1/groq/stream', (req, res) => {
  const { prompt, model, temperature, max_tokens } = req.body;

  // Check if mock mode is enabled
  const mockMode = process.env.NODE_ENV === 'development';

  // If mock mode, stream mock responses
  if (mockMode) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    // Generate mock chunks
    const chunks = [];
    const promptText = prompt || 'Default prompt for mock streaming';
    const modelName = model || 'mixtral-8x7b';

    // Split response into multiple chunks
    const words = promptText.split(' ');
    const chunkSize = Math.max(1, Math.ceil(words.length / 4)); // 4 chunks

    let currentChunk = '';
    for (let i = 0; i < words.length; i += chunkSize) {
      currentChunk += words.slice(i, i + chunkSize).join(' ') + ' ';
      const chunkData = {
        id: `chatcmpl-${Math.random().toString(36).substring(2, 17)}`,
        object: 'chat.completion.chunk',
        created: Math.floor(Date.now() / 1000),
        model: modelName,
        choices: [
          {
            index: 0,
            delta: {
              role: 'assistant',
              content: currentChunk.trim() + ' ',
            },
            finish_reason: null,
          },
        ],
      };

      chunks.push(chunkData);
      res.write(`data: ${JSON.stringify(chunkData)}\n\n`);
    }

    // Send final completion event
    setTimeout(() => {
      const finalChunk = {
        id: `chatcmpl-${Math.random().toString(36).substring(2, 17)}`,
        object: 'chat.completion.chunk',
        created: Math.floor(Date.now() / 1000),
        model: modelName,
        choices: [
          {
            index: 0,
            delta: {},
            finish_reason: 'stop',
          },
        ],
      };

      res.write(`data: ${JSON.stringify(finalChunk)}\n\n`);
      res.end();
    }, 500 + Math.random() * 1000);
  } else {
    // Real Groq API streaming
    try {
      if (!groqApiKey) {
        res.status(503).json({ error: 'Groq API key required for real streaming' });
        return;
      }

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      const groqStream = new (require('groq'))({
        apiKey: groqApiKey,
        modelName: model || groqModel || 'llama3-8b',
        temperature: temperature !== undefined ? temperature : 0.6,
        maxTokens: max_tokens || 1024,
        stream: true,
      });

      const chatCompletion = groqStream.chat.completions.create({
        messages: [{ role: 'user', content: prompt || '' }],
        stream: true,
      });

      let accumulatedContent = '';

      chatCompletion.on('chunk', (chunk) => {
        const content = chunk.choices?.[0]?.delta?.content || '';
        accumulatedContent += content;

        const chunkData = {
          id: `chatcmpl-${Math.random().toString(36).substring(2, 17)}`,
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: chunk.model || model || groqModel,
          choices: [
            {
              index: 0,
              delta: {
                role: 'assistant',
                content,
              },
              finish_reason: null,
            },
          ],
        };

        res.write(`data: ${JSON.stringify(chunkData)}\n\n`);
      });

      chatCompletion.on('error', (error) => {
        console.error('Groq API error:', error.message);
        res.status(500).json({ error: 'Groq API request failed' });
        res.end();
      });

      chatCompletion.on('finish', () => {
        const finalChunk = {
          id: `chatcmpl-${Math.random().toString(36).substring(2, 17)}`,
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: groqModel || model || 'llama3-8b',
          choices: [
            {
              index: 0,
              delta: {},
              finish_reason: 'stop',
            },
          ],
        };

        res.write(`data: ${JSON.stringify(finalChunk)}\n\n`);
        res.end();
      });

      chatCompletion.on('cancel', () => {
        res.end();
      });

      // Handle client disconnect
      req.on('close', () => {
        chatCompletion.cancel();
        res.end();
      });

      // Send initial response
      res.write('');
    } catch (error) {
      console.error('Groq streaming error:', error.message);
      res.status(500).json({ error: 'Failed to start Groq streaming' });
    }
  }
});

// Toggle mock mode
app.post('/api/v1/groq/toggle-mock', (req, res) => {
  mockMode = !mockMode;
  res.json({
    mockMode,
    message: mockMode ? 'Mock mode enabled' : 'Mock mode disabled',
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

app.listen(port, () => {
  console.log(`🚀 API Server running at http://localhost:${port}`);
  console.log(`🔧 NODE_ENV: ${process.env.NODE_ENV}`);
  console.log(`📝 Mock mode: ${mockMode ? 'ENABLED' : 'DISABLED'}`);
});