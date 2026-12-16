/**
 * Summarization endpoint tests for ASA-11-B: Structured Outputs
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { setupWorker } from 'msw';
import { rest } from 'msw';
import { serve } from '@hono/node-server';
import { app } from '../api/index.js';

// Mock the PrismaClient
const mockPrisma = {
  user: { findMany: () => [], create: () => {} },
  chat: { findMany: () => [], create: () => {} },
  message: { findMany: () => [], create: () => {} },
  document: { findMany: () => [], create: () => {} },
};

describe('ASA-11-B: Structured AI Outputs', () => {
  beforeEach(() => {
    // Reset tracking state
    global.requestCount = 0;
    global.successfulRequests = 0;
    global.failedRequests = 0;
    global.totalPromptTokens = 0;
    global.totalCompletionTokens = 0;
    global.totalTokens = 0;
  });

  describe('summarizationSchema', () => {
    it('validates successful summarization response', () => {
      const result = summarizationSchema.safeParse({
        success: true,
        response: 'Summary of text using mixtral-8x7b: "sample text"',
        model: 'mixtral-8x7b',
        timestamp: new Date().toISOString(),
      });

      expect(result.success).toBe(true);
    });

    it('rejects missing success field', () => {
      const result = summarizationSchema.safeParse({
        response: 'Summary text',
        model: 'mixtral-8x7b',
        timestamp: new Date().toISOString(),
      });

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('rejects non-string response', () => {
      const result = summarizationSchema.safeParse({
        success: true,
        response: 123,
        model: 'mixtral-8x7b',
        timestamp: new Date().toISOString(),
      });

      expect(result.success).toBe(false);
    });

    it('rejects invalid timestamp', () => {
      const result = summarizationSchema.safeParse({
        success: true,
        response: 'Summary',
        model: 'mixtral-8x7b',
        timestamp: 'not-a-date',
      });

      expect(result.success).toBe(false);
    });
  });

  describe('questionsSchema', () => {
    it('validates successful questions response', () => {
      const result = questionsSchema.safeParse({
        success: true,
        response: 'Generated 5 questions using mixtral-8x7b from: "sample text"',
        model: 'mixtral-8x7b',
        timestamp: new Date().toISOString(),
      });

      expect(result.success).toBe(true);
    });

    it('rejects missing success field', () => {
      const result = questionsSchema.safeParse({
        response: 'Generated questions',
        model: 'mixtral-8x7b',
        timestamp: new Date().toISOString(),
      });

      expect(result.success).toBe(false);
    });

    it('rejects non-string response', () => {
      const result = questionsSchema.safeParse({
        success: true,
        response: ['question1', 'question2'],
        model: 'mixtral-8x7b',
        timestamp: new Date().toISOString(),
      });

      expect(result.success).toBe(false);
    });
  });
});