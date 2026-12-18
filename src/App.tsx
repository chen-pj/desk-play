import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { LobbyView } from './components/LobbyView';
import { RoomView } from './components/RoomView';
import { useMultiplayerSocket } from './hooks/useMultiplayerSocket';
import { normalizeAvatarId } from './shared/avatars';
import type { AvatarId, GameId } from './shared/types';

function getInitialPlayerName(): string {
  if (typeof window === 'undefined') return '成員';
  return localStorage.getItem('deskplay_player_name') || `成員${Math.floor(10 + Math.random() * 89)}`;
}

function getInitialAvatarId(): AvatarId {
  if (typeof window === 'undefined') return 'human-coder';
  return normalizeAvatarId(localStorage.getItem('deskplay_avatar_id'));
}

function getInviteCodeFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const code = new URLSearchParams(window.location.search).get('room');
  return code ? code.trim().toUpperCase() : null;
}

export default function App() {
  const [playerName, setPlayerName] = useState<string>(getInitialPlayerName);
  const [avatarId, setAvatarId] = useState<AvatarId>(getInitialAvatarId);
  const [pendingInviteCode, setPendingInviteCode] = useState<string | null>(getInviteCodeFromUrl);

  const {
    status,
    room,
    errorMsg,
    clearError,
    send,
    createRoom,
    joinRoom,
    leaveRoom,
    registerSketchHandlers,
    registerSpaceDoodleHandlers,
  } = useMultiplayerSocket();

  useEffect(() => {
    localStorage.setItem('deskplay_player_name', playerName);
  }, [playerName]);

  useEffect(() => {
    localStorage.setItem('deskplay_avatar_id', avatarId);
  }, [avatarId]);

  const handleCreateRoom = (gameId: GameId, vsAi = false, sketchRounds = 4) => {
    setPendingInviteCode(null);
    createRoom(gameId, playerName, avatarId, vsAi, sketchRounds);
  };

  const handleJoinRoom = (code: string) => {
    setPendingInviteCode(null);
    joinRoom(code, playerName, avatarId);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F6F3] text-slate-900">
      {/* 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          <a
            href="./"
            onClick={(e) => {
              e.preventDefault();
              if (room) leaveRoom();
            }}
            className="font-display text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            DeskSync
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a
              href="#workspace"
              onClick={() => {
                if (room) leaveRoom();
              }}
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              協作空間
            </a>
            <a
              href="#stress-relief"
              onClick={() => {
                if (room) leaveRoom();
              }}
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              舒壓放鬆區
            </a>
            <a
              href="#modules"
              onClick={() => {
                if (room) leaveRoom();
              }}
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              互動模組
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              disabled={status === 'connecting'}
              onClick={() => {
                if (room) {
                  leaveRoom();
                } else {
                  handleCreateRoom('gomoku', false);
                }
              }}
              className="h-9 px-4 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:bg-slate-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {room ? '返回總覽' : status === 'connecting' ? '建立中...' : '建立協作空間'}
            </button>
          </div>
        </div>
      </header>

      {/* Connection / Error Toast */}
      {status === 'reconnecting' && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-xs font-medium text-amber-800">
          點對點連線已中斷，若發起人重新開啟請再加入。
        </div>
      )}

      {errorMsg && (
        <div className="max-w-3xl w-full mx-auto px-4 pt-4">
          <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-sm text-red-800">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={clearError}
              aria-label="關閉提示"
              className="p-1 hover:bg-red-100 rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <div className="flex-1">
        {room ? (
          <RoomView
            room={room}
            send={send}
            onLeave={leaveRoom}
            registerSketchHandlers={registerSketchHandlers}
            registerSpaceDoodleHandlers={registerSpaceDoodleHandlers}
          />
        ) : (
          <LobbyView
            playerName={playerName}
            onChangePlayerName={setPlayerName}
            avatarId={avatarId}
            onChangeAvatarId={setAvatarId}
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            pendingInviteCode={pendingInviteCode}
            onDismissInvite={() => {
              setPendingInviteCode(null);
              const url = new URL(window.location.href);
              url.searchParams.delete('room');
              window.history.replaceState({}, '', url.toString());
            }}
            isConnecting={status === 'connecting'}
          />
        )}
      </div>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>DeskSync 團隊同步與舒壓協作空間</span>
          <span>免安裝 · 支援手機與桌面瀏覽器</span>
        </div>
      </footer>
    </div>
  );
}
