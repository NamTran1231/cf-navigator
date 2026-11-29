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
    <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#09090b]/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-5 py-3">
        {/* Minimal Brand */}
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-zinc-100" />
          <span className="text-sm font-medium tracking-tight text-zinc-100">
            CF Navigator
          </span>
        </div>

        {/* Handle Input */}
        <form
          onSubmit={handleSubmit}
          className="flex flex-1 items-center justify-center gap-1.5 sm:max-w-sm"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={handleInput}
              onChange={(e) => onHandleInputChange(e.target.value)}
              placeholder="Codeforces handle..."
              className="w-full rounded-md border border-white/[0.08] bg-zinc-900/60 py-1.5 pl-8 pr-3 font-mono text-xs text-zinc-100 placeholder-zinc-500 outline-none transition focus:border-zinc-500"
            />
          </div>
          <button
            type="submit"
            disabled={isLoading || !handleInput.trim()}
            className="inline-flex items-center justify-center rounded-md bg-zinc-100 px-3 py-1.5 text-xs font-medium text-zinc-950 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isLoading ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : 'Sync'}
          </button>
          {activeHandle && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              title="Refresh submissions"
              className="rounded-md border border-white/[0.08] p-1.5 text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-200 disabled:opacity-40"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          )}
        </form>

        {/* Minimal Focus Timer */}
        <div className="flex items-center gap-1 text-zinc-400">
          <Timer
            className={`h-3.5 w-3.5 ${
              isDone ? 'text-rose-400' : isLow ? 'text-amber-400' : running ? 'text-zinc-200' : 'text-zinc-500'
            }`}
          />
          <span
            className={`font-mono text-xs tabular-nums ${
              isDone ? 'text-rose-400' : isLow ? 'text-amber-300' : 'text-zinc-300'
            }`}
            title="45-minute problem thinking timer"
          >
            {mins}:{secs}
          </span>
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="ml-0.5 rounded p-1 transition hover:bg-white/[0.06] hover:text-zinc-100"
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
            className="rounded p-1 text-zinc-500 transition hover:bg-white/[0.06] hover:text-zinc-200"
            title="Reset timer"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>
      </div>
    </header>
  );
};
