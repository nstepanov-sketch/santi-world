import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  auth,
  BUILTIN_ALLOWED_EMAILS,
  db,
  handleFirestoreError,
  OperationType,
  OWNER_EMAIL,
} from './client';
import type { EditionId, GameMode, GameState, PlayerGoals } from '../game/types';

export interface AllowedMemberRecord {
  email: string;
  label: string;
  builtIn: boolean;
  addedBy?: string;
  createdAt?: string;
}

export interface SavedGameRecord {
  id: string;
  ownerId: string;
  ownerEmail: string;
  title: string;
  edition: EditionId;
  mode: 'solo' | 'hotseat';
  week: number;
  summary: string;
  stateJson: string;
  updatedAt: string;
}

export interface RoomLobbySeat {
  uid: string;
  email: string;
  name: string;
  avatarId: 'avatar_player1' | 'avatar_player2';
  accentColor: string;
  goals: PlayerGoals;
  ready: boolean;
}

export interface OnlineRoomPayload {
  lobby?: {
    includeAI: boolean;
    fastLanePlus: boolean;
    seats: RoomLobbySeat[];
  };
  gameState?: GameState;
}

export interface OnlineRoomRecord {
  id: string;
  roomCode: string;
  hostId: string;
  hostEmail: string;
  hostName: string;
  edition: EditionId;
  status: 'lobby' | 'playing' | 'finished';
  participantEmails: string[];
  participantUids: string[];
  turnOwnerEmail: string;
  week: number;
  stateJson: string;
  createdAt: string;
  updatedAt: string;
}

export interface HallOfFameRecord {
  id: string;
  ownerId: string;
  winnerName: string;
  winnerEmail: string;
  edition: EditionId;
  mode: GameMode;
  weeks: number;
  goalTarget: number;
  finalNetWorth: number;
  createdAt: string;
}

async function authedApiRequest<T>(
  url: string,
  options: { method?: string; body?: unknown } = {}
): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required.');
  const token = await user.getIdToken();
  const resp = await fetch(url, {
    method: options.method || 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data.error || `Request failed (${resp.status})`);
  }
  return data as T;
}

export async function checkUserAllowlisted(user: User): Promise<{
  allowed: boolean;
  isOwner: boolean;
  email: string;
}> {
  const email = (user.email || '').toLowerCase();
  if (!email || !user.emailVerified) {
    return { allowed: false, isOwner: false, email };
  }
  const isOwner = email === OWNER_EMAIL;
  if ((BUILTIN_ALLOWED_EMAILS as readonly string[]).includes(email)) {
    return { allowed: true, isOwner, email };
  }
  try {
    const snap = await getDocFromServer(doc(db, 'allowedEmails', email));
    return { allowed: snap.exists(), isOwner: false, email };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('the client is offline')) {
      console.warn('Firestore client offline while checking allowlist.');
    }
    try {
      const token = await user.getIdToken();
      const resp = await fetch('/api/access/status', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resp.ok) {
        return (await resp.json()) as { allowed: boolean; isOwner: boolean; email: string };
      }
    } catch {
      // ignore
    }
    return { allowed: false, isOwner: false, email };
  }
}

// =========================================================================
// FAMILY ALLOWLIST MANAGEMENT (OWNER ONLY)
// =========================================================================

export function subscribeAllowedEmails(
  user: User,
  onData: (members: AllowedMemberRecord[]) => void,
  onError?: (msg: string) => void
): Unsubscribe {
  const baseBuiltIn: AllowedMemberRecord[] = [
    { email: 'nstepanov@gmail.com', label: 'Owner (You)', builtIn: true },
    { email: 'sirenka@gmail.com', label: 'Sister (Pre-approved)', builtIn: true },
  ];
  if ((user.email || '').toLowerCase() !== OWNER_EMAIL) {
    onData(baseBuiltIn);
    return () => {};
  }
  return onSnapshot(
    collection(db, 'allowedEmails'),
    (snap) => {
      const extra: AllowedMemberRecord[] = snap.docs
        .map((d) => ({
          email: d.id,
          label: String(d.data().label || 'Invited Family'),
          builtIn: false,
          addedBy: String(d.data().addedBy || ''),
          createdAt: String(d.data().createdAt || ''),
        }))
        .filter((e) => !(BUILTIN_ALLOWED_EMAILS as readonly string[]).includes(e.email));
      onData([...baseBuiltIn, ...extra]);
    },
    (err) => {
      onError?.(err.message);
      handleFirestoreError(err, OperationType.LIST, 'allowedEmails');
    }
  );
}

export async function addAllowedEmail(user: User, rawEmail: string, label: string): Promise<void> {
  const email = rawEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Please enter a valid email address.');
  }
  const cleanLabel = label.trim().slice(0, 60) || 'Family Guest';
  const ref = doc(db, 'allowedEmails', email);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, { label: cleanLabel });
    } else {
      await setDoc(ref, {
        email,
        label: cleanLabel,
        addedBy: user.uid,
        createdAt: new Date().toISOString(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `allowedEmails/${email}`);
  }
}

export async function removeAllowedEmail(email: string): Promise<void> {
  const lower = email.trim().toLowerCase();
  try {
    await deleteDoc(doc(db, 'allowedEmails', lower));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `allowedEmails/${lower}`);
  }
}

// =========================================================================
// PERSONAL CLOUD SAVES (SOLO & LOCAL PASS-AND-PLAY)
// =========================================================================

export function subscribeSavedGames(
  user: User,
  onData: (saves: SavedGameRecord[]) => void,
  onError?: (msg: string) => void
): Unsubscribe {
  const q = query(collection(db, 'savedGames'), where('ownerId', '==', user.uid));
  return onSnapshot(
    q,
    (snap) => {
      const rows: SavedGameRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId || ''),
          ownerEmail: String(data.ownerEmail || ''),
          title: String(data.title || 'Saved Game'),
          edition: data.edition === 'modern' ? 'modern' : 'classic',
          mode: data.mode === 'hotseat' ? 'hotseat' : 'solo',
          week: Number(data.week || 1),
          summary: String(data.summary || ''),
          stateJson: String(data.stateJson || '{}'),
          updatedAt: String(data.updatedAt || ''),
        };
      });
      rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      onData(rows);
    },
    (err) => {
      onError?.(err.message);
      handleFirestoreError(err, OperationType.LIST, 'savedGames');
    }
  );
}

export async function saveGameToCloud(
  user: User,
  gameState: GameState,
  title: string,
  summary: string
): Promise<string> {
  const saveId = gameState.id;
  const payload = {
    ownerId: user.uid,
    ownerEmail: (user.email || '').toLowerCase(),
    title: title.slice(0, 80),
    edition: gameState.edition,
    mode: gameState.mode === 'hotseat' ? 'hotseat' : 'solo',
    week: Math.round(gameState.week),
    summary: summary.slice(0, 180),
    stateJson: JSON.stringify(gameState),
    updatedAt: new Date().toISOString(),
  };
  try {
    await setDoc(doc(db, 'savedGames', saveId), payload);
    return saveId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `savedGames/${saveId}`);
  }
}

export async function deleteSavedGame(saveId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'savedGames', saveId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `savedGames/${saveId}`);
  }
}

// =========================================================================
// ONLINE MULTIPLAYER ROOMS (SCOPED REAL-TIME READS + SERVER-VERIFIED WRITES)
// =========================================================================

function mapRoomDoc(id: string, data: Record<string, unknown>): OnlineRoomRecord {
  return {
    id,
    roomCode: String(data.roomCode || ''),
    hostId: String(data.hostId || ''),
    hostEmail: String(data.hostEmail || ''),
    hostName: String(data.hostName || ''),
    edition: data.edition === 'modern' ? 'modern' : 'classic',
    status: data.status === 'playing' || data.status === 'finished' ? data.status : 'lobby',
    participantEmails: Array.isArray(data.participantEmails)
      ? data.participantEmails.map(String)
      : [],
    participantUids: Array.isArray(data.participantUids) ? data.participantUids.map(String) : [],
    turnOwnerEmail: String(data.turnOwnerEmail || ''),
    week: Number(data.week || 1),
    stateJson: String(data.stateJson || '{}'),
    createdAt: String(data.createdAt || ''),
    updatedAt: String(data.updatedAt || ''),
  };
}

export function subscribeOnlineRooms(
  user: User,
  onData: (rooms: OnlineRoomRecord[]) => void,
  onError?: (msg: string) => void
): Unsubscribe {
  const lobbyMap = new Map<string, OnlineRoomRecord>();
  const myRoomsMap = new Map<string, OnlineRoomRecord>();

  const emit = () => {
    const merged = new Map<string, OnlineRoomRecord>([...lobbyMap, ...myRoomsMap]);
    const list = Array.from(merged.values());
    list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    onData(list);
  };

  const qLobby = query(collection(db, 'rooms'), where('status', '==', 'lobby'));
  const qMine = query(collection(db, 'rooms'), where('participantUids', 'array-contains', user.uid));

  const unsubLobby = onSnapshot(
    qLobby,
    (snap) => {
      lobbyMap.clear();
      snap.docs.forEach((d) => lobbyMap.set(d.id, mapRoomDoc(d.id, d.data())));
      emit();
    },
    (err) => {
      onError?.(err.message);
      handleFirestoreError(err, OperationType.LIST, 'rooms');
    }
  );

  const unsubMine = onSnapshot(
    qMine,
    (snap) => {
      myRoomsMap.clear();
      snap.docs.forEach((d) => myRoomsMap.set(d.id, mapRoomDoc(d.id, d.data())));
      emit();
    },
    (err) => {
      onError?.(err.message);
      handleFirestoreError(err, OperationType.LIST, 'rooms');
    }
  );

  return () => {
    unsubLobby();
    unsubMine();
  };
}

export function subscribeRoom(
  roomId: string,
  onData: (room: OnlineRoomRecord | null) => void,
  onError?: (msg: string) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'rooms', roomId),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(mapRoomDoc(snap.id, snap.data()));
    },
    (err) => {
      onError?.(err.message);
      handleFirestoreError(err, OperationType.GET, `rooms/${roomId}`);
    }
  );
}

export async function createOnlineRoom(params: {
  hostName: string;
  edition: EditionId;
  goals: PlayerGoals;
  includeAI: boolean;
  fastLanePlus: boolean;
}): Promise<string> {
  const res = await authedApiRequest<{ roomId: string }>('/api/rooms', {
    method: 'POST',
    body: params,
  });
  return res.roomId;
}

export async function joinOnlineRoom(
  roomId: string,
  displayName: string,
  goals: PlayerGoals
): Promise<void> {
  await authedApiRequest(`/api/rooms/${encodeURIComponent(roomId)}/join`, {
    method: 'POST',
    body: { displayName, goals },
  });
}

export async function startOnlineRoom(roomId: string, gameState: GameState): Promise<void> {
  await authedApiRequest(`/api/rooms/${encodeURIComponent(roomId)}/start`, {
    method: 'POST',
    body: { gameState },
  });
}

export async function syncOnlineRoomGameState(roomId: string, gameState: GameState): Promise<void> {
  await authedApiRequest(`/api/rooms/${encodeURIComponent(roomId)}/sync`, {
    method: 'POST',
    body: { gameState },
  });
}

export async function deleteOnlineRoom(roomId: string): Promise<void> {
  await authedApiRequest(`/api/rooms/${encodeURIComponent(roomId)}`, {
    method: 'DELETE',
  });
}

// =========================================================================
// FAMILY HALL OF FAME LEADERBOARD (READ DIRECT, WRITE VIA SERVER)
// =========================================================================

export function subscribeLeaderboard(
  onData: (entries: HallOfFameRecord[]) => void,
  onError?: (msg: string) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'leaderboard'),
    (snap) => {
      const rows: HallOfFameRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId || ''),
          winnerName: String(data.winnerName || ''),
          winnerEmail: String(data.winnerEmail || ''),
          edition: data.edition === 'modern' ? 'modern' : 'classic',
          mode: data.mode === 'online' || data.mode === 'hotseat' ? data.mode : 'solo',
          weeks: Number(data.weeks || 1),
          goalTarget: Number(data.goalTarget || 50),
          finalNetWorth: Number(data.finalNetWorth || 0),
          createdAt: String(data.createdAt || ''),
        };
      });
      rows.sort((a, b) => a.weeks - b.weeks || b.finalNetWorth - a.finalNetWorth);
      onData(rows.slice(0, 25));
    },
    (err) => {
      onError?.(err.message);
      handleFirestoreError(err, OperationType.LIST, 'leaderboard');
    }
  );
}

export async function recordHallOfFameWin(entry: {
  matchId: string;
  winnerId: string;
  winnerName: string;
  isAI: boolean;
  edition: EditionId;
  mode: 'solo' | 'hotseat';
  weeks: number;
  goalTarget: number;
  finalNetWorth: number;
}): Promise<void> {
  await authedApiRequest('/api/leaderboard', {
    method: 'POST',
    body: entry,
  });
}
