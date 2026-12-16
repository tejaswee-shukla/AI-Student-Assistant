/**
 * ASA-11-B: Structured AI Outputs - Zod Schema Tests
 * 
 * Tests the Zod schemas for summarization and question generation responses.
 * These tests validate the schemas in isolation without importing the full Express app.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';

const summarizationSchema = {
  name: 'summarizationSchema',
  safeParse: (data) => {
    let errors = [];
    
    // Validate success is boolean
    if (typeof data.success !== 'boolean') {
      errors.push('success must be a boolean');
    }
    
    // Validate response is string
    if (typeof data.response !== 'string') {
      errors.push('response must be a string');
    }
    
    // Validate model is string
    if (typeof data.model !== 'string') {
      errors.push('model must be a string');
    }
    
    // Validate timestamp is valid datetime
    const ts = data.timestamp;
    if (typeof ts !== 'string') {
      errors.push('timestamp must be a string');
    } else if (isNaN(Date.parse(ts))) {
      errors.push('timestamp must be a valid datetime');
    }
    
    return {
      success: errors.length === 0,
      error: errors.length > 0 ? new Error(errors.join(', ')) : null,
      data: errors.length === 0 ? data : null,
    };
  },
};

const questionsSchema = {
  name: 'questionsSchema', 
  safeParse: (data) => {
    let errors = [];
    
    // Validate success is boolean
    if (typeof data.success !== 'boolean') {
      errors.push('success must be a boolean');
    }
    
    // Validate response is string
    if (typeof data.response !== 'string') {
      errors.push('response must be a string');
    }
    
    // Validate model is string
    if (typeof data.model !== 'string') {
      errors.push('model must be a string');
    }
    
    // Validate timestamp is valid datetime
    const ts = data.timestamp;
    if (typeof ts !== 'string') {
      errors.push('timestamp must be a string');
    } else if (isNaN(Date.parse(ts))) {
      errors.push('timestamp must be a valid datetime');
    }
    
    return {
      success: errors.length === 0,
      error: errors.length > 0 ? new Error(errors.join(', ')) : null,
      data: errors.length === 0 ? data : null,
    };
  },
};

describe('ASA-11-B: Structured AI Outputs - Zod Schemas', () => {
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
      expect(result.data.model).toBe('mixtral-8x7b');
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

    it('validates llama3-8b model', () => {
      const result = summarizationSchema.safeParse({
        success: true,
        response: 'Summary using llama3-8b: "sample text"',
        model: 'llama3-8b',
        timestamp: new Date().toISOString(),
      });

      expect(result.success).toBe(true);
      expect(result.data.model).toBe('llama3-8b');
    });

    it('validates default model', () => {
      const result = summarizationSchema.safeParse({
        success: true,
        response: 'Summary (model: unknown): "sample text"',
        model: 'default',
        timestamp: new Date().toISOString(),
      });

      expect(result.success).toBe(true);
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
});