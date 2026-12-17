import { create } from 'zustand';
import { v4 as uuidv4 } from 'https://cdn.skypack.dev/uuid';
import React from 'https://unpkg.com/react@18/umd/react.production.min.js';
import ReactDOM from 'https://unpkg.com/react-dom@18/umd/react-dom.production.min.js';

// API base URL - will be configured per environment
const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:5000';

/** ============= Zustand Store ============= */

const useChatStore = create(set => ({
  messages: [],
  loading: false,
  error: null,
  isTyping: false,

  // Actions
  addMessage: (message) => set(state => ({
    messages: [...state.messages, message],
    // Auto-scroll to bottom
    scrollPosition: state.messages.length,
  })),

  setLoading: (loading) => set({ loading }),

  setError: (error) => set({ error }),

  setIsTyping: (isTyping) => set({ isTyping }),

  clearMessages: () => set({ messages: [] }),

  updateMessageContent: (messageId, content) => set(state => ({
    messages: state.messages.map(msg =>
      msg.id === messageId ? { ...msg, content } : msg
    ),
  })),

  addSystemMessage: (text) => set(state => ({
    messages: [
      ...state.messages,
      { id: uuidv4(), type: 'system', content: text, timestamp: new Date().toISOString() },
    ],
  })),

  removeSystemMessage: (messageId) => set(state => ({
    messages: state.messages.filter(msg => msg.id !== messageId),
  })),
}));

/** ============= React Component ============= */

export default function ChatApp() {
  const {
    messages,
    loading,
    error,
    isTyping,
    addMessage,
    setLoading,
    setError,
    setIsTyping,
    clearMessages,
    addSystemMessage,
    removeSystemMessage,
  } = useChatStore();

  const [inputValue, setInputValue] = useState('');
  const [sending, setSending] = useState(false);
  [, setScrollPosition] = useChatStore.getState(); // not used directly, auto-scroll via store

  // Handle input change
  const handleInputChange = (e) => {
    setInputValue(e.target.value);
  };

  // Handle send message (Enter without Shift)
  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (e.shiftKey) {
        // Shift+Enter for newline
        setInputValue(prev => prev + '\n');
      } else if (inputValue.trim()) {
        // Enter without Shift: send message
        e.target.blur();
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
    setIsTyping(true);

    try {
      const response = await fetch(`${API_BASE}/api/v1/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ message: text }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'API request failed');
      }

      const data = await response.json();
      addMessage({
        id: uuidv4(),
        type: 'user',
        content: text,
        timestamp: new Date().toISOString(),
      });

      // Simulate assistant response (will be replaced by real API call)
      addAssistantResponse(text);

    } catch (err) {
      console.error('Chat error:', err);
      addSystemMessage(`Error: ${err.message}`);
      setError(err.message);
    } finally {
      setSending(false);
      setIsTyping(false);
      setInputValue('');
    }
  };

  // Add assistant response (placeholder - will be replaced by streaming/async response)
  const addAssistantResponse = async (userMessage) => {
    addSystemMessage('Assistant is thinking...');

    // Placeholder response - in production this would be a real API call
    const placeholderResponses = [
      "That's an interesting question! Let me think about that.",
      "I'd be happy to help you with that. Could you provide more details?",
      "Great question! Here's what I think:",
      "That makes sense. Have you considered looking at it from another angle?",
    ];

    const randomResponse =
      placeholderResponses[Math.floor(Math.random() * placeholderResponses.length)];

    setTimeout(() => {
      addMessage({
        id: uuidv4(),
        type: 'assistant',
        content: randomResponse,
        timestamp: new Date().toISOString(),
      });
      removeSystemMessage(addSystemMessage('Assistant is thinking...').id);
    }, 1500);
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
    if (error && !/Error/.test(error)) return;
    // Auto-clear non-critical errors after 5 seconds
    const timer = setTimeout(() => setError(null), 5000);
    return () => clearTimeout(timer);
  }, [error]);

  ReactDOM.render(
    <React.StrictMode>
      <ChatApp />
    </React.StrictMode>,
    document.getElementById('root')
  );

  return null;
}
      {/* Header */}
      <header className="border-b border-border bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center">
                <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m12 4l-8-4-8 4m0 0l-8 4m8-4l-8 4M7 7l8 4 8-4M7 3a5 5 0 0 0 10 0l-2 8L7 3z" />
                </svg>
              </div>
              <div>
                <h1 className="font-semibold text-lg">AI Student Assistant</h1>
                <p className="text-xs text-muted">Chat Tutor</p>
              </div>
            </div>
            <button
              onClick={handleClearChat}
              className="hidden sm:flex items-center gap-1 px-3 py-1 rounded-md text-sm text-muted hover:text-fg hover:bg-border transition-colors"
              aria-label="Clear chat">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.83a2 2 0 0 1-1.995 2H5a2 2 0 0 1-1.995-2L7 7m4 6v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V13a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v1z" />
                </svg>
                Clear
              </button>
          </div>
        </div>
      </header>

      {/* Chat Area */}
      <main class="flex-1 overflow-y-auto p-4">
        <div className="chat-container space-y-4" refElement>
          {messages.map((msg) => {
            if (msg.type === 'system') {
              return (
                <div
                  key={msg.id}
                  className="text-center text-sm text-muted/60 pt-2"
                >
                  {msg.content}
                </div>
              );
            }

            if (msg.type === 'user') {
              return (
                <div
                  key={msg.id}
                  className="flex justify-end"
                >
                  <div
                    className="chat-bubble-user"
                  >
                    {msg.content}
                  </div>
                </div>
              );
            }

            if (msg.type === 'assistant') {
              return (
                <div
                  key={msg.id}
                  className="flex justify-start"
                >
                  <div
                    className="chat-bubble-assistant"
                    id={`msg-${msg.id}`}
                  >
                    {msg.content}
                  </div>
                </div>
              );
            }

            return null;
          })}

          {/* Typing indicator */}
          {isTyping && (
            <div key="typing" className="flex justify-start">
              <div className="chat-bubble-assistant loading">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-multus-auto animate-pulse" />
                  <span className="text-xs text-muted/60">Assistant is typing...</span>
                </div>
              </div>
            </div>
          )}}
        </div>
      </main>

      {/* Input Area */}
      <footer className="border-t border-border bg-white p-4">
        <div className="max-w-7xl mx-auto flex gap-2">
          <textarea
            className="message-input flex-1 rounded-lg border border-border px-3 py-2 resize-none min-h-[48px] max-h-[120px] focus-outline:none"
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
                  d="M12 5v.01M12 12v.01M12 19v.01My21 12a2 2 0 0 1-2-2H5a2 2 0 0 1-2-2m21 0a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2m21 0a2 2 0 0 1 2 2h.01M4 12a5 5 0 0 1-10 0 5 5 0 0 1 10 0m0-8a4 4 0 0 1-4 4v4a4 4 0 0 1 4 4h4a4 4 0 0 1 4-4V4z"
                />
              </svg>
            )}
          </button>
        </div>
      </footer>
    </div>
  );
}