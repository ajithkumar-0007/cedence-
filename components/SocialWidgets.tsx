"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "./icons";

type SearchUser = {
  id: number;
  name: string;
  username: string;
  status: "none" | "friends" | "outgoing" | "incoming";
};

async function postJson(url: string, body: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { ok: false as const, error: typeof data.error === "string" ? data.error : "That did not work. Try again." };
  }
  return { ok: true as const, message: typeof data.message === "string" ? data.message : "Done." };
}

export function UserSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<SearchUser[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const seq = useRef(0);

  async function runSearch(q: string) {
    const trimmed = q.trim();
    if (trimmed.length < 2) {
      setUsers([]);
      setSearching(false);
      return;
    }
    const mySeq = ++seq.current;
    setSearching(true);
    setError(null);
    try {
      const res = await fetch(`/api/social/search?q=${encodeURIComponent(trimmed)}`);
      const data = await res.json().catch(() => ({}));
      if (mySeq !== seq.current) return;
      if (!res.ok) {
        setError(data.error ?? "Search failed.");
        setUsers([]);
        return;
      }
      setUsers(Array.isArray(data.users) ? data.users : []);
    } catch {
      if (mySeq === seq.current) {
        setError("Network problem — try again.");
        setUsers([]);
      }
    } finally {
      if (mySeq === seq.current) setSearching(false);
    }
  }

  useEffect(() => {
    const t = setTimeout(() => {
      runSearch(query);
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  async function addFriend(u: SearchUser) {
    setBusyId(u.id);
    setError(null);
    setMessage(null);
    const result = await postJson("/api/social/friends", { action: "request", userId: u.id });
    setBusyId(null);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setMessage(result.message);
    await runSearch(query);
    router.refresh();
  }

  return (
    <div className="stack-sm">
      <div className="field">
        <label className="label" htmlFor="friend-search">
          Find people by name or username
        </label>
        <div className="search-input-wrap">
          <Icon name="search" size={17} />
          <input
            id="friend-search"
            className="input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="At least 2 characters"
            autoComplete="off"
          />
        </div>
      </div>
      {searching ? <div className="tiny muted">Searching…</div> : null}
      {message ? (
        <div className="success-box" role="status">
          {message}
        </div>
      ) : null}
      {error ? (
        <div className="error-box" role="alert">
          {error}
        </div>
      ) : null}
      {query.trim().length >= 2 && !searching && users.length === 0 && !error ? (
        <div className="tiny muted">No one found with a public profile by that name.</div>
      ) : null}
      {users.length > 0 ? (
        <div className="food-search-results">
          {users.map((u) => (
            <div key={u.id} className="search-result" style={{ cursor: "default" }}>
              <span className="avatar" aria-hidden="true">
                {u.name.slice(0, 1).toUpperCase()}
              </span>
              <span className="grow" style={{ minWidth: 0 }}>
                <span className="search-result-name">{u.name}</span>
                <span className="search-result-meta" style={{ display: "block" }}>
                  @{u.username}
                </span>
              </span>
              {u.status === "friends" ? (
                <span className="badge badge-lime">Friends</span>
              ) : u.status === "outgoing" ? (
                <span className="badge">Requested</span>
              ) : (
                <button type="button" className="btn btn-soft btn-sm" disabled={busyId === u.id} onClick={() => addFriend(u)}>
                  {u.status === "incoming" ? "Accept" : "Add friend"}
                </button>
              )}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function FriendRequestActions({
  requestId,
  name,
  mode,
}: {
  requestId: number;
  name: string;
  mode: "incoming" | "outgoing";
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function act(action: "accept" | "decline" | "cancel") {
    setBusy(true);
    setError(null);
    const result = await postJson("/api/social/friends", { action, requestId });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.refresh();
  }

  return (
    <span className="row" style={{ gap: 6 }}>
      {mode === "incoming" ? (
        <>
          <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => act("accept")} aria-label={`Accept friend request from ${name}`}>
            Accept
          </button>
          <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => act("decline")} aria-label={`Decline friend request from ${name}`}>
            Decline
          </button>
        </>
      ) : (
        <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => act("cancel")} aria-label={`Cancel friend request to ${name}`}>
          Cancel
        </button>
      )}
      {error ? (
        <span className="tiny" role="alert" style={{ color: "var(--red)" }}>
          {error}
        </span>
      ) : null}
    </span>
  );
}

export function RemoveFriendButton({ userId, name }: { userId: number; name: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    if (!window.confirm(`Remove ${name} from your friends?`)) return;
    setBusy(true);
    setError(null);
    const result = await postJson("/api/social/friends", { action: "remove", userId });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.refresh();
  }

  return (
    <span>
      <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={remove} aria-label={`Remove ${name}`}>
        <Icon name="trash" size={14} />
        Remove
      </button>
      {error ? (
        <span className="tiny" role="alert" style={{ color: "var(--red)", display: "block" }}>
          {error}
        </span>
      ) : null}
    </span>
  );
}

export function SharePostForm() {
  const router = useRouter();
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!content.trim()) {
      setError("Write something to share.");
      return;
    }
    setBusy(true);
    const result = await postJson("/api/social/posts", { content: content.trim() });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setContent("");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="stack-sm">
      <label className="label" htmlFor="post-content">
        Share an update with friends
      </label>
      <textarea
        id="post-content"
        className="textarea"
        maxLength={280}
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="Hit a new PR? Completed a week of workouts? Share it…"
        disabled={busy}
      />
      <div className="row-between">
        <span className="tiny muted">{content.length}/280</span>
        <button type="submit" className="btn btn-primary btn-sm" disabled={busy || !content.trim()}>
          <Icon name="share" size={15} />
          {busy ? "Posting…" : "Post"}
        </button>
      </div>
      {error ? (
        <div className="error-box" role="alert">
          {error}
        </div>
      ) : null}
    </form>
  );
}

export function ChallengeActionButton({
  challengeId,
  joined,
  title,
}: {
  challengeId: number;
  joined: boolean;
  title: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function act() {
    setBusy(true);
    setError(null);
    const result = await postJson("/api/social/challenges", { challengeId, action: joined ? "leave" : "join" });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.refresh();
  }

  return (
    <span>
      <button
        type="button"
        className={joined ? "btn btn-ghost btn-sm" : "btn btn-accent btn-sm"}
        disabled={busy}
        onClick={act}
        aria-label={`${joined ? "Leave" : "Join"} challenge ${title}`}
      >
        {busy ? "Saving…" : joined ? "Leave" : "Join challenge"}
      </button>
      {error ? (
        <span className="tiny" role="alert" style={{ color: "var(--red)", display: "block" }}>
          {error}
        </span>
      ) : null}
    </span>
  );
}
