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

// LlmProvider interface and implementations
// This provides a consistent pattern for different AI providers

// Base LlmProvider interface
class LlmProvider {
  constructor(config = {}) {
    this.name = config.name || 'unknown';
    this.apiKey = config.apiKey || '';
    this.model = config.model || '';
  }

  isAvailable() {
    return !!this.apiKey;
  }

  generateEmbedding(text) {
    // Default: return null, individual providers should override
    console.debug(`Embedding not supported by ${this.name}`);
    return null;
  }

  async chatCompletion(messages, options = {}) {
    throw new Error('chatCompletion not implemented');
  }

  async streamingChatCompletion(messages, options = {}) {
    throw new Error('streamingChatCompletion not implemented');
  }
}

// GroqProvider - OpenAI-compatible Groq API provider (uses openai package with baseURL)
class GroqProvider extends LlmProvider {
  constructor(config = {}) {
    super({
      name: 'groq',
      apiKey: config.apiKey || '',
      model: config.model || 'llama-3.3-70b-versatile',
    });
    this.temperature = config.temperature !== undefined ? config.temperature : 0.6;
    this.maxTokens = config.maxTokens !== undefined ? config.maxTokens : 1024;
  }

  isAvailable() {
    return super.isAvailable() && !!this.apiKey;
  }

  async chatCompletion(messages, options = {}) {
    if (!this.isAvailable()) {
      return {
        success: false,
        error: 'Groq API key not configured',
        provider: 'groq',
      };
    }

    try {
      const { Configuration, OpenAIApi } = require('openai');
      const configuration = new Configuration({
        apiKey: this.apiKey,
        baseURL: 'https://api.groq.com/openai/v1',
      });
      const client = new OpenAIApi(configuration);

      const response = await client.createChatCompletion({
        messages,
        model: this.model,
        temperature: options.temperature ?? this.temperature,
        max_tokens: options.maxTokens ?? this.maxTokens,
      });

      return {
        success: true,
        response: response.choices[0]?.message?.content || '',
        model: response.model || this.model,
        usage: response.usage,
        provider: 'groq',
      };
    } catch (error) {
      console.error(`Groq API error: ${error.message}`);
      return {
        success: false,
        error: error.message || 'Groq API request failed',
        provider: 'groq',
      };
    }
  }

  async streamingChatCompletion(messages, options = {}) {
    if (!this.isAvailable()) {
      return {
        success: false,
        error: 'Groq API key not configured',
        provider: 'groq',
      };
    }

    try {
      const { Configuration, OpenAIApi } = require('openai');
      const configuration = new Configuration({
        apiKey: this.apiKey,
        baseURL: 'https://api.groq.com/openai/v1',
      });
      const client = new OpenAIApi(configuration);

      const chunks = [];
      const stream = client.createChatCompletionStream({
        messages,
        model: this.model,
        temperature: options.temperature ?? this.temperature,
        max_tokens: options.maxTokens ?? this.maxTokens,
      });

      for await (const chunk of stream) {
        const content = chunk.choices?.[0]?.delta?.content || '';
        chunks.push(content);
      }

      const fullResponse = chunks.join('');

      return {
        success: true,
        response: fullResponse,
        model: this.model,
        provider: 'groq',
        chunks,
      };
    } catch (error) {
      console.error(`Groq streaming API error: ${error.message}`);
      return {
        success: false,
        error: error.message || 'Groq streaming API request failed',
        provider: 'groq',
      };
    }
  }
}

// Provider factory
const providerFactory = {
  providers: {
    openai: {
      name: 'openai',
      defaultModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      create: (config) => new (require('openai').default || require('openai'))({
        apiKey: process.env.OPENAI_API_KEY || '',
        ...config,
      }),
    },
    groq: {
      name: 'groq',
      defaultModel: groqModel || 'llama-3.3-70b-versatile',
      create: (config) => new GroqProvider({
        apiKey: groqApiKey,
        model: config.model || groqModel || 'llama-3.3-70b-versatile',
        temperature: config.temperature,
        maxTokens: config.maxTokens,
      }),
    },
  },

  createProvider(providerName, config = {}) {
    const providerConfig = this.providers[providerName];
    if (!providerConfig) {
      console.error(`Unknown provider: ${providerName}`);
      return null;
    }
    return providerConfig.create(config);
  },

  getAvailableProviders() {
    return Object.keys(this.providers);
  },
};

// Initialize default providers
const openaiProvider = providerFactory.createProvider('openai');
const groqProvider = providerFactory.createProvider('groq');

// Configuration helpers
const getProviderConfig = (providerName) => {
  const providerConfig = providerFactory.providers[providerName];
  if (!providerConfig) return null;
  return {
    name: providerConfig.name,
    defaultModel: providerConfig.defaultModel,
    isAvailable: () => providerFactory.createProvider(providerName).isAvailable(),
  };
};

// Reset port variable placement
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