import React, { useState } from 'react';
import { ArrowRight, Link2, Plus } from 'lucide-react';
import { GAME_CATALOG } from '../shared/catalog';
import type { GameId } from '../shared/types';

interface Props {
  playerName: string;
  onChangePlayerName: (name: string) => void;
  onCreateRoom: (gameId: GameId) => void;
  onJoinRoom: (code: string) => void;
  pendingInviteCode: string | null;
  onDismissInvite: () => void;
  isConnecting: boolean;
}

const GAME_NAME_MAP: Record<GameId, string> = {
  basketball: '投籃對決',
  racing: '極速賽道',
  sketch: '你畫我猜',
  bingo: '賓果連線',
  gomoku: '五子棋',
};

export const LobbyView: React.FC<Props> = ({
  playerName,
  onChangePlayerName,
  onCreateRoom,
  onJoinRoom,
  pendingInviteCode,
  onDismissInvite,
  isConnecting,
}) => {
  const [joinCode, setJoinCode] = useState(pendingInviteCode || '');
  const [selectedQuickGame, setSelectedQuickGame] = useState<GameId>('gomoku');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const handleQuickJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim() || isConnecting) return;
    onJoinRoom(joinCode.trim().toUpperCase());
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 flex flex-col gap-12">
      {/* Direct Invite Banner when user arrived via ?room= link */}
      {pendingInviteCode && (
        <section className="bg-white border border-blue-200 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-medium text-blue-600">收到同事的對戰邀請</span>
            <h2 className="text-xl font-bold text-slate-900">
              確認你的暱稱，立即加入房間 <span className="font-mono">{pendingInviteCode}</span>
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              value={playerName}
              onChange={(e) => onChangePlayerName(e.target.value)}
              maxLength={16}
              placeholder="輸入暱稱"
              className="h-11 px-3.5 rounded-xl border border-slate-200 text-sm w-40 focus:outline-none focus:border-blue-600"
            />
            <button
              type="button"
              disabled={isConnecting}
              onClick={() => onJoinRoom(pendingInviteCode)}
              className="h-11 px-5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:bg-blue-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isConnecting ? '連線中...' : '加入對戰'}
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

      {/* Hero Section */}
      <section id="quick-play" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-center gap-5">
          <div className="text-xs font-medium text-slate-500">
            免下載瀏覽器即玩 · 邀請連結跨網路直連 · 雙人即時同步
          </div>
          <h1
            className="text-3xl sm:text-5xl font-extrabold text-slate-900 tracking-tight leading-[1.15]"
            style={{ textWrap: 'balance' }}
          >
            茶水間五分鐘，傳個連結立即開打
          </h1>
          <p className="text-base text-slate-600 max-w-xl leading-relaxed">
            不用安裝程式，也不必在同一個 Wi-Fi。手機或電腦打開網頁即可開房，將專屬邀請連結傳給同事，立刻同步暢玩投籃、賽車、你畫我猜、賓果或五子棋。
          </p>

          {/* Player Name & Quick Action Bar */}
          <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="flex items-center bg-white border border-slate-200 rounded-xl px-3.5 h-12 sm:w-52">
              <span className="text-xs text-slate-400 mr-2 shrink-0">暱稱</span>
              <input
                type="text"
                value={playerName}
                onChange={(e) => onChangePlayerName(e.target.value)}
                maxLength={16}
                placeholder="輸入你的名字"
                className="w-full text-sm font-medium text-slate-900 bg-transparent focus:outline-none"
              />
            </div>

            <button
              type="button"
              disabled={isConnecting}
              onClick={() => onCreateRoom(selectedQuickGame)}
              className="h-12 px-6 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:bg-slate-400 active:scale-[0.99] transition-all flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>
                {isConnecting ? '建立連線中...' : `建立 ${GAME_NAME_MAP[selectedQuickGame]} 房間`}
              </span>
            </button>
          </div>
        </div>

        {/* Right Quick-Join & Game Selector Panel */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-6">
          <div className="flex flex-col gap-3">
            <h2 className="text-base font-bold text-slate-900">快速選擇開房遊戲</h2>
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
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {g.title}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-5 flex flex-col gap-2.5">
            <label htmlFor="room-code-input" className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
              <Link2 className="w-4 h-4 text-slate-500" />
              <span>輸入房號加入同事房間</span>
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
                className="h-11 px-4 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isConnecting ? '連線中' : '加入'}
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Five Mini-Games Showcase */}
      <section id="games" className="flex flex-col gap-5">
        <div className="flex flex-col gap-1 border-b border-slate-200 pb-3">
          <h2 className="text-xl font-bold text-slate-900">五款辦公室雙人遊戲</h2>
          <p className="text-sm text-slate-500">
            所有遊戲皆支援手機觸控與電腦滑鼠鍵盤操作，開房後亦可隨時在房內切換不同遊戲。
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
                    <span>{game.subtitle}</span>
                    <span aria-hidden="true">·</span>
                    <span>{game.duration}</span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">{game.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{game.description}</p>
                </div>
              </div>

              <div className="px-5 pb-5 pt-2 flex items-center justify-between gap-3 border-t border-slate-100">
                <span className="text-xs text-slate-500 truncate">{game.controlHint}</span>
                <button
                  type="button"
                  disabled={isConnecting}
                  onClick={() => onCreateRoom(game.id)}
                  className="h-10 px-4 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:bg-slate-400 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>開房邀請</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-to" className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-mono text-slate-400">01</span>
            <h3 className="text-base font-bold text-slate-900">開房產生專屬連結</h3>
            <p className="text-sm text-slate-600">
              任選一款小遊戲建立房間後，保持分頁開啟並點選「複製邀請連結」。
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-mono text-slate-400">02</span>
            <h3 className="text-base font-bold text-slate-900">跨網路點對點直連</h3>
            <p className="text-sm text-slate-600">
              將連結貼到 LINE、Slack 或 Teams 給同事，對方無論在手機 4G/5G 或電腦都能直接加入。
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-mono text-slate-400">03</span>
            <h3 className="text-base font-bold text-slate-900">同房連戰五款遊戲</h3>
            <p className="text-sm text-slate-600">
              對戰結束後可隨時「再來一局」或由房主切換別款遊戲，累積雙人戰績比拼。
            </p>
          </div>
        </div>
      </section>
    </main>
  );
};
