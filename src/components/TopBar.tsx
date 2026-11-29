import React, { useEffect, useState } from 'react';
import {
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  Terminal,
  Timer,
} from 'lucide-react';

interface TopBarProps {
  handleInput: string;
  onHandleInputChange: (val: string) => void;
  onSync: (handle: string) => void;
  onRefresh: () => void;
  isLoading: boolean;
  activeHandle: string | null;
  timerSignal: number;
}

const DEFAULT_SECONDS = 45 * 60;

export const TopBar: React.FC<TopBarProps> = ({
  handleInput,
  onHandleInputChange,
  onSync,
  onRefresh,
  isLoading,
  activeHandle,
  timerSignal,
}) => {
  const [secondsLeft, setSecondsLeft] = useState(DEFAULT_SECONDS);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (timerSignal > 0) {
      setSecondsLeft(DEFAULT_SECONDS);
      setRunning(true);
    }
  }, [timerSignal]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const isLow = secondsLeft <= 5 * 60 && secondsLeft > 0;
  const isDone = secondsLeft === 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (handleInput.trim()) {
      onSync(handleInput.trim());
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#09090b]/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
            <Terminal className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold tracking-tight text-zinc-100">
                CF Navigator
              </span>
              <span className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                v1.0
              </span>
            </div>
            <p className="hidden text-[11px] text-zinc-500 sm:block">
              Adaptive Codeforces Roadmap & Recommender
            </p>
          </div>
        </div>

        {/* Handle Input */}
        <form
          onSubmit={handleSubmit}
          className="flex flex-1 items-center justify-center gap-2 sm:max-w-md"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={handleInput}
              onChange={(e) => onHandleInputChange(e.target.value)}
              placeholder="Enter Codeforces handle (e.g. tourist, Petr)..."
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900/90 py-1.5 pl-8 pr-3 font-mono text-xs text-zinc-100 placeholder-zinc-500 outline-none transition focus:border-emerald-500/60 focus:ring-1 focus:ring-emerald-500/30"
            />
          </div>
          <button
            type="submit"
            disabled={isLoading || !handleInput.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-medium text-zinc-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isLoading ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              'Sync'
            )}
          </button>
          {activeHandle && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              title="Refresh live submissions"
              className="rounded-lg border border-zinc-800 bg-zinc-900 p-1.5 text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-200 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          )}
        </form>

        {/* 45m Practice Timer */}
        <div className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/80 px-2.5 py-1">
          <Timer
            className={`h-3.5 w-3.5 ${
              isDone
                ? 'text-rose-400'
                : isLow
                  ? 'text-amber-400'
                  : running
                    ? 'text-emerald-400'
                    : 'text-zinc-500'
            }`}
          />
          <span
            className={`font-mono text-xs font-medium tabular-nums ${
              isDone ? 'text-rose-400' : isLow ? 'text-amber-300' : 'text-zinc-200'
            }`}
            title="45-minute problem thinking timer"
          >
            {mins}:{secs}
          </span>
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="ml-1 rounded p-1 text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100"
            title={running ? 'Pause timer' : 'Start 45m timer'}
          >
            {running ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setSecondsLeft(DEFAULT_SECONDS);
            }}
            className="rounded p-1 text-zinc-500 transition hover:bg-zinc-800 hover:text-zinc-200"
            title="Reset timer to 45:00"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>
      </div>
    </header>
  );
};
