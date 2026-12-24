import { useEffect, useMemo, useState } from 'react';
import { Scissors, Award, Clock, CheckCircle, ArrowLeft, ChevronRight, Users, Search } from 'lucide-react';
import { api } from '../../lib/api';
import {
  LOG_PERIODS, periodWindow, previousWindow, withinWindow,
  worksOnJob, scoresForTailor, changeAgainst, changeLabel, todayIso, tailorFinishedAt, tailorDueDateOf, tailorTiming,
  tailorPiecesOnItem, tailorPiecesOnJob, pieceShareLabel,
} from '../../utils/oms';
import { downloadCsv, csvStamp } from '../../utils/csv';
import { TargetHistory } from '../../components/oms/TailorTargets';
import WeekLogDetails from '../../components/oms/WeekLogDetails';

// Production could see what was on the board today but nothing about how a
// tailor had been doing. This reads a period — week, month, quarter, year or a
// range of your own — and reports it per tailor, and per department.

const READY = ['Ready', 'Ready for Collection', 'Completed'];

const departmentsOf = (person = {}) => [...new Set([
  ...(Array.isArray(person.tailorDepartments) ? person.tailorDepartments : []),
  person.tailorDepartment,
].filter(Boolean))];

const departmentLabel = (person) => departmentsOf(person).join(', ') || 'No department';

// How a tailor did over one window: what they finished, how it was marked, and
// whether it landed by the date Production gave them.
// A tailor's work is finished when their own department is marked ready, not
// when the order as a whole is confirmed, and it is timed from then.
const measure = (jobs, tailorName, tailorDepartments = []) => {
  const mine = jobs.filter((job) => worksOnJob(job, tailorName));
  const finishedAt = (job) => tailorFinishedAt(job, tailorName, tailorDepartments);
  // Finished is the orders whose status is Ready, and still in hand is the rest of
  // the list, so the figures always agree with the statuses shown beneath them.
  const finished = mine.filter((job) => READY.includes(job.status));
  const scores = finished.flatMap((job) => scoresForTailor(job, tailorName, tailorDepartments));
  // Finished and in hand are counted in garment pieces, like the weekly target.
  const pieces = (list) => list.reduce((sum, job) => sum + tailorPiecesOnJob(job, tailorName, tailorDepartments), 0);
  // Against the date Production gave this tailor for their own department.
  const dueFor = (job) => tailorDueDateOf(job, tailorName, tailorDepartments);
  const dated = finished.filter((job) => dueFor(job));
  const onTime = dated.filter((job) => (finishedAt(job) || new Date(job.updatedAt)) <= new Date(`${dueFor(job)}T23:59:59`));
  return {
    finished: pieces(finished),
    inHand: pieces(mine) - pieces(finished),
    // An unscored tailor is not a tailor who scored zero.
    average: scores.length ? scores.reduce((sum, score) => sum + score, 0) / scores.length : null,
    scored: scores.length,
    onTimePercent: dated.length ? Math.round((onTime.length / dated.length) * 100) : null,
  };
};

const Figure = ({ label, value, detail, tone = 'plain' }) => (
  <div className={`tailor-figure ${tone}`}>
    <small>{label}</small>
    <strong>{value}</strong>
    {detail ? <span>{detail}</span> : null}
  </div>
);

export default function TailorReportsPage({ mode = 'list', productionJobs = [] }) {
  const [staff, setStaff] = useState([]);
  // 'loading' until the staff list arrives; a failure is not an empty list.
  const [staffStatus, setStaffStatus] = useState('loading');
  const [staffTry, setStaffTry] = useState(0);
  const [period, setPeriod] = useState('week');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState(todayIso());
  const [openTailor, setOpenTailor] = useState(null);
  // The week whose finished jobs are open in the pop-up.
  const [openWeek, setOpenWeek] = useState('');
  // The list is narrowed to the tailors whose name matches what is typed, as it is typed.
  const [search, setSearch] = useState('');

  useEffect(() => {
    let cancelled = false;
    let timer;
    api.get('/oms/staff')
      .then((response) => {
        if (cancelled) return;
        setStaff(response.data?.data?.staffUsers || []);
        setStaffStatus('ready');
      })
      .catch(() => {
        if (cancelled) return;
        // Once on its own, a little later, before asking the reader to.
        setStaffStatus((current) => (current === 'ready' ? current : 'failed'));
        if (staffTry < 2) timer = globalThis.setTimeout(() => { setStaffStatus('loading'); setStaffTry((n) => n + 1); }, 3000);
      });
    return () => { cancelled = true; globalThis.clearTimeout(timer); };
  }, [staffTry]);

  const tailors = useMemo(
    () => staff.filter((person) => person.role === 'tailor' && person.status === 'active'),
    [staff]
  );

  const window = periodWindow(period === 'custom' && !from ? 'month' : period, from, to);
  // Finished work is dated by the day it was marked ready, as the weekly target
  // dates it; open work by its last movement.
  const datedAt = (job) => job.readyAt || job.updatedAt;
  const jobsInWindow = withinWindow(productionJobs, datedAt, window);
  const jobsBefore = withinWindow(productionJobs, datedAt, previousWindow(window));

  const rows = tailors.map((person) => ({
    person,
    now: measure(jobsInWindow, person.displayName, departmentsOf(person)),
    before: measure(jobsBefore, person.displayName, departmentsOf(person)),
  })).sort((a, b) => b.now.finished - a.now.finished);

  const byDepartment = rows.reduce((groups, row) => {
    const departments = departmentsOf(row.person);
    (departments.length ? departments : ['No department']).forEach((department) => {
      groups[department] = [...(groups[department] || []), row];
    });
    return groups;
  }, {});

  const wanted = search.trim().toLowerCase();
  const shownRows = wanted ? rows.filter(({ person }) => String(person.displayName || '').toLowerCase().includes(wanted)) : rows;

  const periodLabel = LOG_PERIODS.find(([key]) => key === period)?.[1] || 'Period';

  const exportReport = () => downloadCsv(
    `twif-tailor-${mode}-${csvStamp()}.csv`,
    ['Tailor', 'Department', 'Grade', 'Finished', 'Still in hand', 'Average score', 'Scores given', 'On time %'],
    rows.map(({ person, now }) => [
      person.displayName, departmentLabel(person), person.tailorGrade || '',
      now.finished, now.inHand,
      now.average === null ? 'Not scored' : now.average.toFixed(1),
      now.scored,
      now.onTimePercent === null ? 'No dated work' : now.onTimePercent,
    ])
  );

  // One tailor's own log, reached from the list.
  if (openTailor) {
    const row = rows.find(({ person }) => person.id === openTailor.id);
    const mine = jobsInWindow.filter((job) => worksOnJob(job, openTailor.displayName));
    return (
      <div className="os-page">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#8a7a6a' }}>
          <button
            type="button"
            onClick={() => { setOpenTailor(null); setOpenWeek(''); }}
            style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'none', border: 'none', color: '#5a4e42', cursor: 'pointer', fontSize: 13, padding: 0, fontWeight: 500 }}
          >
            <ArrowLeft size={14} /> Tailor list
          </button>
          <ChevronRight size={12} />
          <span>{openTailor.displayName}</span>
        </div>

        <div className="os-page-header">
          <div className="os-page-title">
            <Scissors size={22} strokeWidth={1.6} style={{ color: '#c97b08' }} />
            <div>
              <h2>{openTailor.displayName}</h2>
              <p>{departmentLabel(openTailor)} · Grade {openTailor.tailorGrade || '—'}</p>
            </div>
          </div>
        </div>

        <div className="os-card">
          <div className="os-card-body"><TargetHistory staffId={openTailor.id} title="Weekly Target Record" onOpenWeek={setOpenWeek} /></div>
        </div>

        <PeriodBar {...{ period, setPeriod, from, setFrom, to, setTo }} />

        <div className="tailor-figures">
          <Figure label={`Finished this ${periodLabel.toLowerCase()}`} value={row?.now.finished ?? 0} tone="green" />
          <Figure label="Still in hand" value={row?.now.inHand ?? 0} tone="gold" />
          <Figure
            label="Average score"
            value={row?.now.average === null || row?.now.average === undefined ? '—' : `${row.now.average.toFixed(1)} / 10`}
            detail={row?.now.scored ? `${row.now.scored} score${row.now.scored === 1 ? '' : 's'} given` : 'Nothing scored yet'}
            tone="blue"
          />
          <Figure
            label="On time"
            value={row?.now.onTimePercent === null || row?.now.onTimePercent === undefined ? '—' : `${row.now.onTimePercent}%`}
            detail="Against the date Production set"
            tone="purple"
          />
        </div>

        <div className="os-card">
          <div className="os-card-head">
            <CheckCircle size={16} strokeWidth={1.5} style={{ color: '#2a7d4f' }} />
            <div><strong>Work in this period</strong><p>Every order {openTailor.displayName} touched</p></div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="tailor-log-table">
              <thead>
                <tr>{['Order', 'Customer', 'Garment', 'Status', 'Due to Production', 'Score'].map((heading) => (
                  <th key={heading}>{heading}</th>
                ))}</tr>
              </thead>
              <tbody>
                {mine.length ? mine.map((job) => {
                  const scores = scoresForTailor(job, openTailor.displayName, departmentsOf(openTailor));
                  const dueDate = tailorDueDateOf(job, openTailor.displayName, departmentsOf(openTailor));
                  // Only for work marked Ready: when this tailor marked it, against the date they were given.
                  const timing = READY.includes(job.status)
                    ? tailorTiming(tailorFinishedAt(job, openTailor.displayName, departmentsOf(openTailor)) || job.updatedAt, dueDate)
                    : null;
                  return (
                    <tr key={job.id || job.invoiceNumber}>
                      <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{job.invoiceNumber}</td>
                      <td>{job.customer}</td>
                      <td>{(job.items?.length ? job.items : [job])
                        .filter((item) => !item.tailors?.length || item.tailors.includes(openTailor.displayName))
                        .map((item) => {
                          const share = pieceShareLabel(tailorPiecesOnItem(item, openTailor.displayName, departmentsOf(openTailor)) || Number(item.pieces) || 1, item.pieces);
                          return share ? `${item.item || 'Item'} (${share})` : item.item;
                        }).filter(Boolean).join(', ') || job.item || '—'}</td>
                      <td>{job.status}</td>
                      <td>
                        {dueDate ? new Date(`${dueDate}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) : 'Not set'}
                        {timing ? <small className={`task-timing ${timing === 'Delayed' ? 'is-late' : 'is-on-time'}`} style={{ marginLeft: 8 }}>{timing}</small> : null}
                      </td>
                      <td>{scores.length ? `${scores.join(', ')} / 10` : '—'}</td>
                    </tr>
                  );
                }) : (
                  <tr><td colSpan={6} style={{ textAlign: 'center', padding: 30, color: '#8a7a6a' }}>Nothing in this period.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
        {openWeek ? <WeekLogDetails weekStart={openWeek} staffId={openTailor.id} onClose={() => setOpenWeek('')} /> : null}
      </div>
    );
  }

  return (
    <div className="os-page">
      <div className="os-page-header">
        <div className="os-page-title">
          {mode === 'performance' ? <Award size={22} strokeWidth={1.6} style={{ color: '#c97b08' }} /> : <Users size={22} strokeWidth={1.6} style={{ color: '#c97b08' }} />}
          <div>
            <h2>{mode === 'performance' ? 'Tailor Performance' : 'Tailor List'}</h2>
            <p>{mode === 'performance'
              ? 'How each department is doing, and everyone in it'
              : 'Every tailor, and the log behind their figures'}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={exportReport}
          disabled={!rows.length}
          style={{
            display: 'flex', alignItems: 'center', gap: 7, padding: '9px 16px',
            background: rows.length ? '#1a1611' : '#ddd5c8', color: '#fff', border: 'none',
            borderRadius: 8, fontSize: 13, fontWeight: 600, fontFamily: 'inherit',
            cursor: rows.length ? 'pointer' : 'not-allowed',
          }}
        >Export</button>
      </div>

      <PeriodBar {...{ period, setPeriod, from, setFrom, to, setTo }} />

      {!tailors.length ? (
        <div className="os-card" style={{ padding: 40, textAlign: 'center', color: '#8a7a6a' }} role={staffStatus === 'ready' ? undefined : 'status'}>
          {staffStatus === 'loading' ? 'Loading tailors…' : staffStatus === 'failed' ? (
            <>The tailors could not be loaded.{' '}
              <button type="button" onClick={() => { setStaffStatus('loading'); setStaffTry((n) => n + 1); }} style={{ background: 'none', border: 'none', padding: 0, color: '#c97b08', fontWeight: 700, cursor: 'pointer', textDecoration: 'underline' }}>Try again</button>
            </>
          ) : 'No tailors on the staff list yet.'}
        </div>
      ) : mode === 'performance' ? (
        Object.entries(byDepartment).map(([department, group]) => {
          const finished = group.reduce((sum, row) => sum + row.now.finished, 0);
          const before = group.reduce((sum, row) => sum + row.before.finished, 0);
          const scored = group.flatMap(({ person }) => jobsInWindow.flatMap((job) => scoresForTailor(job, person.displayName, departmentsOf(person))));
          return (
            <div className="os-card" key={department}>
              <div className="os-card-head">
                <Scissors size={16} strokeWidth={1.5} style={{ color: '#c97b08' }} />
                <div>
                  <strong>{department}</strong>
                  <p>{group.length} tailor{group.length === 1 ? '' : 's'} · {finished} finished{
                    changeLabel(changeAgainst(finished, before), 'the period before')
                      ? ` · ${changeLabel(changeAgainst(finished, before), 'the period before')}`
                      : ''
                  }</p>
                </div>
                <span className="tailor-dept-score">
                  {scored.length
                    ? `★ ${(scored.reduce((sum, score) => sum + score, 0) / scored.length).toFixed(1)} / 10`
                    : 'Not scored'}
                </span>
              </div>
              <div className="os-card-body" style={{ padding: 0 }}>
                <TailorTable rows={group} onOpen={setOpenTailor} />
              </div>
            </div>
          );
        })
      ) : (
        <div className="os-card">
          <div className="tailor-search">
            <Search size={14} strokeWidth={1.8} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search tailors by name…"
              aria-label="Search tailors by name"
            />
          </div>
          {shownRows.length ? (
            <TailorTable rows={shownRows} onOpen={setOpenTailor} />
          ) : (
            <p className="tailor-search-empty">No tailor matches &ldquo;{search.trim()}&rdquo;.</p>
          )}
        </div>
      )}
    </div>
  );
}

function PeriodBar({ period, setPeriod, from, setFrom, to, setTo }) {
  return (
    <div className="tailor-period">
      <nav>
        {LOG_PERIODS.map(([key, label]) => (
          <button
            type="button"
            key={key}
            className={period === key ? 'is-on' : ''}
            onClick={() => setPeriod(key)}
          >{label}</button>
        ))}
      </nav>
      {period === 'custom' ? (
        <div className="tailor-period-range">
          <label className="os-field">
            <span>From</span>
            <input type="date" value={from} max={to} onChange={(event) => setFrom(event.target.value)} />
          </label>
          <label className="os-field">
            <span>To</span>
            <input type="date" value={to} min={from} max={todayIso()} onChange={(event) => setTo(event.target.value)} />
          </label>
          {!from ? <span className="tailor-period-hint">Pick a start date — until then this month is shown.</span> : null}
        </div>
      ) : null}
    </div>
  );
}

function TailorTable({ rows, onOpen }) {
  return (
    <div style={{ overflowX: 'auto' }}>
      <table className="tailor-log-table">
        <thead>
          <tr>{['Tailor', 'Department', 'Grade', 'Finished', 'In hand', 'Average', 'On time', ''].map((heading) => (
            <th key={heading}>{heading}</th>
          ))}</tr>
        </thead>
        <tbody>
          {rows.map(({ person, now, before }) => {
            const change = changeAgainst(now.finished, before.finished);
            return (
              <tr key={person.id}>
                <td><strong>{person.displayName}</strong></td>
                <td>{departmentLabel(person)}</td>
                <td>{person.tailorGrade || '—'}</td>
                <td>
                  {now.finished}
                  {change ? <small className={change.up ? 'up' : 'down'}>{change.up ? '↑' : '↓'} {Math.abs(change.percent).toFixed(0)}%</small> : null}
                </td>
                <td>{now.inHand}</td>
                <td>{now.average === null ? <span style={{ color: '#8a7a6a' }}>Not scored</span> : `${now.average.toFixed(1)} / 10`}</td>
                <td>{now.onTimePercent === null ? <span style={{ color: '#8a7a6a' }}>—</span> : `${now.onTimePercent}%`}</td>
                <td>
                  <button type="button" className="tailor-open" onClick={() => onOpen(person)}>
                    <Clock size={12} /> Log
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
