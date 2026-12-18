import { create } from 'zustand';
import { v4 as uuidv4 } from 'https://cdn.skypack.dev/uuid';
import React, { useState, useEffect } from 'react';
import ReactDOM from 'react-dom/client';

// Types matching ASA-6 backend contract
export type TokenUsage = {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
};

export type ChatMessage = {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
};

// API base URL - will be configured per environment
const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:5000';

// API contract aligned with ASA-6:
// POST /api/ai/chat
// Request: { messages: ChatMessage[] }
// Response: { content: string; usage?: TokenUsage }

/** ============= Zustand Store ============= */

const useChatStore = create(set => ({
  messages: [] as ChatMessage[],
  loading: false,
  error: null,

  // Actions
  addMessage: (message: ChatMessage) => set(state => ({
    messages: [...state.messages, message],
  })),

  setLoading: (loading: boolean) => set({ loading }),

  setError: (error: string | null) => set({ error }),

  clearMessages: () => set({ messages: [] }),

  updateMessageContent: (messageId: string, content: string) => set(state => ({
    messages: state.messages.map(msg =>
      msg.id === messageId ? { ...msg, content } : msg
    ),
  })),

  addSystemMessage: (text: string) => set(state => ({
    messages: [
      ...state.messages,
      { id: uuidv4(), role: 'system', content: text, timestamp: new Date().toISOString() },
    ],
  })),

  removeSystemMessage: (messageId: string) => set(state => ({
    messages: state.messages.filter(msg => msg.id !== messageId),
  })),
}));

/** ============= React Component ============= */

interface ChatProps {
  apiBase?: string;
}

const ChatApp: React.FC<ChatProps> = ({ apiBase }) => {
  const {
    messages,
    loading,
    error,
    addMessage,
    setLoading,
    setError,
    clearMessages,
    addSystemMessage,
    removeSystemMessage,
  } = useChatStore();

  const [inputValue, setInputValue] = useState('');
  const [sending, setSending] = useState(false);

  // Handle input change
  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputValue(e.target.value);
  };

  // Handle send message (Enter without Shift)
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (e.shiftKey) {
        // Shift+Enter for newline
        setInputValue(prev => prev + '\n');
      } else if (inputValue.trim()) {
        // Enter without Shift: send message
        sendMessage();
      }
    }
  };

  // Send message to backend
  const sendMessage = async () => {
    const text = inputValue.trim();
    if (!text) return;

    setSending(true);
    setInputValue('');

    try {
      const response = await fetch(`${API_BASE}/api/ai/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ messages: messages.map(m => ({ role: m.role, content: m.content })).concat({ role: 'user', content: text }) }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'API request failed');
      }

      const data = await response.json();
      const content = data.content || 'No response';
      const usage = data.usage;

      addMessage({
        id: uuidv4(),
        role: 'user',
        content: text,
        timestamp: new Date().toISOString(),
      });

      // Add assistant response (no mock/placeholder responses)
      addAssistantResponse(content, usage);

    } catch (err) {
      console.error('Chat error:', err);
      addSystemMessage(`Error: ${err.message}`);
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  // Add assistant response
  const addAssistantResponse = (content: string, usage?: TokenUsage) => {
    setLoading(true);
    addMessage({
      id: uuidv4(),
      role: 'assistant',
      content,
      timestamp: new Date().toISOString(),
    });
    setLoading(false);
    // Usage info could be displayed in UI
    if (usage) {
      console.log('Token usage:', usage);
    }
  };

  // Clear chat
  const handleClearChat = () => {
    clearMessages();
    addSystemMessage('Chat cleared');
    setTimeout(() => removeSystemMessage('Chat cleared'), 2000);
  };

  // Scroll to bottom
  useEffect(() => {
    const container = document.querySelector('.chat-container');
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages.length]);

  // If there's an error, clear it after reading
  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  return (
    <div>
      {/* Chat messages */}
      <div className="chat-container space-y-4" style={{ maxHeight: '70vh', overflowY: 'auto' }}>
        {messages.map((msg) => {
          if (msg.role === 'system') {
            return (
              <div
                key={msg.id}
                className="text-center text-sm text-muted/60 pt-2"
              >
                {msg.content}
              </div>
            );
          }

          if (msg.role === 'user') {
            return (
              <div
                key={msg.id}
                className="flex justify-end"
              >
                <div
                  className="chat-bubble-user max-w-80"
                >
                  {msg.content}
                </div>
              </div>
            );
          }

          if (msg.role === 'assistant') {
            return (
              <div
                key={msg.id}
                className="flex justify-start"
              >
                <div
                  className="chat-bubble-assistant max-w-80"
                  style={{ borderColor: '#e2e8f0' }}
                >
                  {msg.content}
                </div>
              </div>
            );
          }

          return null;
        })}

        {/* Typing indicator */}
        {loading && (
          <div key="typing" className="flex justify-start">
            <div className="chat-bubble-assistant loading">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-muted animate-pulse" />
                <span className="text-xs text-muted/60">Assistant is typing...</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Input area */}
      <footer className="border-t border-border bg-white p-4">
        <div className="max-w-7xl mx-auto flex gap-2">
          <textarea
            className="flex-1 rounded-lg border border-border px-3 py-2 resize-none min-h-[48px] max-h-[120px] focus-outline:none"
            placeholder="Type a message..."
            value={inputValue}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            aria-label="Message input"
            rows={1}
          />
          <button
            onClick={sendMessage}
            className="flex items-center justify-center w-10 h-10 rounded-lg bg-accent text-white hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-accent transition-colors"
            aria-label="Send message"
            disabled={sending}
            title="Send">
            {sending ? (
              <svg className="animate-spin w-3 h-3" viewBox="0 0 24 24">
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth={4}
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 0 1 8-8v4a4 4 0 0 0-4 4H4z"
                />
              </svg>
            ) : (
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 5v.01M12 12v.01M12 19v.01"
                />
              </svg>
            )}
          </button>
        </div>
      </footer>
    </div>
  );
};

// Render the component
ReactDOM.createRoot(document.getElementById('chat-root')!).render(
  <React.StrictMode>
    <ChatApp />
  </React.StrictMode>
);