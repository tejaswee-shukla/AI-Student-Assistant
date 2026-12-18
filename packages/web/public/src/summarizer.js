import { create } from 'zustand';
import React, { useState, useEffect } from 'react';
import ReactDOM from 'react-dom/client';

// Types for the summarizer API contract (ASA-6 aligned)
export type SummarizerResult = {
  summary: string;
  originalLength: number;
  summaryLength: number;
};

// API base URL
const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:5000';

// Zustand store for summarizer state
const useSummarizerStore = create(set => ({
  notes: '',
  summary: null,
  isLoading: false,
  error: null,
  charCount: 0,

  // Actions
  setNotes: (notes: string) => set({ notes, charCount: notes.length }),

  clearSummary: () => set({ summary: null, error: null }),

  setLoading: (isLoading: boolean) => set({ isLoading }),

  setError: (error: string | null) => set({ error }),

  summarize: async () => {
    const { notes, charCount } = useSummarizerStore.getState();
    
    if (!notes || charCount === 0) {
      setError('Please enter notes first');
      return;
    }

    if (charCount > 50000) {
      setError('Notes cannot exceed 50,000 characters');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`${API_BASE}/api/ai/summarize`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ notes, maxLength: 1000 }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Summarization failed');
      }

      const data = await response.json();
      setSummary(data);
    } catch (err) {
      console.error('Summarization error:', err);
      setError(err.message || 'Failed to generate summary');
    } finally {
      setLoading(false);
    }
  },
}));

// React Component
interface SummarizerProps {
  apiBase?: string;
}

const Summarizer: React.FC<SummarizerProps> = ({ apiBase }) => {
  const {
    notes,
    summary,
    isLoading,
    error,
    charCount,
    setNotes,
    clearSummary,
    summarize,
  } = useSummarizerStore();

  const [showSummary, setShowSummary] = useState(false);

  useEffect(() => {
    // Update char counter
    const textarea = document.getElementById('notes-input') as HTMLTextAreaElement | null;
    if (textarea) {
      textarea.value = notes;
      textarea.dispatchEvent(new Event('input'));
    }
  }, [notes]);

  return (
    <div>
      {/* Notes textarea */}
      <div className="rounded-lg border border-border p-6 mb-6">
        <label className="block text-sm font-medium mb-2 block">
          Study Notes
          <span className="text-red-500">(max 50,000 chars)</span>
        </label>
        <textarea
          id="notes-input"
          rows={4}
          class="w-full rounded-lg border border-border px-3 py-2 resize-none min-h-[60px] focus-outline-none"
          placeholder="Paste your study notes here..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          aria-label="Notes input"
        />
        <div class="mt-2 text-xs text-muted/60">
          <span id="char-counter">{charCount} / 50,000</span>
        </div>
      </div>

      {/* Summarize button */}
      <button
        onClick={summarize}
        className="w-full rounded-lg bg-accent text-white py-3 px-4 hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-accent transition-colors"
        disabled={isLoading || !notes || charCount === 0 || charCount > 50000}
        aria-label="Summarize notes"
      >
        {isLoading ? (
          <svg class="w-4 h-4 animate-spin" viewBox="0 0 24 24">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth={4} />
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 0 1 8-8v4a4 4 0 0 0-4 4H4z" />
          </svg>
        ) : (
          'Summarize'
        )}
      </button>

      {/* Loading indicator */}
      {isLoading && (
        <div className="mt-4 text-sm text-muted/60">
          Generating summary...
        </div>
      )}

      {/* Summary area */}
      {summary && setShowSummary(true)}
      
      {showSummary && (
        <div id="summary-area" className="mt-8 p-6 bg-card rounded-lg border border-border">
          <h2 className="text-xl font-bold mb-4">Summary</h2>
          <div id="summary-text" className="bg-white rounded-lg border border-border p-4 mb-4">
            {summary.summary}
          </div>
          <div className="flex gap-2">
            <button
              id="copy-btn"
              onClick={() => navigator.clipboard.writeText(summary.summary)}
              className="rounded-lg bg-border py-2 px-4 text-sm hover:bg-muted focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-accent transition-colors"
              aria-label="Copy summary">
              Copy
            </button>
            <button
              id="retry-btn"
              onClick={() => setShowSummary(false)}
              className="rounded-lg bg-white py-2 px-4 text-sm text-fg hover:bg-border focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-accent transition-colors"
              aria-label="Retry summary">
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Error state */}
      {error && !summary && (
        <div className="mt-4 p-3 rounded-lg bg-red-100 border border-red-200 text-red-600 text-sm">
          {error}
        </div>
      )}
    </div>
  );
};

// Render the component
ReactDOM.createRoot(document.getElementById('summarizer-root')!).render(
  <React.StrictMode>
    <Summarizer />
  </React.StrictMode>
);