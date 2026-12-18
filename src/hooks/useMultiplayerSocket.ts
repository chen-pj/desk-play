import { useCallback, useEffect, useRef, useState } from 'react';
import Peer, { type DataConnection } from 'peerjs';
import { HostRoomEngine } from '../engine/hostEngine';
import type {
  AvatarId,
  ClientMessage,
  DrawStroke,
  GameId,
  RoomSnapshot,
  ServerMessage,
} from '../shared/types';

function getOrCreateTabClientId(): string {
  const key = 'deskplay_tab_client_id';
  let existing = sessionStorage.getItem(key);
  if (!existing) {
    existing = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
    sessionStorage.setItem(key, existing);
  }
  return existing;
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PEER_PREFIX = 'deskplay-v1-';

function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

const PEER_OPTIONS = {
  debug: 0,
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
    ],
  },
};

type WireControl = { type: 'ping' } | { type: 'pong' };
type WirePayload = ClientMessage | ServerMessage | WireControl;

export interface SketchDeltaHandlers {
  onStroke: (stroke: DrawStroke) => void;
  onUndo: () => void;
  onClear: () => void;
}

export interface SpaceDoodleHandlers {
  onStroke: (stroke: DrawStroke) => void;
  onClear: () => void;
}

export function useMultiplayerSocket() {
  const [status, setStatus] = useState<'idle' | 'connecting' | 'connected' | 'reconnecting'>('idle');
  const [room, setRoom] = useState<RoomSnapshot | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const peerRef = useRef<Peer | null>(null);
  const engineRef = useRef<HostRoomEngine | null>(null);
  const hostSideGuestConnRef = useRef<DataConnection | null>(null);
  const guestSideConnRef = useRef<DataConnection | null>(null);
  const keepaliveRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const connectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clientIdRef = useRef<string>(getOrCreateTabClientId());
  const sketchHandlersRef = useRef<SketchDeltaHandlers | null>(null);
  const spaceDoodleHandlersRef = useRef<SpaceDoodleHandlers | null>(null);

  const cleanupPeer = useCallback(() => {
    if (keepaliveRef.current) {
      clearInterval(keepaliveRef.current);
      keepaliveRef.current = null;
    }
    if (connectTimeoutRef.current) {
      clearTimeout(connectTimeoutRef.current);
      connectTimeoutRef.current = null;
    }
    if (hostSideGuestConnRef.current) {
      try {
        hostSideGuestConnRef.current.close();
      } catch {
        // ignore
      }
      hostSideGuestConnRef.current = null;
    }
    if (guestSideConnRef.current) {
      try {
        guestSideConnRef.current.close();
      } catch {
        // ignore
      }
      guestSideConnRef.current = null;
    }
    if (engineRef.current) {
      engineRef.current.destroy();
      engineRef.current = null;
    }
    if (peerRef.current) {
      try {
        peerRef.current.destroy();
      } catch {
        // ignore
      }
      peerRef.current = null;
    }
  }, []);

  useEffect(() => {
    const handleUnload = () => {
      if (guestSideConnRef.current?.open) {
        try {
          guestSideConnRef.current.send({ type: 'room:leave' } satisfies ClientMessage);
        } catch {
          // ignore
        }
      }
      if (hostSideGuestConnRef.current?.open) {
        try {
          hostSideGuestConnRef.current.send({
            type: 'room:closed',
            reason: '主持人已離開空間。',
          } satisfies ServerMessage);
        } catch {
          // ignore
        }
      }
      cleanupPeer();
    };
    window.addEventListener('beforeunload', handleUnload);
    return () => {
      window.removeEventListener('beforeunload', handleUnload);
      cleanupPeer();
    };
  }, [cleanupPeer]);

  const registerSketchHandlers = useCallback((handlers: SketchDeltaHandlers | null) => {
    sketchHandlersRef.current = handlers;
  }, []);

  const registerSpaceDoodleHandlers = useCallback((handlers: SpaceDoodleHandlers | null) => {
    spaceDoodleHandlersRef.current = handlers;
  }, []);

  const clearError = useCallback(() => setErrorMsg(null), []);

  const handleServerMessageOnClient = useCallback((msg: ServerMessage) => {
    if (msg.type === 'room:state') {
      setRoom(msg.room);
    } else if (msg.type === 'room:closed') {
      setRoom(null);
      setStatus('idle');
      setErrorMsg(msg.reason);
      const url = new URL(window.location.href);
      url.searchParams.delete('room');
      window.history.replaceState({}, '', url.toString());
    } else if (msg.type === 'sketch:stroke_delta') {
      sketchHandlersRef.current?.onStroke(msg.stroke);
    } else if (msg.type === 'sketch:undo_delta') {
      sketchHandlersRef.current?.onUndo();
    } else if (msg.type === 'sketch:clear_delta') {
      sketchHandlersRef.current?.onClear();
    } else if (msg.type === 'space:doodle_delta') {
      spaceDoodleHandlersRef.current?.onStroke(msg.stroke);
    } else if (msg.type === 'space:doodle_clear_delta') {
      spaceDoodleHandlersRef.current?.onClear();
    } else if (msg.type === 'error') {
      setErrorMsg(msg.message);
    }
  }, []);

  const send = useCallback(
    (msg: ClientMessage) => {
      if (engineRef.current) {
        engineRef.current.handleAction(0, msg, (delta) => {
          handleServerMessageOnClient(delta);
        });
        return;
      }
      const conn = guestSideConnRef.current;
      if (conn && conn.open) {
        conn.send(msg);
      }
    },
    [handleServerMessageOnClient]
  );

  const createRoom = useCallback(
    (gameId: GameId, playerName: string, avatarId: AvatarId, vsAi = false, sketchRounds = 4) => {
      cleanupPeer();
      setErrorMsg(null);
      const safeName = (playerName || '成員一').trim().slice(0, 16) || '成員一';

      if (vsAi) {
        const code = generateRoomCode();
        const engine = new HostRoomEngine(
          code,
          gameId,
          true,
          safeName,
          avatarId,
          clientIdRef.current,
          (snapshot) => setRoom(snapshot),
          () => {},
          sketchRounds
        );
        engineRef.current = engine;
        setStatus('connected');
        setRoom(engine.getSnapshot(0));
        return;
      }

      setStatus('connecting');
      let retries = 0;

      const tryCreate = () => {
        const code = generateRoomCode();
        const peer = new Peer(`${PEER_PREFIX}${code}`, PEER_OPTIONS);
        peerRef.current = peer;

        connectTimeoutRef.current = setTimeout(() => {
          if (peerRef.current === peer && !peer.open) {
            cleanupPeer();
            setStatus('idle');
            setErrorMsg('無法連線至連線通道伺服器，請檢查網路狀態後再試一次。');
          }
        }, 12000);

        peer.on('open', () => {
          if (connectTimeoutRef.current) {
            clearTimeout(connectTimeoutRef.current);
            connectTimeoutRef.current = null;
          }
          setStatus('connected');

          const engine = new HostRoomEngine(
            code,
            gameId,
            false,
            safeName,
            avatarId,
            clientIdRef.current,
            (snapshot) => setRoom(snapshot),
            (serverMsg) => {
              const gConn = hostSideGuestConnRef.current;
              if (gConn && gConn.open) {
                gConn.send(serverMsg);
              }
            },
            sketchRounds
          );
          engineRef.current = engine;
          setRoom(engine.getSnapshot(0));

          const url = new URL(window.location.href);
          url.searchParams.set('room', code);
          window.history.replaceState({}, '', url.toString());
        });

        peer.on('connection', (conn) => {
          conn.on('data', (raw) => {
            const msg = raw as WirePayload;
            if (!msg || typeof msg !== 'object') return;
            if (msg.type === 'ping') {
              if (conn.open) conn.send({ type: 'pong' } satisfies WireControl);
              return;
            }
            if (msg.type === 'pong') return;

            const eng = engineRef.current;
            if (!eng) return;

            if (msg.type === 'room:join') {
              const result = eng.joinGuest(msg.playerName, msg.avatarId, msg.clientId);
              if (!result.ok) {
                conn.send({ type: 'error', message: result.error || '無法加入空間' } satisfies ServerMessage);
                setTimeout(() => conn.close(), 300);
                return;
              }
              hostSideGuestConnRef.current = conn;
              eng.broadcast();
              return;
            }

            if (msg.type === 'room:leave') {
              if (hostSideGuestConnRef.current === conn) {
                hostSideGuestConnRef.current = null;
              }
              eng.removeGuest();
              conn.close();
              return;
            }

            eng.handleAction(1, msg as ClientMessage, (delta) => {
              handleServerMessageOnClient(delta);
            });
          });

          conn.on('close', () => {
            if (hostSideGuestConnRef.current === conn) {
              hostSideGuestConnRef.current = null;
              engineRef.current?.markGuestDisconnected();
            }
          });
        });

        peer.on('error', (err) => {
          if (err.type === 'unavailable-id' && retries < 3) {
            retries += 1;
            peer.destroy();
            tryCreate();
            return;
          }
          if (connectTimeoutRef.current) {
            clearTimeout(connectTimeoutRef.current);
            connectTimeoutRef.current = null;
          }
          setErrorMsg('建立連線通道失敗，請再試一次。');
          setStatus('idle');
        });
      };

      tryCreate();
    },
    [cleanupPeer, handleServerMessageOnClient]
  );

  const joinRoom = useCallback(
    (code: string, playerName: string, avatarId: AvatarId) => {
      const cleanCode = code.trim().toUpperCase();
      if (!cleanCode) return;

      cleanupPeer();
      setErrorMsg(null);
      setStatus('connecting');

      const safeName = (playerName || '成員二').trim().slice(0, 16) || '成員二';
      const peer = new Peer(PEER_OPTIONS);
      peerRef.current = peer;

      connectTimeoutRef.current = setTimeout(() => {
        if (peerRef.current === peer) {
          cleanupPeer();
          setStatus('idle');
          setErrorMsg(`連線逾時：找不到空間代碼 ${cleanCode}，請確認發起人頁面仍保持開啟。`);
        }
      }, 12000);

      peer.on('open', () => {
        const conn = peer.connect(`${PEER_PREFIX}${cleanCode}`, { reliable: true });
        guestSideConnRef.current = conn;

        conn.on('open', () => {
          if (connectTimeoutRef.current) {
            clearTimeout(connectTimeoutRef.current);
            connectTimeoutRef.current = null;
          }
          setStatus('connected');

          const url = new URL(window.location.href);
          url.searchParams.set('room', cleanCode);
          window.history.replaceState({}, '', url.toString());

          conn.send({
            type: 'room:join',
            code: cleanCode,
            playerName: safeName,
            avatarId,
            clientId: clientIdRef.current,
          } satisfies ClientMessage);

          keepaliveRef.current = setInterval(() => {
            if (conn.open) conn.send({ type: 'ping' } satisfies WireControl);
          }, 5000);
        });

        conn.on('data', (raw) => {
          const msg = raw as WirePayload;
          if (!msg || typeof msg !== 'object') return;
          if (msg.type === 'ping') {
            if (conn.open) conn.send({ type: 'pong' } satisfies WireControl);
            return;
          }
          if (msg.type === 'pong') return;
          handleServerMessageOnClient(msg as ServerMessage);
        });

        conn.on('close', () => {
          if (guestSideConnRef.current === conn) {
            setStatus('reconnecting');
            setErrorMsg('與對方的連線已中斷（對方已關閉頁面）。');
          }
        });
      });

      peer.on('error', (err) => {
        if (connectTimeoutRef.current) {
          clearTimeout(connectTimeoutRef.current);
          connectTimeoutRef.current = null;
        }
        cleanupPeer();
        setStatus('idle');
        if (err.type === 'peer-unavailable') {
          setErrorMsg(`找不到代碼 ${cleanCode}，請確認對方是否仍在空間內或連結是否正確。`);
        } else {
          setErrorMsg('無法加入空間，請確認網路連線後重試。');
        }
      });
    },
    [cleanupPeer, handleServerMessageOnClient]
  );

  const leaveRoom = useCallback(() => {
    if (hostSideGuestConnRef.current?.open) {
      hostSideGuestConnRef.current.send({
        type: 'room:closed',
        reason: '主持人已關閉此協作空間。',
      } satisfies ServerMessage);
    }
    if (guestSideConnRef.current?.open) {
      guestSideConnRef.current.send({ type: 'room:leave' } satisfies ClientMessage);
    }
    cleanupPeer();
    setRoom(null);
    setStatus('idle');
    const url = new URL(window.location.href);
    url.searchParams.delete('room');
    window.history.replaceState({}, '', url.toString());
  }, [cleanupPeer]);

  return {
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
  };
}
