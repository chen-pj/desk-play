import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Flag,
  LogOut,
  Play,
  RotateCcw,
  Send,
  Share2,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AvatarPortrait } from '../shared/avatars';
import { GAME_CATALOG } from '../shared/catalog';
import type { ClientMessage, GameId, RoomSnapshot } from '../shared/types';
import type { SketchDeltaHandlers, SpaceDoodleHandlers } from '../hooks/useMultiplayerSocket';
import { soundFX } from '../utils/sound';
import { SpaceLounge } from './SpaceLounge';
import { StressReliefPanel } from './StressReliefPanel';
import { BasketballGame } from './games/BasketballGame';
import { RacingGame } from './games/RacingGame';
import { SketchGame } from './games/SketchGame';
import { BingoGame } from './games/BingoGame';
import { GomokuGame } from './games/GomokuGame';

interface Props {
  room: RoomSnapshot;
  send: (msg: ClientMessage) => void;
  onLeave: () => void;
  registerSketchHandlers: (handlers: SketchDeltaHandlers | null) => void;
  registerSpaceDoodleHandlers: (handlers: SpaceDoodleHandlers | null) => void;
}

const QUICK_PHRASES = ['準備好了！', '這手漂亮', '休息一下', '再來一局'];

export const RoomView: React.FC<Props> = ({
  room,
  send,
  onLeave,
  registerSketchHandlers,
  registerSpaceDoodleHandlers,
}) => {
  const [copied, setCopied] = useState(false);
  const [chatText, setChatText] = useState('');
  const [muted, setMuted] = useState(() => soundFX.isMuted());
  const [showStressDrawer, setShowStressDrawer] = useState(false);

  const mySlot: 0 | 1 = room.mySlot ?? 0;
  const isHost = mySlot === 0;
  const p0 = room.players[0];
  const p1 = room.players[1];
  const bothPresent = Boolean(p0 && p1);
  const currentGameMeta = GAME_CATALOG.find((g) => g.id === room.gameId) || GAME_CATALOG[0];

  useEffect(() => {
    if (room.phase === 'finished') {
      soundFX.playWin();
    }
  }, [room.phase]);

  const inviteUrl = (() => {
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('room', room.code);
    return url.toString();
  })();

  const copyInvite = async () => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      ok = true;
    } catch {
      try {
        const el = document.createElement('textarea');
        el.value = inviteUrl;
        el.setAttribute('readonly', '');
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        ok = document.execCommand('copy');
        document.body.removeChild(el);
      } catch {
        ok = false;
      }
    }
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const shareInvite = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `DeskSync 協作空間邀請 (${currentGameMeta.title})`,
          text: `加入互動空間「${currentGameMeta.title}」，空間代碼 ${room.code}`,
          url: inviteUrl,
        });
        return;
      } catch {
        // user cancelled
      }
    }
    copyInvite();
  };

  const toggleMute = () => {
    const next = !muted;
    soundFX.setMuted(next);
    setMuted(next);
  };

  const sendChat = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    send({ type: 'room:chat', text: clean });
    setChatText('');
  };

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-4 sm:py-6 flex flex-col gap-4">
      {/* Room Control Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onLeave}
            className="min-h-[40px] px-3 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>離開</span>
          </button>

          <div className="min-w-0 flex flex-col">
            <div className="text-sm font-bold text-slate-900 truncate">
              {currentGameMeta.title} {room.vsAi ? '· AI 演練模式' : ''}
            </div>
            <div className="text-xs text-slate-500 font-mono tabular-nums">
              {room.vsAi ? '單人空間' : `代碼 ${room.code}`}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!room.vsAi && (
            <>
              <button
                type="button"
                onClick={copyInvite}
                className="min-h-[40px] px-3.5 rounded-xl bg-slate-900 text-white hover:bg-slate-800 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copied ? '已複製連結' : '複製邀請連結'}</span>
              </button>

              {typeof navigator !== 'undefined' && 'share' in navigator && (
                <button
                  type="button"
                  onClick={shareInvite}
                  aria-label="分享邀請"
                  className="min-h-[40px] w-10 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                </button>
              )}
            </>
          )}

          <button
            type="button"
            onClick={() => setShowStressDrawer((v) => !v)}
            className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer ${
              showStressDrawer
                ? 'bg-blue-50 border-blue-300 text-blue-700'
                : 'border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">舒壓區</span>
          </button>

          {room.phase === 'playing' && (
            <button
              type="button"
              onClick={() => send({ type: 'game:resign' })}
              className="min-h-[40px] px-3 rounded-xl border border-slate-200 text-slate-600 hover:text-red-600 hover:border-red-200 text-xs font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">結束本局</span>
            </button>
          )}

          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? '開啟音效' : '靜音'}
            className="min-h-[40px] w-10 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 flex items-center justify-center shrink-0 cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Optional On-Demand Stress Relief Drawer */}
      {showStressDrawer && <StressReliefPanel />}

      {/* Interactive Hangout Space (Visible in Lobby / Between Matches) */}
      {room.phase === 'lobby' && (
        <SpaceLounge
          space={room.space}
          players={room.players}
          mySlot={mySlot}
          send={send}
          registerSpaceDoodleHandlers={registerSpaceDoodleHandlers}
        />
      )}

      {/* Waiting Room / Lobby Phase */}
      {room.phase === 'lobby' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Players & Start Action */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col gap-5">
            <div className="flex flex-col gap-1">
              <h2 className="text-lg font-bold text-slate-900">參與成員與準備狀態</h2>
              <p className="text-xs text-slate-500">
                {room.vsAi
                  ? '目前與 AI 演練夥伴連線中，可隨時切換模組或開始練習。'
                  : `邀請同事點擊上方「複製邀請連結」，或輸入代碼 ${room.code} 加入。`}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Player 1 */}
              <div className="border border-slate-200 rounded-xl p-4 flex items-center gap-3 bg-slate-50/50">
                {p0 && <AvatarPortrait id={p0.avatarId} className="w-12 h-12" />}
                <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>發起人</span>
                    <span className="font-mono tabular-nums">勝場 {p0?.score ?? 0}</span>
                  </div>
                  <div className="text-sm font-bold text-blue-600 truncate">
                    {p0 ? `${p0.name}${mySlot === 0 ? ' (你)' : ''}` : '等待中...'}
                  </div>
                  <div className="text-xs text-slate-500">
                    {p0 ? (p0.connected ? '線上就緒' : '連線中...') : '空席'}
                  </div>
                </div>
              </div>

              {/* Player 2 */}
              <div className="border border-slate-200 rounded-xl p-4 flex items-center gap-3 bg-slate-50/50">
                {p1 ? (
                  <>
                    <AvatarPortrait id={p1.avatarId} className="w-12 h-12" />
                    <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>{p1.isAi ? 'AI 夥伴' : '協作成員'}</span>
                        <span className="font-mono tabular-nums">勝場 {p1.score}</span>
                      </div>
                      <div className="text-sm font-bold text-orange-600 truncate">
                        {p1.name}
                        {mySlot === 1 ? ' (你)' : ''}
                      </div>
                      <div className="text-xs text-slate-500">
                        {!p1.connected ? '已離線' : p1.ready ? '已準備就緒' : '已加入空間'}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs text-slate-400">協作成員</span>
                    <span className="text-sm font-semibold text-slate-400">等待同事加入...</span>
                    <span className="text-xs text-slate-400">複製邀請連結傳給同事</span>
                  </div>
                )}
              </div>
            </div>

            {/* Game Rules Summary */}
            <div className="border-t border-slate-100 pt-4 flex flex-col gap-2.5">
              <div className="text-sm font-bold text-slate-900">
                目前模組：{currentGameMeta.title} ·{' '}
                {room.gameId === 'sketch' ? `共 ${room.sketchRounds} 回合` : currentGameMeta.duration}
              </div>
              <ul className="flex flex-col gap-1 text-sm text-slate-600">
                {currentGameMeta.rules.map((rule, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-slate-400 font-mono text-xs mt-1">0{idx + 1}.</span>
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>

              {room.gameId === 'sketch' && (
                <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100">
                  <div className="flex flex-col">
                    <span className="text-xs font-semibold text-slate-800">自訂回合數（1–12 回合）</span>
                    {!isHost && <span className="text-[11px] text-slate-400">由發起人設定</span>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                      <button
                        type="button"
                        disabled={!isHost || room.sketchRounds <= 1}
                        aria-label="減少回合數"
                        onClick={() => {
                          soundFX.playTap();
                          send({ type: 'room:set_sketch_rounds', rounds: room.sketchRounds - 1 });
                        }}
                        className="min-h-[34px] w-8 rounded-lg text-sm font-bold text-slate-700 hover:bg-white disabled:text-slate-300 disabled:hover:bg-transparent transition-colors cursor-pointer"
                      >
                        −
                      </button>
                      <span className="px-2 text-xs font-bold text-slate-900 tabular-nums whitespace-nowrap">
                        {room.sketchRounds} 回合
                      </span>
                      <button
                        type="button"
                        disabled={!isHost || room.sketchRounds >= 12}
                        aria-label="增加回合數"
                        onClick={() => {
                          soundFX.playTap();
                          send({ type: 'room:set_sketch_rounds', rounds: room.sketchRounds + 1 });
                        }}
                        className="min-h-[34px] w-8 rounded-lg text-sm font-bold text-slate-700 hover:bg-white disabled:text-slate-300 disabled:hover:bg-transparent transition-colors cursor-pointer"
                      >
                        +
                      </button>
                    </div>

                    <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                      {[2, 4, 6, 8, 10].map((r) => {
                        const active = room.sketchRounds === r;
                        return (
                          <button
                            key={r}
                            type="button"
                            disabled={!isHost}
                            onClick={() => {
                              soundFX.playTap();
                              send({ type: 'room:set_sketch_rounds', rounds: r });
                            }}
                            className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold tabular-nums transition-colors ${
                              active
                                ? 'bg-white text-slate-900 shadow-xs'
                                : isHost
                                ? 'text-slate-600 hover:text-slate-900 cursor-pointer'
                                : 'text-slate-400 cursor-default'
                            }`}
                          >
                            {r}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Primary Start / Ready Button */}
            <div className="pt-1 flex flex-wrap items-center gap-3">
              {isHost ? (
                <button
                  type="button"
                  disabled={!bothPresent}
                  onClick={() => {
                    soundFX.playTap();
                    send({ type: 'room:start' });
                  }}
                  className="w-full sm:w-auto min-h-[48px] px-7 rounded-xl bg-blue-600 text-white text-sm font-bold hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  <span>{bothPresent ? '開始進行' : '等待成員加入'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playTap();
                    send({ type: 'room:ready', ready: !p1?.ready });
                  }}
                  className={`w-full sm:w-auto min-h-[48px] px-7 rounded-xl text-sm font-bold transition-colors cursor-pointer ${
                    p1?.ready
                      ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                      : 'bg-slate-900 text-white hover:bg-slate-800'
                  }`}
                >
                  {p1?.ready ? '已準備就緒（等待發起人開始）' : '點擊準備'}
                </button>
              )}
            </div>
          </div>

          {/* Right: Module Switcher */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">切換互動模組</h3>
              {!isHost && <span className="text-xs text-slate-400">由發起人切換</span>}
            </div>
            <div className="grid grid-cols-1 gap-2">
              {GAME_CATALOG.map((g) => {
                const selected = room.gameId === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    disabled={!isHost}
                    onClick={() => {
                      soundFX.playTap();
                      send({ type: 'room:select_game', gameId: g.id as GameId });
                    }}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-left flex items-center justify-between transition-colors ${
                      selected
                        ? 'bg-blue-50 border-blue-600 text-blue-900 font-semibold'
                        : isHost
                        ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer'
                        : 'bg-slate-50 border-slate-200 text-slate-400 cursor-default'
                    }`}
                  >
                    <span className="text-sm">{g.title}</span>
                    <span className="text-xs text-slate-500">{g.subtitle}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Active Game & Finished Arena */}
      {room.phase !== 'lobby' && room.game && (
        <div className="flex flex-col gap-4">
          {room.phase === 'finished' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start sm:items-center gap-3.5">
                <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                  <Trophy className="w-6 h-6 text-amber-600" />
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs font-semibold text-amber-700">
                    {room.winnerSlot === 'draw'
                      ? '勢均力敵'
                      : room.winnerSlot === mySlot
                      ? '你贏得了這回合！'
                      : '對手拿下這一局'}
                  </span>
                  <h3 className="text-lg font-bold text-slate-900">{room.winReason}</h3>
                  <div className="text-xs text-slate-500 tabular-nums">
                    累積結果：{p0?.name || '成員1'} {p0?.score ?? 0} 勝 · {p1?.name || '成員2'} {p1?.score ?? 0} 勝
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  disabled={!bothPresent}
                  onClick={() => {
                    soundFX.playTap();
                    send({ type: 'room:rematch' });
                  }}
                  className="min-h-[44px] px-5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>再來一局</span>
                </button>
                <button
                  type="button"
                  onClick={() => send({ type: 'room:return_lobby' })}
                  className="min-h-[44px] px-4 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-semibold cursor-pointer"
                >
                  返回共享白板
                </button>
              </div>
            </div>
          )}

          {room.game.kind === 'basketball' && (
            <BasketballGame
              state={room.game.data}
              mySlot={mySlot}
              players={room.players}
              send={send}
            />
          )}
          {room.game.kind === 'racing' && (
            <RacingGame
              state={room.game.data}
              mySlot={mySlot}
              players={room.players}
              send={send}
            />
          )}
          {room.game.kind === 'sketch' && (
            <SketchGame
              state={room.game.data}
              mySlot={mySlot}
              players={room.players}
              send={send}
              registerSketchHandlers={registerSketchHandlers}
            />
          )}
          {room.game.kind === 'bingo' && (
            <BingoGame
              state={room.game.data}
              mySlot={mySlot}
              players={room.players}
              send={send}
              finished={room.phase === 'finished'}
            />
          )}
          {room.game.kind === 'gomoku' && (
            <GomokuGame
              state={room.game.data}
              mySlot={mySlot}
              players={room.players}
              send={send}
              finished={room.phase === 'finished'}
            />
          )}
        </div>
      )}

      {/* Lightweight Room Quick-Chat Strip */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-600">即時訊息與白板氣泡</span>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_PHRASES.map((phrase) => (
              <button
                key={phrase}
                type="button"
                onClick={() => sendChat(phrase)}
                className="min-h-[34px] px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
              >
                {phrase}
              </button>
            ))}
          </div>
        </div>

        {room.chat.length > 0 && (
          <div className="flex flex-col gap-1 max-h-28 overflow-y-auto text-sm">
            {room.chat.slice(-5).map((m) => (
              <div key={m.id} className="text-xs text-slate-700">
                <span
                  className={`font-semibold mr-1.5 ${
                    m.slot === 0 ? 'text-blue-600' : 'text-orange-600'
                  }`}
                >
                  {m.name}:
                </span>
                <span>{m.text}</span>
              </div>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendChat(chatText);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={chatText}
            onChange={(e) => setChatText(e.target.value)}
            maxLength={80}
            placeholder="輸入訊息（在白板上會顯示為角色對話氣泡）..."
            className="flex-1 min-w-0 h-10 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-blue-600"
          />
          <button
            type="submit"
            disabled={!chatText.trim()}
            className="h-10 px-4 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>傳送</span>
          </button>
        </form>
      </div>
    </main>
  );
};
