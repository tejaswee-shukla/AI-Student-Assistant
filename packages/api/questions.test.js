/**
 * Question generation endpoint tests for ASA-11-B: Structured Outputs
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { summarizationSchema, questionsSchema } from '../api/index.js';

describe('ASA-11-B: Structured AI Outputs - Schemas', () => {
  beforeEach(() => {
    // Reset tracking state
    global.requestCount = 0;
    global.successfulRequests = 0;
    global.failedRequests = 0;
    global.totalPromptTokens = 0;
    global.totalCompletionTokens = 0;
    global.totalTokens = 0;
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
      expect(result.data.model).toBe('mixtral-8x7b');
    });

    it('rejects missing success field', () => {
      const result = questionsSchema.safeParse({
        response: 'Generated questions',
        model: 'mixtral-8x7b',
        timestamp: new Date().toISOString(),
      });

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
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

    it('validates llama3-8b model', () => {
      const result = questionsSchema.safeParse({
        success: true,
        response: 'Generated 3 questions using llama3-8b from: "sample text"',
        model: 'llama3-8b',
        timestamp: new Date().toISOString(),
      });

      expect(result.success).toBe(true);
      expect(result.data.model).toBe('llama3-8b');
    });

    it('validates default model', () => {
      const result = questionsSchema.safeParse({
        success: true,
        response: 'Generated questions (model: unknown): from: "sample text"',
        model: 'default',
        timestamp: new Date().toISOString(),
      });

      expect(result.success).toBe(true);
    });
  });

  describe('summarizationSchema', () => {
    it('validates mixtral-8x7b summary', () => {
      const result = summarizationSchema.safeParse({
        success: true,
        response: 'Summary of text using mixtral-8x7b: "sample text"',
        model: 'mixtral-8x7b',
        timestamp: new Date().toISOString(),
      });

      expect(result.success).toBe(true);
      expect(result.data.model).toBe('mixtral-8x7b');
    });

    it('validates llama3-8b summary', () => {
      const result = summarizationSchema.safeParse({
        success: true,
        response: 'Summary using llama3-8b: "sample text"',
        model: 'llama3-8b',
        timestamp: new Date().toISOString(),
      });

      expect(result.success).toBe(true);
      expect(result.data.model).toBe('llama3-8b');
    });

    it(' validates default model', () => {
      const result = summarizationSchema.safeParse({
        success: true,
        response: 'Summary (model: unknown): "sample text"',
        model: 'default',
        timestamp: new Date().toISOString(),
      });

      expect(result.success).toBe(true);
    });
  });
});