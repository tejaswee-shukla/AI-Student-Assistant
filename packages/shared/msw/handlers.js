/**
 * MSW (Mock Service Worker) handlers for Groq API mocking
 * 
 * These handlers intercept API requests and return mock responses
 * for offline development without requiring a real Groq API key.
 * 
 * To enable mock mode, set the MOCK_GROQ environment variable or
 * send a mock=true query parameter / header.
 */

import { setupWorker } from 'msw';
import { rest } from 'msw';

// Base URL for Groq API
const GROQ_BASE_URL = 'https://api.groq.com/openai/v1';

// Define realistic mock responses
const mockResponses = {
  // Chat completion success responses
  chatSuccess: (model, messages) => ({
    id: 'chatcmpl-123',
    object: 'chat.completion',
    created: Math.floor(Date.now() / 1000),
    model,
    choices: [
      {
        index: 0,
        message: {
          role: 'assistant',
          content: `Mock AI response using ${model}. ${messages
            .map(m => m.content.substring(0, 20))
            .join(' ')}...`,
        },
        finish_reason: 'stop',
      },
    ],
    usage: {
      prompt_tokens: messages.reduce((sum, m) => sum + m.content.split(' ').length, 0),
      completion_tokens: 50,
      total_tokens: 0,
    },
  }),

  // Chat completion error responses
  chatError: (code, message) => ({
    error: {
      message,
      type: 'invalid_request_error',
      param: null,
      code,
    },
  }),

  // Embedding success response
  embeddingSuccess: (model, input) => ({
    data: [
      {
        object: 'embedding',
        embedding: new Array(768).fill(0.0).map(() => Math.random() - 0.5),
        index: 0,
        model,
      },
    ],
    model,
    usage: {
      prompt_tokens: input.split(' ').length,
      total_tokens: input.split(' ').length,
    },
  }),

  // Embedding error response
  embeddingError: (code, message) => ({
    error: {
      message,
      type: 'invalid_request_error',
      param: null,
      code,
    },
  }),
};

// Create the MSW worker
export const worker = setupWorker(
  // Chat completions - success
  rest.post(`${GROQ_BASE_URL}/chat/completions`, (req, res, ctx) => {
    const { model, messages } = req.body;

    // Check if mock mode is enabled
    const mockMode = req.headers.get('x-mock-mode') === 'true' ||
      process.env.MOCK_GROQ === 'true' ||
      (req.url.searchParams.get('mock') === 'true');

    if (!mockMode) {
      // In real mode, would forward to actual Groq API
      return res(
        ctx.status(503),
        ctx.json({ error: 'Groq API key required. Set x-mock-mode=true to use mock.' })
      );
    }

    const modelName = model || 'mixtral-8x7b';
    return res(
      ctx.status(200),
      ctx.json(mockResponses.chatSuccess(modelName, messages))
    );
  }),

  // Chat completions - error
  rest.post(`${GROQ_BASE_URL}/chat/completions`, (req, res, ctx) => {
    const { model } = req.body;

    const mockMode = req.headers.get('x-mock-mode') === 'true' ||
      process.env.MOCK_GROQ === 'true';

    if (!mockMode) {
      return res(
        ctx.status(503),
        ctx.json({ error: 'Groq API key required.' })
      );
    }

    return res(
      ctx.status(200),
      ctx.json(mockResponses.chatError('invalid_request_error', 'Mock error response'))
    );
  }),

  // Embeddings - success
  rest.post(`${GROQ_BASE_URL}/embeddings`, (req, res, ctx) => {
    const { model, input } = req.body;

    const mockMode = req.headers.get('x-mock-mode') === 'true' ||
      process.env.MOCK_GROQ === 'true';

    if (!mockMode) {
      return res(
        ctx.status(503),
        ctx.json({ error: 'Groq API key required.' })
      );
    }

    return res(
      ctx.status(200),
      ctx.json(mockResponses.embeddingSuccess(model, String(input)))
    );
  }),

  // Embeddings - error
  rest.post(`${GROQ_BASE_URL}/embeddings`, (req, res, ctx) => {
    const { model } = req.body;

    const mockMode = req.headers.get('x-mock-mode') === 'true' ||
      process.env.MOCK_GROQ === 'true';

    if (!mockMode) {
      return res(
        ctx.status(503),
        ctx.json({ error: 'Groq API key required.' })
      );
    }

    return res(
      ctx.status(200),
      ctx.json(mockResponses.embeddingError('invalid_request_error', 'Mock error'))
    );
  })
);