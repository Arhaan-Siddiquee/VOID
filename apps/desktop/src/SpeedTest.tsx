import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import {
  Activity,
  Gauge,
  HeartPulse,
  RefreshCw,
  Play,
  Square,
} from "lucide-react";
import { bytes, type Drive } from "./drive";

const tests = [
  ["core", "Core Benchmark", Gauge],
  ["latency", "Latency Test", Activity],
  ["health", "Drive Health", HeartPulse],
] as const;
type Mode = (typeof tests)[number][0];
type Result = Record<string, number | string | null>;
type Progress = { phase: string; percent: number };
const metrics = {
  core: [
    ["read", "Sequential read", "MB/s"],
    ["write", "Sequential write", "MB/s"],
  ],
  latency: [
    ["average", "Average", "ms"],
    ["p95", "95th percentile", "ms"],
    ["maximum", "Slowest read", "ms"],
  ],
  health: [
    ["status", "Windows health", ""],
    ["temperature", "Temperature", "°C"],
    ["wear", "Wear used", "%"],
    ["hours", "Power on", "h"],
    ["readErrors", "Uncorrected reads", ""],
    ["writeErrors", "Uncorrected writes", ""],
  ],
};

export function SpeedTest({
  devices,
  refresh,
  scanning,
  running,
  setRunning,
}: {
  devices: Drive[];
  refresh: () => void;
  scanning: boolean;
  running: boolean;
  setRunning: (value: boolean) => void;
}) {
  const [mode, setMode] = useState<Mode>("core");
  const [selected, select] = useState("");
  const [size, setSize] = useState(256);
  const [results, setResults] = useState<Partial<Record<Mode, Result>>>({});
  const [message, report] = useState("");
  const [progress, update] = useState<Progress>();
  const drives = devices.filter((d) => d.total && /^[a-z]:\\$/i.test(d.root));
  const drive = drives.find((d) => d.root === selected) ?? drives[0];
  const amount = mode === "core" ? size : 64;
  const low =
    drive && mode !== "health" && drive.free < (amount + 256) * 1048576;
  const result = results[mode];

  useEffect(() => {
    const off = listen<Progress>("test-progress", (e) => update(e.payload));
    return () => {
      off.then((f) => f());
    };
  }, []);
  useEffect(() => {
    setResults({});
    report("");
  }, [devices, selected]);

  async function start() {
    if (!drive || running || scanning || low) return;
    setRunning(true);
    report("");
    update(undefined);
    setResults((prev) => ({ ...prev, [mode]: undefined }));
    try {
      const value = await invoke<Result>("drive_test", {
        root: drive.root,
        mode,
        size: amount,
      });
      setResults((prev) => ({ ...prev, [mode]: value }));
    } catch (e) {
      report(String(e));
    } finally {
      setRunning(false);
    }
  }
  const details = {
    core: "Sequential 1 MiB transfers, one request at a time. Write speed includes the final flush.",
    latency:
      "256 random 4 KiB reads, one at a time. The 95th percentile is the time within which 95% of reads finished.",
    health:
      "Windows reports disk status and any available reliability counters. Some drives and USB adapters hide these values.",
  };
  return (
    <>
      <div className="test-tabs" role="group" aria-label="Drive tests">
        {tests.map(([key, label, Icon]) => (
          <button
            key={key}
            aria-pressed={mode === key}
            disabled={running}
            onClick={() => {
              setMode(key);
              report("");
            }}
          >
            <Icon />
            {label}
          </button>
        ))}
      </div>
      <section className="bench">
        <div className="tools">
          <label className="flex-1">
            Drive
            <select
              className="flex-1"
              value={drive?.root ?? ""}
              disabled={running || !drive}
              onChange={(e) => select(e.target.value)}
            >
              {!drive && <option>No mounted drives</option>}
              {drives.map((d) => (
                <option key={d.root} value={d.root}>
                  {d.root} · {d.label || d.kind} · {bytes(d.free)} free
                </option>
              ))}
            </select>
          </label>
          <button title="Refresh drives" disabled={running} onClick={refresh}>
            <RefreshCw />
          </button>
          {mode === "core" && (
            <label>
              Test size
              <select
                value={size}
                disabled={running}
                onChange={(e) => {
                  setSize(+e.target.value);
                  setResults((prev) => ({ ...prev, core: undefined }));
                  report("");
                }}
              >
                {[64, 256, 1024].map((n) => (
                  <option key={n} value={n}>
                    {n} MiB
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        <div className="readings" aria-live="polite">
          {mode === "health" && result && (
            <h2>
              {result.model || "Windows disk"} · {result.bus || "Unknown bus"}
            </h2>
          )}
          {metrics[mode].map(([key, name, unit]) => {
            const value = result?.[key];
            const missing =
              value == null ||
              value === "" ||
              (key === "temperature" && value === 0);
            return (
              <div className="reading" key={key}>
                <small>{name}</small>
                <strong>
                  {!result ? (
                    "—"
                  ) : missing ? (
                    <small>Unavailable</small>
                  ) : (
                    <>
                      {typeof value === "number"
                        ? value.toLocaleString("en", {
                            maximumFractionDigits: mode === "latency" ? 3 : 1,
                          })
                        : value}
                      <small>{unit}</small>
                    </>
                  )}
                </strong>
              </div>
            );
          })}
        </div>
        <p>{details[mode]}</p>
        <p>
          {mode === "health"
            ? "Read-only check. A healthy status cannot rule out drive failure."
            : `Writes a temporary ${amount} MiB file on ${drive?.root ?? "the selected drive"}. Windows removes it when the test closes. Keep the drive connected.`}
        </p>
        <div className="tools run" role="status">
          {running ? (
            <>
              <button
                onClick={() =>
                  invoke("control", { action: 2 }).catch((e) =>
                    report(String(e)),
                  )
                }
              >
                <Square />
                Cancel
              </button>
              {mode === "health"
                ? "Checking Windows…"
                : progress
                  ? `${progress.phase} · ${progress.percent}%`
                  : "Starting…"}
              <progress
                className="flex-1"
                aria-label="Test progress"
                value={progress?.percent}
                max={100}
              />
            </>
          ) : (
            <>
              <button
                className="primary"
                disabled={!drive || scanning || low}
                onClick={start}
              >
                <Play />
                {mode === "health" ? "Check health" : "Run test"}
              </button>
              <span>
                {message ||
                  (scanning
                    ? "Finish the current scan first."
                    : !drive
                      ? "Connect a local drive and refresh."
                      : low
                        ? "Leave at least 256 MiB free after creating the test file."
                        : result
                          ? "Complete"
                          : "")}
              </span>
            </>
          )}
        </div>
      </section>
    </>
  );
}
