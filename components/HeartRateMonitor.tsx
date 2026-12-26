"use client";

import { useEffect, useRef, useState } from "react";
import { heartRateZone } from "@/lib/health";
import { Icon } from "./icons";

type BluetoothLike = {
  requestDevice: (opts: { filters: { services: (string | number)[] }[]; optionalServices?: (string | number)[] }) => Promise<{
    name?: string;
    gatt?: {
      connect: () => Promise<{
        getPrimaryService: (service: string | number) => Promise<{
          getCharacteristic: (char: string | number) => Promise<{
            startNotifications: () => Promise<unknown>;
            addEventListener: (type: "characteristicvaluechanged", listener: (ev: Event) => void) => void;
            removeEventListener: (type: "characteristicvaluechanged", listener: (ev: Event) => void) => void;
          }>;
        }>;
      }>;
      disconnect?: () => void;
    };
  }>;
};

function getBluetooth(): BluetoothLike | null {
  if (typeof navigator === "undefined") return null;
  const nav = navigator as Navigator & { bluetooth?: BluetoothLike };
  return nav.bluetooth ?? null;
}

function parseHeartRate(value: DataView): number | null {
  const flags = value.getUint8(0);
  const is16 = (flags & 0x01) !== 0;
  const bpm = is16 ? value.getUint16(1, true) : value.getUint8(1);
  return Number.isFinite(bpm) && bpm >= 30 && bpm <= 240 ? bpm : null;
}

export function HeartRateMonitor({
  age,
  onAverage,
  compact = false,
}: {
  age: number | null;
  onAverage?: (avgHr: number) => void;
  compact?: boolean;
}) {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [connected, setConnected] = useState(false);
  const [deviceName, setDeviceName] = useState<string | null>(null);
  const [bpm, setBpm] = useState<number | null>(null);
  const [samples, setSamples] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const deviceRef = useRef<Awaited<ReturnType<BluetoothLike["requestDevice"]>> | null>(null);
  const listenerRef = useRef<((ev: Event) => void) | null>(null);
  const charRef = useRef<{ removeEventListener: (type: "characteristicvaluechanged", listener: (ev: Event) => void) => void } | null>(null);

  useEffect(() => {
    setSupported(getBluetooth() !== null);
    return () => {
      if (charRef.current && listenerRef.current) {
        try {
          charRef.current.removeEventListener("characteristicvaluechanged", listenerRef.current);
        } catch {
          // The characteristic may already be gone after disconnect.
        }
      }
      try {
        deviceRef.current?.gatt?.disconnect?.();
      } catch {
        // Ignore disconnect errors on unmount.
      }
    };
  }, []);

  async function connect() {
    const bluetooth = getBluetooth();
    if (!bluetooth) {
      setError("This browser does not support Web Bluetooth. Try Chrome or Edge on desktop or Android.");
      return;
    }
    setError(null);
    setConnecting(true);
    try {
      const device = await bluetooth.requestDevice({
        filters: [{ services: ["heart_rate"] }],
        optionalServices: ["battery_service"],
      });
      if (!device.gatt) {
        setError("That device did not expose a GATT server.");
        return;
      }
      const server = await device.gatt.connect();
      const service = await server.getPrimaryService("heart_rate");
      const characteristic = await service.getCharacteristic("heart_rate_measurement");
      await characteristic.startNotifications();
      const listener = (ev: Event) => {
        const target = ev.target as unknown as { value?: DataView };
        if (!target.value) return;
        const next = parseHeartRate(target.value);
        if (next == null) return;
        setBpm(next);
        setSamples((prev) => [...prev.slice(-299), next]);
      };
      characteristic.addEventListener("characteristicvaluechanged", listener);
      charRef.current = characteristic;
      listenerRef.current = listener;
      deviceRef.current = device;
      setDeviceName(device.name || "Heart-rate monitor");
      setConnected(true);
      setSamples([]);
      setBpm(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (!/cancel|chooser/i.test(msg)) {
        setError(msg || "Could not connect to the heart-rate monitor.");
      }
    } finally {
      setConnecting(false);
    }
  }

  function disconnect() {
    if (charRef.current && listenerRef.current) {
      try {
        charRef.current.removeEventListener("characteristicvaluechanged", listenerRef.current);
      } catch {
        // Already disconnected.
      }
    }
    try {
      deviceRef.current?.gatt?.disconnect?.();
    } catch {
      // Ignore.
    }
    deviceRef.current = null;
    charRef.current = null;
    listenerRef.current = null;
    setConnected(false);
    setBpm(null);
    setDeviceName(null);
  }

  const avg = samples.length > 0 ? Math.round(samples.reduce((a, b) => a + b, 0) / samples.length) : null;
  const zone = bpm != null && age != null ? heartRateZone(bpm, age) : null;
  const min = samples.length > 0 ? Math.min(...samples) : null;
  const max = samples.length > 0 ? Math.max(...samples) : null;

  return (
    <section className={compact ? "card" : "hr-panel"} aria-label="Bluetooth heart-rate monitor">
      <div className="row-between">
        <div>
          <div className="card-label" style={compact ? undefined : { color: "var(--text-on-dark-muted)" }}>
            Heart rate
          </div>
          <div className="card-title" style={compact ? undefined : { color: "var(--text-on-dark)" }}>
            {connected ? deviceName : "Bluetooth monitor"}
          </div>
        </div>
        {connected ? (
          <button type="button" className={compact ? "btn btn-soft btn-sm" : "btn btn-accent btn-sm"} onClick={disconnect}>
            Disconnect
          </button>
        ) : (
          <button
            type="button"
            className={compact ? "btn btn-primary btn-sm" : "btn btn-accent btn-sm"}
            onClick={connect}
            disabled={connecting || supported === false}
          >
            <Icon name="bluetooth" size={15} />
            {connecting ? "Connecting…" : "Connect strap"}
          </button>
        )}
      </div>

      {connected ? (
        <>
          <div className="hr-bpm">
            {bpm != null ? bpm : "—"}
            <small>bpm live</small>
          </div>
          <div className="hr-stats">
            <div className="hr-stat">
              <b>{avg ?? "—"}</b>
              <span>Session avg</span>
            </div>
            <div className="hr-stat">
              <b>{min != null && max != null ? `${min}–${max}` : "—"}</b>
              <span>Range</span>
            </div>
            <div className="hr-stat">
              <b>{zone ? (zone.number === 0 ? "Rest" : `Z${zone.number}`) : "—"}</b>
              <span>{zone ? zone.name : "Zone"}</span>
            </div>
          </div>
          {onAverage ? (
            <button
              type="button"
              className={compact ? "btn btn-primary btn-block" : "btn btn-accent btn-block"}
              disabled={avg == null}
              onClick={() => avg != null && onAverage(avg)}
            >
              <Icon name="check" size={16} />
              Use {avg ?? "average"} bpm as workout average
            </button>
          ) : null}
          <p className="tiny" style={{ color: compact ? "var(--muted)" : "var(--text-on-dark-muted)" }}>
            Readings use the standard Bluetooth Heart Rate service. Nothing leaves this browser unless you save a workout.
          </p>
        </>
      ) : (
        <p className="small" style={{ color: compact ? "var(--muted)" : "var(--text-on-dark-muted)" }}>
          {supported === false
            ? "Web Bluetooth is not available in this browser. Use Chrome or Edge on desktop or Android, or import a tracker export instead."
            : "Pair a Bluetooth chest strap or armband to see live heart rate and use your session average to estimate calories."}
        </p>
      )}

      {error ? (
        <div className={compact ? "error-box" : "warn-box"} role="alert" style={compact ? undefined : { background: "rgba(255,255,255,0.12)", color: "#fff", borderColor: "rgba(255,255,255,0.2)" }}>
          {error}
        </div>
      ) : null}
    </section>
  );
}
