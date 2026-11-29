import React, { useEffect, useState } from 'react';
import {
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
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
    <header className="sticky top-0 z-30 border-b border-[#222d42] bg-[#0e131e]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        {/* Iconic Codeforces-style 3-bar Brand */}
        <div className="flex items-center gap-2.5">
          <div className="flex items-end gap-[3px] pb-0.5" aria-hidden="true">
            <span className="h-4 w-1.5 rounded-[1px] bg-amber-400" />
            <span className="h-5 w-1.5 rounded-[1px] bg-blue-500" />
            <span className="h-3.5 w-1.5 rounded-[1px] bg-rose-500" />
          </div>
          <div className="leading-none">
            <span className="text-sm font-bold tracking-tight text-slate-100">
              CODE<span className="text-blue-400">NAVIGATOR</span>
            </span>
            <p className="mt-0.5 font-mono text-[10px] text-slate-400">
              Codeforces Adaptive Trainer
            </p>
          </div>
        </div>

        {/* Handle Input */}
        <form
          onSubmit={handleSubmit}
          className="flex flex-1 items-center justify-center gap-2 sm:max-w-md"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={handleInput}
              onChange={(e) => onHandleInputChange(e.target.value)}
              placeholder="Enter Codeforces handle (e.g. tourist)..."
              className="w-full rounded-md border border-[#2a3752] bg-[#0b0f17] py-1.5 pl-8 pr-3 font-mono text-xs text-slate-100 placeholder-slate-500 outline-none transition focus:border-blue-500 focus:ring-1 focus:ring-blue-500/40"
            />
          </div>
          <button
            type="submit"
            disabled={isLoading || !handleInput.trim()}
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isLoading ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : 'Sync Handle'}
          </button>
          {activeHandle && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              title="Refresh submissions"
              className="rounded-md border border-[#2a3752] bg-[#161d2d] p-1.5 text-slate-300 transition hover:border-blue-500/60 hover:text-white disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          )}
        </form>

        {/* Contest-Style Countdown Timer */}
        <div className="flex items-center gap-1.5 rounded-md border border-[#222d42] bg-[#161d2d] px-2.5 py-1">
          <Timer
            className={`h-3.5 w-3.5 ${
              isDone
                ? 'text-rose-400'
                : isLow
                  ? 'text-amber-400'
                  : running
                    ? 'text-emerald-400'
                    : 'text-blue-400'
            }`}
          />
          <span
            className={`font-mono text-xs font-semibold tabular-nums ${
              isDone ? 'text-rose-400' : isLow ? 'text-amber-300' : 'text-slate-100'
            }`}
            title="45-minute problem thinking timer"
          >
            {mins}:{secs}
          </span>
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="ml-1 rounded p-1 text-slate-300 transition hover:bg-[#222d42] hover:text-white"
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
            className="rounded p-1 text-slate-400 transition hover:bg-[#222d42] hover:text-white"
            title="Reset to 45:00"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>
      </div>
    </header>
  );
};
