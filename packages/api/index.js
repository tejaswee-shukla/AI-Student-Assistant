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

const port = process.env.PORT_API || 5000;

// Token Usage Tracking (in-memory, no database required)
const trackingEnabled = process.env.AI_TOKEN_TRACKING === 'true';
let requestCount = 0;
let successfulRequests = 0;
let failedRequests = 0;
let totalPromptTokens = 0;
let totalCompletionTokens = 0;
let totalTokens = 0;
let currentModel = aiProvider === 'groq' ? groqModel : openAiModel;

// Zod schemas for structured AI outputs
const summarizationSchema = zod.object({
  success: zod.boolean(),
  response: zod.string(),
  model: zod.string(),
  timestamp: zod.string().datetime(),
});

const questionsSchema = zod.object({
  success: zod.boolean(),
  response: zod.string(),
  model: zod.string(),
  timestamp: zod.string().datetime(),
});

// Track when a request starts (response-time instrumentation)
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

  // Track request count (increment for all Groq endpoint requests)
  if (trackingEnabled) {
    requestCount++;
  }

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
  const rawResponse = successResponses[modelKey] || successResponses.default;

  // Track token usage in mock mode: estimate based on input length,
  // never invent actual Groq API token counts
  if (trackingEnabled && mockMode) {
    const estimatedPromptTokens = (prompt || '').split(' ').length || 0;
    totalPromptTokens += estimatedPromptTokens;
    totalCompletionTokens += 50; // mock completion estimate
    totalTokens += estimatedPromptTokens + 50;
    successfulRequests++;
  }

  setTimeout(() => {
    if (mockMode) {
      const validated = summarizationSchema.safeParse({
        success: true,
        response: rawResponse.text,
        model: modelKey,
        timestamp: new Date().toISOString(),
      });

      if (validated.success) {
        res.json({
          success: validated.data.success,
          response: validated.data.response,
          model: validated.data.model,
          timestamp: validated.data.timestamp,
        });
      } else {
        res.status(500).json({ error: 'Internal response validation failed' });
      }
    } else {
      // In non-mock mode (no Groq API key), would call real Groq API
      // Track as failed request since no API key available
      if (trackingEnabled) {
        failedRequests++;
      }
      res.status(503).json({ error: 'Groq API not configured, use mock mode' });
    }
  }, 500 + Math.random() * 1000);
});

// Toggle mock mode
app.post('/api/v1/groq/toggle-mock', (req, res) => {
  mockMode = !mockMode;
  res.json({
    mockMode,
    message: mockMode ? 'Mock mode enabled' : 'Mock mode disabled',
  });
});

// Usage tracking endpoint
app.get('/api/v1/groq/usage', (req, res) => {
  res.json({
    success: true,
    provider: aiProvider,
    mode: mockMode ? 'mock' : 'real',
    model: currentModel,
    totalRequests: requestCount,
    successfulRequests: successfulRequests,
    failedRequests: failedRequests,
    promptTokens: totalPromptTokens,
    completionTokens: totalCompletionTokens,
    totalTokens: totalTokens,
    timestamp: new Date().toISOString(),
  });
});

// Summarization endpoint
app.post('/api/v1/groq/summarize', (req, res) => {
  const { text, model } = req.body;

  if (!text) {
    return res.status(400).json({ error: 'Text is required' });
  }

  const successResponses = {
    'mixtral-8x7b': {
      text: `Summary of text using mixtral-8x7b: "${text.substring(0, 100)}${text.length > 100 ? '...' : ''}"`,
    },
    'llama3-8b': {
      text: `Summary using llama3-8b: "${text.substring(0, 100)}${text.length > 100 ? '...' : ''}"`,
    },
    default: {
      text: `Summary (model: ${model || 'unknown'}): "${text.substring(0, 100)}${text.length > 100 ? '...' : ''}"`,
    },
  };

  const modelKey = model || 'default';
  const rawResponse = successResponses[modelKey] || successResponses.default;

  // Track request count
  if (trackingEnabled) {
    requestCount++;
  }

  // Track token usage in mock mode: estimate based on text length,
  // never invent actual Groq API token counts
  if (trackingEnabled && mockMode) {
    const estimatedPromptTokens = (text || '').split(' ').length || 0;
    totalPromptTokens += estimatedPromptTokens;
    totalCompletionTokens += 50; // mock completion estimate
    totalTokens += estimatedPromptTokens + 50;
    successfulRequests++;
  }

  setTimeout(() => {
    if (mockMode) {
      const validated = summarizationSchema.safeParse({
        success: true,
        response: rawResponse.text,
        model: modelKey,
        timestamp: new Date().toISOString(),
      });

      if (validated.success) {
        res.json({
          success: validated.data.success,
          response: validated.data.response,
          model: validated.data.model,
          timestamp: validated.data.timestamp,
        });
      } else {
        res.status(500).json({ error: 'Internal response validation failed' });
      }
    } else {
      // In non-mock mode (no Groq API key), would call real Groq API
      // Track as failed request since no API key available
      if (trackingEnabled) {
        failedRequests++;
      }
      res.status(503).json({ error: 'Groq API not configured, use mock mode' });
    }
  }, 500 + Math.random() * 1000);
});

// Question generation endpoint
app.post('/api/v1/groq/questions', (req, res) => {
  const { text, model, numQuestions } = req.body;

  if (!text) {
    return res.status(400).json({ error: 'Text is required' });
  }

  const successResponses = {
    'mixtral-8x7b': {
      text: `Generated ${numQuestions || 5} questions using mixtral-8x7b from: "${text.substring(0, 80)}${text.length > 80 ? '...' : ''}"`,
    },
    'llama3-8b': {
      text: `Generated ${numQuestions || 5} questions using llama3-8b from: "${text.substring(0, 80)}${text.length > 80 ? '...' : ''}"`,
    },
    default: {
      text: `Generated ${numQuestions || 5} questions (model: ${model || 'unknown'}): from: "${text.substring(0, 80)}${text.length > 80 ? '...' : ''}"`,
    },
  };

  const modelKey = model || 'default';
  const rawResponse = successResponses[modelKey] || successResponses.default;

  // Track request count
  if (trackingEnabled) {
    requestCount++;
  }

  // Track token usage in mock mode: estimate based on text length,
  // never invent actual Groq API token counts
  if (trackingEnabled && mockMode) {
    const estimatedPromptTokens = (text || '').split(' ').length || 0;
    totalPromptTokens += estimatedPromptTokens;
    totalCompletionTokens += 30; // mock completion estimate for questions
    totalTokens += estimatedPromptTokens + 30;
    successfulRequests++;
  }

  setTimeout(() => {
    if (mockMode) {
      const validated = questionsSchema.safeParse({
        success: true,
        response: rawResponse.text,
        model: modelKey,
        timestamp: new Date().toISOString(),
      });

      if (validated.success) {
        res.json({
          success: validated.data.success,
          response: validated.data.response,
          model: validated.data.model,
          timestamp: validated.data.timestamp,
        });
      } else {
        res.status(500).json({ error: 'Internal response validation failed' });
      }
    } else {
      // In non-mock mode (no Groq API key), would call real Groq API
      // Track as failed request since no API key available
      if (trackingEnabled) {
        failedRequests++;
      }
      res.status(503).json({ error: 'Groq API not configured, use mock mode' });
    }
  }, 500 + Math.random() * 1000);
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