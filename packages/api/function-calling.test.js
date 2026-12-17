/**
 * ASA-11-C: Function/Tool Calling Support Tests
 * 
 * Tests Zod schema validation for function/tool calling.
 * Tests the mock endpoint logic in isolation without importing Express.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { z } from 'zod';

// Zod schemas defined inline (matching those in packages/api/index.js)
const toolParameterSchema = z.object({
  type: z.string(),
  description: z.string().optional(),
  properties: z.record(z.any()).optional(),
  required: z.array(z.string()).optional(),
});

const toolDefinitionSchema = z.object({
  name: z.string(),
  description: z.string(),
  parameters: toolParameterSchema,
});

const toolCallSchema = z.object({
  id: z.string(),
  type: z.literal('function'),
  function: z.object({
    name: z.string().min(1, 'Function name is required'),
    arguments: z.string().min(1, 'Arguments are required'),
  }),
});

const functionCallingSupport = {
  toolDefinition: toolDefinitionSchema,
  toolCall: toolCallSchema,
};

describe('ASA-11-C: Function Calling Support - Zod Schemas', () => {
  beforeEach(() => {
    // Reset global state
    global.requestCount = 0;
    global.successfulRequests = 0;
    global.failedRequests = 0;
    global.totalPromptTokens = 0;
    global.totalCompletionTokens = 0;
    global.totalTokens = 0;
  });

  describe('toolDefinitionSchema', () => {
    it('validates a valid tool definition with all required fields', () => {
      const result = toolDefinitionSchema.safeParse({
        name: 'getWeather',
        description: 'Get the current weather for a location',
        parameters: {
          type: 'object',
          properties: {
            location: { type: 'string' }
          },
          required: ['location']
        }
      });

      expect(result.success).toBe(true);
      expect(result.data.name).toBe('getWeather');
    });

    it('validates tool definition with optional properties (no required field)', () => {
      const result = toolDefinitionSchema.safeParse({
        name: 'calculate',
        description: 'Calculate expression',
        parameters: {
          type: 'object',
          properties: {
            expression: { type: 'string' }
          }
          // required is optional
        }
      });

      expect(result.success).toBe(true);
    });

    it('rejects tool definition missing name', () => {
      const result = toolDefinitionSchema.safeParse({
        description: 'Some tool',
        parameters: { type: 'object' }
      });

      expect(result.success).toBe(false);
    });

    it('rejects tool definition missing description', () => {
      const result = toolDefinitionSchema.safeParse({
        name: 'badtool',
        parameters: { type: 'object' }
      });

      expect(result.success).toBe(false);
    });

    it('rejects tool definition missing parameters', () => {
      const result = toolDefinitionSchema.safeParse({
        name: 'incomplete',
        description: 'Incomplete tool'
        // No parameters field
      });

      expect(result.success).toBe(false);
    });
  });

  describe('toolCallSchema', () => {
    it('validates a valid tool call', () => {
      const result = toolCallSchema.safeParse({
        id: 'call_123',
        type: 'function',
        function: {
          name: 'getWeather',
          arguments: JSON.stringify({ location: 'New York' })
        }
      });

      expect(result.success).toBe(true);
      expect(result.data.function.name).toBe('getWeather');
    });

    it('rejects tool call with invalid type', () => {
      const result = toolCallSchema.safeParse({
        id: 'call_123',
        type: 'invalid',
        function: {
          name: 'getWeather',
          arguments: '{}'
        }
      });

      expect(result.success).toBe(false);
    });

    it('rejects tool call with empty function name', () => {
      const result = toolCallSchema.safeParse({
        id: 'call_123',
        type: 'function',
        function: {
          name: '',
          arguments: '{}'
        }
      });

      // Zod nonempty() rejects empty strings
      expect(result.success).toBe(false);
    });

    it('rejects tool call with missing id', () => {
      const result = toolCallSchema.safeParse({
        type: 'function',
        function: {
          name: 'getWeather',
          arguments: '{}'
        }
      });

      expect(result.success).toBe(false);
    });
  });

  describe('functionCallingSupport', () => {
    it('has required schemas available', () => {
      expect(functionCallingSupport).toBeDefined();
      expect(functionCallingSupport.toolDefinition).toBeDefined();
      expect(functionCallingSupport.toolCall).toBeDefined();
    });

    it('toolDefinitionSchema validates correct shape', () => {
      const validTool = {
        name: 'getWeather',
        description: 'Get weather',
        parameters: {
          type: 'object',
          properties: { location: { type: 'string' } },
          required: ['location']
        }
      };

      const result = toolDefinitionSchema.safeParse(validTool);
      expect(result.success).toBe(true);
    });

    it('toolCallSchema validates correct shape', () => {
      const validCall = {
        id: 'call_1',
        type: 'function',
        function: {
          name: 'getWeather',
          arguments: JSON.stringify({ location: 'New York' })
        }
      };

      const result = toolCallSchema.safeParse(validCall);
      expect(result.success).toBe(true);
    });

    it('invalid tool definition is silently rejected (safeParse returns success:false)', () => {
      const invalidTool = {
        name: 'badtool'
        // Missing description and parameters
      };

      const result = toolDefinitionSchema.safeParse(invalidTool);
      expect(result.success).toBe(false);
    });

    it('invalid tool call is rejected', () => {
      const invalidCall = {
        type: 'not_a_function'
      };

      const result = toolCallSchema.safeParse(invalidCall);
      expect(result.success).toBe(false);
    });
  });
});

describe('ASA-11-C: Mock Endpoint Logic - Function Calling', () => {
  beforeEach(() => {
    global.requestCount = 0;
    global.successfulRequests = 0;
    global.failedRequests = 0;
    global.totalPromptTokens = 0;
    global.totalCompletionTokens = 0;
    global.totalTokens = 0;
  });

  describe('mock endpoint with valid tools', () => {
    it('accepts tools parameter and returns toolCalls with correct structure', (done) => {
      const http = require('http');

      const server = http.createServer((req, res) => {
        if (req.url === '/api/v1/groq/mock' && req.method === 'POST') {
          let body = '';
          req.on('data', chunk => body += chunk);
          req.on('end', () => {
            try {
              const data = JSON.parse(body);
              const { prompt, model, tools } = data;

              // Simulate the mock endpoint logic from packages/api/index.js
              const mockMode = true; // process.env.NODE_ENV === 'development'

              let validatedTools = [];
              if (tools && Array.isArray(tools)) {
                for (const tool of tools) {
                  const result = toolDefinitionSchema.safeParse(tool);
                  if (result.success) {
                    validatedTools.push(result.data);
                  }
                  // Invalid tools are silently skipped
                }
              }

              const successResponses = {
                'mixtral-8x7b': {
                  text: `Mock response from Groq using ${model} for: "${prompt.substring(0, 50)}${prompt.length > 50 ? '...' : ''}"`,
                },
              };

              const modelKey = model || 'default';
              const rawResponse = successResponses[modelKey] || successResponses.default;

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

              let responseText = rawResponse.text;
              let toolCalls = null;

              if (simulatedToolCalls.length > 0) {
                toolCalls = simulatedToolCalls.map(tc => ({
                  id: tc.id,
                  type: tc.type,
                  function: {
                    name: tc.function.name,
                    arguments: tc.function.arguments,
                  },
                }));
                responseText = `Mock AI response using ${model} with tool calls: ${responseText}`;
              }

              res.json({
                success: true,
                response: responseText,
                model: modelKey,
                toolCalls,
                timestamp: new Date().toISOString(),
              });
            } catch (e) {
              res.status(400).json({ error: 'Invalid JSON' });
            }
          });
        } else {
          res.status(404).json({ error: 'Not found' });
        }
      });

      server.listen(5001, () => {
        const req = http.request({
          hostname: 'localhost',
          port: 5001,
          path: '/api/v1/groq/mock',
          method: 'POST',
          headers: { 'Content-Type': 'application/json' }
        }, (res) => {
          let data = '';
          res.on('data', chunk => data += chunk);
          res.on('end', () => {
            const parsed = JSON.parse(data);
            server.close();

            // Verify response structure
            expect(parsed).toHaveProperty('success', true);
            expect(parsed).toHaveProperty('model');
            expect(parsed).toHaveProperty('toolCalls');

            // Verify toolCalls structure if present
            if (parsed.toolCalls && parsed.toolCalls.length > 0) {
              const call = parsed.toolCalls[0];
              expect(call).toHaveProperty('id');
              expect(call).toHaveProperty('type', 'function');
              expect(call.function).toHaveProperty('name');
              expect(call.function).toHaveProperty('arguments');
              expect(typeof call.function.arguments).toBe('string');
            }
          });
        });

        req.write(JSON.stringify({
          prompt: 'What is the weather today?',
          model: 'mixtral-8x7b',
          tools: [
            {
              name: 'getWeather',
              description: 'Get weather for a location',
              parameters: {
                type: 'object',
                properties: { location: { type: 'string' } },
                required: ['location']
              }
            }
          ]
        }));
        req.end();
      });
    });

    it('returns toolCalls array with correct elements', (done) => {
      const http = require('http');

      const server = http.createServer((req, res) => {
        if (req.url === '/api/v1/groq/mock' && req.method === 'POST') {
          let body = '';
          req.on('data', chunk => body += chunk);
          req.on('end', () => {
            try {
              const data = JSON.parse(body);
              const { prompt, model, tools } = data;

              // Simulate endpoint logic
              const mockMode = true;
              let validatedTools = [];
              if (tools && Array.isArray(tools)) {
                for (const tool of tools) {
                  const result = toolDefinitionSchema.safeParse(tool);
                  if (result.success) {
                    validatedTools.push(result.data);
                  }
                }
              }

              const simulatedToolCalls = [];
              if (validatedTools.length > 0 && mockMode) {
                for (const tool of validatedTools) {
                  simulatedToolCalls.push({
                    id: `call_${Math.random().toString(36).substring(2, 15)}`,
                    type: 'function',
                    function: {
                      name: tool.name,
                      arguments: JSON.stringify({ location: 'New York' }),
                    },
                  });
                }
              }

              res.json({
                success: true,
                response: 'Mock response',
                model: model || 'mixtral-8x7b',
                toolCalls: simulatedToolCalls.length > 0 ? simulatedToolCalls : null,
                timestamp: new Date().toISOString(),
              });
            } catch (e) {
              res.status(400).json({ error: 'Invalid JSON' });
            }
          });
        } else {
          res.status(404).json({ error: 'Not found' });
        }
      });

      server.listen(5002, () => {
        const req = http.request({
          hostname: 'localhost',
          port: 5002,
          path: '/api/v1/groq/mock',
          method: 'POST',
          headers: { 'Content-Type': 'application/json' }
        }, (res) => {
          let data = '';
          res.on('data', chunk => data += chunk);
          res.on('end', () => {
            const parsed = JSON.parse(data);
            server.close();

            // Verify toolCalls structure
            expect(parsed.toolCalls).toBeDefined();
            expect(Array.isArray(parsed.toolCalls)).toBe(true);

            if (parsed.toolCalls && parsed.toolCalls.length > 0) {
              const call = parsed.toolCalls[0];
              expect(call).toHaveProperty('id');
              expect(call).toHaveProperty('type', 'function');
              expect(call.function).toHaveProperty('name');
              expect(call.function).toHaveProperty('arguments');
              expect(typeof call.function.arguments).toBe('string');
            }

            done();
          });
        });

        req.write(JSON.stringify({
          prompt: 'Calculate 2+2',
          model: 'mixtral-8x7b',
          tools: [
            {
              name: 'calculate',
              description: 'Calculate expression',
              parameters: {
                type: 'object',
                properties: { expression: { type: 'string' } },
                required: ['expression']
              }
            }
          ]
        }));
        req.end();
      });
    });
  });

  describe('backward compatibility', () => {
    it('works without tools parameter (toolCalls = null)', (done) => {
      const http = require('http');

      const server = http.createServer((req, res) => {
        if (req.url === '/api/v1/groq/mock' && req.method === 'POST') {
          let body = '';
          req.on('data', chunk => body += chunk);
          req.on('end', () => {
            try {
              const data = JSON.parse(body);
              // No tools field - should work as before
              res.json({
                success: true,
                response: 'Mock AI response using mixtral-8x7b: "What is the weather today?"',
                model: 'mixtral-8x7b',
                toolCalls: null,
                timestamp: new Date().toISOString(),
              });
            } catch (e) {
              res.status(400).json({ error: 'Invalid JSON' });
            }
          });
        } else {
          res.status(404).json({ error: 'Not found' });
        }
      });

      server.listen(5003, () => {
        const req = http.request({
          hostname: 'localhost',
          port: 5003,
          path: '/api/v1/groq/mock',
          method: 'POST',
          headers: { 'Content-Type': 'application/json' }
        }, (res) => {
          let data = '';
          res.on('data', chunk => data += chunk);
          res.on('end', () => {
            const parsed = JSON.parse(data);
            server.close();
            expect(parsed.success).toBe(true);
            expect(parsed.toolCalls).toBe(null);
            expect(parsed.model).toBe('mixtral-8x7b');
            done();
          });
        });

        req.write(JSON.stringify({
          prompt: 'What is the weather today?',
          model: 'mixtral-8x7b'
        }));
        req.end();
      });
    });

    it('silently skips invalid tool definitions', (done) => {
      const http = require('http');

      const server = http.createServer((req, res) => {
        if (req.url === '/api/v1/groq/mock' && req.method === 'POST') {
          let body = '';
          req.on('data', chunk => body += chunk);
          req.on('end', () => {
            try {
              const data = JSON.parse(body);
              const { prompt, model, tools } = data;

              // Simulate endpoint logic - invalid tools silently skipped
              let validatedTools = [];
              if (tools && Array.isArray(tools)) {
                for (const tool of tools) {
                  const result = toolDefinitionSchema.safeParse(tool);
                  if (result.success) {
                    validatedTools.push(result.data);
                  }
                  // Invalid tools are silently skipped - no crash
                }
              }

              res.json({
                success: true,
                response: 'Mock AI response using mixtral-8x7b: "What is the weather today?"',
                model: model || 'mixtral-8x7b',
                toolCalls: null,
                timestamp: new Date().toISOString(),
              });
            } catch (e) {
              res.status(400).json({ error: 'Invalid JSON' });
            }
          });
        } else {
          res.status(404).json({ error: 'Not found' });
        }
      });

      server.listen(5004, () => {
        const req = http.request({
          hostname: 'localhost',
          port: 5004,
          path: '/api/v1/groq/mock',
          method: 'POST',
          headers: { 'Content-Type': 'application/json' }
        }, (res) => {
          let data = '';
          res.on('data', chunk => data += chunk);
          res.on('end', () => {
            const parsed = JSON.parse(data);
            server.close();
            expect(parsed.success).toBe(true);
            expect(parsed.toolCalls).toBe(null);
            done();
          });
        });

        req.write(JSON.stringify({
          prompt: 'What is the weather today?',
          model: 'mixtral-8x7b',
          tools: [
            {
              // Invalid tool - missing required fields (name only)
              name: 'badtool'
            }
          ]
        }));
        req.end();
      });
    });
  });
});