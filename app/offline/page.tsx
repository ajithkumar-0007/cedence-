import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/icons";

export const metadata: Metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <main
      style={{
        minHeight: "100dvh",
        display: "grid",
        placeItems: "center",
        padding: 24,
        background: "var(--paper)",
      }}
    >
      <div className="card" style={{ maxWidth: 420, width: "100%", textAlign: "center" }}>
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 18 }}>
          <Brand href="/dashboard" />
        </div>
        <div className="card-label">Offline</div>
        <h1 className="card-title">You&apos;re not connected</h1>
        <p className="small muted" style={{ marginTop: 8, marginBottom: 18 }}>
          Cadence needs a connection to load fresh data. Check your Wi-Fi or mobile data and try again.
        </p>
        <div className="chip-row" style={{ justifyContent: "center" }}>
          <Link href="/dashboard" className="btn btn-primary">
            Try again
          </Link>
          <Link href="/" className="btn btn-ghost">
            Go to home
          </Link>
        </div>
      </div>
    </main>
  );
}
