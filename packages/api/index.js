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

// Zod schemas for function/tool calling
const toolParameterSchema = zod.object({
  type: zod.string(),
  description: zod.string().optional(),
  properties: zod.record(zod.any()).optional(),
  required: zod.array(zod.string()).optional(),
});

const toolDefinitionSchema = zod.object({
  name: zod.string(),
  description: zod.string(),
  parameters: toolParameterSchema,
});

const toolCallSchema = zod.object({
  id: zod.string(),
  type: zod.literal('function'),
  function: zod.object({
    name: zod.string().min(1, 'Function name is required'),
    arguments: zod.string().min(1, 'Arguments are required'),
  }),
});

const functionCallingSupport = {
  toolDefinition: toolDefinitionSchema,
  toolCall: toolCallSchema,
};

const port = process.env.PORT_API || 5000;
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

// Groq AI mock endpoint with function calling support
let mockMode = process.env.NODE_ENV === 'development';

app.post('/api/v1/groq/mock', (req, res) => {
  const { prompt, model, tools } = req.body;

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

  // Validate tool definitions if provided
  let validatedTools = [];
  if (tools && Array.isArray(tools)) {
    for (const tool of tools) {
      const result = functionCallingSupport.toolDefinition.safeParse(tool);
      if (result.success) {
        validatedTools.push(result.data);
      }
      // Silently skip invalid tool definitions
    }
  }

  // Simulate tool calls in mock mode
  const simulatedToolCalls = [];
  if (validatedTools.length > 0 && mockMode) {
    for (const tool of validatedTools) {
      simulatedToolCalls.push({
        id: `call_${Math.random().toString(36).substring(2, 15)}`,
        type: 'function',
        function: {
          name: tool.name,
          arguments: JSON.stringify({
            prompt: prompt.substring(0, 100),
            model: model || 'mixtral-8x7b',
          }),
        },
      });
    }
  }

  setTimeout(() => {
    if (mockMode) {
      let responseText = rawResponse.text;
      let toolCalls = null;

      // Include tool call information in the response
      if (simulatedToolCalls.length > 0) {
        toolCalls = simulatedToolCalls.map(tc => ({
          id: tc.id,
          type: tc.type,
          function: {
            name: tc.function.name,
            arguments: tc.function.arguments,
          },
        }));
        // Enhance response text to indicate tool usage
        responseText = `Mock AI response using ${model} with tool ${toolCalls.length > 1 ? 'calls' : 'call'}: ${responseText}`;
      }

      res.json({
        success: true,
        response: responseText,
        model: modelKey,
        toolCalls,
        timestamp: new Date().toISOString(),
      });
    } else {
      // In non-mock mode, would call real Groq API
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