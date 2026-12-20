import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { pieceShareLabel, useDepartments } from '../../utils/oms';
import { departmentConfig } from '../../config/departmentFields';
import { weekRangeLabel } from './TailorTargets';

// One week of a tailor's own log, opened: every job they finished in it, with the
// order, the department they worked, when it was finished and what was recorded
// against it. A tailor is only ever answered with their own jobs; Owner, Admin and
// Production Manager name the tailor whose log they have open.
const when = (value) => {
  const at = new Date(value);
  return Number.isNaN(at.valueOf()) ? '—' : at.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};
const day = (value) => (value ? new Date(`${String(value).slice(0, 10)}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }) : '—');

export default function WeekLogDetails({ weekStart, staffId, onClose }) {
  const departments = useDepartments();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setFailed(false);
    api.get('/oms/tailor-targets/me/jobs', { params: { week: weekStart, ...(staffId ? { staffId } : {}) } })
      .then((response) => { if (!cancelled) setData(response.data?.data || null); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [weekStart, staffId]);

  useEffect(() => {
    const onKey = (event) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const label = (key) => departmentConfig(departments, key)?.label || key;
  const jobs = data?.jobs || [];
  // The week's figure is garment pieces; a job is an order, which can be several pieces.
  const total = jobs.reduce((sum, job) => sum + (job.pieces || 1), 0);
  const orderCount = jobs.length;

  return (
    <div className="week-log-backdrop" onClick={onClose}>
      <div className="week-log-panel" role="dialog" aria-modal="true" aria-label={`Jobs completed, ${weekRangeLabel(weekStart)}`} onClick={(event) => event.stopPropagation()}>
        <header>
          <div>
            <h3>Jobs completed</h3>
            <p>{weekRangeLabel(weekStart)}{data ? ` · ${total} piece${total === 1 ? '' : 's'} on ${orderCount} order${orderCount === 1 ? '' : 's'}` : ''}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close">×</button>
        </header>
        <div className="week-log-body">
          {failed ? <p className="week-log-note">The jobs for this week could not be loaded.</p> : null}
          {!failed && !data ? <p className="week-log-note">Loading…</p> : null}
          {!failed && data && !jobs.length ? <p className="week-log-note">No jobs were recorded as finished this week.</p> : null}
          {jobs.map((job) => (
            <article className="week-log-job" key={job.invoiceNumber}>
              <div className="week-log-job-head">
                <div><strong>{job.customer}</strong><small>{job.invoiceNumber}{job.store ? ` · ${job.store}` : ''}</small></div>
                <span>{job.pieces || 1} piece{(job.pieces || 1) === 1 ? '' : 's'} · completed {when(job.completedAt)}</span>
              </div>
              {job.items.map((line, index) => (
                <div className="week-log-item" key={index}>
                  <h4>{line.item || 'Item'}{line.pieces > 1 ? ` × ${line.pieces} · ${pieceShareLabel(line.myPieces || line.pieces, line.pieces)}` : ''}{line.timing ? <b className={`week-log-timing ${line.timing === 'On Time' ? 'on-time' : 'delayed'}`}>{line.timing}</b> : null}</h4>
                  <dl>
                    <div><dt>Department</dt><dd>{line.departments.length ? line.departments.map((key) => (
                      <span key={key}>{label(key)}{line.departmentReadyAt[key] ? ` — marked ready ${when(line.departmentReadyAt[key])}` : ''}</span>
                    )) : '—'}</dd></div>
                    <div><dt>Fabric</dt><dd>{line.fabric || '—'}</dd></div>
                    {line.allocatedAt ? <div><dt>Allocated</dt><dd>{day(line.allocatedAt)}{line.weekPieces ? ` · ${line.weekPieces} piece${line.weekPieces === 1 ? '' : 's'} counted this week` : ''}</dd></div> : null}
                    <div><dt>Due date</dt><dd>{day(line.tailorDueDate || job.dueDate)}</dd></div>
                    {line.readyAt ? <div><dt>Marked ready</dt><dd>{when(line.readyAt)}</dd></div> : null}
                    {line.designNotes ? <div><dt>Design notes</dt><dd>{line.designNotes}</dd></div> : null}
                    {line.departments.flatMap((key) => (line.departmentNotes[key] ? [[key, line.departmentNotes[key]]] : [])).map(([key, note]) => (
                      <div key={`note-${key}`}><dt>Instructions · {label(key)}</dt><dd>{note}</dd></div>
                    ))}
                    {line.departments.flatMap((key) => {
                      const config = departmentConfig(departments, key);
                      return (config?.fields || [])
                        .filter((field) => line.departmentFields[key]?.[field.key])
                        .map((field) => [`${key}-${field.key}`, field.label, line.departmentFields[key][field.key]]);
                    }).map(([id, name, value]) => <div key={id}><dt>{name}</dt><dd>{value}</dd></div>)}
                  </dl>
                </div>
              ))}
              {job.productionNote ? <p className="week-log-production-note"><strong>Production note:</strong> {job.productionNote}</p> : null}
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
