import 'dotenv/config';
import http from 'http';
import path from 'path';
import express, { type Request, type Response, type NextFunction } from 'express';
import { WebSocketServer, type WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import type { GameId, RoomMode, WsClientMessage } from './src/types/club.ts';
import { DAILY_REWARDS, GAME_CATALOG, STARS_TO_CHIPS_RATE } from './server/catalog.ts';
import { SLOT_MACHINES } from './server/slots.ts';
import {
  cashoutMinesGame,
  claimDailyBonus,
  createOrRestoreSession,
  createRoom,
  createStarsInvoice,
  exchangeStarsForChips,
  fulfillStarsPayment,
  getLiveWins,
  getPlayerByToken,
  getSocialHubData,
  getStarsInvoiceStatus,
  handleRoomCommand,
  joinRoom,
  listOpenRandomRooms,
  playCoinflipGame,
  playDiceGame,
  playPlinkoDrop,
  playSlotsSpin,
  playWheelGame,
  quickMatchmaking,
  registerSocket,
  revealMinesTile,
  sendTableEmote,
  startMinesGame,
  startRoomLoops,
  subscribeRoom,
  toPublicProfile,
  unregisterSocket,
  updatePreferences,
  validateStarsPreCheckout,
} from './server/store.ts';
import {
  handleTelegramUpdate,
  isTelegramStarsConfigured,
  startTelegramBotTransport,
  verifyWebhookSecretHeader,
  type TelegramUpdate,
} from './server/telegramPay.ts';

interface AuthedRequest extends Request {
  player?: NonNullable<ReturnType<typeof getPlayerByToken>>;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : undefined;
  const player = getPlayerByToken(token);
  if (!player) {
    res.status(401).json({ error: 'Сессия не найдена. Обновите подключение.' });
    return;
  }
  req.player = player;
  next();
}

async function bootstrap() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/catalog', (_req, res) => {
    res.json({
      games: GAME_CATALOG,
      slotMachines: SLOT_MACHINES,
      dailyRewards: DAILY_REWARDS,
      starsToChipsRate: STARS_TO_CHIPS_RATE,
      telegramStarsConfigured: isTelegramStarsConfigured(),
    });
  });

  app.get('/api/wins', (_req, res) => {
    res.json({ wins: getLiveWins() });
  });

  // Auth / session creation (including Telegram referral attribution)
  app.post('/api/auth/session', (req, res) => {
    const { initData, previewName, referralCode } = req.body ?? {};
    const result = createOrRestoreSession({
      initData: typeof initData === 'string' ? initData : undefined,
      previewName: typeof previewName === 'string' ? previewName : undefined,
      referralCode: typeof referralCode === 'string' ? referralCode : undefined,
    });
    res.json(result);
  });

  // Profile & preferences
  app.get('/api/profile', requireAuth, (req: AuthedRequest, res) => {
    res.json({ profile: toPublicProfile(req.player!) });
  });

  app.patch('/api/profile/preferences', requireAuth, (req: AuthedRequest, res) => {
    const profile = updatePreferences(req.player!, req.body ?? {});
    res.json({ profile });
  });

  // Social hub: Weekend Tournament, Leaderboard, Telegram Referrals
  app.get('/api/social', requireAuth, (req: AuthedRequest, res) => {
    res.json(getSocialHubData(req.player!));
  });

  // Economy
  app.post('/api/economy/daily-bonus', requireAuth, (req: AuthedRequest, res) => {
    const result = claimDailyBonus(req.player!);
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  });

  app.post('/api/economy/exchange-stars', requireAuth, (req: AuthedRequest, res) => {
    const stars = Number(req.body?.stars);
    const result = exchangeStarsForChips(req.player!, stars);
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  });

  app.post('/api/economy/stars-invoice', requireAuth, async (req: AuthedRequest, res) => {
    const stars = Number(req.body?.stars);
    const result = await createStarsInvoice(req.player!, stars);
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  });

  app.get('/api/economy/stars-invoice/:invoiceId', requireAuth, (req: AuthedRequest, res) => {
    const result = getStarsInvoiceStatus(req.player!, String(req.params.invoiceId ?? ''));
    if (!result.ok) {
      res.status(404).json(result);
      return;
    }
    res.json(result);
  });

  app.post('/api/telegram/webhook', async (req, res) => {
    if (!verifyWebhookSecretHeader(req.headers['x-telegram-bot-api-secret-token'])) {
      res.status(401).json({ ok: false });
      return;
    }
    try {
      await handleTelegramUpdate((req.body ?? {}) as TelegramUpdate, {
        validatePreCheckout: validateStarsPreCheckout,
        fulfillSuccessfulPayment: fulfillStarsPayment,
      });
      res.json({ ok: true });
    } catch {
      res.status(200).json({ ok: true });
    }
  });

  // Rooms & Matchmaking
  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: listOpenRandomRooms() });
  });

  app.post('/api/rooms', requireAuth, (req: AuthedRequest, res) => {
    const { gameId, mode, minBet } = req.body ?? {};
    if (!GAME_CATALOG.some((g) => g.id === gameId)) {
      res.status(400).json({ error: 'Неизвестная игра' });
      return;
    }
    const validMode: RoomMode = ['bot', 'friends', 'random'].includes(mode) ? mode : 'bot';
    const room = createRoom(req.player!, {
      gameId: gameId as GameId,
      mode: validMode,
      minBet: typeof minBet === 'number' ? minBet : undefined,
    });
    res.json({ room });
  });

  app.post('/api/rooms/join', requireAuth, (req: AuthedRequest, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code : '';
    const result = joinRoom(req.player!, code);
    if (!result.ok) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json({ room: result.room });
  });

  app.post('/api/rooms/quick', requireAuth, (req: AuthedRequest, res) => {
    const { gameId, minBet } = req.body ?? {};
    if (!GAME_CATALOG.some((g) => g.id === gameId)) {
      res.status(400).json({ error: 'Неизвестная игра' });
      return;
    }
    const room = quickMatchmaking(
      req.player!,
      gameId as GameId,
      typeof minBet === 'number' ? minBet : undefined,
    );
    res.json({ room });
  });

  // Server-validated Fast Games
  app.post('/api/games/plinko/drop', requireAuth, (req: AuthedRequest, res) => {
    const { bet, rows, risk, roomCode } = req.body ?? {};
    const result = playPlinkoDrop(req.player!, {
      bet: Number(bet),
      rows: Number(rows) as 8 | 12 | 16,
      risk,
      roomCode: typeof roomCode === 'string' ? roomCode : undefined,
    });
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  });

  app.post('/api/games/mines/start', requireAuth, (req: AuthedRequest, res) => {
    const { bet, minesCount, roomCode } = req.body ?? {};
    const result = startMinesGame(req.player!, {
      bet: Number(bet),
      minesCount: Number(minesCount) as 3 | 5 | 10,
      roomCode: typeof roomCode === 'string' ? roomCode : undefined,
    });
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  });

  app.post('/api/games/mines/reveal', requireAuth, (req: AuthedRequest, res) => {
    const { sessionId, tileIndex } = req.body ?? {};
    const result = revealMinesTile(req.player!, String(sessionId ?? ''), Number(tileIndex));
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  });

  app.post('/api/games/mines/cashout', requireAuth, (req: AuthedRequest, res) => {
    const { sessionId } = req.body ?? {};
    const result = cashoutMinesGame(req.player!, String(sessionId ?? ''));
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  });

  app.post('/api/games/wheel/spin', requireAuth, (req: AuthedRequest, res) => {
    const { bet, risk, roomCode } = req.body ?? {};
    const result = playWheelGame(req.player!, {
      bet: Number(bet),
      risk,
      roomCode: typeof roomCode === 'string' ? roomCode : undefined,
    });
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  });

  app.post('/api/games/coinflip/flip', requireAuth, (req: AuthedRequest, res) => {
    const { bet, choice, roomCode } = req.body ?? {};
    const result = playCoinflipGame(req.player!, {
      bet: Number(bet),
      choice,
      roomCode: typeof roomCode === 'string' ? roomCode : undefined,
    });
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  });

  app.post('/api/games/dice/roll', requireAuth, (req: AuthedRequest, res) => {
    const { bet, pick, roomCode } = req.body ?? {};
    const result = playDiceGame(req.player!, {
      bet: Number(bet),
      pick,
      roomCode: typeof roomCode === 'string' ? roomCode : undefined,
    });
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  });

  app.post('/api/games/slots/spin', requireAuth, (req: AuthedRequest, res) => {
    const { machineId, bet } = req.body ?? {};
    const result = playSlotsSpin(req.player!, {
      machineId,
      bet: Number(bet),
    });
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  });

  const server = http.createServer(app);

  const wss = new WebSocketServer({ noServer: true });
  server.on('upgrade', (req, socket, head) => {
    const pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
    if (pathname === '/ws') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    }
  });

  wss.on('connection', (ws: WebSocket) => {
    let authedPlayer: ReturnType<typeof getPlayerByToken> = null;

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as WsClientMessage;
        if (msg.type === 'auth') {
          const player = getPlayerByToken(msg.token);
          if (!player) {
            ws.send(JSON.stringify({ type: 'error', message: 'Неверный токен сессии' }));
            return;
          }
          authedPlayer = player;
          registerSocket(player.id, ws);
          ws.send(JSON.stringify({ type: 'auth:ok', playerId: player.id }));
          return;
        }

        if (!authedPlayer) {
          ws.send(JSON.stringify({ type: 'error', message: 'Требуется авторизация' }));
          return;
        }

        if (msg.type === 'room:subscribe') {
          subscribeRoom(authedPlayer.id, msg.code);
          return;
        }

        if (msg.type === 'room:emote') {
          sendTableEmote(authedPlayer, msg.code, msg.emoteId);
          return;
        }

        if (
          msg.type === 'room:ready' ||
          msg.type === 'room:add_bot' ||
          msg.type === 'room:start' ||
          msg.type === 'game:action'
        ) {
          handleRoomCommand(authedPlayer, msg);
        }
      } catch {
        // ignore malformed packets
      }
    });

    ws.on('close', () => {
      if (authedPlayer) {
        unregisterSocket(authedPlayer.id, ws);
      }
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        allowedHosts: true,
        ws: {
          server,
          path: '/__vite_ws',
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  startRoomLoops();
  void startTelegramBotTransport({
    validatePreCheckout: validateStarsPreCheckout,
    fulfillSuccessfulPayment: fulfillStarsPayment,
  });

  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`LowRisk server listening on http://0.0.0.0:${port}`);
  });
}

bootstrap();
