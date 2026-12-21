import { useEffect, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { invoke } from "@tauri-apps/api/core";
import { getVersion } from "@tauri-apps/api/app";
import { listen } from "@tauri-apps/api/event";
import { check, type Update } from "@tauri-apps/plugin-updater";
import {
  PanelsTopLeft,
  HardDrive,
  ChartNoAxesColumn,
  LayoutPanelLeft,
  Files,
  Copy,
  ScanLine,
  History,
  Settings,
  Folder,
  File,
  FolderOpen,
  ArrowUpRight,
  ChevronRight,
  RefreshCw,
  ShieldCheck,
  Search,
  Gauge,
  Sun,
  Moon,
} from "lucide-react";
import { layout } from "./layout.ts";
import "./style.css";
import { SpeedTest } from "./SpeedTest";

import { bytes, type Drive } from "./drive";
type Progress = {
  phase: string;
  files: number;
  bytes: number;
  hashed: number;
  skipped: number;
  excluded: number;
  last: string;
};
type Snapshot = {
  id: number;
  root: string;
  at: number;
  drive: Drive | null;
  summary: Progress;
};
type Entry = {
  id: number;
  name: string;
  path: string;
  dir: number;
  bytes: number;
  files: number;
  category: string;
  modified: number;
};
type Group = { digest: string; files: number; savings: number; bytes: number };
type Query = Record<string, unknown>;
const pages = [
  "Overview",
  "Drives",
  "Disk Map",
  "Large Files",
  "Duplicates",
  "Intelligence",
  "Scan History",
  "Settings",
  "Disk Speed Test",
];
const icons = [
  PanelsTopLeft,
  HardDrive,
  LayoutPanelLeft,
  Files,
  Copy,
  ChartNoAxesColumn,
  History,
  Settings,
  Gauge,
];
const palette: Record<string, string> = {
  Video: "#85c7ff",
  Images: "#6fc6db",
  Audio: "#eb93c4",
  Documents: "#85b5ff",
  Archives: "#e7b578",
  Software: "#7cd5bc",
  Code: "#88a6ef",
  Other: "#9ca4b9",
};
const shades = [
  "#9bc9ff",
  "#78aceb",
  "#b9dafa",
  "#81b1ff",
  "#a3bdf9",
  "#88c4ef",
  "#a2d4ed",
  "#7ca7e5",
];
const stamp = (n: number) =>
  n
    ? new Date(n * 1000).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "Unknown";
const number = (n: number) => n.toLocaleString();
const defaults = {
  theme: "System",
  workers: 2,
  exclusions: "",
  root: "",
  duplicates: false,
};
function useQuery<T>(q: Query, enabled = true) {
  const key = JSON.stringify(q);
  const [result, set] = useState<{ key: string; rows: T[]; err?: string }>({
    key: "",
    rows: [],
  });
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const timer = setTimeout(
      () =>
        invoke<T[]>("read", { q })
          .then((rows) => active && set({ key, rows }))
          .catch((e) => active && set({ key, rows: [], err: String(e) })),
      90,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [key, enabled]);
  return {
    rows: enabled && result.key === key ? result.rows : [],
    loading: enabled && result.key !== key,
    error: enabled && result.key === key ? result.err : undefined,
  };
}
function Pager({
  count,
  page,
  set,
}: {
  count: number;
  page: number;
  set: (p: number) => void;
}) {
  return count > 100 || page > 0 ? (
    <div className="tools justify-end">
      <button disabled={!page} onClick={() => set(page - 1)}>
        Previous
      </button>
      Page {page + 1}
      <button disabled={count <= 100} onClick={() => set(page + 1)}>
        Next
      </button>
    </div>
  ) : null;
}
function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}
function Distribution({ rows }: { rows: Entry[] }) {
  const total = rows.reduce((s, r) => s + r.bytes, 0);
  return (
    <section>
      <h2>Storage by type</h2>
      <div className="bar">
        {rows.map((r) => (
          <i
            key={r.category}
            style={{
              background: palette[r.category],
              width: (r.bytes / (total || 1)) * 100 + "%",
            }}
          />
        ))}
      </div>
      {rows.map((r) => (
        <div className="row" key={r.category}>
          <i className="dot" style={{ background: palette[r.category] }} />
          {r.category}
          <small>{number(r.files)} files</small>
          <b className="ml-auto">{bytes(r.bytes)}</b>
        </div>
      ))}
    </section>
  );
}
function App() {
  const [tab, go] = useState(0),
    [devices, setDevices] = useState<Drive[]>([]),
    [prefs, save] = useState<typeof defaults>(() => ({
      ...defaults,
      ...JSON.parse(localStorage.getItem("prefs") || "{}"),
    })),
    [path, setPath] = useState(prefs.root),
    [dup, setDup] = useState(prefs.duplicates),
    [progress, setProgress] = useState<Progress>(),
    [paused, pause] = useState(false),
    [testing, setTesting] = useState(false),
    [busy, setBusy] = useState(false),
    [message, say] = useState(""),
    [version, setVersion] = useState(""),
    [refresh, reload] = useState(0),
    [selected, select] = useState<Snapshot>(),
    [historyPage, setHistory] = useState(0),
    [crumbs, navigate] = useState<Entry[]>([]),
    [update, setUpdate] = useState<Update>(),
    [focus, inspect] = useState<Entry>();
  const history = useQuery<Snapshot>({
    mode: "history",
    offset: historyPage * 100,
    refresh,
  });
  const snap = selected ?? history.rows[0],
    id = snap?.id,
    summary = snap?.summary;
  const root = useQuery<Entry>({ mode: "map", id }, !!id);
  const distribution = useQuery<Entry>(
    { mode: "distribution", id },
    !!id && [0, 5].includes(tab),
  );
  const folders = useQuery<Entry>({ mode: "folders", id }, !!id && tab === 0);
  const potential = useQuery<{ bytes: number; groupsCount: number }>(
    { mode: "potential", id },
    !!id && [0, 4, 5].includes(tab),
  );
  const [groupPage, setGroupPage] = useState(0),
    [digest, setDigest] = useState("");
  const groups = useQuery<Group>(
    { mode: "groups", id, offset: groupPage * 100 },
    !!id && [0, 4].includes(tab),
  );
  const parent = crumbs.at(-1) ?? root.rows[0];
  const [kind, setKind] = useState("files"),
    [tip, setTip] = useState("forgotten"),
    [page, setPage] = useState(0);
  const blank = {
    name: "",
    category: "",
    ext: "",
    min: "",
    max: "",
    sort: "size",
  };
  const [filters, filter] = useState(blank);
  const mode =
    tab === 2 ? "map" : tab === 3 ? kind : tab === 4 ? "copies" : tip;
  const items = useQuery<Entry>(
    {
      mode,
      id,
      parent: parent?.id,
      digest,
      offset: page * 100,
      ...filters,
      min: Math.round(+filters.min * 1048576),
      max: filters.max ? Math.round(+filters.max * 1048576) : undefined,
    },
    !!id &&
      [2, 3, 4, 5].includes(tab) &&
      (tab !== 2 || !!parent) &&
      (tab !== 4 || !!digest),
  );
  function refreshDrives() {
    invoke<Drive[]>("drives")
      .then(setDevices)
      .catch((e) => say(String(e)));
  }
  useEffect(() => {
    refreshDrives();
    getVersion().then(setVersion).catch(String);
    const off = listen<Progress>("progress", (e) => setProgress(e.payload));
    return () => {
      off.then((f) => f());
    };
  }, []);
  useEffect(() => {
    localStorage.setItem("prefs", JSON.stringify(prefs));
  }, [prefs]);
  function reset() {
    filter(blank);
    setPage(0);
    inspect(undefined);
  }
  function switchTo(i: number) {
    reset();
    go(i);
    setDigest("");
    setGroupPage(0);
    say("");
  }
  function revisit(s?: Snapshot) {
    select(s);
    navigate([]);
    switchTo(0);
  }
  async function scan(location: string) {
    if (!location.trim() || busy || testing) return;
    setBusy(true);
    setProgress(undefined);
    pause(false);
    say("");
    try {
      await invoke("start", {
        options: {
          root: location,
          exclusions: prefs.exclusions.split("\n"),
          workers: prefs.workers,
          duplicates: dup,
        },
      });
      setHistory(0);
      reload((v) => v + 1);
      revisit();
      refreshDrives();
    } catch (e) {
      say(String(e));
    } finally {
      setBusy(false);
    }
  }
  function action(action: number) {
    invoke("control", { action }).catch((e) => say(String(e)));
    pause(action === 1);
  }
  function open(entry: Entry) {
    if (entry.dir) {
      navigate(tab === 2 ? [...crumbs, entry] : [entry]);
      switchTo(2);
    } else inspect(entry);
  }
  function reveal(entry: Entry) {
    invoke("reveal", { id: entry.id }).catch((e) => say(String(e)));
  }
  async function checkUpdates() {
    say("Checking GitHub Releases…");
    try {
      if (!(await invoke("updates_enabled")))
        return say(
          "This build has no signing key configured. Updates are disabled.",
        );
      const result = await check();
      setUpdate(result ?? undefined);
      say(
        result
          ? "Update available · " + result.version
          : "You have the latest version.",
      );
    } catch (e) {
      say(String(e));
    }
  }
  const scanner = (
    <section>
      <h2>Scan a location</h2>
      <div className="tools">
        <input
          className="flex-1"
          aria-label="Folder or drive path"
          placeholder="Enter an absolute path, e.g. D:\Downloads"
          value={path}
          onChange={(e) => setPath(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && scan(path)}
        />
        <button
          className="primary"
          disabled={busy || testing || !path.trim()}
          onClick={() => scan(path)}
        >
          <ScanLine />
          Scan
        </button>
      </div>
      <label>
        <input
          type="checkbox"
          checked={dup}
          onChange={(e) => setDup(e.target.checked)}
        />
        Check duplicates during scan · reads matching sizes, may take longer
      </label>
    </section>
  );
  const drives = (
    <section>
      <h2>
        Connected volumes
        <button
          disabled={testing}
          title="Refresh volumes"
          onClick={refreshDrives}
        >
          <RefreshCw />
        </button>
      </h2>
      {!devices.length && (
        <Empty>No volumes reported. Enter a folder above to scan.</Empty>
      )}
      {devices.map((d) => {
        const used = d.total - d.free,
          pct = d.total ? (used * 100) / d.total : 0;
        return (
          <div className="volume row" key={d.root}>
            <HardDrive />
            <div className="flex-1">
              <strong>
                {d.label || "Volume"} · {d.root}
              </strong>
              <small>
                {" "}
                {d.fs} / {d.kind} {d.removable && " · Removable"}
              </small>
              <div className="bar">
                <i style={{ width: pct + "%" }} />
              </div>
              <small>
                {bytes(used)} used of {bytes(d.total)} · {bytes(d.free)} free
              </small>
            </div>
            <b>{pct.toFixed(1)}%</b>
            <button
              disabled={busy || testing || !d.total}
              onClick={() => scan(d.root)}
            >
              Scan
            </button>
          </div>
        );
      })}
    </section>
  );
  const log = (
    <section>
      <h2>Snapshots</h2>
      {history.rows.slice(0, tab === 6 ? 100 : 4).map((s, i) => {
        const prev = history.rows.slice(i + 1).find((h) => h.root === s.root);
        let delta = s.summary.bytes - (prev?.summary.bytes ?? 0);
        return (
          <button className="row wide" key={s.id} onClick={() => revisit(s)}>
            <History />
            <span className="truncate">{s.root}</span>
            <small>{stamp(s.at)}</small>
            <b className="ml-auto">{bytes(s.summary.bytes)}</b>
            {prev && (
              <small>
                {delta >= 0 ? "+" : "−"}
                {bytes(Math.abs(delta))}
              </small>
            )}
            <ChevronRight />
          </button>
        );
      })}
      {tab === 6 && (
        <Pager
          page={historyPage}
          count={history.rows.length}
          set={setHistory}
        />
      )}
      {!history.rows.length && !history.loading && (
        <Empty>Completed scans will appear here.</Empty>
      )}
    </section>
  );
  const groupList = (
    <section>
      <h2>
        Matching content <small>{potential.rows[0]?.groupsCount} groups</small>
      </h2>
      {groups.rows.slice(0, tab === 4 ? 100 : 3).map((g) => (
        <button
          key={g.digest}
          className={"row wide " + (digest === g.digest ? "active" : "")}
          onClick={() => {
            switchTo(4);
            setGroupPage(groupPage);
            setDigest(g.digest);
          }}
        >
          <Copy />
          {g.files} × {bytes(g.bytes)}
          <small>{g.digest.slice(0, 12)}</small>
          <b className="ml-auto">{bytes(g.savings)} potential</b>
          <ChevronRight />
        </button>
      ))}
      {tab === 4 && (
        <Pager
          count={groups.rows.length}
          page={groupPage}
          set={(n) => {
            setGroupPage(n);
            setDigest("");
          }}
        />
      )}
      {!groups.loading && !groups.rows.length && (
        <Empty>
          {summary?.hashed
            ? "No duplicate groups found."
            : "No files hashed. Enable duplicate checks and scan a location with matching file sizes."}
        </Empty>
      )}
    </section>
  );
  const renderRow = (r: Entry) => (
    <div className="row" key={r.id}>
      <button className="item" title={r.path} onClick={() => open(r)}>
        {r.dir ? <Folder /> : <File />}
        <span className="truncate">
          {r.name}
          <small className="block truncate">{r.path}</small>
        </span>
      </button>
      <small>{r.dir ? number(r.files) + " files" : stamp(r.modified)}</small>
      <b>{bytes(r.bytes)}</b>
      <button title="Show in Explorer" onClick={() => reveal(r)}>
        <FolderOpen />
      </button>
    </div>
  );
  const rows = items.rows.slice(0, 100);
  const change = (k: string, v: string) => {
    filter({ ...filters, [k]: v });
    setPage(0);
    inspect(undefined);
  };
  const controls = (
    <div className="tools flex-wrap">
      <Search />
      {(["name", "ext", "min", "max"] as const).map((k, i) => (
        <input
          key={k}
          aria-label={k}
          placeholder={["Search name", "Extension", "Min MiB", "Max MiB"][i]}
          type={i > 1 ? "number" : "text"}
          min="0"
          value={filters[k]}
          onChange={(e) => change(k, e.target.value)}
        />
      ))}
      <select
        aria-label="Category"
        value={filters.category}
        onChange={(e) => change("category", e.target.value)}
      >
        <option value="">All types</option>
        {["Folders", ...Object.keys(palette)].map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
      <select
        aria-label="Sort"
        value={filters.sort}
        onChange={(e) => change("sort", e.target.value)}
      >
        <option value="size">Largest first</option>
        <option value="small">Smallest first</option>
        <option value="name">Name</option>
        <option value="date">Newest</option>
      </select>
      <button onClick={reset}>Reset</button>
    </div>
  );
  const list = (
    <>
      {focus && (
        <div className="row">
          <span className="break-all">{focus.path}</span>
          <b>{bytes(focus.bytes)}</b>
          <button onClick={() => reveal(focus)}>Show in Explorer</button>
        </div>
      )}
      {items.loading ? (
        <Empty>Reading snapshot…</Empty>
      ) : rows.length ? (
        rows.map(renderRow)
      ) : (
        <Empty>No matching entries.</Empty>
      )}
      <Pager
        count={items.rows.length}
        page={page}
        set={(n) => {
          setPage(n);
          inspect(undefined);
        }}
      />
    </>
  );
  const tips: Record<string, string> = {
    forgotten: "At least 100 MiB, unchanged for 180 days",
    old: "Last modified over one year ago",
    temporary: "Temp folders and temporary or partial file extensions",
    downloads: "At least 100 MiB in a Downloads folder",
  };
  const error =
    message ||
    [history, root, distribution, groups, folders, items, potential].find(
      (x) => x.error,
    )?.error;
  return (
    <div className={"app " + prefs.theme}>
      <aside>
        <div className="brand">
          <svg viewBox="0 0 136 48" role="img" aria-label="VOID">
            <path
              fill="currentColor"
              transform="translate(0 4)"
              d="M0 3H9L20 28 31 3H40L25 37H15Z"
            />
            <g transform="translate(61 24)" stroke="currentColor" fill="none">
              <g transform="rotate(-32)">
                <circle r="16" strokeWidth="5" />
                <ellipse rx="23" ry="8" strokeWidth="2.6" />
                <circle r="4" fill="currentColor" stroke="none" />
              </g>
            </g>
            <path
              fill="currentColor"
              transform="translate(86 4)"
              fillRule="evenodd"
              d="M1 3H9V37H1ZM15 3H29C54 3 54 37 29 37H15ZM23 10V30H29C43 30 43 10 29 10Z"
            />
          </svg>
        </div>
        {[0, 1, 8, 2, 3, 4, 5, 6, 7].map((i) => {
          const title = pages[i];
          const Icon = icons[i];
          return (
            <div key={title}>
              {i === 0 || i === 2 || i === 6 ? (
                <h3>
                  {i === 0 ? "Workspace" : i === 2 ? "Explore" : "System"}
                </h3>
              ) : null}
              <button
                className={tab === i ? "active" : ""}
                onClick={() => switchTo(i)}
              >
                <Icon />
                {title}
              </button>
            </div>
          );
        })}
        <div className="mt-auto">
          <small className="flex items-center gap-2">
            <ShieldCheck /> Local only
          </small>
          <small>VOID · {version}</small>
        </div>
      </aside>
      <main>
        <header>
          <span>Workspace</span>
          <ChevronRight />
          {pages[tab]}
          {testing && tab !== 8 && (
            <button onClick={() => switchTo(8)}>
              <i className="pulse" />
              Testing drive
            </button>
          )}
          <button
            className="ml-auto theme"
            title="Switch light or dark theme"
            aria-label="Switch light or dark theme"
            onClick={() => {
              const dark =
                prefs.theme === "Dark" ||
                (prefs.theme === "System" &&
                  matchMedia("(prefers-color-scheme: dark)").matches);
              save({ ...prefs, theme: dark ? "Light" : "Dark" });
            }}
          >
            <Sun />
            <Moon />
          </button>
          <button className="primary" onClick={() => switchTo(1)}>
            <ScanLine />
            New scan
          </button>
        </header>
        <article>
          <div className="title">
            <h1>
              {tab === 8 ? (
                <>
                  Disk <em>Speed Test</em>
                </>
              ) : (
                pages[tab]
              )}
            </h1>
            {snap && tab < 7 && (
              <button
                className="truncate"
                title={snap.root}
                onClick={() => switchTo(6)}
              >
                <History />
                {stamp(snap.at)}
              </button>
            )}
          </div>
          {busy && (
            <section className="tools">
              <div className="pulse" />
              {paused ? "Paused" : progress?.phase || "Starting"} ·{" "}
              {number(progress?.files || 0)} files ·{" "}
              {bytes(progress?.bytes || 0)} · {progress?.hashed || 0} hashed
              <button
                className="ml-auto"
                onClick={() => action(paused ? 0 : 1)}
              >
                {paused ? "Resume" : "Pause"}
              </button>
              <button onClick={() => action(2)}>Cancel</button>
            </section>
          )}
          {error && (
            <div className="alert" role="status">
              {error}
            </div>
          )}
          <div className="test-page" hidden={tab !== 8}>
            <SpeedTest
              devices={devices}
              refresh={refreshDrives}
              scanning={busy}
              running={testing}
              setRunning={setTesting}
            />
          </div>
          {tab === 1 && (
            <>
              {scanner}
              {drives}
              <button onClick={() => switchTo(8)}>
                <Gauge />
                Disk Speed Test &amp; Drive Health
                <ArrowUpRight />
              </button>
            </>
          )}
          {tab === 6 && (
            <>
              {log}
              <p>
                Changes compare logical bytes with an earlier scan of the same
                path on this page. Exclusions and access can change results.
              </p>
            </>
          )}
          {![1, 6, 7, 8].includes(tab) &&
            !snap &&
            (history.loading ? (
              <Empty>Opening history…</Empty>
            ) : (
              <>
                {scanner}
                {drives}
              </>
            ))}
          {snap && summary && (
            <>
              {tab === 0 && (
                <>
                  <section>
                    <h2 title={snap.root}>
                      <span className="truncate">{snap.root}</span>
                      <button onClick={() => switchTo(2)}>
                        Disk Map <ArrowUpRight />
                      </button>
                    </h2>
                    <div className="stats">
                      {[
                        ["Indexed", bytes(summary.bytes)],
                        ["Files", number(summary.files)],
                        ["Skipped", summary.skipped],
                        ["Excluded", summary.excluded],
                        [
                          "Potential copies",
                          bytes(potential.rows[0]?.bytes ?? 0),
                        ],
                      ].map(([k, v]) => (
                        <div key={k}>
                          <small>{k}</small>
                          <strong>{v}</strong>
                        </div>
                      ))}
                    </div>
                    {snap.drive && (
                      <p>
                        At scan · {snap.drive.label} {snap.drive.fs} ·{" "}
                        {bytes(snap.drive.free)} free of{" "}
                        {bytes(snap.drive.total)}
                      </p>
                    )}
                    {summary.last && (
                      <p className="break-all">Last skip · {summary.last}</p>
                    )}
                  </section>
                  {drives}
                  <div className="grid grid-cols-[2fr_3fr] gap-4">
                    <Distribution rows={distribution.rows} />
                    <section>
                      <h2>Largest folders</h2>
                      {folders.rows.slice(0, 6).map(renderRow)}
                    </section>
                  </div>
                  {groupList}
                  {log}
                </>
              )}
              {tab === 2 && parent && (
                <>
                  <div className="tools flex-wrap">
                    {[root.rows[0], ...crumbs].map((r, i) => (
                      <button
                        key={r.id}
                        title={r.path}
                        onClick={() => {
                          navigate(crumbs.slice(0, i));
                          reset();
                        }}
                      >
                        {r.name}
                        <ChevronRight />
                      </button>
                    ))}
                    <b className="ml-auto">
                      {bytes(parent.bytes)} · {number(parent.files)} files
                    </b>
                  </div>
                  {controls}
                  <div className="map">
                    {layout(rows, { x: 0, y: 0, w: 1000, h: 440 }).map(
                      ({ item, x, y, w, h }, i) => (
                        <button
                          key={item.id}
                          title={item.path + " · " + bytes(item.bytes)}
                          onClick={() => open(item)}
                          style={{
                            left: x / 10 + "%",
                            top: y / 4.4 + "%",
                            width: w / 10 + "%",
                            height: h / 4.4 + "%",
                            background: palette[item.category] || shades[i % 8],
                          }}
                        >
                          {w > 60 && h > 24 && (
                            <span>
                              {item.name}
                              {h > 56 && <em>{bytes(item.bytes)}</em>}
                            </span>
                          )}
                        </button>
                      ),
                    )}
                  </div>
                  <small>
                    Area shows positive logical sizes on this page · Select a
                    folder to explore or a file to inspect.
                  </small>
                  {list}
                </>
              )}
              {tab === 3 && (
                <>
                  <div className="tools">
                    {["files", "folders"].map((k) => (
                      <button
                        className={kind === k ? "active" : ""}
                        key={k}
                        onClick={() => {
                          setKind(k);
                          reset();
                        }}
                      >
                        {k === "files" ? "Files" : "Folders"}
                      </button>
                    ))}
                  </div>
                  {controls}
                  {list}
                </>
              )}
              {tab === 4 && (
                <>
                  <p>
                    Up to {bytes(potential.rows[0]?.bytes ?? 0)} in matching
                    content. Hard links, compression and later edits can reduce
                    savings. Review each path before making changes in Explorer.
                  </p>
                  {!summary.hashed && scanner}
                  {digest ? (
                    <>
                      <button
                        onClick={() => {
                          setDigest("");
                          reset();
                        }}
                      >
                        Back to groups
                      </button>
                      <p className="break-all">BLAKE3 · {digest}</p>
                      {list}
                    </>
                  ) : (
                    groupList
                  )}
                </>
              )}
              {tab === 5 && (
                <>
                  <Distribution rows={distribution.rows} />
                  <button onClick={() => switchTo(4)}>
                    Review duplicate groups <ArrowUpRight />
                  </button>
                  <div className="tools">
                    {Object.keys(tips).map((k) => (
                      <button
                        className={tip === k ? "active" : ""}
                        key={k}
                        onClick={() => {
                          setTip(k);
                          reset();
                        }}
                      >
                        {k}
                      </button>
                    ))}
                  </div>
                  <p>
                    {tips[tip]} · Review candidates only. Age and size do not
                    establish whether files are needed.
                  </p>
                  {list}
                </>
              )}
            </>
          )}
          {tab === 7 && (
            <>
              <section>
                <h2>Preferences</h2>
                <label>
                  Appearance
                  <select
                    value={prefs.theme}
                    onChange={(e) => save({ ...prefs, theme: e.target.value })}
                  >
                    <option>Dark</option>
                    <option>Light</option>
                    <option>System</option>
                  </select>
                </label>
                <label>
                  Default scan path
                  <input
                    value={prefs.root}
                    onChange={(e) => {
                      setPath(e.target.value);
                      save({ ...prefs, root: e.target.value });
                    }}
                  />
                </label>
                <label>
                  Maximum hashing workers
                  <select
                    value={prefs.workers}
                    onChange={(e) =>
                      save({ ...prefs, workers: +e.target.value })
                    }
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={prefs.duplicates}
                    onChange={(e) => {
                      setDup(e.target.checked);
                      save({ ...prefs, duplicates: e.target.checked });
                    }}
                  />
                  Check duplicates by default
                </label>
                <label>
                  Exclusions · one absolute path per line
                  <textarea
                    rows={4}
                    value={prefs.exclusions}
                    onChange={(e) =>
                      save({ ...prefs, exclusions: e.target.value })
                    }
                  />
                </label>
                <p>
                  Scans are read-only. Speed and latency tests write only their
                  own temporary file. Run one scan or test at a time.
                </p>
              </section>
              <section>
                <h2>VOID · {version}</h2>
                <p>
                  Visual Disk Intelligence · Local SQLite snapshots include full
                  paths, sizes, timestamps and optional hashes. Only update
                  checks use the network.
                </p>
                <button onClick={checkUpdates}>Check for updates</button>
                {update && (
                  <button
                    onClick={() =>
                      update
                        .downloadAndInstall()
                        .then(() => say("Update installed. Restart VOID."))
                        .catch((e) => say(String(e)))
                    }
                  >
                    Install {update.version}
                  </button>
                )}
              </section>
            </>
          )}
        </article>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
