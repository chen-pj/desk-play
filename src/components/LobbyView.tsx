import React, { useState } from 'react';
import { ArrowRight, Bot, Link2, Users } from 'lucide-react';
import { AVATAR_CATALOG, AvatarPortrait } from '../shared/avatars';
import { GAME_CATALOG } from '../shared/catalog';
import type { AvatarId, GameId } from '../shared/types';
import { StressReliefPanel } from './StressReliefPanel';

interface Props {
  playerName: string;
  onChangePlayerName: (name: string) => void;
  avatarId: AvatarId;
  onChangeAvatarId: (id: AvatarId) => void;
  onCreateRoom: (gameId: GameId, vsAi?: boolean, sketchRounds?: number) => void;
  onJoinRoom: (code: string) => void;
  pendingInviteCode: string | null;
  onDismissInvite: () => void;
  isConnecting: boolean;
}

const SKETCH_ROUND_OPTIONS = [2, 4, 6, 8, 10];

const WORKPLACE_SUBTITLES: Record<GameId, string> = {
  basketball: '拋物線與手感校準 · 投籃對決',
  racing: '專注反應與路徑決策 · 極速賽道',
  sketch: '視覺傳達與聯想共創 · 你畫我猜',
  bingo: '矩陣排列與策略預測 · 賓果連線',
  gomoku: '邏輯推演與局勢佈局 · 五子棋',
};

export const LobbyView: React.FC<Props> = ({
  playerName,
  onChangePlayerName,
  avatarId,
  onChangeAvatarId,
  onCreateRoom,
  onJoinRoom,
  pendingInviteCode,
  onDismissInvite,
  isConnecting,
}) => {
  const [joinCode, setJoinCode] = useState(pendingInviteCode || '');
  const [selectedQuickGame, setSelectedQuickGame] = useState<GameId>('gomoku');
  const [sketchRounds, setSketchRounds] = useState<number>(4);
  const [avatarTab, setAvatarTab] = useState<'all' | '人偶' | '動物玩偶'>('all');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const filteredAvatars =
    avatarTab === 'all'
      ? AVATAR_CATALOG
      : AVATAR_CATALOG.filter((a) => a.category === avatarTab);

  const handleQuickJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim() || isConnecting) return;
    onJoinRoom(joinCode.trim().toUpperCase());
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 flex flex-col gap-12">
      {/* Direct Invite Banner when user arrived via ?room= link */}
      {pendingInviteCode && (
        <section className="bg-white border border-blue-200 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <AvatarPortrait id={avatarId} className="w-12 h-12" />
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-medium text-blue-600">收到協作空間邀請</span>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                確認暱稱與形象，加入空間 <span className="font-mono">{pendingInviteCode}</span>
              </h2>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              value={playerName}
              onChange={(e) => onChangePlayerName(e.target.value)}
              maxLength={16}
              placeholder="輸入顯示名稱"
              className="h-11 px-3.5 rounded-xl border border-slate-200 text-sm w-40 focus:outline-none focus:border-blue-600"
            />
            <button
              type="button"
              disabled={isConnecting}
              onClick={() => onJoinRoom(pendingInviteCode)}
              className="h-11 px-5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:bg-blue-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isConnecting ? '連線中...' : '立即加入'}
            </button>
            <button
              type="button"
              onClick={onDismissInvite}
              className="h-11 px-3 rounded-xl text-sm text-slate-500 hover:text-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              取消
            </button>
          </div>
        </section>
      )}

      {/* Hero & Profile Setup Section */}
      <section id="workspace" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between gap-6 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
          <div className="flex flex-col gap-3">
            <div className="text-xs font-medium text-slate-500">
              免安裝網頁空間 · 共享白板與腦力調節 · 雙人或 AI 同步
            </div>
            <h1
              className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-[1.18]"
              style={{ textWrap: 'balance' }}
            >
              團隊同步互動白板與腦力舒壓空間
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              專為團隊設計的輕量協作與休息恢復空間。選定你的人偶或動物玩偶形象進入共享白板，可即時走動交流、自由塗鴉，或與同事及 AI 進行五項反應與策略練習。
            </p>
          </div>

          {/* Identity & Avatar Picker */}
          <div className="border-t border-slate-100 pt-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <AvatarPortrait id={avatarId} className="w-14 h-14 shadow-xs" />
                <div className="flex flex-col gap-1">
                  <label htmlFor="display-name-input" className="text-xs text-slate-500">
                    個人顯示名稱
                  </label>
                  <input
                    id="display-name-input"
                    type="text"
                    value={playerName}
                    onChange={(e) => onChangePlayerName(e.target.value)}
                    maxLength={16}
                    placeholder="輸入你的名稱"
                    className="h-9 px-3 rounded-lg border border-slate-200 text-sm font-semibold text-slate-900 w-44 focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                {(['all', '人偶', '動物玩偶'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setAvatarTab(tab)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      avatarTab === tab ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {tab === 'all' ? '全部形象' : tab}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
              {filteredAvatars.map((av) => {
                const selected = avatarId === av.id;
                return (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() => onChangeAvatarId(av.id)}
                    title={av.label}
                    className={`p-2 rounded-2xl border flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                      selected
                        ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-200'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <AvatarPortrait id={av.id} className="w-14 h-14 shadow-xs" />
                    <span className="text-[11px] font-semibold text-slate-700 truncate w-full text-center">
                      {av.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Quick-Launch & Join Code Panel */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-6">
          <div className="flex flex-col gap-3">
            <h2 className="text-base font-bold text-slate-900">建立協作或訓練房間</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2">
              {GAME_CATALOG.map((g) => {
                const active = selectedQuickGame === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setSelectedQuickGame(g.id)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl text-left text-sm font-medium border transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {g.title}
                  </button>
                );
              })}
            </div>

            {selectedQuickGame === 'sketch' && (
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-xs font-medium text-slate-600 whitespace-nowrap">你畫我猜回合數</span>
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                  {SKETCH_ROUND_OPTIONS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setSketchRounds(r)}
                      className={`min-h-[30px] px-2.5 rounded-lg text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                        sketchRounds === r ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={isConnecting}
                onClick={() => onCreateRoom(selectedQuickGame, false, sketchRounds)}
                className="min-h-[46px] px-4 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:bg-blue-400 flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Users className="w-4 h-4" />
                <span>{isConnecting ? '連線中...' : '開房邀請同事'}</span>
              </button>

              <button
                type="button"
                disabled={isConnecting}
                onClick={() => onCreateRoom(selectedQuickGame, true, sketchRounds)}
                className="min-h-[46px] px-4 rounded-xl bg-slate-100 text-slate-900 hover:bg-slate-200 border border-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Bot className="w-4 h-4" />
                <span>單人與 AI 對戰</span>
              </button>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-5 flex flex-col gap-2.5">
            <label
              htmlFor="room-code-input"
              className="text-sm font-semibold text-slate-900 flex items-center gap-1.5"
            >
              <Link2 className="w-4 h-4 text-slate-500" />
              <span>輸入代碼加入同事的空間</span>
            </label>
            <form onSubmit={handleQuickJoin} className="flex gap-2">
              <input
                id="room-code-input"
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                maxLength={8}
                placeholder="例如：A7K9P2"
                className="flex-1 min-w-0 h-11 px-3.5 rounded-xl border border-slate-200 font-mono text-sm uppercase tracking-wider focus:outline-none focus:border-blue-600"
              />
              <button
                type="submit"
                disabled={!joinCode.trim() || isConnecting}
                className="h-11 px-4 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isConnecting ? '連線中' : '加入'}
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Dedicated Stress Relief Studio */}
      <StressReliefPanel />

      {/* Five Interactive Modules */}
      <section id="modules" className="flex flex-col gap-5">
        <div className="flex flex-col gap-1 border-b border-slate-200 pb-3">
          <h2 className="text-xl font-bold text-slate-900">五項團隊腦力與反應互動模組</h2>
          <p className="text-sm text-slate-500">
            支援手機觸控與電腦操作，每項模組皆提供「雙人邀請連線」與「單人 AI 對戰」模式。
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {GAME_CATALOG.map((game) => (
            <article
              key={game.id}
              className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="aspect-[4/3] bg-slate-100 overflow-hidden relative">
                  {!failedImages[game.id] ? (
                    <img
                      src={game.coverImage}
                      alt={game.title}
                      referrerPolicy="no-referrer"
                      onError={() => setFailedImages((prev) => ({ ...prev, [game.id]: true }))}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div
                      className="w-full h-full flex items-center justify-center text-white font-display font-bold text-2xl"
                      style={{ backgroundColor: game.accentColor }}
                    >
                      {game.title}
                    </div>
                  )}
                </div>

                <div className="p-5 flex flex-col gap-2">
                  <div className="text-xs text-slate-500 flex items-center gap-1.5">
                    <span>{WORKPLACE_SUBTITLES[game.id]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{game.duration}</span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">{game.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{game.description}</p>
                </div>
              </div>

              <div className="px-5 pb-5 pt-3 flex items-center justify-between gap-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isConnecting}
                  onClick={() => onCreateRoom(game.id, true, sketchRounds)}
                  className="h-10 px-3.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Bot className="w-3.5 h-3.5" />
                  <span>AI 對戰</span>
                </button>
                <button
                  type="button"
                  disabled={isConnecting}
                  onClick={() => onCreateRoom(game.id, false, sketchRounds)}
                  className="h-10 px-4 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:bg-slate-400 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <span>邀請同事</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
};
