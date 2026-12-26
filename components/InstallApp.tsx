"use client";

import { useEffect, useState } from "react";
import { canInstall, initInstallPrompt, isStandalone, promptInstall, subscribeInstall } from "@/lib/pwa-install";
import { Icon } from "./icons";

export function InstallApp() {
  const [promptReady, setPromptReady] = useState(false);
  const [standalone, setStandalone] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    initInstallPrompt();
    const sync = () => setPromptReady(canInstall());
    sync();
    setStandalone(isStandalone());
    setIsIOS(/iphone|ipad|ipod/i.test(window.navigator.userAgent));
    const unsubscribe = subscribeInstall(sync);
    const media = window.matchMedia("(display-mode: standalone)");
    const onMedia = () => setStandalone(isStandalone());
    media.addEventListener?.("change", onMedia);
    return () => {
      unsubscribe();
      media.removeEventListener?.("change", onMedia);
    };
  }, []);

  async function install() {
    setMessage(null);
    setBusy(true);
    try {
      const outcome = await promptInstall();
      if (outcome === "accepted") {
        setMessage("Installing Cadence… Look for the new icon on your home screen.");
      } else if (outcome === "dismissed") {
        setMessage("No problem — you can install it any time from here.");
      } else {
        setMessage("Your browser did not offer the install prompt. Use its menu and choose Install app or Add to Home Screen.");
      }
    } finally {
      setBusy(false);
      setPromptReady(canInstall());
    }
  }

  return (
    <section className="card">
      <div className="card-label">Get the app</div>
      <h2 className="card-title">Install Cadence on your phone</h2>
      {standalone ? (
        <p className="small muted mt-1">
          You are using the installed app. It opens full screen from your home screen, just like any other app.
        </p>
      ) : (
        <>
          <p className="small muted mt-1">
            Add Cadence to your home screen for a full-screen, app-style experience — same account and data as the website.
          </p>
          {promptReady ? (
            <button type="button" className="btn btn-primary btn-block mt-2" onClick={install} disabled={busy}>
              <Icon name="download" size={16} />
              {busy ? "Opening installer…" : "Install app"}
            </button>
          ) : isIOS ? (
            <div className="info-box mt-2">
              On iPhone or iPad: open this page in Safari, tap the Share button, then choose <strong>Add to Home Screen</strong>.
            </div>
          ) : (
            <p className="hint" style={{ marginTop: 10 }}>
              In Chrome or Edge, open the browser menu and choose Install app (or Add to Home Screen).
            </p>
          )}
          {message && (
            <p className="success-box mt-2" role="status">
              {message}
            </p>
          )}
        </>
      )}
    </section>
  );
}
