import { useEffect, useState } from 'react';
import type { useControlSocket } from '../../network/useControlSocket';

const fields = {
  flight: 'CALLSIGN',
  registration: 'REG',
  airline: 'AIRLINE',
  aircraft: 'TYPE',
  origin: 'DEP',
  destination: 'ARR',
};
const utc = (n: number) => new Date(n).toISOString().slice(11, 16);
export function FlightCatalog({
  socket,
  pairing,
  changeDay,
  day,
  disabled,
  open,
}: {
  socket: ReturnType<typeof useControlSocket>;
  pairing: string;
  changeDay: (day: string) => void;
  day: string;
  disabled: boolean;
  open: (key: string) => void;
}) {
  const { catalog: c, send } = socket;
  const [filters, setFilters] = useState<Record<string, string>>({ aircraft: 'B738' });
  const [complete, setComplete] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [pending, setPending] = useState(false);
  const job = c?.job,
    running = job?.state === 'running';
  function search(action = 'search', offset = 0) {
    if (send('flight-catalog', { ...filters, complete, day, action, offset, pairingCode: pairing.trim() }))
      setPending(true);
    setConfirm(false);
  }
  useEffect(() => {
    setPending(false);
  }, [c]);
  useEffect(() => {
    setConfirm(false);
  }, [day]);
  useEffect(() => {
    if (!running || disabled || pending) return;
    const timer = setTimeout(() => search('search', c?.offset), 3000);
    return () => clearTimeout(timer);
  }, [running, disabled, pending, c, day, filters, complete]);
  return (
    <form
      className="xc-search xmc-fixed-catalog"
      onSubmit={(e) => {
        e.preventDefault();
        search();
      }}
    >
      {c && c.days.length > 0 && (
        <select
          className="xc-days"
          aria-label="Saved UTC dates"
          value={day}
          onChange={(e) => changeDay(e.target.value)}
        >
          <option value="">All saved days</option>
          {day && !c.days.includes(day) && <option value={day}>Date · {day}</option>}
          {c.days.map((d) => (
            <option key={d} value={d}>
              Saved · {d}
            </option>
          ))}
        </select>
      )}
      <div className="xc-inputs xmc-cat-grid">
        {Object.entries(fields).map(([key, name]) => (
          <label key={key}>
            <small>{name}</small>
            <input
              aria-label={name}
              maxLength={64}
              placeholder={key === 'aircraft' ? 'B738' : 'ANY'}
              value={filters[key] ?? ''}
              onChange={(e) => setFilters({ ...filters, [key]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <label className="xc-complete">
        <input type="checkbox" checked={complete} onChange={(e) => setComplete(e.target.checked)} />
        Complete leg (TO + LDG)
      </label>
      <div className="xmc-btn-row">
        <button className="xlf-start" type="submit" disabled={disabled || pending}>
          Search local
        </button>
        <button
          type="button"
          className="xmc-btn-sec"
          disabled={disabled || pending || running || complete}
          onClick={() => search('online')}
        >
          Search online
        </button>
      </div>
      {running ? (
        <button type="button" className="xmc-btn-sec" onClick={() => search('cancel')}>
          Stop indexing {job.day}
        </button>
      ) : confirm ? (
        <div role="alert" className="xmc-confirm-box">
          <span>Index {day}? (multi-GB)</span>
          <div className="xmc-btn-row">
            <button type="button" className="xmc-btn-sec" disabled={disabled} onClick={() => search('index')}>Confirm</button>
            <button type="button" className="xmc-btn-sec" onClick={() => setConfirm(false)}>Cancel</button>
          </div>
        </div>
      ) : (
        <button type="button" className="xmc-btn-sec" disabled={disabled || !day || pending} onClick={() => setConfirm(true)}>
          Index archive ({day || 'UTC'})
        </button>
      )}
      {job && (
        <div className="xc-job" role="status">
          <b>{job.day} · {job.state}</b>
          <progress max={job.total || 1} value={job.bytes} />
          <small>{(job.bytes / 1e9).toFixed(2)} / {(job.total / 1e9).toFixed(2)} GB · {job.segments.toLocaleString()} seg</small>
          {job.error && <p role="alert">{job.error}</p>}
        </div>
      )}
      {c?.error ? (
        <p role="alert">{c.error}</p>
      ) : (
        c && (
          <div className="xmc-cat-results">
            <small>{c.count.toLocaleString()} SEGMENTS · {c.online ? 'FR24' : `${c.days.length} DAYS`}</small>
            {!c.count && <p>{c.online ? 'No online matches' : 'No local match'}</p>}
            <div className="xlf-results">
              {c.rows.map((r) => (
                <button
                  className="xc-row"
                  key={r.key}
                  type="button"
                  disabled={disabled}
                  onClick={() => open(r.key)}
                >
                  <strong>{r.callsign} · {r.aircraft}</strong>
                  <span>{r.origin || '?'} → {r.destination || '?'}</span>
                  <small>{utc(r.start)}Z · {r.registration || '—'} · {Math.ceil((r.end - r.start) / 60000)}m</small>
                </button>
              ))}
            </div>
            {c.count > 30 && (
              <div className="xmc-btn-row">
                <button className="xmc-btn-sec" disabled={!c.offset || disabled} type="button" onClick={() => search('search', c.offset - 30)}>Prev</button>
                <button className="xmc-btn-sec" type="button" disabled={c.offset + 30 >= c.count || disabled} onClick={() => search('search', c.offset + 30)}>Next</button>
              </div>
            )}
          </div>
        )
      )}
    </form>
  );
}
