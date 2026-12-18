import React, { useEffect, useState } from 'react';
import { RotateCcw, Sparkles, Wind } from 'lucide-react';
import { soundFX } from '../utils/sound';

const BUBBLE_COUNT = 36;

export const StressReliefPanel: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'bubbles' | 'zen' | 'breath'>('bubbles');
  const [popped, setPopped] = useState<boolean[]>(() => Array(BUBBLE_COUNT).fill(false));
  const [popTotal, setPopTotal] = useState<number>(() => {
    if (typeof window === 'undefined') return 0;
    return Number(localStorage.getItem('desksync_pop_total') || '0');
  });

  const [calmCount, setCalmCount] = useState<number>(() => {
    if (typeof window === 'undefined') return 0;
    return Number(localStorage.getItem('desksync_calm_total') || '0');
  });
  const [zenRipple, setZenRipple] = useState(false);

  const [breathRunning, setBreathRunning] = useState(false);
  const [breathTick, setBreathTick] = useState(0); // 0..15 (4 phases * 4s)

  useEffect(() => {
    if (!breathRunning) return;
    const id = setInterval(() => {
      setBreathTick((t) => (t + 1) % 16);
    }, 1000);
    return () => clearInterval(id);
  }, [breathRunning]);

  const popBubble = (idx: number) => {
    if (popped[idx]) return;
    soundFX.playPop();
    setPopped((prev) => {
      const next = [...prev];
      next[idx] = true;
      return next;
    });
    const nextTotal = popTotal + 1;
    setPopTotal(nextTotal);
    localStorage.setItem('desksync_pop_total', String(nextTotal));
  };

  const resetBubbles = () => {
    soundFX.playTap();
    setPopped(Array(BUBBLE_COUNT).fill(false));
  };

  const tapZen = () => {
    soundFX.playChime();
    const next = calmCount + 1;
    setCalmCount(next);
    localStorage.setItem('desksync_calm_total', String(next));
    setZenRipple(true);
    setTimeout(() => setZenRipple(false), 260);
  };

  const breathPhaseIdx = Math.floor(breathTick / 4);
  const breathSecLeft = 4 - (breathTick % 4);
  const breathLabels = ['緩慢吸氣', '保持屏息', '深長吐氣', '靜心放鬆'];
  const breathScale =
    !breathRunning
      ? 0.85
      : breathPhaseIdx === 0
      ? 1.15
      : breathPhaseIdx === 1
      ? 1.15
      : breathPhaseIdx === 2
      ? 0.78
      : 0.78;

  return (
    <section id="stress-relief" className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-lg font-bold text-slate-900">專注恢復與舒壓工作站</h2>
          <p className="text-xs text-slate-500">
            會議空檔或高壓工作後的 1 分鐘感官調節工具 · 支援靜音模式
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => setActiveTab('bubbles')}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'bubbles' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            氣泡紙釋壓
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('zen')}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'zen' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            節律敲擊
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('breath')}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'breath' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            4-4-4-4 呼吸
          </button>
        </div>
      </div>

      {/* Tab 1: Bubble Wrap */}
      {activeTab === 'bubbles' && (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="tabular-nums">
              本張剩餘 {popped.filter((p) => !p).length} / {BUBBLE_COUNT} 顆 · 累計捏破 {popTotal} 顆
            </span>
            <button
              type="button"
              onClick={resetBubbles}
              className="min-h-[36px] px-3 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>換一張新氣泡紙</span>
            </button>
          </div>

          <div className="grid grid-cols-6 gap-2.5 max-w-md mx-auto w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl">
            {popped.map((isPopped, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => popBubble(idx)}
                aria-label={`氣泡 ${idx + 1}`}
                className={`aspect-square min-h-[44px] rounded-full transition-transform duration-150 flex items-center justify-center border ${
                  isPopped
                    ? 'bg-slate-200/70 border-slate-300 scale-90 shadow-inner cursor-default'
                    : 'bg-gradient-to-br from-white via-blue-50 to-blue-100 border-blue-200 shadow-sm hover:scale-105 active:scale-90 cursor-pointer'
                }`}
              >
                {!isPopped && <span className="w-2.5 h-2.5 rounded-full bg-white/90 -translate-x-1 -translate-y-1" />}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Tab 2: Zen Desk Chime */}
      {activeTab === 'zen' && (
        <div className="py-4 flex flex-col items-center justify-center gap-4">
          <button
            type="button"
            onClick={tapZen}
            className={`w-36 h-36 rounded-full bg-slate-900 text-white flex flex-col items-center justify-center gap-1.5 shadow-sm transition-transform duration-200 cursor-pointer ${
              zenRipple ? 'scale-95 bg-blue-700' : 'hover:scale-[1.02]'
            }`}
          >
            <Sparkles className="w-7 h-7 text-amber-300" />
            <span className="text-sm font-bold">敲一下靜心</span>
            <span className="text-xs text-slate-300 font-mono tabular-nums">壓力 -1</span>
          </button>
          <div className="text-xs text-slate-500 tabular-nums">
            今日累積平靜敲擊：{calmCount} 次
          </div>
        </div>
      )}

      {/* Tab 3: Box Breathing */}
      {activeTab === 'breath' && (
        <div className="py-4 flex flex-col items-center justify-center gap-5">
          <div className="relative w-44 h-44 flex items-center justify-center">
            <div
              className="w-36 h-36 rounded-full bg-blue-50 border-2 border-blue-500/50 flex flex-col items-center justify-center transition-transform duration-1000 ease-in-out"
              style={{ transform: `scale(${breathScale})` }}
            >
              <Wind className="w-5 h-5 text-blue-600 mb-1" />
              <span className="text-sm font-bold text-slate-900">
                {breathRunning ? breathLabels[breathPhaseIdx] : '準備開始'}
              </span>
              {breathRunning && (
                <span className="text-lg font-mono font-bold text-blue-600 tabular-nums">
                  {breathSecLeft}s
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setBreathTick(0);
              setBreathRunning((v) => !v);
            }}
            className="min-h-[44px] px-6 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 cursor-pointer"
          >
            {breathRunning ? '結束呼吸引導' : '開始 4-4-4-4 呼吸'}
          </button>
        </div>
      )}
    </section>
  );
};
