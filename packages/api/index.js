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

// AI Chat endpoint
// POST /api/ai/chat
// Request: { messages: ChatMessage[] }
// Response: { content: string; usage?: TokenUsage }
app.post('/api/ai/chat', async (req, res) => {
  const { messages } = req.body;

  // Validate request
  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: 'Messages array is required' });
  }

  if (messages.length === 0) {
    return res.status(400).json({ error: 'Messages array cannot be empty' });
  }

  // Extract the last user message for the AI prompt
  const lastMessage = messages[messages.length - 1];
  if (lastMessage.role !== 'user') {
    return res.status(400).json({ error: 'Last message must be from user' });
  }

  const prompt = lastMessage.content;
  if (!prompt || prompt.trim().length === 0) {
    return res.status(400).json({ error: 'Prompt content is required' });
  }

  // Check if AI is enabled
  const aiEnabled = process.env.AI_ENABLED === 'true';
  if (!aiEnabled) {
    return res.status(503).json({ error: 'AI is disabled' });
  }

  const aiProvider = process.env.AI_PROVIDER || 'groq';
  const groqApiKey = process.env.GROQ_API_KEY || '';
  const groqModel = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';

  // Check if API key is configured
  if (aiProvider === 'groq' && !groqApiKey) {
    // In production, this would be a 503 or fallback error
    // For now, return a helpful error
    return res.status(503).json({ 
      error: 'Groq API key not configured. Set GROQ_API_KEY environment variable.',
      hint: 'Get your free API key at https://console.groq.com/keys'
    });
  }

  try {
    // Call the appropriate AI provider
    let content;
    let usage = undefined;

    if (aiProvider === 'groq' && groqApiKey) {
      // Call real Groq API
      const groqResponse = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${groqApiKey}`,
        },
        body: JSON.stringify({
          model: groqModel,
          messages: messages.map(m => ({
            role: m.role,
            content: m.content,
          })),
          temperature: 0.7,
          max_tokens: 1000,
        }),
        timeout: 30000, // 30 second timeout
      });

      if (!groqResponse.ok) {
        const errorData = await groqResponse.json().catch(() => ({}));
        console.error('Groq API error:', errorData);
        throw new Error(errorData.error || 'Groq API request failed');
      }

      const groqResult = await groqResponse.json();
      content = groqResult.choices[0]?.message?.content || 'No response generated';
      usage = {
        promptTokens: groqResult.usage?.prompt_tokens || 0,
        completionTokens: groqResult.usage?.completion_tokens || 0,
        totalTokens: groqResult.usage?.total_tokens || 0,
      };
    } else if (aiProvider === 'openai' && process.env.OPENAI_API_KEY) {
      // Call OpenAI API
      const openAiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
          messages: messages.map(m => ({
            role: m.role,
            content: m.content,
          })),
          temperature: 0.7,
          max_tokens: 1000,
        }),
        timeout: 30000,
      });

      if (!openAiResponse.ok) {
        const errorData = await openAiResponse.json().catch(() => ({}));
        console.error('OpenAI API error:', errorData);
        throw new Error(errorData.error || 'OpenAI API request failed');
      }

      const openAiResult = await openAiResponse.json();
      content = openAiResult.choices[0]?.message?.content || 'No response generated';
      usage = {
        promptTokens: openAiResult.usage?.prompt_tokens || 0,
        completionTokens: openAiResult.usage?.completion_tokens || 0,
        totalTokens: openAiResult.usage?.total_tokens || 0,
      };
    } else {
      // Fallback: return mock response for development
      content = `I understand you're asking about: "${prompt}". This is a mock response since no API key is configured.`;
    }

    res.json({ content, usage });
  } catch (error) {
    console.error('AI Chat error:', error);
    // Never expose API keys or sensitive prompt details
    const errorMessage = error.message || 'Internal server error';
    res.status(500).json({ error: 'Failed to get AI response' });
  }
});

// AI Summarization endpoint
// POST /api/ai/summarize
// Request: { notes: string; maxLength?: number }
// Response: { summary: string; originalLength: number; summaryLength: number }
app.post('/api/ai/summarize', async (req, res) => {
  const { notes, maxLength } = req.body;

  // Validate request
  if (!notes || typeof notes !== 'string') {
    return res.status(400).json({ error: 'Notes string is required' });
  }

  if (notes.trim().length === 0) {
    return res.status(400).json({ error: 'Notes cannot be empty' });
  }

  if (notes.length > 50000) {
    return res.status(400).json({ error: 'Notes cannot exceed 50,000 characters' });
  }

  // Check if AI is enabled
  const aiEnabled = process.env.AI_ENABLED === 'true';
  if (!aiEnabled) {
    return res.status(503).json({ error: 'AI is disabled' });
  }

  const aiProvider = process.env.AI_PROVIDER || 'groq';
  const groqApiKey = process.env.GROQ_API_KEY || '';
  const groqModel = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';

  // Check if API key is configured
  if (aiProvider === 'groq' && !groqApiKey) {
    return res.status(503).json({ 
      error: 'Groq API key not configured. Set GROQ_API_KEY environment variable.',
      hint: 'Get your free API key at https://console.groq.com/keys'
    });
  }

  try {
    // Create summarization prompt preserving definitions, formulas, dates, names
    const summarizationPrompt = `
Summarize the following study notes concisely while preserving important educational content:

NOTES:
${notes}

INSTRUCTIONS:
- Create a concise summary focusing on key concepts, definitions, and formulas
- Preserve important names, dates, and mathematical formulas exactly as written
- Maintain the educational context and learning objectives
- Output in clear, structured format suitable for study review
- Max length: ${maxLength || 1000} characters for the summary
- Do not invent or hallucinate information not present in the original notes
- Output only the summary, no additional commentary
`.trim();

    let content;
    let usage = undefined;

    if (aiProvider === 'groq' && groqApiKey) {
      // Call real Groq API
      const groqResponse = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${groqApiKey}`,
        },
        body: JSON.stringify({
          model: groqModel,
          messages: [{ role: 'user', content: summarizationPrompt }],
          temperature: 0.3, // Lower temperature for more consistent summaries
          max_tokens: (maxLength || 1000),
        }),
        timeout: 30000, // 30 second timeout
      });

      if (!groqResponse.ok) {
        const errorData = await groqResponse.json().catch(() => ({}));
        console.error('Groq API error:', errorData);
        throw new Error(errorData.error || 'Groq API request failed');
      }

      const groqResult = await groqResponse.json();
      content = groqResult.choices[0]?.message?.content || 'No summary generated';
      usage = {
        promptTokens: groqResult.usage?.prompt_tokens || 0,
        completionTokens: groqResult.usage?.completion_tokens || 0,
        totalTokens: groqResult.usage?.total_tokens || 0,
      };
    } else if (aiProvider === 'openai' && process.env.OPENAI_API_KEY) {
      // Call OpenAI API
      const openAiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
          messages: [{ role: 'user', content: summarizationPrompt }],
          temperature: 0.3,
          max_tokens: (maxLength || 1000),
        }),
        timeout: 30000,
      });

      if (!openAiResponse.ok) {
        const errorData = await openAiResponse.json().catch(() => ({}));
        console.error('OpenAI API error:', errorData);
        throw new Error(errorData.error || 'OpenAI API request failed');
      }

      const openAiResult = await openAiResponse.json();
      content = openAiResult.choices[0]?.message?.content || 'No summary generated';
      usage = {
        promptTokens: openAiResult.usage?.prompt_tokens || 0,
        completionTokens: openAiResult.usage?.completion_tokens || 0,
        totalTokens: openAiResult.usage?.total_tokens || 0,
      };
    } else {
      // Fallback: return processed summary for development
      // Simple extraction: first sentence(s) + key concept highlighting
      const sentences = notes.split('.').filter(s => s.trim().length > 0);
      const keySentences = sentences.slice(0, Math.min(3, sentences.length));
      content = keySentences.map(s => s.trim()).join('. ') + (keySentences.length > 0 ? '.' : '');
      if (content.length > (maxLength || 1000)) {
        content = content.substring(0, (maxLength || 1000)) - 3 + '...';
      }
    }

    const originalLength = notes.length;
    const summaryLength = content ? content.length : 0;

    res.json({ summary: content, originalLength, summaryLength });
  } catch (error) {
    console.error('AI Summarization error:', error);
    // Never expose API keys or sensitive note content in error responses
    const errorMessage = error.message || 'Internal server error';
    res.status(500).json({ error: 'Failed to generate summary' });
  }
});

// AI Practice Questions generator endpoint
// POST /api/ai/generate-questions
// Request: { topic: string; notes?: string; count?: number; difficulty?: "easy" | "medium" | "hard" }
// Response: { questions: [ { question: string, options: [string, string, string, string], correctAnswer: 0, explanation: string } ] }
app.post('/api/ai/generate-questions', async (req, res) => {
  const { topic, notes, count, difficulty } = req.body;

  // Validate request
  if (!topic || typeof topic !== 'string') {
    return res.status(400).json({ error: 'Topic string is required' });
  }

  if (topic.trim().length === 0) {
    return res.status(400).json({ error: 'Topic cannot be empty' });
  }

  if (notes && typeof notes !== 'string') {
    return res.status(400).json({ error: 'Notes must be a string' });
  }

  if (notes && notes.trim().length > 0 && notes.length > 50000) {
    return res.status(400).json({ error: 'Notes cannot exceed 50,000 characters' });
  }

  // Set defaults
  const questionCount = count && Number.isInteger(Number(count)) && Number(count) >= 1 && Number(count) <= 20 ? Number(count) : 5;
  const diff = difficulty && ['easy', 'medium', 'hard'].includes(difficulty) ? difficulty : 'medium';

  // Check if AI is enabled
  const aiEnabled = process.env.AI_ENABLED === 'true';
  if (!aiEnabled) {
    return res.status(503).json({ error: 'AI is disabled' });
  }

  const aiProvider = process.env.AI_PROVIDER || 'groq';
  const groqApiKey = process.env.GROQ_API_KEY || '';
  const groqModel = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';

  // Check if API key is configured
  if (aiProvider === 'groq' && !groqApiKey) {
    return res.status(503).json({ 
      error: 'Groq API key not configured. Set GROQ_API_KEY environment variable.',
      hint: 'Get your free API key at https://console.groq.com/keys'
    });
  }

  try {
    // Build the prompt for question generation
    const topicSection = topic.trim();
    const notesSection = notes && notes.trim().length > 0 ? `\nNOTES:\n${notes}` : '';

    const prompt = `
Generate ${questionCount} ${diff} practice questions based on the following:

${topicSection}${notesSection}

INSTRUCTIONS:
- Generate exactly ${questionCount} multiple-choice questions
- Each question must have exactly 4 options (A, B, C, D)
- One option must be correct (indicate its index 0-3)
- Provide a clear explanation for the correct answer
- Questions should be educational and relevant to the topic/notes
- Format each question as a JSON object with: question, options [4 strings], correctAnswer (0-3), explanation
- Return a JSON array of these objects
- Do not include any additional text or commentary outside the JSON array
`.trim();

    let content;
    let usage = undefined;

    if (aiProvider === 'groq' && groqApiKey) {
      // Call real Groq API
      const groqResponse = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${groqApiKey}`,
        },
        body: JSON.stringify({
          model: groqModel,
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.7,
          max_tokens: 2000,
        }),
        timeout: 30000,
      });

      if (!groqResponse.ok) {
        const errorData = await groqResponse.json().catch(() => ({}));
        console.error('Groq API error:', errorData);
        throw new Error(errorData.error || 'Groq API request failed');
      }

      const groqResult = await groqResponse.json();
      content = groqResult.choices[0]?.message?.content || '[]';
      usage = {
        promptTokens: groqResult.usage?.prompt_tokens || 0,
        completionTokens: groqResult.usage?.completion_tokens || 0,
        totalTokens: groqResult.usage?.total_tokens || 0,
      };
    } else if (aiProvider === 'openai' && process.env.OPENAI_API_KEY) {
      // Call OpenAI API
      const openAiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.7,
          max_tokens: 2000,
        }),
        timeout: 30000,
      });

      if (!openAiResponse.ok) {
        const errorData = await openAiResponse.json().catch(() => ({}));
        console.error('OpenAI API error:', errorData);
        throw new Error(errorData.error || 'OpenAI API request failed');
      }

      const openAiResult = await openAiResponse.json();
      content = openAiResult.choices[0]?.message?.content || '[]';
      usage = {
        promptTokens: openAiResult.usage?.prompt_tokens || 0,
        completionTokens: openAiResult.usage?.completion_tokens || 0,
        totalTokens: openAiResult.usage?.total_tokens || 0,
      };
    } else {
      // Fallback: generate mock questions for development
      const mockQuestions = generateMockQuestions(topic, questionCount, diff);
      content = JSON.stringify(mockQuestions);
    }

    // Parse and validate the AI output
    let questions = [];
    try {
      questions = JSON.parse(content);
    } catch {
      // If JSON parsing fails, retry once
      try {
        questions = JSON.parse(content);
      } catch {
        // If second parse fails, return error
        return res.status(500).json({ error: 'Failed to parse AI response' });
      }
    }

    // Validate the questions format
    const validatedQuestions = questions.filter((q: any) => 
      q && 
      q.question && q.question.trim().length > 0 && 
      Array.isArray(q.options) && q.options.length === 4 && 
      typeof q.correctAnswer === 'number' && q.correctAnswer >= 0 && q.correctAnswer <= 3 &&
      q.explanation && q.explanation.trim().length > 0
    );

    // If validation filtered out all questions, return error
    if (validatedQuestions.length === 0) {
      return res.status(500).json({ error: 'AI generated malformed questions. Please retry.' });
    }

    const originalLength = notes?.length || 0;
    const summaryLength = notes?.length || 0;

    res.json({ questions: validatedQuestions });
  } catch (error) {
    console.error('AI Questions generation error:', error);
    // Never expose API keys or sensitive topic/note content in error responses
    const errorMessage = error.message || 'Internal server error';
    res.status(500).json({ error: 'Failed to generate practice questions' });
  }
});

// API v1 status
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

// Mock question generator for development
function generateMockQuestions(topic: string, count: number, difficulty: string) {
  const topics = topic.split(' ').slice(0, 5).join(' ');
  const difficultyLabels = { easy: 'basic', medium: 'intermediate', hard: 'advanced' };
  const label = difficultyLabels[difficulty] || 'intermediate';
  
  const questions = [];
  for (let i = 0; i < count; i++) {
    const correctIdx = Math.floor(Math.random() * 4);
    const options = [];
    for (let j = 0; j < 4; j++) {
      if (j === correctIdx) {
        options.push(`Correct answer ${i + 1} about ${topic}`);
      } else {
        options.push(`Distractor ${j + 1} for ${topic}`);
      }
    }
    questions.push({
      question: `Question ${i + 1} about ${topic}`,
      options: options,
      correctAnswer: correctIdx,
      explanation: `This is the correct answer because it covers the key concept of ${topic}.`
    });
  }
  return questions;
}

// AI mock endpoint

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