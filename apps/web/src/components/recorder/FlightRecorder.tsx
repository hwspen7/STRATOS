import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Circle,
  Download,
  Flag,
  Pause,
  Play,
  RotateCcw,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { ServerStatus } from '@xplane/shared';
import {
  archiveFrom,
  archiveFromPackage,
  measure,
  parseArchive,
  sampleFromServer,
  type FlightArchive,
  type RecorderEvent,
} from '../../telemetry/recording/flightRecorder';
import {
  deleteSavedArchive,
  getSavedArchive,
  listSavedArchives,
  saveFlightArchive,
  type SavedArchiveMeta,
} from '../../telemetry/recording/flightArchiveStore';
import { importFlightFile } from '../../telemetry/recording/flightPackage';
import { pathDriven, phaseLabel, value, type TimelinePoint } from '../../telemetry/analytics/flightAnalytics';
import '../../styles/recorder/flight-recorder.css';

const exportFile = (filename: string, text: string, mime = 'application/json') => {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const formatTime = (at: number) => new Date(at).toLocaleTimeString([], { hour12: false });
const finite = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v);
const fmtUnit = (v: number | null | undefined, unit: string, d = 1) =>
  finite(v) ? `${value(v, d)}${unit}` : '—';
const pct = (v: number | null | undefined) => (finite(v) ? `${Math.round(v * 100)}%` : '—');
const fmtDur = (sec: number) => {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return m > 0 ? `${m}m ${String(rem).padStart(2, '0')}s` : `${rem}s`;
};

interface LaneSpec {
  title: string;
  key: keyof TimelinePoint;
  secondary?: keyof TimelinePoint;
  unit: string;
  color: string;
  secondaryColor?: string;
}

const LANES: LaneSpec[] = [
  { title: 'IAS', key: 'ias', unit: 'KT', color: '#38bdf8' },
  { title: 'ALTITUDE', key: 'alt', unit: 'FT', color: '#a78bfa' },
  { title: 'V/S', key: 'vs', unit: 'FPM', color: '#fbbf24' },
  { title: 'ENG N1', key: 'n1l', secondary: 'n1r', unit: '%', color: '#38bdf8', secondaryColor: '#94a3b8' },
  { title: 'CAS RISK', key: 'risk', unit: '/100', color: '#f87171' },
];

type EventFilter = 'all' | RecorderEvent['kind'];
type SideTab = 'events' | 'archives';

function buildPath(
  samples: TimelinePoint[],
  key: keyof TimelinePoint,
  from: number,
  span: number,
  lo: number,
  hi: number,
  pad: number
) {
  const stride = Math.max(1, Math.ceil(samples.length / 600));
  let d = '';
  let connect = false;
  samples.forEach((p, j) => {
    if (j % stride !== 0 && j !== samples.length - 1) return;
    const v = p[key];
    if (typeof v !== 'number' || !Number.isFinite(v)) {
      connect = false;
      return;
    }
    const x = ((p.at - from) / span) * 1000;
    const y = 92 - ((v - (lo - pad)) / (hi - lo + 2 * pad)) * 84;
    d += `${connect ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)} `;
    connect = true;
  });
  return d;
}

function ReplayTracks({
  archive,
  index,
  onSeek,
}: {
  archive: FlightArchive;
  index: number;
  onSeek: (idx: number) => void;
}) {
  const samples = archive.samples;
  const from = samples[0]?.at ?? 0;
  const lastAt = samples.at(-1)?.at ?? from;
  const span = Math.max(1000, lastAt - from);
  const at = samples[index]?.at ?? from;
  const cursorPct = samples.length > 1 ? Math.max(0, Math.min(100, ((at - from) / span) * 100)) : 0;

  const eventTicks = useMemo(() => {
    if (samples.length < 2) return [];
    return archive.events
      .filter((e) => e.at >= from && e.at <= lastAt)
      .map((e) => ({
        pct: Math.max(0, Math.min(100, ((e.at - from) / span) * 100)),
        kind: e.kind,
      }));
  }, [archive.events, samples.length, from, lastAt, span]);

  const paths = useMemo(() => {
    return LANES.map((lane) => {
      const vals: number[] = [];
      for (const s of samples) {
        const a = s[lane.key];
        if (typeof a === 'number' && Number.isFinite(a)) vals.push(a);
        if (lane.secondary) {
          const b = s[lane.secondary];
          if (typeof b === 'number' && Number.isFinite(b)) vals.push(b);
        }
      }
      const lo = vals.length ? Math.min(...vals) : 0;
      const hi = vals.length ? Math.max(...vals) : 1;
      const pad = Math.max(1, (hi - lo) * 0.14);
      const d = buildPath(samples, lane.key, from, span, lo, hi, pad);
      const d2 = lane.secondary ? buildPath(samples, lane.secondary, from, span, lo, hi, pad) : '';
      return { d, d2, lo, hi, hasData: vals.length > 0 };
    });
  }, [samples, from, span]);

  const handleTrackClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (samples.length < 2) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const targetAt = from + frac * span;
    let lo = 0;
    let hi = samples.length - 1;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (samples[mid].at <= targetAt) lo = mid;
      else hi = mid - 1;
    }
    onSeek(lo);
  };

  return (
    <div className="xmc-fdr-tracks" role="img" aria-label="Synchronized flight replay trends with active playback cursor">
      {LANES.map((lane, i) => {
        const model = paths[i];
        const raw = samples[index]?.[lane.key];
        const raw2 = lane.secondary ? samples[index]?.[lane.secondary] : null;
        const decimals = lane.key === 'alt' || lane.key === 'vs' ? 0 : 1;
        const readout =
          lane.secondary && (finite(raw) || finite(raw2))
            ? `${value(raw as number | null, 1)} / ${value(raw2 as number | null, 1)}`
            : finite(raw)
              ? value(raw, decimals)
              : '—';
        return (
          <div key={lane.key} className="xmc-fdr-lane">
            <div className="xmc-fdr-rail">
              <div>
                <span className="xmc-fdr-ch" style={{ color: lane.color }}>{lane.title}</span>
                <small>{lane.unit}</small>
              </div>
              <strong className={lane.secondary ? 'is-dual' : ''}>{readout}</strong>
            </div>
            <div className="xmc-fdr-canvas" onClick={handleTrackClick}>
              <svg viewBox="0 0 1000 100" preserveAspectRatio="none">
                <line x1="0" y1="25" x2="1000" y2="25" stroke="#181c23" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                <line x1="0" y1="50" x2="1000" y2="50" stroke="#1e222a" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                <line x1="0" y1="75" x2="1000" y2="75" stroke="#181c23" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                {[250, 500, 750].map((gx) => (
                  <line key={gx} x1={gx} y1="0" x2={gx} y2="100" stroke="#181c23" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
                ))}
                {model.d2 && (
                  <path
                    d={model.d2}
                    fill="none"
                    stroke={lane.secondaryColor}
                    strokeWidth="1.4"
                    strokeDasharray="4 3"
                    opacity="0.75"
                    vectorEffect="non-scaling-stroke"
                  />
                )}
                {model.d && (
                  <path d={model.d} fill="none" stroke={lane.color} strokeWidth="1.8" vectorEffect="non-scaling-stroke" />
                )}
              </svg>
              {i === 0 && eventTicks.map((ev, k) => (
                <span key={k} className={`xmc-fdr-evtick is-${ev.kind}`} style={{ left: `${ev.pct}%` }} />
              ))}
              {samples.length > 0 && (
                <span className="xmc-fdr-cursor" style={{ left: `${cursorPct}%` }} />
              )}
              {model.hasData && (
                <span className="xmc-fdr-bounds">
                  <em>{value(model.hi, 0)}</em>
                  <em>{value(model.lo, 0)}</em>
                </span>
              )}
            </div>
          </div>
        );
      })}
      <div className="xmc-fdr-axis">
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <span key={f}>{samples.length ? formatTime(from + span * f) : '—'}</span>
        ))}
      </div>
    </div>
  );
}

export function FlightRecorder({ status, connected }: { status: ServerStatus; connected: boolean }) {
  const [recording, setRecording] = useState(false);
  const [archive, setArchive] = useState<FlightArchive>(() => archiveFrom([], [], null));
  const [activeId, setActiveId] = useState<string | null>(null);
  const [savedList, setSavedList] = useState<SavedArchiveMeta[]>([]);
  const [index, setIndex] = useState(0);
  const [importError, setImportError] = useState('');
  const [importing, setImporting] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [playSpeed, setPlaySpeed] = useState(1);
  const [evFilter, setEvFilter] = useState<EventFilter>('all');
  const [sideTab, setSideTab] = useState<SideTab>('events');

  const lastSample = useRef<number | null>(null);
  const lastEventId = useRef(0);
  const lastConfiguration = useRef<{ phase: number | null; gear: number | null; flap: number | null; ap: number | null } | null>(null);

  const t = status.simulator.telemetry;
  const at = t.receivedAt;
  const advisories = status.simulator.advisoryEvents ?? [];

  // Restore persisted FDR library and auto-open the latest sortie on mount
  useEffect(() => {
    let alive = true;
    listSavedArchives()
      .then(async (list) => {
        if (!alive) return;
        setSavedList(list);
        if (list.length > 0) {
          const latest = await getSavedArchive(list[0].id);
          if (alive && latest) {
            setArchive(latest.archive);
            setActiveId(latest.meta.id);
            setIndex(0);
          }
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  // 10 Hz live capture (100ms min interval, 72,000 samples ≈ 2 hours)
  useEffect(() => {
    if (!recording || !connected || pathDriven(status) || status.simulator.simPaused) return;
    const p = sampleFromServer(status);
    if (!p || lastSample.current === p.at) return;
    if (lastSample.current !== null && p.at - lastSample.current < 100) return;
    lastSample.current = p.at;
    const now = { phase: t.nativeFlightPhase ?? null, gear: t.gearHandleDown, flap: t.flapHandleRatio, ap: t.autopilotServosOn };
    const before = lastConfiguration.current;
    const changes: RecorderEvent[] = [];
    if (before) {
      if (now.phase !== null && now.phase !== before.phase)
        changes.push({ at: p.at, kind: 'phase', label: `Phase: ${phaseLabel(now.phase)}`, detail: 'Flight phase transition' });
      if (now.gear !== null && before.gear !== null && Math.abs(now.gear - before.gear) > 0.5)
        changes.push({ at: p.at, kind: 'configuration', label: `Gear lever ${now.gear > 0.5 ? 'DOWN' : 'UP'}`, detail: 'Landing gear selector' });
      if (now.ap !== null && before.ap !== null && Math.abs(now.ap - before.ap) > 0.5)
        changes.push({ at: p.at, kind: 'configuration', label: `Autopilot ${now.ap > 0.5 ? 'ENGAGED' : 'OFF'}`, detail: 'AFCS servo state' });
      if (now.flap !== null && before.flap !== null && Math.abs(now.flap - before.flap) > 0.1)
        changes.push({ at: p.at, kind: 'configuration', label: 'Flap lever moved', detail: `${Math.round(before.flap * 100)}% → ${Math.round(now.flap * 100)}%` });
    }
    lastConfiguration.current = now;
    setArchive((prev) => ({
      ...prev,
      aircraftIcao: t.aircraftIcao ?? null,
      samples: [...prev.samples, p].slice(-72000),
      events: changes.length ? [...prev.events, ...changes].slice(-5000) : prev.events,
    }));
  }, [recording, connected, at]);

  useEffect(() => {
    if (!recording) return;
    const fresh = advisories.filter((e) => e.id > lastEventId.current);
    if (!fresh.length) return;
    lastEventId.current = Math.max(...fresh.map((e) => e.id));
    setArchive((prev) => ({
      ...prev,
      events: [
        ...prev.events,
        ...fresh.map((e) => ({
          at: e.at,
          kind: 'advisory' as const,
          label: `CAS #${e.flag + 1} · ${e.event.toUpperCase()}`,
          detail: 'Crew alerting transition',
        })),
      ].slice(-5000),
    }));
  }, [recording, advisories]);

  useEffect(() => {
    if (!playing || recording || archive.samples.length < 2) return;
    const startWall = Date.now();
    const startAt = archive.samples[Math.min(index, archive.samples.length - 1)].at;
    const timer = setInterval(() => {
      const target = startAt + (Date.now() - startWall) * playSpeed;
      if (target >= archive.samples[archive.samples.length - 1].at) {
        setIndex(archive.samples.length - 1);
        setPlaying(false);
        return;
      }
      let lo = 0;
      let hi = archive.samples.length - 1;
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        if (archive.samples[mid].at <= target) lo = mid;
        else hi = mid - 1;
      }
      setIndex(lo);
    }, 100);
    return () => clearInterval(timer);
  }, [playing, recording, archive.samples, playSpeed]);

  const stats = useMemo(() => measure(archive.samples), [archive.samples]);
  const currentIndex = Math.min(index, Math.max(0, archive.samples.length - 1));
  const current = archive.samples[currentIndex] ?? null;

  const filteredEvents = useMemo(
    () => (evFilter === 'all' ? archive.events : archive.events.filter((e) => e.kind === evFilter)),
    [archive.events, evFilter]
  );

  const persistArchive = async (next: FlightArchive, opts?: { id?: string; name?: string }) => {
    if (!next.samples.length) return;
    try {
      const meta = await saveFlightArchive(next, opts);
      setActiveId(meta.id);
      setSavedList((prev) => [meta, ...prev.filter((m) => m.id !== meta.id)]);
    } catch {
      // IndexedDB unavailable or quota exceeded; keep in-memory archive working
    }
  };

  const onImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setImportError('');
    setImporting(true);
    try {
      const lower = f.name.toLowerCase();
      let parsed: FlightArchive;
      if (lower.endsWith('.jsonl') || lower.endsWith('.gz') || lower.endsWith('.partial')) {
        const pkg = await importFlightFile(f);
        parsed = archiveFromPackage(pkg);
      } else {
        if (f.size > 16_000_000) throw Error('File too large');
        parsed = parseArchive(await f.text());
      }
      setPlaying(false);
      setRecording(false);
      lastSample.current = null;
      setArchive(parsed);
      setIndex(0);
      setEvFilter('all');
      const cleanName = f.name.replace(/\.(jsonl\.gz|jsonl|json|gz|partial)$/i, '');
      await persistArchive(parsed, { name: cleanName });
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Invalid recording');
    } finally {
      setImporting(false);
    }
  };

  const start = () => {
    setPlaying(false);
    setActiveId(null);
    lastSample.current = null;
    lastConfiguration.current = null;
    lastEventId.current = Math.max(0, ...advisories.map((e) => e.id));
    setArchive(
      archiveFrom(
        [],
        [{ at: Date.now(), kind: 'recording', label: 'Recording started', detail: '10 Hz live FDR capture' }],
        t.aircraftIcao
      )
    );
    setIndex(0);
    setEvFilter('all');
    setSideTab('events');
    setRecording(true);
  };

  const stop = () => {
    setRecording(false);
    const finalized: FlightArchive = {
      ...archive,
      events: [...archive.events, { at: Date.now(), kind: 'recording' as const, label: 'Recording stopped', detail: 'Saved to local archive' }],
    };
    setArchive(finalized);
    void persistArchive(finalized);
  };

  const dropMarker = () => {
    const markAt = recording ? Date.now() : (current?.at ?? Date.now());
    const refSample = recording ? archive.samples.at(-1) : current;
    const summary = refSample
      ? `IAS ${fmtUnit(refSample.ias, ' KT', 0)} · ALT ${fmtUnit(refSample.alt, ' FT', 0)}`
      : 'Manual event marker';
    const next: FlightArchive = {
      ...archive,
      events: [...archive.events, { at: markAt, kind: 'recording' as const, label: 'FDR event mark', detail: summary }].slice(-5000),
    };
    setArchive(next);
    if (!recording && activeId) {
      const existing = savedList.find((m) => m.id === activeId);
      void persistArchive(next, { id: activeId, name: existing?.name });
    }
  };

  const openSaved = async (id: string) => {
    if (recording) return;
    const rec = await getSavedArchive(id);
    if (!rec) return;
    setPlaying(false);
    setArchive(rec.archive);
    setActiveId(rec.meta.id);
    setIndex(0);
    setEvFilter('all');
    setImportError('');
  };

  const removeSaved = async (id: string) => {
    await deleteSavedArchive(id);
    setSavedList((prev) => prev.filter((m) => m.id !== id));
    if (activeId === id) {
      setActiveId(null);
      setArchive(archiveFrom([], [], null));
      setIndex(0);
    }
  };

  const clearView = () => {
    setPlaying(false);
    setRecording(false);
    setActiveId(null);
    lastSample.current = null;
    setArchive(archiveFrom([], [], null));
    setIndex(0);
    setImportError('');
  };

  const stepFrame = (delta: number) => {
    if (!archive.samples.length) return;
    setPlaying(false);
    setIndex((prev) => Math.max(0, Math.min(archive.samples.length - 1, prev + delta)));
  };

  const csv = () => {
    const lines = [
      'timestamp,ias_kt,alt_ft,vs_fpm,bank_deg,pitch_deg,n1_left_pct,n1_right_pct,egt_left_c,egt_right_c,throttle_ratio,flap_ratio,risk,gear,autopilot,lat_deg,lon_deg,load_g,aoa_deg',
    ];
    for (const p of archive.samples)
      lines.push(
        [
          new Date(p.at).toISOString(),
          p.ias, p.alt, p.vs, p.bank, p.pitch,
          p.n1l, p.n1r, p.egtl, p.egtr,
          p.throttle, p.flap, p.risk, p.gear, p.ap,
          p.lat ?? '', p.lon ?? '', p.g ?? '', p.aoa ?? '',
        ]
          .map((x) => x ?? '')
          .join(',')
      );
    exportFile('xplane-flight-record.csv', lines.join('\r\n'), 'text/csv');
  };

  const icaoTag = archive.aircraftIcao && archive.aircraftIcao !== 'DEMO' ? ` · ${archive.aircraftIcao}` : '';
  const statusTag = importing
    ? 'IMPORTING…'
    : recording
      ? `REC 10HZ · ${archive.samples.length}`
      : archive.samples.length
        ? `${archive.samples.length} SAMPLES${icaoTag}${activeId ? ' · SAVED' : ''}`
        : 'STANDBY';

  const posText =
    finite(current?.lat) && finite(current?.lon)
      ? `${current.lat.toFixed(3)}°, ${current.lon.toFixed(3)}°`
      : '—';

  const cursorRows: [string, string][] = [
    ['PITCH · BANK', `${fmtUnit(current?.pitch, '°', 1)} · ${fmtUnit(current?.bank, '°', 1)}`],
    ['G-LOAD · AOA', `${fmtUnit(current?.g, ' G', 2)} · ${fmtUnit(current?.aoa, '°', 1)}`],
    ['EGT (L / R)', `${fmtUnit(current?.egtl, '°', 0)} / ${fmtUnit(current?.egtr, '°', 0)}`],
    ['THR · FLAP', `${pct(current?.throttle)} · ${pct(current?.flap)}`],
    ['GEAR · AP', `${current?.gear == null ? '—' : current.gear > 0.5 ? 'DN' : 'UP'} · ${current?.ap == null ? '—' : current.ap > 0.5 ? 'ON' : 'OFF'}`],
    ['POSITION', posText],
    ['FRAME', archive.samples.length ? `${currentIndex + 1} / ${archive.samples.length}` : '—'],
  ];

  return (
    <section className="xmc-fdr-deck" aria-label="Flight data recorder">
      <div className="xmc-fdr-bar">
        <div className="xmc-fdr-bar-left">
          <button type="button" className="xmc-fdr-btn is-rec" disabled={recording || importing} onClick={start}>
            <Circle size={10} fill="currentColor" /> REC
          </button>
          <button type="button" className="xmc-fdr-btn" disabled={!recording} onClick={stop}>
            <Square size={10} fill="currentColor" /> STOP
          </button>
          <button type="button" className="xmc-fdr-btn" disabled={!recording && !archive.samples.length} onClick={dropMarker}>
            <Flag size={11} /> MARK
          </button>
          <button type="button" className="xmc-fdr-btn" disabled={recording || (!archive.samples.length && !archive.events.length)} onClick={clearView}>
            <X size={11} /> CLEAR
          </button>
          <span className={`xmc-fdr-status${recording ? ' is-live' : ''}`}>{statusTag}</span>
        </div>
        <div className="xmc-fdr-bar-right">
          <label className="xmc-fdr-btn xmc-fdr-import" title="Import FDR JSON or XMC .jsonl / .jsonl.gz flight package">
            <Upload size={11} /> IMPORT
            <input type="file" accept=".json,.jsonl,.gz,.partial,application/json" disabled={recording || importing} onChange={onImport} />
          </label>
          <button type="button" className="xmc-fdr-btn" disabled={!archive.samples.length} onClick={() => exportFile('xplane-flight-record.json', JSON.stringify(archive, null, 2))}>
            <Download size={11} /> JSON
          </button>
          <button type="button" className="xmc-fdr-btn" disabled={!archive.samples.length} onClick={csv}>
            <Download size={11} /> CSV
          </button>
        </div>
      </div>

      {importError && <div role="alert" className="xmc-fdr-error">{importError}</div>}

      <div className="xmc-fdr-main">
        <div className="xmc-fdr-stage">
          <div className="xmc-fdr-kpis">
            {[
              ['DURATION', fmtDur(stats.durationSeconds)],
              ['IAS MAX', `${value(stats.maxIas, 1)} KT`],
              ['ALT MAX', `${value(stats.maxAltitude, 0)} FT`],
              ['BANK |MAX|', `${value(stats.maxAbsoluteBank, 1)}°`],
              ['V/S |MAX|', `${value(stats.maxAbsoluteVerticalSpeed, 0)} FPM`],
              ['N1 ASYM', `${value(stats.meanN1Asymmetry, 1)}%`],
            ].map(([k, v]) => (
              <div key={k}><small>{k}</small><strong>{v}</strong></div>
            ))}
          </div>

          <ReplayTracks
            archive={archive}
            index={currentIndex}
            onSeek={(idx) => {
              setPlaying(false);
              setIndex(idx);
            }}
          />

          <div className="xmc-fdr-transport">
            <button
              type="button"
              className="xmc-fdr-btn is-play"
              disabled={recording || archive.samples.length < 2}
              onClick={() => {
                if (index >= archive.samples.length - 1) setIndex(0);
                setPlaying((p) => !p);
              }}
            >
              {playing ? <Pause size={12} /> : <Play size={12} />}
              {playing ? 'PAUSE' : 'PLAY'}
            </button>
            <button type="button" className="xmc-fdr-btn" disabled={!archive.samples.length || currentIndex === 0} onClick={() => stepFrame(-1)} aria-label="Previous frame">
              <ChevronLeft size={13} />
            </button>
            <button type="button" className="xmc-fdr-btn" disabled={!archive.samples.length || currentIndex >= archive.samples.length - 1} onClick={() => stepFrame(1)} aria-label="Next frame">
              <ChevronRight size={13} />
            </button>
            <button
              type="button"
              className="xmc-fdr-btn"
              disabled={!archive.samples.length}
              onClick={() => {
                setPlaying(false);
                setIndex(0);
              }}
              aria-label="Rewind"
            >
              <RotateCcw size={12} />
            </button>
            <select
              className="xmc-fdr-rate"
              aria-label="Playback rate"
              value={playSpeed}
              onChange={(e: ChangeEvent<HTMLSelectElement>) => setPlaySpeed(Number(e.target.value))}
            >
              {[0.5, 1, 2, 4].map((r) => (
                <option key={r} value={r}>{r}×</option>
              ))}
            </select>
            <input
              className="xmc-fdr-scrubber"
              aria-label="Replay position"
              type="range"
              min="0"
              max={Math.max(0, archive.samples.length - 1)}
              value={currentIndex}
              disabled={!archive.samples.length}
              onChange={(e: ChangeEvent<HTMLInputElement>) => {
                setPlaying(false);
                setIndex(Number(e.target.value));
              }}
            />
            <span className="xmc-fdr-clock">{current ? formatTime(current.at) : '—'}</span>
          </div>
        </div>

        <aside className="xmc-fdr-side">
          <div className="xmc-fdr-card xmc-fdr-events-card">
            <div className="xmc-fdr-side-tabs" role="group" aria-label="FDR inspector">
              <button type="button" aria-pressed={sideTab === 'events'} onClick={() => setSideTab('events')}>
                EVENTS ({archive.events.length})
              </button>
              <button type="button" aria-pressed={sideTab === 'archives'} onClick={() => setSideTab('archives')}>
                ARCHIVES ({savedList.length})
              </button>
            </div>

            {sideTab === 'events' ? (
              <>
                <div className="xmc-fdr-filters" role="group" aria-label="Event filter">
                  {([
                    ['all', 'ALL'],
                    ['advisory', 'CAS'],
                    ['configuration', 'CFG'],
                    ['phase', 'PHASE'],
                    ['recording', 'MARK'],
                  ] as const).map(([k, lbl]) => (
                    <button key={k} type="button" aria-pressed={evFilter === k} onClick={() => setEvFilter(k)}>
                      {lbl}
                    </button>
                  ))}
                </div>
                <div className="xmc-fdr-event-list">
                  {filteredEvents.length ? (
                    filteredEvents.map((e, i) => (
                      <button
                        key={`${e.at}-${i}`}
                        type="button"
                        className={`xmc-fdr-ev is-${e.kind}`}
                        onClick={() => {
                          const idx = archive.samples.findIndex((s) => s.at >= e.at);
                          setPlaying(false);
                          setIndex(idx < 0 ? Math.max(0, archive.samples.length - 1) : idx);
                        }}
                      >
                        <time>{formatTime(e.at)}</time>
                        <div>
                          <strong>{e.label}</strong>
                          <small>{e.detail}</small>
                        </div>
                      </button>
                    ))
                  ) : (
                    <div className="xmc-fdr-empty">
                      {archive.events.length ? 'No events in this filter.' : 'Start REC or IMPORT (.json / .jsonl / .gz).'}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="xmc-fdr-event-list">
                {savedList.length ? (
                  savedList.map((m) => (
                    <div key={m.id} className={`xmc-fdr-saved-row${activeId === m.id ? ' is-active' : ''}`}>
                      <button type="button" className="xmc-fdr-saved-open" disabled={recording} onClick={() => void openSaved(m.id)}>
                        <strong>{m.name}</strong>
                        <small>{fmtDur(m.durationSeconds)} · {m.sampleCount} pts · {m.eventCount} ev</small>
                      </button>
                      <button
                        type="button"
                        className="xmc-fdr-saved-del"
                        aria-label={`Delete ${m.name}`}
                        disabled={recording}
                        onClick={() => void removeSaved(m.id)}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))
                ) : (
                  <div className="xmc-fdr-empty">No saved sorties yet. Stopped recordings and imports are saved locally.</div>
                )}
              </div>
            )}
          </div>

          <div className="xmc-fdr-card xmc-fdr-readout-card">
            <div className="xmc-syn-head">
              <h3>CURSOR READOUT</h3>
              <small>{current ? formatTime(current.at) : 'STANDBY'}</small>
            </div>
            <div className="xmc-fdr-readout-grid">
              {cursorRows.map(([k, v]) => (
                <div key={k}>
                  <span>{k}</span>
                  <strong>{v}</strong>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
