import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { RotateCcw, Volume2, VolumeX, X } from 'lucide-react';

interface WrongAnswerRageModalProps {
  open: boolean;
  onClose: () => void;
}

type Phase = 'typing' | 'submit' | 'verdict' | 'windup' | 'slam';

const DURATION_MS = 7000;

const FLYING_KEYS = [
  { label: 'W', x: 235, y: 235, vx: -120, vy: -150, rot: -45 },
  { label: 'A', x: 255, y: 235, vx: 115, vy: -165, rot: 52 },
  { label: ';', x: 270, y: 238, vx: -75, vy: -190, rot: -80 },
  { label: 'Esc', x: 225, y: 238, vx: -155, vy: -115, rot: -110 },
  { label: 'Ctrl', x: 285, y: 238, vx: 145, vy: -125, rot: 95 },
  { label: '{', x: 245, y: 236, vx: -35, vy: -205, rot: -30 },
  { label: '}', x: 265, y: 236, vx: 45, vy: -195, rot: 40 },
  { label: 'Z', x: 250, y: 239, vx: 85, vy: -140, rot: 120 },
];

function playSynthSfx(type: 'click' | 'buzz' | 'smash', muted: boolean) {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (type === 'click') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.04);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
    } else if (type === 'buzz') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.linearRampToValueAtTime(110, now + 0.35);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.4);
    } else if (type === 'smash') {
      // Low impact thud + white noise crack
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(32, now + 0.35);
      oscGain.gain.setValueAtTime(0.28, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
      osc.connect(oscGain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.42);

      const bufferSize = ctx.sampleRate * 0.25;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.22, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      noise.connect(nGain).connect(ctx.destination);
      noise.start(now);
    }
  } catch {
    // Ignore audio errors if blocked by browser autoplay policy
  }
}

export const WrongAnswerRageModal: React.FC<WrongAnswerRageModalProps> = ({
  open,
  onClose,
}) => {
  const [elapsed, setElapsed] = useState(0);
  const [muted, setMuted] = useState(false);
  const [runId, setRunId] = useState(0);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const firedRef = useRef<{ submit: boolean; buzz: boolean; smash: boolean }>({
    submit: false,
    buzz: false,
    smash: false,
  });

  useEffect(() => {
    if (!open) return;
    setElapsed(0);
    firedRef.current = { submit: false, buzz: false, smash: false };

    let rafId = 0;
    let closeTimer = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const ms = Math.min(DURATION_MS, now - start);
      setElapsed(ms);

      if (ms >= 2200 && !firedRef.current.submit) {
        firedRef.current.submit = true;
        playSynthSfx('click', muted);
      }
      if (ms >= 3000 && !firedRef.current.buzz) {
        firedRef.current.buzz = true;
        playSynthSfx('buzz', muted);
      }
      if (ms >= 5200 && !firedRef.current.smash) {
        firedRef.current.smash = true;
        playSynthSfx('smash', muted);
      }

      if (ms < DURATION_MS) {
        rafId = requestAnimationFrame(tick);
      } else {
        closeTimer = window.setTimeout(() => {
          onCloseRef.current();
        }, 350);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(closeTimer);
    };
  }, [open, runId, muted]);

  if (!open) return null;

  const phase: Phase =
    elapsed < 2200
      ? 'typing'
      : elapsed < 3000
        ? 'submit'
        : elapsed < 4200
          ? 'verdict'
          : elapsed < 5200
            ? 'windup'
            : 'slam';

  const slamT = Math.max(0, Math.min(1, (elapsed - 5200) / 1400));
  const shakeDecay = phase === 'slam' ? Math.max(0, 1 - (elapsed - 5200) / 550) : 0;
  const shakeX =
    phase === 'slam'
      ? Math.sin(elapsed * 0.09) * 10 * shakeDecay
      : phase === 'verdict'
        ? Math.sin(elapsed * 0.08) * 2
        : 0;
  const shakeY = phase === 'slam' ? Math.cos(elapsed * 0.11) * 8 * shakeDecay : 0;

  const typingOsc = phase === 'typing' ? Math.sin(elapsed * 0.045) : 0;
  const windupT = phase === 'windup' ? Math.min(1, (elapsed - 4200) / 850) : 0;

  const caption =
    phase === 'typing'
      ? '01 · Coding an "O(N) guaranteed AC" solution...'
      : phase === 'submit'
        ? '02 · Clicking Submit... Running on test 2...'
        : phase === 'verdict'
          ? '03 · WRONG ANSWER on test 2.'
          : phase === 'windup'
            ? '04 · "HOW IS IT WRONG ANSWER?!"'
            : '05 · DESK.EXE HAS STOPPED WORKING.';

  const progressPct = Math.round((elapsed / DURATION_MS) * 100);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="cf-panel w-full max-w-2xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="cf-panel-header flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-rose-500" />
            <span className="font-mono text-xs font-semibold text-slate-100">
              → Wrong Answer on Test 2 (7s Animation)
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="rounded p-1 text-slate-400 transition hover:bg-[#222d42] hover:text-white"
              title={muted ? 'Unmute SFX' : 'Mute SFX'}
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => setRunId((n) => n + 1)}
              className="inline-flex items-center gap-1 rounded border border-[#2a3752] bg-[#0b0f17] px-2 py-1 font-mono text-[10px] text-slate-300 transition hover:border-blue-500 hover:text-white"
            >
              <RotateCcw className="h-3 w-3" />
              Replay
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded p-1 text-slate-400 transition hover:bg-[#222d42] hover:text-white"
              aria-label="Close animation"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* SVG Stage */}
        <div className="relative bg-[#070a10] p-4">
          <svg
            viewBox="0 0 560 320"
            className="h-auto w-full rounded-md border border-[#1e293b] bg-[#0b0f17]"
          >
            <defs>
              <radialGradient id="screenGlow" cx="50%" cy="50%" r="60%">
                <stop
                  offset="0%"
                  stopColor={phase === 'verdict' || phase === 'windup' || phase === 'slam' ? '#ef4444' : '#3b82f6'}
                  stopOpacity="0.24"
                />
                <stop offset="100%" stopColor="#0b0f17" stopOpacity="0" />
              </radialGradient>
            </defs>

            <g transform={`translate(${shakeX}, ${shakeY})`}>
              {/* Ambient Glow */}
              <ellipse cx="330" cy="145" rx="190" ry="120" fill="url(#screenGlow)" />

              {/* Floor */}
              <line x1="20" y1="298" x2="540" y2="298" stroke="#1e293b" strokeWidth="2" />

              {/* Desk Left Half (sags & cracks on slam) */}
              <g
                transform={
                  phase === 'slam'
                    ? `translate(0, ${slamT * 6}) rotate(${slamT * 7} 135 245)`
                    : ''
                }
              >
                <rect x="95" y="236" width="165" height="14" rx="2" fill="#334155" stroke="#475569" />
                <rect x="110" y="250" width="12" height="48" fill="#1e293b" />
              </g>

              {/* Desk Right Half */}
              <g
                transform={
                  phase === 'slam'
                    ? `translate(0, ${slamT * 8}) rotate(${-slamT * 8} 430 245)`
                    : ''
                }
              >
                <rect x="260" y="236" width="195" height="14" rx="2" fill="#334155" stroke="#475569" />
                <rect x="428" y="250" width="12" height="48" fill="#1e293b" />
              </g>

              {/* Desk Crack Lightning */}
              {phase === 'slam' && (
                <path
                  d="M258 234 L252 246 L266 254 L255 270"
                  fill="none"
                  stroke="#f8fafc"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  opacity={Math.max(0.25, 1 - slamT * 0.6)}
                />
              )}

              {/* Monitor */}
              <g
                transform={
                  phase === 'slam'
                    ? `translate(${slamT * 10}, ${slamT * 10}) rotate(${slamT * 14} 380 210)`
                    : ''
                }
              >
                {/* Stand */}
                <rect x="366" y="206" width="14" height="30" fill="#1e293b" />
                <rect x="346" y="230" width="54" height="6" rx="2" fill="#334155" />
                {/* Bezel */}
                <rect
                  x="295"
                  y="102"
                  width="156"
                  height="106"
                  rx="7"
                  fill="#0f172a"
                  stroke={phase === 'verdict' || phase === 'windup' || phase === 'slam' ? '#ef4444' : '#334155'}
                  strokeWidth="2.5"
                />
                {/* Screen Content */}
                <rect x="303" y="110" width="140" height="90" rx="3" fill="#070a10" />

                {phase === 'typing' && (
                  <g>
                    <rect x="311" y="120" width="54" height="5" rx="2" fill="#38bdf8" />
                    <rect x="311" y="131" width="92" height="5" rx="2" fill="#64748b" />
                    <rect x="319" y="142" width={40 + ((elapsed * 0.08) % 65)} height="5" rx="2" fill="#34d399" />
                    <rect x="319" y="153" width="76" height="5" rx="2" fill="#64748b" />
                    <rect x="311" y="164" width={28 + ((elapsed * 0.05) % 50)} height="5" rx="2" fill="#a78bfa" />
                    <rect x="386" y="179" width="48" height="14" rx="3" fill="#2563eb" />
                    <text x="410" y="189" textAnchor="middle" fill="#fff" fontSize="8" fontFamily="monospace">
                      Submit
                    </text>
                  </g>
                )}

                {phase === 'submit' && (
                  <g>
                    <text x="373" y="147" textAnchor="middle" fill="#93c5fd" fontSize="10" fontFamily="monospace">
                      Running on test 2...
                    </text>
                    <rect x="325" y="158" width="96" height="6" rx="3" fill="#1e293b" />
                    <rect
                      x="325"
                      y="158"
                      width={Math.min(96, ((elapsed - 2200) / 800) * 96)}
                      height="6"
                      rx="3"
                      fill="#3b82f6"
                    />
                  </g>
                )}

                {(phase === 'verdict' || phase === 'windup' || phase === 'slam') && (
                  <g>
                    <rect x="303" y="110" width="140" height="90" rx="3" fill="#450a0a" opacity="0.65" />
                    <text
                      x="373"
                      y="148"
                      textAnchor="middle"
                      fill="#f87171"
                      fontSize="13"
                      fontWeight="bold"
                      fontFamily="monospace"
                    >
                      WRONG ANSWER
                    </text>
                    <text x="373" y="166" textAnchor="middle" fill="#fca5a5" fontSize="10" fontFamily="monospace">
                      on test 2
                    </text>
                    {phase === 'slam' && (
                      <path
                        d="M320 112 L345 148 L334 164 L362 198"
                        stroke="#fecaca"
                        strokeWidth="1.5"
                        fill="none"
                        opacity="0.7"
                      />
                    )}
                  </g>
                )}
              </g>

              {/* Chair */}
              <rect x="116" y="218" width="54" height="10" rx="3" fill="#1e293b" />
              <rect x="116" y="158" width="10" height="64" rx="3" fill="#1e293b" />
              <rect x="139" y="228" width="8" height="70" fill="#0f172a" />

              {/* Coder Character */}
              <g
                transform={
                  phase === 'windup'
                    ? `translate(0, ${-windupT * 10})`
                    : phase === 'slam'
                      ? `translate(8, ${Math.min(10, slamT * 18)})`
                      : ''
                }
              >
                {/* Torso */}
                <path
                  d="M138 175 C138 155, 185 155, 190 180 L196 225 L136 225 Z"
                  fill="#1e293b"
                  stroke="#3b82f6"
                  strokeWidth="1.5"
                />

                {/* Head */}
                <circle cx="168" cy="134" r="22" fill="#fde68a" stroke="#1e293b" strokeWidth="2" />
                {/* Hair */}
                <path
                  d="M146 132 C146 112, 186 106, 191 128 C180 119, 158 119, 146 132 Z"
                  fill="#0f172a"
                />

                {/* Face Expression */}
                {phase === 'typing' || phase === 'submit' ? (
                  <g>
                    <circle cx="176" cy="133" r="2.2" fill="#0f172a" />
                    <path d="M172 143 Q177 146 182 143" stroke="#0f172a" strokeWidth="1.8" fill="none" />
                  </g>
                ) : phase === 'verdict' ? (
                  <g>
                    <circle cx="176" cy="132" r="4.5" fill="#fff" stroke="#0f172a" strokeWidth="1.5" />
                    <circle cx="177" cy="132" r="1.5" fill="#0f172a" />
                    <ellipse cx="177" cy="145" rx="4" ry="5" fill="#7f1d1d" />
                    {/* Anger mark */}
                    <path
                      d="M153 118 L158 123 M158 118 L153 123"
                      stroke="#ef4444"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                  </g>
                ) : (
                  <g>
                    {/* Angry brow & shouting mouth */}
                    <line x1="170" y1="127" x2="184" y2="131" stroke="#0f172a" strokeWidth="2.5" />
                    <circle cx="177" cy="133" r="2" fill="#0f172a" />
                    <path d="M170 143 Q178 139 185 147 Q176 152 170 143 Z" fill="#991b1b" />
                  </g>
                )}

                {/* Arms + Keyboard */}
                {phase === 'typing' && (
                  <g>
                    <path
                      d={`M176 182 L212 ${216 + typingOsc * 6} L246 ${228 - typingOsc * 4}`}
                      stroke="#fde68a"
                      strokeWidth="7"
                      strokeLinecap="round"
                      fill="none"
                    />
                    <rect x="224" y="229" width="66" height="8" rx="2" fill="#475569" stroke="#94a3b8" />
                  </g>
                )}

                {phase === 'submit' && (
                  <g>
                    <path
                      d="M178 182 L236 218 L286 230"
                      stroke="#fde68a"
                      strokeWidth="7"
                      strokeLinecap="round"
                      fill="none"
                    />
                    <rect x="224" y="229" width="66" height="8" rx="2" fill="#475569" stroke="#94a3b8" />
                    <ellipse cx="290" cy="233" rx="7" ry="4" fill="#94a3b8" />
                  </g>
                )}

                {phase === 'verdict' && (
                  <g>
                    <path
                      d="M176 182 L214 218 L240 228"
                      stroke="#fde68a"
                      strokeWidth="7"
                      strokeLinecap="round"
                      fill="none"
                    />
                    <rect x="224" y="229" width="66" height="8" rx="2" fill="#475569" stroke="#94a3b8" />
                  </g>
                )}

                {phase === 'windup' && (
                  <g>
                    {/* Arms lifting keyboard overhead */}
                    <path
                      d={`M176 180 L${190 - windupT * 10} ${150 - windupT * 45} L${205 - windupT * 20} ${118 - windupT * 45}`}
                      stroke="#fde68a"
                      strokeWidth="7"
                      strokeLinecap="round"
                      fill="none"
                    />
                    <g
                      transform={`translate(${224 - windupT * 58}, ${229 - windupT * 165}) rotate(${-windupT * 25})`}
                    >
                      <rect x="0" y="0" width="68" height="10" rx="2" fill="#475569" stroke="#f87171" strokeWidth="1.5" />
                    </g>
                  </g>
                )}

                {phase === 'slam' && (
                  <g>
                    {/* Arms slammed down */}
                    <path
                      d="M178 182 L222 214 L256 236"
                      stroke="#fde68a"
                      strokeWidth="7"
                      strokeLinecap="round"
                      fill="none"
                    />
                    {/* Snapped keyboard halves */}
                    <rect
                      x="220"
                      y="230"
                      width="32"
                      height="8"
                      rx="2"
                      fill="#475569"
                      stroke="#94a3b8"
                      transform={`rotate(${-18 * slamT} 236 234)`}
                    />
                    <rect
                      x="256"
                      y="230"
                      width="32"
                      height="8"
                      rx="2"
                      fill="#475569"
                      stroke="#94a3b8"
                      transform={`rotate(${22 * slamT} 272 234)`}
                    />
                  </g>
                )}
              </g>

              {/* Impact Shockwave + Flying Keycaps */}
              {phase === 'slam' && (
                <g>
                  <circle
                    cx="258"
                    cy="238"
                    r={12 + slamT * 85}
                    fill="none"
                    stroke="#f87171"
                    strokeWidth={Math.max(0.5, 4 * (1 - slamT))}
                    opacity={Math.max(0, 1 - slamT)}
                  />
                  {FLYING_KEYS.map((k) => {
                    const x = k.x + k.vx * slamT;
                    const y = k.y + k.vy * slamT + 220 * slamT * slamT;
                    return (
                      <g
                        key={k.label}
                        transform={`translate(${x}, ${y}) rotate(${k.rot * slamT * 2})`}
                        opacity={Math.max(0, 1 - slamT * 0.45)}
                      >
                        <rect
                          x="-10"
                          y="-8"
                          width="20"
                          height="16"
                          rx="3"
                          fill="#1e293b"
                          stroke="#94a3b8"
                          strokeWidth="1"
                        />
                        <text
                          x="0"
                          y="3"
                          textAnchor="middle"
                          fill="#f8fafc"
                          fontSize="7.5"
                          fontFamily="monospace"
                          fontWeight="bold"
                        >
                          {k.label}
                        </text>
                      </g>
                    );
                  })}
                </g>
              )}
            </g>
          </svg>

          {/* Caption & 7s Progress Bar */}
          <div className="mt-3 flex items-center justify-between font-mono text-xs">
            <span
              className={
                phase === 'verdict' || phase === 'windup' || phase === 'slam'
                  ? 'font-semibold text-rose-400'
                  : 'text-slate-300'
              }
            >
              {caption}
            </span>
            <span className="text-slate-500">
              {(elapsed / 1000).toFixed(1)}s / 7.0s
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#1e293b]">
            <div
              className={`h-full transition-none ${
                phase === 'verdict' || phase === 'windup' || phase === 'slam'
                  ? 'bg-rose-500'
                  : 'bg-blue-500'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
