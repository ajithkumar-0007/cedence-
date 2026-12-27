import { getDb } from "./db";
import { daysBetween, todayStr } from "./dates";
import { getLatestWeight } from "./queries";
import { getWeeklySummary } from "./coach";

export type FriendUser = {
  id: number;
  name: string;
  username: string;
  share_workouts: number;
  share_weight: number;
  share_leaderboard: number;
};

export type IncomingRequest = FriendUser & { requestId: number; createdAt: string };
export type OutgoingRequest = FriendUser & { requestId: number; createdAt: string };

export type FriendCard = FriendUser & {
  weekly: { workouts: number; minutes: number; kcal: number; activeDays: number } | null;
  weight: { latest: number; change: number | null } | null;
  streakShared: boolean;
};

export type FeedItem = {
  key: string;
  kind: "post" | "workout" | "joined";
  author: { id: number; name: string; username: string };
  text: string;
  meta?: string;
  date?: string;
  createdAt: string;
};

export type ChallengeRow = {
  id: number;
  slug: string;
  title: string;
  description: string;
  metric: "active_days" | "water_days" | "kcal_burned" | "strength_sessions";
  target: number;
  unit: string;
  start_date: string;
  end_date: string;
  created_at: string;
};

export type ChallengeView = ChallengeRow & {
  joined: boolean;
  participantCount: number;
  myProgress: number | null;
  myPercent: number;
  endsInDays: number;
  leaderboard: { userId: number; name: string; username: string; isMe: boolean; progress: number; percent: number }[];
};

type PairRow = { id: number; requester_id: number; addressee_id: number; status: "pending" | "accepted"; created_at: string };

export async function getRelation(meId: number, otherId: number): Promise<PairRow | null> {
  const db = await getDb();
  const row = await db.get<PairRow>(
    `SELECT * FROM friendships
     WHERE (requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)`,
    meId,
    otherId,
    otherId,
    meId
  );
  return row ?? null;
}

export async function getFriends(meId: number): Promise<FriendUser[]> {
  const db = await getDb();
  return (await db.all<FriendUser>(
    `SELECT u.id, u.name, u.username, u.share_workouts, u.share_weight, u.share_leaderboard
     FROM friendships f
     JOIN users u ON u.id = CASE WHEN f.requester_id = ? THEN f.addressee_id ELSE f.requester_id END
     WHERE f.status = 'accepted' AND (f.requester_id = ? OR f.addressee_id = ?)
     ORDER BY u.name COLLATE NOCASE`,
    meId,
    meId,
    meId
  )) as FriendUser[];
}

export async function getIncomingRequests(meId: number): Promise<IncomingRequest[]> {
  const db = await getDb();
  return (await db.all<IncomingRequest>(
    `SELECT f.id AS requestId, f.created_at AS createdAt, u.id, u.name, u.username,
            u.share_workouts, u.share_weight, u.share_leaderboard
     FROM friendships f JOIN users u ON u.id = f.requester_id
     WHERE f.addressee_id = ? AND f.status = 'pending' ORDER BY f.created_at DESC`,
    meId
  )) as IncomingRequest[];
}

export async function getOutgoingRequests(meId: number): Promise<OutgoingRequest[]> {
  const db = await getDb();
  return (await db.all<OutgoingRequest>(
    `SELECT f.id AS requestId, f.created_at AS createdAt, u.id, u.name, u.username,
            u.share_workouts, u.share_weight, u.share_leaderboard
     FROM friendships f JOIN users u ON u.id = f.addressee_id
     WHERE f.requester_id = ? AND f.status = 'pending' ORDER BY f.created_at DESC`,
    meId
  )) as OutgoingRequest[];
}

export type UserSearchResult = FriendUser & {
  status: "none" | "friends" | "outgoing" | "incoming";
};

export async function searchUsers(meId: number, query: string): Promise<UserSearchResult[]> {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const db = await getDb();
  const rows = (await db.all<FriendUser>(
    `SELECT id, name, username, share_workouts, share_weight, share_leaderboard
     FROM users
     WHERE id != ? AND discoverable = 1 AND (lower(username) LIKE ? ESCAPE '\\' OR lower(name) LIKE ? ESCAPE '\\')
     ORDER BY username COLLATE NOCASE LIMIT 10`,
    meId,
    like,
    like
  )) as FriendUser[];
  return Promise.all(
    rows.map(async (u) => {
      const rel = await getRelation(meId, u.id);
      let status: UserSearchResult["status"] = "none";
      if (rel) {
        if (rel.status === "accepted") status = "friends";
        else if (rel.requester_id === meId) status = "outgoing";
        else status = "incoming";
      }
      return { ...u, status };
    })
  );
}

export async function getFriendCards(meId: number): Promise<FriendCard[]> {
  const friends = await getFriends(meId);
  return Promise.all(
    friends.map(async (f) => {
      let weekly: FriendCard["weekly"] = null;
      if (f.share_workouts) weekly = await getWeeklySummary(f.id);
      let weight: FriendCard["weight"] = null;
      if (f.share_weight) {
        const latest = await getLatestWeight(f.id);
        if (latest != null) {
          const db = await getDb();
          const logs = (await db.all<{ weight_kg: number }>(
            "SELECT weight_kg FROM weight_logs WHERE user_id = ? ORDER BY date ASC, id ASC",
            f.id
          )) as { weight_kg: number }[];
          const change = logs.length >= 2 ? Math.round((logs[logs.length - 1].weight_kg - logs[0].weight_kg) * 10) / 10 : null;
          weight = { latest, change };
        }
      }
      return { ...f, weekly, weight, streakShared: Boolean(f.share_workouts) };
    })
  );
}

export async function getFeed(meId: number): Promise<FeedItem[]> {
  const db = await getDb();
  const friends = await getFriends(meId);
  const friendIds = friends.map((f) => f.id);
  const shareWorkoutFriends = friends.filter((f) => f.share_workouts).map((f) => f.id);
  const allowedPostAuthors = [meId, ...friendIds];

  const items: FeedItem[] = [];

  if (allowedPostAuthors.length) {
    const placeholders = allowedPostAuthors.map(() => "?").join(",");
    const posts = (await db.all<{
      id: number;
      content: string;
      created_at: string;
      author_id: number;
      name: string;
      username: string;
    }>(
      `SELECT p.id, p.content, p.created_at, u.id AS author_id, u.name, u.username
       FROM posts p JOIN users u ON u.id = p.user_id
       WHERE p.user_id IN (${placeholders})
       ORDER BY p.created_at DESC LIMIT 20`,
      ...allowedPostAuthors
    )) as { id: number; content: string; created_at: string; author_id: number; name: string; username: string }[];
    for (const p of posts) {
      items.push({
        key: `post-${p.id}`,
        kind: "post",
        author: { id: p.author_id, name: p.author_id === meId ? "You" : p.name, username: p.username },
        text: p.content,
        createdAt: p.created_at,
      });
    }
  }

  if (shareWorkoutFriends.length) {
    const placeholders = shareWorkoutFriends.map(() => "?").join(",");
    const workouts = (await db.all<{
      id: number;
      workout_name: string;
      duration_min: number;
      kcal_burned: number;
      category: string;
      date: string;
      created_at: string;
      author_id: number;
      author_name: string;
      author_username: string;
    }>(
      `SELECT w.id, w.name AS workout_name, w.duration_min, w.kcal_burned, w.category, w.date, w.created_at,
              u.id AS author_id, u.name AS author_name, u.username AS author_username
       FROM workouts w JOIN users u ON u.id = w.user_id
       WHERE w.user_id IN (${placeholders})
       ORDER BY w.created_at DESC LIMIT 12`,
      ...shareWorkoutFriends
    )) as {
      id: number;
      workout_name: string;
      duration_min: number;
      kcal_burned: number;
      category: string;
      date: string;
      created_at: string;
      author_id: number;
      author_name: string;
      author_username: string;
    }[];
    for (const w of workouts) {
      items.push({
        key: `workout-${w.id}`,
        kind: "workout",
        author: { id: w.author_id, name: w.author_name, username: w.author_username },
        text: `${w.duration_min} min of ${w.workout_name}`,
        meta: `~${w.kcal_burned} kcal burned · ${w.category}`,
        date: w.date,
        createdAt: w.created_at,
      });
    }
  }

  items.sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
  return items.slice(0, 20);
}

export async function challengeProgress(userId: number, challenge: ChallengeRow, waterTargetMl: number): Promise<number> {
  const db = await getDb();
  const { start_date, end_date, metric } = challenge;
  switch (metric) {
    case "active_days": {
      const row = await db.get<{ n: number }>(
        "SELECT COUNT(DISTINCT date) AS n FROM workouts WHERE user_id = ? AND date BETWEEN ? AND ?",
        userId,
        start_date,
        end_date
      );
      return row?.n ?? 0;
    }
    case "strength_sessions": {
      const row = await db.get<{ n: number }>(
        "SELECT COUNT(*) AS n FROM workouts WHERE user_id = ? AND category = 'strength' AND date BETWEEN ? AND ?",
        userId,
        start_date,
        end_date
      );
      return row?.n ?? 0;
    }
    case "kcal_burned": {
      const row = await db.get<{ n: number }>(
        "SELECT COALESCE(SUM(kcal_burned),0) AS n FROM workouts WHERE user_id = ? AND date BETWEEN ? AND ?",
        userId,
        start_date,
        end_date
      );
      return Math.round(row?.n ?? 0);
    }
    case "water_days": {
      const row = await db.get<{ n: number }>(
        `SELECT COUNT(*) AS n FROM (
           SELECT date FROM water_logs WHERE user_id = ? AND date BETWEEN ? AND ?
           GROUP BY date HAVING SUM(amount_ml) >= ?
         )`,
        userId,
        start_date,
        end_date,
        waterTargetMl
      );
      return row?.n ?? 0;
    }
    default:
      return 0;
  }
}

export async function getChallenges(meId: number, waterTargetMl: number): Promise<ChallengeView[]> {
  const db = await getDb();
  const today = todayStr();
  const rows = (await db.all<ChallengeRow>(
    "SELECT * FROM challenges WHERE end_date >= ? ORDER BY end_date ASC, id ASC",
    today
  )) as ChallengeRow[];
  const me = await db.get<{ id: number; name: string; username: string }>("SELECT id, name, username FROM users WHERE id = ?", meId);
  if (!me) return [];
  return Promise.all(
    rows.map(async (c) => {
      const participants = (await db.all<{
        id: number;
        name: string;
        username: string;
        share_leaderboard: number;
      }>(
        `SELECT u.id, u.name, u.username, u.share_leaderboard
         FROM challenge_participants cp JOIN users u ON u.id = cp.user_id
         WHERE cp.challenge_id = ?`,
        c.id
      )) as { id: number; name: string; username: string; share_leaderboard: number }[];
      const joined = participants.some((p) => p.id === meId);
      const leaderboard = (
        await Promise.all(
          participants
            .filter((p) => p.share_leaderboard === 1 || p.id === meId)
            .map(async (p) => {
              const progress = await challengeProgress(p.id, c, waterTargetMl);
              return {
                userId: p.id,
                name: p.id === meId ? `${p.name} (you)` : p.name,
                username: p.username,
                isMe: p.id === meId,
                progress,
                percent: Math.min(100, Math.round((progress / c.target) * 100)),
              };
            })
        )
      ).sort((a, b) => b.progress - a.progress || a.name.localeCompare(b.name));
      const myProgress = joined ? await challengeProgress(meId, c, waterTargetMl) : null;
      return {
        ...c,
        joined,
        participantCount: participants.length,
        myProgress,
        myPercent: myProgress != null ? Math.min(100, Math.round((myProgress / c.target) * 100)) : 0,
        endsInDays: Math.max(0, daysBetween(today, c.end_date)),
        leaderboard,
      };
    })
  );
}

export async function joinChallenge(meId: number, challengeId: number): Promise<string | null> {
  const db = await getDb();
  const c = await db.get<ChallengeRow>("SELECT * FROM challenges WHERE id = ?", challengeId);
  if (!c) return "That challenge does not exist.";
  if (c.end_date < todayStr()) return "That challenge has already ended.";
  await db.run("INSERT OR IGNORE INTO challenge_participants (challenge_id, user_id, joined_at) VALUES (?, ?, ?)", challengeId, meId, new Date().toISOString());
  return null;
}

export async function leaveChallenge(meId: number, challengeId: number): Promise<void> {
  const db = await getDb();
  await db.run("DELETE FROM challenge_participants WHERE challenge_id = ? AND user_id = ?", challengeId, meId);
}

export async function socialTotals(meId: number): Promise<{ friends: number; incoming: number; challenges: number }> {
  const db = await getDb();
  const friends = await db.get<{ n: number }>("SELECT COUNT(*) AS n FROM friendships WHERE status='accepted' AND (requester_id=? OR addressee_id=?)", meId, meId);
  const incoming = await db.get<{ n: number }>("SELECT COUNT(*) AS n FROM friendships WHERE status='pending' AND addressee_id=?", meId);
  const challenges = await db.get<{ n: number }>(
    "SELECT COUNT(*) AS n FROM challenge_participants cp JOIN challenges c ON c.id=cp.challenge_id WHERE cp.user_id=? AND c.end_date>=?",
    meId,
    todayStr()
  );
  return { friends: friends?.n ?? 0, incoming: incoming?.n ?? 0, challenges: challenges?.n ?? 0 };
}
