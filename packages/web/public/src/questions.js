import { create } from 'zustand';
import React, { useState, useEffect } from 'react';
import ReactDOM from 'react-dom/client';

// Types for the API contract (ASA-8 aligned)
export type GeneratedQuestion = {
  question: string;
  options: [string, string, string, string];
  correctAnswer: 0;
  explanation: string;
};

export type QuestionsResponse = {
  questions: GeneratedQuestion[];
};

// API base URL
const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:5000';

// Zustand store for question generator state
const useQuestionGeneratorStore = create(set => ({
  topic: '',
  notes: '',
  questionCount: 5,
  difficulty: 'medium',
  isLoading: false,
  error: null,
  generatedQuestions: [] as GeneratedQuestion[],
  showAnswer: false,
  selectedAnswer: null,

  // Actions
  setTopic: (topic: string) => set({ topic }),

  setNotes: (notes: string) => set({ notes }),

  setQuestionCount: (count: number) => set({ questionCount: count }),

  setDifficulty: (difficulty: 'easy' | 'medium' | 'hard') => set({ difficulty }),

  clearState: () =>
    set({
      topic: '',
      notes: '',
      questionCount: 5,
      difficulty: 'medium',
      generatedQuestions: [],
      showAnswer: false,
      selectedAnswer: null,
      error: null,
    }),

  generateQuestions: async () => {
    const { topic, notes, questionCount, difficulty } = useQuestionGeneratorStore.getState();

    if (!topic || topic.trim().length === 0) {
      setError('Topic is required');
      return;
    }

    setLoading(true);
    setError(null);
    setGeneratedQuestions([]);

    try {
      const response = await fetch(`${API_BASE}/api/ai/generate-questions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ topic, notes: notes || '', count: questionCount, difficulty }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to generate questions');
      }

      const data = await response.json();
      setGeneratedQuestions(data.questions);
      setShowAnswer(false);
      setSelectedAnswer(null);
    } catch (err) {
      console.error('Question generation error:', err);
      setError(err.message || 'Failed to generate practice questions');
      setGeneratedQuestions([]);
    } finally {
      setLoading(false);
    }
  },

  selectAnswer: (answerIndex: number) => set({ selectedAnswer: answerIndex }),

  revealAnswer: () => set({ showAnswer: true }),
});

// React Component
interface QuestionsProps {
  apiBase?: string;
}

const Questions: React.FC<QuestionsProps> = ({ apiBase }) => {
  const {
    topic,
    notes,
    questionCount,
    difficulty,
    isLoading,
    error,
    generatedQuestions,
    showAnswer,
    selectedAnswer,
    setTopic,
    setNotes,
    setQuestionCount,
    setDifficulty,
    clearState,
    generateQuestions,
    selectAnswer,
    revealAnswer,
  } = useQuestionGeneratorStore();

  // Handle option click
  const handleOptionClick = (index: number) => {
    selectAnswer(index);
  };

  return (
    <div className="max-w-2xl mx-auto p-4 md:p-6 lg:p-8">
      <h1 className="text-2xl font-bold mb-6">Practice Question Generator</h1>

      <form
        onSubmit={e => {
          e.preventDefault();
          generateQuestions();
        }}
        className="space-y-4"
      >
        {/* Topic input */}
        <div>
          <label className="block text-sm font-medium mb-2">
            Topic
            <span className="text-red-500">(required)</span>
          </label>
          <input
            type="text"
            value={topic}
            onChange={e => setTopic(e.target.value)}
            className="w-full rounded-lg border border-border px-3 py-2 focus-outline-none focus:ring-2 focus:ring-accent transition-colors"
            placeholder="e.g. Photosynthesis, Algebra, French Revolution"
            aria-label="Topic"
            required
          />
        </div>

        {/* Optional notes */}
        <div>
          <label className="block text-sm font-medium mb-2">
            Notes (optional)
          </label>
          <textarea
            value={notes || ''}
            onChange={e => setNotes(e.target.value)}
            rows={3}
            className="w-full rounded-lg border border-border px-3 py-2 resize-none min-h-[80px] focus-outline-none"
            placeholder="Paste study notes to base questions on..."
            aria-label="Notes"
          ></textarea>
        </div>

        {/* Question count selector */}
        <div className="grid grid-cols-3 gap-2">
          {Array.from({ length: 20 }, (_, i) => i + 1).map((count) => {
            return (
              <button
                key={count}
                type="button"
                className={`rounded-lg px-3 py-1 text-sm font-medium ${
                  questionCount === count
                    ? 'bg-accent text-white'
                    : 'bg-border hover:bg-muted'
                }`}
                onClick={() => setQuestionCount(count)}
                aria-label={`Select ${count} questions`}
              >
                {count}
              </button>
            );
          })}
        </div>

        {/* Difficulty selector */}
        <div className="grid grid-cols-3 gap-2">
          ['easy', 'medium', 'hard'].map((diff) => {
            return (
              <button
                key={diff}
                type="button"
                className={`rounded-lg px-3 py-1 text-sm font-medium ${
                  difficulty === diff
                    ? 'bg-accent text-white'
                    : 'bg-border hover:bg-muted'
                }`}
                onClick={() => setDifficulty(diff)}
                aria-label={`Select ${diff} difficulty`}
              >
                {diff}
              </button>
            );
          })
        </div>

        {/* Generate button */}
        <button
          type="submit"
          className="w-full rounded-lg bg-accent text-white py-3 px-4 hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-accent transition-colors"
          disabled={isLoading}
          aria-label="Generate questions"
        >
          {isLoading ? (
            <svg class="w-4 h-4 animate-spin mr-2" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth={4} />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 0 1 8-8v4a4 4 0 0 0-4 4H4z" />
            </svg>
            Generate
          ) : 'Generate Questions'}
        </button>
      </form>
    </div>

    {/* Results area */}
    {isLoading && (
      <div className="mt-8 p-6 bg-card rounded-lg border border-border text-center">
        <div className="w-12 h-12 mx-auto animate-spin rounded-full border-b-2 border-accent"></div>
        <p className="mt-4 text-sm text-muted/60">Generating questions...</p>
      </div>
    )}

    {error && !isLoading && (
      <div className="mt-8 p-6 rounded-lg bg-red-100 border border-red-200 text-red-600 text-sm">
        <p>{error}</p>
        <button
          onClick={clearState}
          className="mt-2 rounded-lg bg-white py-1 px-3 text-sm text-red-600 hover:bg-red-100">
          Retry
        </button>
      </div>
    )}

    {generatedQuestions && generatedQuestions.length > 0 && !isLoading && (
      <div className="mt-8">
        {generatedQuestions.map((q, qIndex) => (
          <div
            key={qIndex}
            className="bg-card rounded-lg border border-border p-6 mb-6"
          >
            <h3 className="text-lg font-medium mb-4">
              Question {qIndex + 1}: {q.question}
            </h3>

            {/* Options */}
            <div className="space-y-2">
              {q.options.map((option, oIndex) => {
                const isCorrect = oIndex === q.correctAnswer;
                const isSelected = showAnswer ? selectedAnswer === oIndex : false;
                const isCorrectAnswer = oIndex === q.correctAnswer;

                return (
                  <button
                    onClick={showAnswer ? null => handleOptionClick(oIndex) : undefined}
                    key={oIndex}
                    className={`rounded-lg p-3 text-left ${
                      isCorrectAnswer
                        ? 'bg-green-100'
                        : isSelected
                          ? 'bg-blue-100'
                          : 'bg-white'
                    }`}
                    aria-label={option}
                  >
                    {option}
                  </button>
                );
              })}
            </div>

            {/* Reveal answer */}
            {showAnswer && (
              <div className="mt-4 p-4 rounded-lg {q.correctAnswer === selectedAnswer ? 'bg-green-100' : 'bg-white'} border border-green-200">
                <p className="font-medium">Correct Answer: {String.fromCharCode(65 + q.correctAnswer)}</p>
                <p className="mt-2 text-sm">{q.explanation}</p>
              </div>
            )}
          </div>
        ))}
      </div>
    )}

    {/* No questions state */}
    {!isLoading && generatedQuestions.length === 0 && !error && (
      <div className="mt-8 p-6 bg-card rounded-lg border border-border text-center">
        <p className="text-muted/60">
          Enter a topic and click "Generate Questions" to get started
        </p>
      </div>
    )}
  );
};

// Render the component
ReactDOM.createRoot(document.getElementById('questions-root')!).render(
  <React.StrictMode>
    <Questions />
  </React.StrictMode>
);