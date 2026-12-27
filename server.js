import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import admin from 'firebase-admin';
import { getFirestore } from 'firebase-admin/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OWNER_EMAIL = 'nstepanov@gmail.com';
const BUILTIN_ALLOWED_EMAILS = new Set([
  'nstepanov@gmail.com',
  'sirenka@gmail.com',
]);

const firebaseConfigPath = path.join(__dirname, 'firebase-applet-config.json');
const firebaseConfig = fs.existsSync(firebaseConfigPath)
  ? JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8'))
  : {};

const projectId = firebaseConfig.projectId || process.env.GOOGLE_CLOUD_PROJECT;
const databaseId = firebaseConfig.firestoreDatabaseId || 'fastlane-db';

let adminAuth = null;
let adminDb = null;

try {
  const adminApp = admin.apps.length
    ? admin.app()
    : admin.initializeApp({ projectId });
  adminAuth = admin.auth(adminApp);
  adminDb = getFirestore(adminApp, databaseId);
} catch (err) {
  console.warn('Firebase Admin initialization deferred:', err instanceof Error ? err.message : String(err));
}

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'FAST-';
  for (let i = 0; i < 4; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function clampGoal(val) {
  const n = Math.round(Number(val) || 50);
  return Math.max(10, Math.min(100, n));
}

function sanitizeGoals(raw) {
  return {
    wealth: clampGoal(raw?.wealth),
    happiness: clampGoal(raw?.happiness),
    education: clampGoal(raw?.education),
    career: clampGoal(raw?.career),
  };
}

async function isEmailAllowed(email) {
  if (BUILTIN_ALLOWED_EMAILS.has(email)) return true;
  if (!adminDb) return false;
  try {
    const snap = await adminDb.collection('allowedEmails').doc(email).get();
    return snap.exists;
  } catch {
    return false;
  }
}

async function verifyBearerUser(req, res, next) {
  const header = req.headers.authorization || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  if (!adminAuth) {
    return res.status(503).json({ error: 'Auth verifier unavailable' });
  }
  try {
    const decoded = await adminAuth.verifyIdToken(match[1]);
    const email = (decoded.email || '').toLowerCase();
    if (!email || decoded.email_verified !== true) {
      return res.status(403).json({ error: 'Verified Google email required' });
    }
    req.user = {
      uid: decoded.uid,
      email,
      name: decoded.name || email.split('@')[0],
      isOwner: email === OWNER_EMAIL,
    };
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid authentication token' });
  }
}

async function requireAllowedPlayer(req, res, next) {
  const allowed = await isEmailAllowed(req.user.email);
  if (!allowed) {
    return res.status(403).json({ error: 'Private family allowlist access required' });
  }
  if (!adminDb) {
    return res.status(503).json({ error: 'Database unavailable' });
  }
  return next();
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '512kb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', app: 'fast-lane-deluxe' });
});

app.get('/api/access/status', verifyBearerUser, async (req, res) => {
  const allowed = await isEmailAllowed(req.user.email);
  res.json({
    allowed,
    isOwner: req.user.isOwner,
    email: req.user.email,
    name: req.user.name,
  });
});

app.get('/api/access/members', verifyBearerUser, async (req, res) => {
  if (!req.user.isOwner) {
    return res.status(403).json({ error: 'Owner access required' });
  }
  const builtIn = [
    { email: 'nstepanov@gmail.com', label: 'Owner', builtIn: true },
    { email: 'sirenka@gmail.com', label: 'Sister', builtIn: true },
  ];
  let extra = [];
  if (adminDb) {
    try {
      const snap = await adminDb.collection('allowedEmails').get();
      extra = snap.docs.map((doc) => ({
        email: doc.id,
        label: doc.data().label || 'Invited',
        builtIn: false,
        createdAt: doc.data().createdAt || '',
      }));
    } catch (err) {
      console.warn('Could not read allowedEmails via Admin SDK:', err instanceof Error ? err.message : String(err));
    }
  }
  res.json({ members: [...builtIn, ...extra] });
});

// =========================================================================
// SERVER-ADJUDICATED ONLINE FAMILY ROOMS (Admin SDK writes only)
// =========================================================================

app.post('/api/rooms', verifyBearerUser, requireAllowedPlayer, async (req, res) => {
  try {
    const edition = req.body?.edition === 'modern' ? 'modern' : 'classic';
    const hostName = String(req.body?.hostName || req.user.name).trim().slice(0, 60) || req.user.email.split('@')[0];
    const includeAI = Boolean(req.body?.includeAI);
    const fastLanePlus = req.body?.fastLanePlus !== false;
    const goals = sanitizeGoals(req.body?.goals);
    const roomCode = generateRoomCode();
    const now = new Date().toISOString();

    const payload = {
      lobby: {
        includeAI,
        fastLanePlus,
        seats: [
          {
            uid: req.user.uid,
            email: req.user.email,
            name: hostName.slice(0, 24),
            avatarId: req.user.email === 'sirenka@gmail.com' ? 'avatar_player1' : 'avatar_player2',
            accentColor: '#0f766e',
            goals,
            ready: true,
          },
        ],
      },
    };

    const ref = await adminDb.collection('rooms').add({
      roomCode,
      hostId: req.user.uid,
      hostEmail: req.user.email,
      hostName,
      edition,
      status: 'lobby',
      participantEmails: [req.user.email],
      participantUids: [req.user.uid],
      turnOwnerEmail: req.user.email,
      week: 1,
      stateJson: JSON.stringify(payload),
      createdAt: now,
      updatedAt: now,
    });

    res.status(201).json({ roomId: ref.id, roomCode });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to create room' });
  }
});

app.post('/api/rooms/:roomId/join', verifyBearerUser, requireAllowedPlayer, async (req, res) => {
  const roomId = String(req.params.roomId || '').trim();
  if (!roomId || roomId.length > 128) {
    return res.status(400).json({ error: 'Invalid room ID' });
  }
  const displayName = String(req.body?.displayName || req.user.name).trim().slice(0, 24) || req.user.email.split('@')[0];
  const goals = sanitizeGoals(req.body?.goals);

  try {
    const ref = adminDb.collection('rooms').doc(roomId);
    await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) {
        throw Object.assign(new Error('Room not found'), { status: 404 });
      }
      const data = snap.data();
      const uids = Array.isArray(data.participantUids) ? [...data.participantUids] : [];
      const emails = Array.isArray(data.participantEmails) ? [...data.participantEmails] : [];
      if (uids.includes(req.user.uid) || emails.includes(req.user.email)) {
        return; // already seated
      }
      if (data.status !== 'lobby') {
        throw Object.assign(new Error('Match has already started'), { status: 409 });
      }
      if (uids.length >= 4) {
        throw Object.assign(new Error('Room is full'), { status: 409 });
      }
      const payload = JSON.parse(String(data.stateJson || '{}'));
      const seats = Array.isArray(payload?.lobby?.seats) ? [...payload.lobby.seats] : [];
      const colors = ['#0f766e', '#be123c', '#1d4ed8', '#a16207'];
      seats.push({
        uid: req.user.uid,
        email: req.user.email,
        name: displayName,
        avatarId: seats.length % 2 === 1 ? 'avatar_player1' : 'avatar_player2',
        accentColor: colors[seats.length % colors.length],
        goals,
        ready: true,
      });
      payload.lobby = {
        includeAI: Boolean(payload?.lobby?.includeAI),
        fastLanePlus: payload?.lobby?.fastLanePlus !== false,
        seats,
      };
      tx.update(ref, {
        participantUids: [...uids, req.user.uid],
        participantEmails: [...emails, req.user.email],
        stateJson: JSON.stringify(payload),
        updatedAt: new Date().toISOString(),
      });
    });
    res.json({ ok: true });
  } catch (err) {
    const status = err?.status || 500;
    res.status(status).json({ error: err instanceof Error ? err.message : 'Could not join room' });
  }
});

app.post('/api/rooms/:roomId/start', verifyBearerUser, requireAllowedPlayer, async (req, res) => {
  const roomId = String(req.params.roomId || '').trim();
  const gameState = req.body?.gameState;
  if (!roomId || !gameState || typeof gameState !== 'object') {
    return res.status(400).json({ error: 'Invalid start payload' });
  }

  try {
    const ref = adminDb.collection('rooms').doc(roomId);
    await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw Object.assign(new Error('Room not found'), { status: 404 });
      const data = snap.data();
      if (data.hostId !== req.user.uid) {
        throw Object.assign(new Error('Only the host can start this room'), { status: 403 });
      }
      if (data.status !== 'lobby') {
        throw Object.assign(new Error('Room already started'), { status: 409 });
      }
      if (gameState.edition !== data.edition || gameState.mode !== 'online' || gameState.week !== 1) {
        throw Object.assign(new Error('Initial match state mismatch'), { status: 400 });
      }
      const humanPlayers = Array.isArray(gameState.players) ? gameState.players.filter((p) => !p.isAI) : [];
      const expectedUids = data.participantUids || [];
      if (
        humanPlayers.length !== expectedUids.length ||
        !expectedUids.every((uid) => humanPlayers.some((p) => p.id === uid))
      ) {
        throw Object.assign(new Error('Player seats do not match lobby participants'), { status: 400 });
      }

      const firstHuman = humanPlayers[0];
      const stateJson = JSON.stringify({ gameState });
      if (stateJson.length > 200000) {
        throw Object.assign(new Error('State payload too large'), { status: 413 });
      }

      tx.update(ref, {
        status: 'playing',
        week: 1,
        turnOwnerEmail: String(firstHuman?.email || data.hostEmail).toLowerCase(),
        stateJson,
        updatedAt: new Date().toISOString(),
      });
    });
    res.json({ ok: true });
  } catch (err) {
    const status = err?.status || 500;
    res.status(status).json({ error: err instanceof Error ? err.message : 'Failed to start room' });
  }
});

app.post('/api/rooms/:roomId/sync', verifyBearerUser, requireAllowedPlayer, async (req, res) => {
  const roomId = String(req.params.roomId || '').trim();
  const nextState = req.body?.gameState;
  if (!roomId || !nextState || typeof nextState !== 'object') {
    return res.status(400).json({ error: 'Invalid sync payload' });
  }

  try {
    const ref = adminDb.collection('rooms').doc(roomId);
    const winnersToRecord = [];

    await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw Object.assign(new Error('Room not found'), { status: 404 });
      const data = snap.data();

      if (data.status !== 'playing') {
        throw Object.assign(new Error('Room is not actively playing'), { status: 409 });
      }
      if (!Array.isArray(data.participantUids) || !data.participantUids.includes(req.user.uid)) {
        throw Object.assign(new Error('Not a participant in this room'), { status: 403 });
      }
      if (data.turnOwnerEmail !== req.user.email) {
        throw Object.assign(new Error('Not your turn'), { status: 403 });
      }

      const prevPayload = JSON.parse(String(data.stateJson || '{}'));
      const prevState = prevPayload.gameState;
      if (!prevState) {
        throw Object.assign(new Error('Previous match state missing'), { status: 500 });
      }

      // Enforce state invariants: same edition, mode, players, bounded week step (0 or +1)
      if (nextState.edition !== data.edition || nextState.mode !== 'online') {
        throw Object.assign(new Error('Edition/mode mismatch'), { status: 400 });
      }
      const nextWeek = Number(nextState.week);
      if (!Number.isInteger(nextWeek) || nextWeek < data.week || nextWeek > data.week + 1) {
        throw Object.assign(new Error('Invalid week progression'), { status: 400 });
      }
      if (!Array.isArray(nextState.players) || nextState.players.length !== prevState.players.length) {
        throw Object.assign(new Error('Player roster cannot change mid-match'), { status: 400 });
      }
      for (let i = 0; i < prevState.players.length; i++) {
        if (nextState.players[i].id !== prevState.players[i].id) {
          throw Object.assign(new Error('Player roster order mismatch'), { status: 400 });
        }
      }

      const active = nextState.players[nextState.currentPlayerIndex];
      const nextTurnEmail = String(
        active?.email || nextState.players.find((p) => !p.isAI)?.email || data.hostEmail
      ).toLowerCase();
      if (!data.participantEmails.includes(nextTurnEmail)) {
        throw Object.assign(new Error('Invalid next turn owner'), { status: 400 });
      }

      // Server-side victory verification & leaderboard recording
      const prevWinners = new Set(Array.isArray(prevState.winnerIds) ? prevState.winnerIds : []);
      const verifiedWinnerIds = [...prevWinners];
      for (const p of nextState.players) {
        if (p.hasWon && !prevWinners.has(p.id)) {
          // Verify all 4 goals numerically on the server
          const stocks = nextState.stocks || {};
          const stockVal = Object.entries(p.stocks || {}).reduce((sum, [sid, qty]) => {
            const unit = sid === 'tbills' ? 100 : Number(stocks[sid]?.price || 0);
            return sum + Number(qty || 0) * unit;
          }, 0);
          const durVal = (p.durables || []).reduce((sum, d) => sum + Math.round(Number(d.purchasePrice || 0) * 0.5), 0);
          const liquid = Math.round(
            Number(p.cash || 0) + Number(p.bankBalance || 0) + stockVal + durVal - Number(p.loanDebt || 0) - Number(p.rentDebt || 0)
          );
          const wealthScore = Math.min(100, Math.floor(Math.max(0, liquid) / 100));
          const hapScore = Math.min(100, Math.round(Number(p.happiness || 0)));
          const eduScore = Math.min(100, 1 + 9 * (p.degrees?.length || 0));
          const carScore = Math.min(100, Math.floor(1.25 * Number(p.dependability || 0)));
          if (
            wealthScore >= p.goals.wealth &&
            hapScore >= p.goals.happiness &&
            eduScore >= p.goals.education &&
            carScore >= p.goals.career
          ) {
            verifiedWinnerIds.push(p.id);
            const avgGoal = Math.round(
              (p.goals.wealth + p.goals.happiness + p.goals.education + p.goals.career) / 4
            );
            winnersToRecord.push({
              docId: `online_${roomId}_${p.id}`,
              ownerId: req.user.uid,
              winnerName: String(p.name || 'Champion').slice(0, 60),
              winnerEmail: String(p.email || (p.isAI ? 'ai' : req.user.email)).toLowerCase().slice(0, 160),
              edition: data.edition,
              mode: 'online',
              weeks: nextWeek,
              goalTarget: avgGoal,
              finalNetWorth: liquid,
            });
          } else {
            p.hasWon = false;
          }
        }
      }
      nextState.winnerIds = verifiedWinnerIds;

      const nextStatus = nextState.gameEnded && verifiedWinnerIds.length > 0 ? 'finished' : 'playing';
      const stateJson = JSON.stringify({ gameState: nextState });
      if (stateJson.length > 200000) {
        throw Object.assign(new Error('State payload too large'), { status: 413 });
      }

      tx.update(ref, {
        status: nextStatus,
        week: nextWeek,
        turnOwnerEmail: nextTurnEmail,
        stateJson,
        updatedAt: new Date().toISOString(),
      });
    });

    // Write deduplicated verified online wins to Hall of Fame
    for (const w of winnersToRecord) {
      await adminDb.collection('leaderboard').doc(w.docId).set({
        ownerId: w.ownerId,
        winnerName: w.winnerName,
        winnerEmail: w.winnerEmail,
        edition: w.edition,
        mode: w.mode,
        weeks: w.weeks,
        goalTarget: w.goalTarget,
        finalNetWorth: w.finalNetWorth,
        createdAt: new Date().toISOString(),
      });
    }

    res.json({ ok: true });
  } catch (err) {
    const status = err?.status || 500;
    res.status(status).json({ error: err instanceof Error ? err.message : 'Failed to sync room' });
  }
});

app.delete('/api/rooms/:roomId', verifyBearerUser, requireAllowedPlayer, async (req, res) => {
  const roomId = String(req.params.roomId || '').trim();
  try {
    const ref = adminDb.collection('rooms').doc(roomId);
    const snap = await ref.get();
    if (!snap.exists) return res.status(404).json({ error: 'Room not found' });
    const data = snap.data();
    if (data.hostId !== req.user.uid && !req.user.isOwner) {
      return res.status(403).json({ error: 'Only the host or owner can delete this room' });
    }
    await ref.delete();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to delete room' });
  }
});

// =========================================================================
// SERVER-ADJUDICATED HALL OF FAME (SOLO & PASS-AND-PLAY; ONLINE RECORDED ON SYNC)
// =========================================================================

app.post('/api/leaderboard', verifyBearerUser, requireAllowedPlayer, async (req, res) => {
  try {
    const mode = req.body?.mode === 'hotseat' ? 'hotseat' : 'solo';
    const edition = req.body?.edition === 'modern' ? 'modern' : 'classic';
    const matchId = String(req.body?.matchId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    const winnerId = String(req.body?.winnerId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    const winnerName = String(req.body?.winnerName || req.user.name).trim().slice(0, 60);
    const isAI = Boolean(req.body?.isAI);
    const weeks = Math.round(Number(req.body?.weeks || 1));
    const goalTarget = Math.round(Number(req.body?.goalTarget || 50));
    const finalNetWorth = Math.round(Number(req.body?.finalNetWorth || 0));

    if (!matchId || !winnerId || !winnerName) {
      return res.status(400).json({ error: 'Missing required match fields' });
    }
    if (weeks < 1 || weeks > 9999 || goalTarget < 10 || goalTarget > 100) {
      return res.status(400).json({ error: 'Invalid match stats' });
    }

    const docId = `${mode}_${req.user.uid}_${matchId}_${winnerId}`.slice(0, 120);
    const ref = adminDb.collection('leaderboard').doc(docId);
    const existing = await ref.get();
    if (existing.exists) {
      return res.json({ ok: true, id: docId, duplicate: true });
    }

    await ref.set({
      ownerId: req.user.uid,
      winnerName,
      winnerEmail: isAI ? 'ai' : req.user.email,
      edition,
      mode,
      weeks,
      goalTarget,
      finalNetWorth: Math.max(-100000, Math.min(100000000, finalNetWorth)),
      createdAt: new Date().toISOString(),
    });
    res.status(201).json({ ok: true, id: docId });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to record victory' });
  }
});

const distDir = path.join(__dirname, 'dist');
if (fs.existsSync(distDir)) {
  app.use(
    express.static(distDir, {
      maxAge: '1d',
      setHeaders(res, filePath) {
        if (
          filePath.endsWith('index.html') ||
          filePath.includes('/assets/classic/') ||
          filePath.includes('/assets/modern/') ||
          filePath.includes('/assets/audio/')
        ) {
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    })
  );
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
} else {
  app.get('*', (_req, res) => {
    res.status(200).send('Fast Lane Deluxe server running. Build frontend with npm run build.');
  });
}

const port = Number(process.env.PORT) || 8080;
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';
app.listen(port, host, () => {
  console.log(`Fast Lane Deluxe listening on http://localhost:${port}`);
});
