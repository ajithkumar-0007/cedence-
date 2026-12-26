"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "./icons";

export function AuthForm({ mode }: { mode: "signin" | "signup" }) {
  const router = useRouter();
  const isSignup = mode === "signup";
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(isSignup ? "/api/auth/signup" : "/api/auth/signin", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(isSignup ? { name, username, email, password } : { identifier, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Something went wrong. Try again.");
        return;
      }
      const dest = isSignup ? "/onboarding" : data.user?.onboarded ? "/dashboard" : "/onboarding";
      router.push(dest);
      router.refresh();
    } catch {
      setError("Network problem — check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={submit} noValidate>
      {error ? (
        <div className="error-box" role="alert">
          {error}
        </div>
      ) : null}
      {isSignup ? (
        <>
          <div className="field">
            <label className="label" htmlFor="auth-name">Name</label>
            <input id="auth-name" className="input" name="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Alex Rivera" required maxLength={60} />
          </div>
          <div className="field">
            <label className="label" htmlFor="auth-username">Username</label>
            <input
              id="auth-username"
              className="input"
              name="username"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value.replace(/\s/g, ""))}
              placeholder="alexr"
              required
              minLength={3}
              maxLength={20}
              aria-describedby="auth-username-hint"
            />
            <span id="auth-username-hint" className="hint">3–20 letters, numbers or underscores. Friends find you by this.</span>
          </div>
          <div className="field">
            <label className="label" htmlFor="auth-email">Email</label>
            <input id="auth-email" className="input" type="email" name="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required maxLength={200} />
          </div>
        </>
      ) : (
        <div className="field">
          <label className="label" htmlFor="auth-identifier">Email or username</label>
          <input id="auth-identifier" className="input" name="username" autoComplete="username" value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="you@example.com" required />
        </div>
      )}
      <div className="field">
        <label className="label" htmlFor="auth-password">Password</label>
        <input
          id="auth-password"
          className="input"
          type="password"
          name="password"
          autoComplete={isSignup ? "new-password" : "current-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={isSignup ? "At least 8 characters" : "Your password"}
          required
          minLength={isSignup ? 8 : 1}
          aria-describedby={isSignup ? "auth-password-hint" : undefined}
        />
        {isSignup ? (
          <span id="auth-password-hint" className="hint">Use at least 8 characters. Passwords are stored as salted scrypt hashes.</span>
        ) : null}
      </div>
      <button className="btn btn-accent btn-lg btn-block" type="submit" disabled={busy}>
        {busy ? "Please wait…" : isSignup ? "Create my account" : "Sign in"}
        {!busy ? <Icon name="arrowRight" size={18} /> : null}
      </button>
      <p className="auth-foot">
        {isSignup ? (
          <>
            Already have an account?{" "}
            <Link href="/signin" className="link">
              Sign in
            </Link>
          </>
        ) : (
          <>
            New to Cadence?{" "}
            <Link href="/signup" className="link">
              Create an account
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
