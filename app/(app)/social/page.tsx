import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ChallengeActionButton,
  FriendRequestActions,
  RemoveFriendButton,
  SharePostForm,
  UserSearch,
} from "@/components/SocialWidgets";
import { Icon } from "@/components/icons";
import { getCurrentUser } from "@/lib/auth";
import { dateLabel, todayStr } from "@/lib/dates";
import { getUserGoals } from "@/lib/queries";
import { getChallenges, getFeed, getFriendCards, getIncomingRequests, getOutgoingRequests, socialTotals } from "@/lib/social";

export const metadata: Metadata = { title: "Social" };

const METRIC_LABEL: Record<string, string> = {
  active_days: "active days",
  water_days: "hydration days",
  kcal_burned: "kcal burned",
  strength_sessions: "strength sessions",
};

function fmtWhen(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p.slice(0, 1).toUpperCase())
    .join("");
}

export default async function SocialPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/signin");

  const today = todayStr();
  const goals = await getUserGoals(user);
  const [friends, incoming, outgoing, feed, challenges, totals] = await Promise.all([
    getFriendCards(user.id),
    getIncomingRequests(user.id),
    getOutgoingRequests(user.id),
    getFeed(user.id),
    getChallenges(user.id, goals.waterTargetMl),
    socialTotals(user.id),
  ]);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Community</div>
          <h1 className="page-title">Social</h1>
          <p className="page-sub">
            {totals.friends} {totals.friends === 1 ? "friend" : "friends"} · {totals.challenges} active {totals.challenges === 1 ? "challenge" : "challenges"} · what you share is controlled in{" "}
            <Link href="/settings" className="btn-link">
              privacy settings
            </Link>
            .
          </p>
        </div>
      </div>

      <div className="social-grid">
        <div className="stack">
          <section className="card">
            <div className="card-label">Feed</div>
            <h2 className="card-title">Share an update</h2>
            <div className="mt-2">
              <SharePostForm />
            </div>
          </section>

          <section>
            <div className="row-between" style={{ marginBottom: 10 }}>
              <h2 className="card-title">Friends&apos; activity</h2>
              <span className="badge">{feed.length} recent</span>
            </div>
            {feed.length === 0 ? (
              <div className="card">
                <div className="empty">
                  <b>Your feed is quiet</b>
                  Add a friend to see their shared workouts, posts and challenge joins here.
                </div>
              </div>
            ) : (
              <div className="card">
                {feed.map((item) => (
                  <article key={item.key} className="feed-item">
                    <span className="avatar" aria-hidden="true">
                      {initials(item.author.name)}
                    </span>
                    <div className="feed-body">
                      <div className="feed-meta">
                        <b>
                          {item.author.id === user.id ? "You" : item.author.name}
                        </b>{" "}
                        <span>@{item.author.username}</span>
                        <span> · {item.createdAt ? fmtWhen(item.createdAt) : item.date ?? ""}</span>
                        {item.meta ? <span> · {item.meta}</span> : null}
                      </div>
                      <p className="feed-text">{item.text}</p>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section>
            <div className="row-between" style={{ marginBottom: 10 }}>
              <h2 className="card-title">Challenges</h2>
              <span className="badge badge-lime">{challenges.length} running</span>
            </div>
            <div className="stack">
              {challenges.map((c) => (
                <article key={c.id} className="card challenge-card">
                  <div className="row-between wrap" style={{ alignItems: "flex-start" }}>
                    <div>
                      <h3 className="challenge-title">{c.title}</h3>
                      <p className="small muted" style={{ marginTop: 4 }}>
                        {c.description}
                      </p>
                    </div>
                    <ChallengeActionButton challengeId={c.id} joined={c.joined} title={c.title} />
                  </div>
                  <div className="row wrap tiny muted" style={{ gap: 10, marginTop: 4 }}>
                    <span>
                      <Icon name="users" size={13} /> {c.participantCount} participating
                    </span>
                    <span>
                      Goal: {c.target.toLocaleString()} {c.unit}
                    </span>
                    <span>
                      Ends {c.endsInDays <= 0 ? "today" : `in ${c.endsInDays} ${c.endsInDays === 1 ? "day" : "days"}`} · {dateLabel(c.end_date, c.start_date.slice(0, 4) !== today.slice(0, 4))}
                    </span>
                  </div>
                  {c.joined && c.myProgress != null ? (
                    <div style={{ marginTop: 8 }}>
                      <div className="row-between tiny">
                        <span className="strong">Your progress</span>
                        <span className="muted">
                          {Math.round(c.myProgress).toLocaleString()} / {c.target.toLocaleString()} {METRIC_LABEL[c.metric] ?? c.unit} ({c.myPercent}%)
                        </span>
                      </div>
                      <div className="meter" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={c.myPercent} aria-label={`${c.title} progress`} style={{ marginTop: 5 }}>
                        <span style={{ width: `${c.myPercent}%` }} />
                      </div>
                    </div>
                  ) : null}
                  {c.leaderboard.length > 0 ? (
                    <div className="leaderboard" style={{ marginTop: 10 }}>
                      {c.leaderboard.slice(0, 5).map((row, i) => (
                        <div key={row.userId} className="user-row">
                          <span className="rank">{i + 1}</span>
                          <span className="grow">
                            {row.isMe ? "You" : row.name} <span className="muted tiny">@{row.username}</span>
                          </span>
                          <span className="small strong">
                            {Math.round(row.progress).toLocaleString()} {c.unit}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </article>
              ))}
            </div>
          </section>
        </div>

        <aside className="stack">
          <section className="card">
            <div className="card-label">Friends</div>
            <h2 className="card-title">Add a friend</h2>
            <div className="mt-2">
              <UserSearch />
            </div>
            <p className="hint" style={{ marginTop: 8 }}>
              Only people who turned on discovery in privacy settings can be found.
            </p>
          </section>

          {incoming.length > 0 ? (
            <section className="card">
              <div className="card-label">Requests</div>
              <h2 className="card-title">Waiting for you</h2>
              <div className="stack-sm mt-2">
                {incoming.map((r) => (
                  <div key={r.requestId} className="friend-card">
                    <div className="row">
                      <span className="avatar" aria-hidden="true">
                        {initials(r.name)}
                      </span>
                      <div className="grow" style={{ minWidth: 0 }}>
                        <div className="strong">{r.name}</div>
                        <div className="tiny muted">@{r.username}</div>
                      </div>
                    </div>
                    <FriendRequestActions requestId={r.requestId} name={r.name} mode="incoming" />
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {outgoing.length > 0 ? (
            <section className="card">
              <div className="card-label">Sent</div>
              <h2 className="card-title">Pending requests</h2>
              <div className="stack-sm mt-2">
                {outgoing.map((r) => (
                  <div key={r.requestId} className="row-between">
                    <span>
                      <b>{r.name}</b> <span className="tiny muted">@{r.username}</span>
                    </span>
                    <FriendRequestActions requestId={r.requestId} name={r.name} mode="outgoing" />
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <section>
            <div className="row-between" style={{ marginBottom: 10 }}>
              <h2 className="card-title">Your friends</h2>
            </div>
            {friends.length === 0 ? (
              <div className="card">
                <div className="empty">
                  <b>No friends yet</b>
                  Search above to send a request.
                </div>
              </div>
            ) : (
              <div className="friend-grid">
                {friends.map((f) => (
                  <div key={f.id} className="friend-card">
                    <div className="row-between">
                      <div className="row" style={{ minWidth: 0 }}>
                        <span className="avatar" aria-hidden="true">
                          {initials(f.name)}
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <div className="strong">{f.name}</div>
                          <div className="tiny muted">@{f.username}</div>
                        </div>
                      </div>
                      {f.streakShared ? <span className="badge badge-lime">Active</span> : null}
                    </div>
                    {f.weekly ? (
                      <div className="friend-stats">
                        <div className="friend-stat">
                          <b>{f.weekly.workouts}</b>
                          <span>Workouts</span>
                        </div>
                        <div className="friend-stat">
                          <b>{f.weekly.minutes}</b>
                          <span>Minutes</span>
                        </div>
                        <div className="friend-stat">
                          <b>{f.weekly.activeDays}</b>
                          <span>Active days</span>
                        </div>
                      </div>
                    ) : (
                      <div className="tiny muted">Workout sharing is off.</div>
                    )}
                    {f.weight ? (
                      <div className="small">
                        Weight {f.weight.latest.toFixed(1)} kg
                        {f.weight.change != null ? ` (${f.weight.change > 0 ? "+" : ""}${f.weight.change.toFixed(1)} kg recently)` : ""}
                      </div>
                    ) : null}
                    <div className="row-between">
                      <span />
                      <RemoveFriendButton userId={f.id} name={f.name} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
