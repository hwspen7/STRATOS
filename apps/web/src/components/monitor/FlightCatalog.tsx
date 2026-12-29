import { useEffect, useState } from 'react';
import type { useControlSocket } from '../../network/useControlSocket';

const fields = {
  flight: 'Flight or callsign',
  registration: 'Registration',
  airline: 'Airline name or code',
  aircraft: 'Aircraft ICAO',
  origin: 'From · airport or city',
  destination: 'To · airport or city',
};
const utc = (n: number) => new Date(n).toISOString().slice(0, 16).replace('T', ' ');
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
      className="xc-search"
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
          {day && !c.days.includes(day) && <option value={day}>Selected date · {day}</option>}
          {c.days.map((d) => (
            <option key={d} value={d}>
              Saved · {d}
            </option>
          ))}
        </select>
      )}
      <div className="xc-inputs">
        {Object.entries(fields).map(([key, name]) => (
          <label key={key}>
            <small>{name}</small>
            <input
              aria-label={name}
              maxLength={64}
              placeholder={key === 'aircraft' ? 'All types' : 'Any'}
              value={filters[key] ?? ''}
              onChange={(e) => setFilters({ ...filters, [key]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <label className="xc-complete">
        <input type="checkbox" checked={complete} onChange={(e) => setComplete(e.target.checked)} />
        Both takeoff and landing observed
      </label>
      <button className="xlf-start" type="submit" disabled={disabled || pending}>
        Search saved flights
      </button>
      {running ? (
        <button type="button" onClick={() => search('cancel')}>
          Stop indexing {job.day}
        </button>
      ) : confirm ? (
        <div role="alert">
          Index {day}? Several GB download / disk space.
          <button type="button" disabled={disabled} onClick={() => search('index')}>
            Download and index
          </button>
          <button type="button" onClick={() => setConfirm(false)}>
            Cancel
          </button>
        </div>
      ) : (
        <button type="button" disabled={disabled || !day || pending} onClick={() => setConfirm(true)}>
          Index worldwide archive for this day
        </button>
      )}
      <section className="xmc-expanded">
        <h3 className="xmc-section-heading">Online flight numbers · optional</h3>
        <small>Flightradar24 · may use credits</small>
        <button
          type="button"
          disabled={disabled || pending || running || complete}
          onClick={() => search('online')}
        >
          Search online · up to 30
        </button>
      </section>
      {job && (
        <div className="xc-job" role="status">
          <b>
            {job.day} · {job.state}
          </b>
          <progress max={job.total || 1} value={job.bytes} />
          <small>
            {(job.bytes / 1e9).toFixed(2)} / {(job.total / 1e9).toFixed(2)} GB ·{' '}
            {job.segments.toLocaleString()} segments · {job.skipped} skipped
          </small>
          {job.error && <p role="alert">{job.error}</p>}
        </div>
      )}
      {c?.error ? (
        <p role="alert">{c.error}</p>
      ) : (
        c && (
          <>
            <small>
              {c.count.toLocaleString()} {c.count === 1 ? 'SEGMENT' : 'SEGMENTS'} ·{' '}
              {c.online
                ? 'FLIGHTRADAR24'
                : c.days.length + (c.days.length === 1 ? ' SAVED DAY' : ' SAVED DAYS')}
            </small>
            {!c.count && (
              <p>
                {c.online
                  ? 'No matching flight summaries.'
                  : 'No local match'}
              </p>
            )}
            <div className="xlf-results">
              {c.rows.map((r) => (
                <button
                  className="xc-row"
                  key={r.key}
                  type="button"
                  disabled={disabled}
                  onClick={() => open(r.key)}
                >
                  <strong>
                    {r.callsign} {r.number && (c.online ? '· ' : '· ≈') + r.number} · {r.aircraft}
                  </strong>
                  <span>
                    {r.origin || '?'} → {r.destination || '?'}
                  </span>
                  <small>
                    {utc(r.start)} UTC · {r.registration} · {Math.ceil((r.end - r.start) / 60000)} min
                  </small>
                  <small className={r.departure && r.arrival ? 'xlf-confirmed' : ''}>
                    {c.online
                      ? 'Open provider track · uses credits'
                      : (r.departure && r.arrival ? 'Takeoff + landing' : 'Partial coverage') +
                        ' · gap ≤ ' +
                        Math.ceil(r.maxGap) +
                        ' s'}
                  </small>
                </button>
              ))}
            </div>
            {c.count > 30 && (
              <div className="xc-inputs">
                <button
                  disabled={!c.offset || disabled}
                  type="button"
                  onClick={() => search('search', c.offset - 30)}
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={c.offset + 30 >= c.count || disabled}
                  onClick={() => search('search', c.offset + 30)}
                >
                  Next
                </button>
              </div>
            )}
          </>
        )
      )}
      <footer>
        <a href="https://ourairports.com/data/">OurAirports</a> ·{' '}
        <a href="https://openflights.org/data.php">OpenFlights</a> · ODbL
      </footer>
    </form>
  );
}
