import { useEffect, useState } from 'react';
import { CheckCircle, Clock, BarChart2, TrendingUp, Calendar, ChevronLeft, ChevronRight, HelpCircle, Award } from 'lucide-react';
import { Status } from '../../components/oms/Common';
import { worksOnJob, tailorJobStatus, LOG_PERIODS, periodWindow, todayIso, tailorTiming, tailorPiecesOnJob, pieceShareLabel } from '../../utils/oms';
import { api } from '../../lib/api';
import { MyTargetCard, TargetHistory, useMyTargetWeeks } from '../../components/oms/TailorTargets';
import WeekLogDetails from '../../components/oms/WeekLogDetails';

const SUMMARY_ITEMS = [
  { key: 'completed', icon: CheckCircle,  label: 'Jobs Completed',           tone: 'green'  },
  { key: 'progress',  icon: Clock,        label: 'In Progress',              tone: 'gold'   },
  { key: 'avg',       icon: BarChart2,    label: 'Avg. Completion Time',     tone: 'blue'   },
  { key: 'ontime',    icon: TrendingUp,   label: 'On-Time Delivery',         tone: 'purple' },
];

const toneStyle = {
  green:  { bg: '#f0faf4', iconBg: '#2a7d4f', text: '#2a7d4f' },
  gold:   { bg: '#fffbf0', iconBg: '#c97b08', text: '#7a6030' },
  blue:   { bg: '#eff6ff', iconBg: '#2563eb', text: '#1d4ed8' },
  purple: { bg: '#faf5ff', iconBg: '#7c3aed', text: '#6d28d9' },
};

export default function WeeklyLogPage({ currentRole, productionJobs = [] }) {
  // The arrows either side of the date did nothing, and the page showed every
  // job the tailor had ever been given whatever week it claimed to be showing.
  const [weeksBack, setWeeksBack] = useState(0);
  // A week was the only period on offer. The same log is now read over a month,
  // a quarter, a year, or a range of the tailor's own choosing.
  const [period, setPeriod] = useState('week');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState(todayIso());
  // The week (its Monday) whose individual jobs are open.
  const [openWeek, setOpenWeek] = useState('');

  const tailorName = currentRole?.name?.split(' (')[0] || '';
  // The weeks as the server counts them, for the target card and the week's total.
  const myWeeks = useMyTargetWeeks(Math.max(12, weeksBack + 3));
  const targetWeek = myWeeks ? myWeeks[period === 'week' ? weeksBack : 0] : null;
  const now = new Date();

  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7) - (weeksBack * 7));
  monday.setHours(0, 0, 0, 0);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);
  const dateLabel = weeksBack === 0
    ? 'This week'
    : `${monday.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })} – ${sunday.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}`;
  const periodLabel = period === 'week'
    ? dateLabel.toLowerCase()
    : (LOG_PERIODS.find(([key]) => key === period)?.[1] || 'period').toLowerCase();

  const assignedJobs = productionJobs.filter((order) => worksOnJob(order, tailorName));

  // A week is stepped through with the arrows; every other period is read as it
  // stands, so "this quarter" means the quarter we are in.
  const range = period === 'week'
    ? { start: monday, end: sunday }
    : periodWindow(period === 'custom' && !from ? 'month' : period, from, to);

  // Every completed-job figure on this page (the count under the target, the
  // list, the average and the on-time rate) is read from one place: the jobs the
  // server counts as finished by this tailor in the period, dated by the day
  // they were finished. The target card and the weekly chart are the server's
  // own weekly counts by the same rule, so they cannot disagree with the list.
  const mondayKey = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`;
  const rangeStart = range ? range.start.toISOString() : '';
  const rangeEnd = range ? range.end.toISOString() : '';
  const [log, setLog] = useState(null);
  useEffect(() => {
    let cancelled = false;
    setLog(null);
    const params = period === 'week' ? { week: mondayKey } : { from: rangeStart, to: rangeEnd };
    api.get('/oms/tailor-targets/me/jobs', { params })
      .then((response) => { if (!cancelled) setLog(response.data?.data?.jobs || []); })
      .catch(() => { if (!cancelled) setLog([]); });
    return () => { cancelled = true; };
  }, [period, mondayKey, rangeStart, rangeEnd]);

  const completedJobs = log || [];
  // Work still open is the tailor's current load whichever week is on screen.
  const myDepartments = [...(Array.isArray(currentRole?.tailorDepartments) ? currentRole.tailorDepartments : []), currentRole?.tailorDepartment].filter(Boolean);
  // The same reading My Tasks uses, so "In Progress" is the same number on both pages.
  const activeJobs = assignedJobs.filter((order) => tailorJobStatus(order, tailorName, myDepartments) === 'in_progress');
  // Counted in garment pieces, the same as the weekly target.
  const completedPieces = completedJobs.reduce((sum, job) => sum + (job.pieces || 1), 0);
  const activePieces = activeJobs.reduce((sum, job) => sum + tailorPiecesOnJob(job, tailorName, [...(Array.isArray(currentRole?.tailorDepartments) ? currentRole.tailorDepartments : []), currentRole?.tailorDepartment].filter(Boolean)), 0);

  // When each job was finished and how long it took: from the day the work was given
  // to the tailor to the day it was finished.
  const daysTaken = (job) => {
    const started = new Date(job.allocatedAt || job.completedAt);
    const finished = new Date(job.completedAt);
    return Number.isNaN(started.valueOf()) || Number.isNaN(finished.valueOf()) ? null : Math.max(1, Math.round((finished - started) / 86400000));
  };
  const taken = completedJobs.map(daysTaken).filter((days) => days !== null);
  const averageDays = taken.length ? taken.reduce((sum, days) => sum + days, 0) / taken.length : 0;

  // Measured against the date Production gave the tailor for their own
  // department, not the customer's delivery date, which is not the tailor's to
  // be judged on. A job with no date is left out rather than counted a success.
  const finishedBy = (job) => {
    // Where the item's pieces were shared among tailors, this tailor's own finish counts, not the department's.
    const marked = job.items.flatMap((line) => (line.tailorReadyAt ? [line.tailorReadyAt] : Object.values(line.departmentReadyAt || {}))).map((value) => new Date(value).getTime()).filter(Number.isFinite);
    return marked.length ? new Date(Math.max(...marked)) : new Date(job.completedAt);
  };
  const withDueDate = completedJobs.filter((job) => job.dueDate);
  // The same rule as the On Time / Delayed beside each job below, so the two cannot
  // disagree: a due date that arrives as a full timestamp is read by its date.
  const onTime = withDueDate.filter((job) => tailorTiming(finishedBy(job), job.dueDate) === 'On Time');

  // The weeks around the one on screen, as the server counts them. A week that
  // has not happened yet has no count to show, as opposed to none.
  const weekBuckets = [-2, -1, 0, 1, 2].map((offset) => {
    const start = new Date(monday);
    start.setDate(monday.getDate() + (offset * 7));
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);
    const known = myWeeks ? myWeeks[weeksBack - offset] : null;
    return { start, end, offset, jobs: start > now || !myWeeks || weeksBack - offset < 0 ? null : (known ? known.completed : 0) };
  });
  const bestWeek = Math.max(...weekBuckets.map((week) => week.jobs || 0));

  const summaryValues = {
    completed: log === null ? '…' : completedPieces,
    progress:  activePieces,
    avg:       taken.length ? `${averageDays.toFixed(1)} days` : '—',
    ontime:    withDueDate.length ? `${Math.round((onTime.length / withDueDate.length) * 100)}%` : '—',
  };

  return (
    <div className="os-page">

      {/* Page Header */}
      <div className="os-page-header">
        <div className="os-page-title">
          <Calendar size={22} strokeWidth={1.5} style={{ color: '#c97b08' }} />
          <div>
            <h2>My Log</h2>
            <p>Your completed work — {periodLabel}</p>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <nav className="tailor-period-inline">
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
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <input type="date" value={from} max={to} onChange={(event) => setFrom(event.target.value)} style={{ border: '1px solid #ddd5c8', borderRadius: 8, padding: '6px 9px', fontSize: 13 }} />
            <span style={{ color: '#8a7a6a' }}>→</span>
            <input type="date" value={to} min={from} max={todayIso()} onChange={(event) => setTo(event.target.value)} style={{ border: '1px solid #ddd5c8', borderRadius: 8, padding: '6px 9px', fontSize: 13 }} />
          </div>
        ) : null}
        {period === 'week' ? (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 2, padding: '3px 6px',
          border: '1px solid #ddd5c8', borderRadius: 8, background: '#fff',
          fontSize: 13, color: '#5a4e42', fontWeight: 500,
        }}>
          <button
            type="button"
            aria-label="Previous week"
            onClick={() => setWeeksBack((current) => current + 1)}
            style={{ display: 'flex', padding: 5, border: 0, background: 'none', color: '#5a4e42', cursor: 'pointer' }}
          >
            <ChevronLeft size={14} />
          </button>
          <span style={{ minWidth: 150, textAlign: 'center' }}>{dateLabel}</span>
          <button
            type="button"
            aria-label="Next week"
            onClick={() => setWeeksBack((current) => Math.max(0, current - 1))}
            disabled={weeksBack === 0}
            style={{
              display: 'flex', padding: 5, border: 0, background: 'none',
              color: weeksBack === 0 ? '#ccc' : '#5a4e42',
              cursor: weeksBack === 0 ? 'not-allowed' : 'pointer',
            }}
          >
            <ChevronRight size={14} />
          </button>
        </div>
        ) : null}
        </div>
      </div>

      {/* This week against the weekly target set for this tailor. */}
      <MyTargetCard week={targetWeek} />

      {/* KPI Summary Row */}
      <div className="os-kpi-row" style={{ gap: 12 }}>
        {SUMMARY_ITEMS.map(({ key, icon: Icon, label, tone }) => {
          const s = toneStyle[tone];
          return (
            <div
              key={key}
              style={{
                background: s.bg, border: `1px solid ${s.bg}`, borderRadius: 12,
                padding: '16px 18px', display: 'flex', alignItems: 'center', gap: 14,
              }}
            >
              <span style={{
                width: 42, height: 42, borderRadius: 10, background: s.iconBg,
                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
              }}>
                <Icon size={18} strokeWidth={1.75} color="#fff" />
              </span>
              <div>
                <strong style={{ display: 'block', fontSize: 22, fontWeight: 700, color: '#1a1611', lineHeight: 1.1 }}>
                  {summaryValues[key]}
                </strong>
                <small style={{ fontSize: 12, color: '#8a7a6a' }}>{label}</small>
              </div>
            </div>
          );
        })}
      </div>

      {/* Earlier weeks, each with the target that applied and how it came out. */}
      <div className="os-card">
        <div className="os-card-body"><TargetHistory title="Weekly Target Record" onOpenWeek={setOpenWeek} /></div>
      </div>

      {/* Completed Jobs Table */}
      <div className="os-card">
        <div className="os-card-head">
          <CheckCircle size={16} strokeWidth={1.5} style={{ color: '#2a7d4f' }} />
          <div>
            <strong>Jobs completed</strong>
            <p>Everything marked ready in this period</p>
          </div>
          <span style={{
            marginLeft: 'auto', background: '#1a1611', color: '#fff',
            borderRadius: 20, padding: '2px 10px', fontSize: 12, fontWeight: 700,
          }}>
            {completedPieces}
          </span>
        </div>

        {completedJobs.length ? (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {['Customer', 'Invoice No.', 'Item', 'Completed On', 'Status'].map((h) => (
                    <th key={h} style={{
                      textAlign: 'left', padding: '11px 14px', fontSize: 11,
                      color: '#8a7a6a', textTransform: 'uppercase', letterSpacing: '0.08em',
                      background: '#faf7f3', borderBottom: '1px solid #eee5da',
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {completedJobs.map((order) => {
                  const initials = String(order.customer || '').split(' ').map(p => p[0]).join('').slice(0, 2);
                  return (
                    <tr key={order.invoiceNumber} style={{ borderBottom: '1px solid #f3ede5' }}
                      onMouseEnter={e => e.currentTarget.style.background = '#faf7f3'}
                      onMouseLeave={e => e.currentTarget.style.background = ''}
                    >
                      <td style={{ padding: '12px 14px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span style={{
                            width: 32, height: 32, borderRadius: '50%', background: '#e8f0fc',
                            color: '#2a65c7', display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontSize: 12, fontWeight: 700, flexShrink: 0,
                          }}>{initials}</span>
                          <strong style={{ fontSize: 13, color: '#1a1611' }}>{order.customer}</strong>
                        </div>
                      </td>
                      <td style={{ padding: '12px 14px', fontSize: 12, color: '#8a7a6a', fontFamily: 'monospace' }}>
                        {order.invoiceNumber || '—'}
                      </td>
                      <td style={{ padding: '12px 14px', fontSize: 13, color: '#5a4e42' }}>{order.items.map((line) => {
                        const share = pieceShareLabel(line.myPieces || line.pieces, line.pieces);
                        return share ? `${line.item || 'Item'} (${share})` : line.item;
                      }).filter(Boolean).join(', ')}</td>
                      <td style={{ padding: '12px 14px', fontSize: 13, color: '#8a7a6a' }}>
                        {new Date(order.completedAt || now).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                        {/* Against the date Production gave this tailor, not the customer's. */}
                        {(() => {
                          const timing = tailorTiming(finishedBy(order), order.dueDate);
                          return timing ? <strong className={`task-timing ${timing === 'Delayed' ? 'is-late' : 'is-on-time'}`} style={{ marginLeft: 8 }}>{timing}</strong> : null;
                        })()}
                      </td>
                      <td style={{ padding: '12px 14px' }}><Status>Completed</Status></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div style={{
            padding: '48px 24px', textAlign: 'center', color: '#8a7a6a', fontSize: 14,
          }}>
            <CheckCircle size={32} strokeWidth={1.5} style={{ color: '#ddd5c8', marginBottom: 12 }} />
            <p style={{ margin: 0 }}>Completed jobs will appear here after you mark assigned work ready.</p>
          </div>
        )}
      </div>

      {/* Weekly Performance History */}
      <div className="os-card">
        <div className="os-card-head">
          <BarChart2 size={16} strokeWidth={1.5} style={{ color: '#c97b08' }} />
          <div>
            <strong>Weekly Performance</strong>
            <p>Your output trend over the past weeks</p>
          </div>
          <Award size={16} strokeWidth={1.5} className="os-card-icon" />
        </div>
        <div className="os-card-body">
          <div className="os-kpi-row os-kpi-row-5" style={{ gap: 10 }}>
            {weekBuckets.map(({ start, end, offset, jobs }, index) => {
              const isCurrentWeek = offset === 0;
              const isBest = jobs != null && jobs > 0 && jobs === bestWeek && !isCurrentWeek;
              return (
                <div
                  key={index}
                  style={{
                    borderRadius: 10, padding: '14px 12px', textAlign: 'center',
                    border: `1px solid ${isCurrentWeek ? '#c97b08' : '#eee5da'}`,
                    background: isCurrentWeek ? '#fffbf0' : isBest ? '#f0faf4' : '#faf7f3',
                    position: 'relative',
                  }}
                >
                  {isBest && (
                    <span style={{
                      position: 'absolute', top: -8, left: '50%', transform: 'translateX(-50%)',
                      background: '#2a7d4f', color: '#fff', fontSize: 10, fontWeight: 700,
                      padding: '2px 8px', borderRadius: 10,
                    }}>Best</span>
                  )}
                  <small style={{ display: 'block', fontSize: 10, color: '#8a7a6a', marginBottom: 4 }}>
                    {isCurrentWeek ? 'Week shown' : offset < 0 ? `${-offset} week${offset === -1 ? '' : 's'} before` : `${offset} week${offset === 1 ? '' : 's'} after`}
                  </small>
                  <small style={{ display: 'block', fontSize: 10, color: '#b0a090', marginBottom: 8 }}>
                    {start.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                    {' – '}
                    {end.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                  </small>
                  {jobs == null ? (
                    <span style={{ fontSize: 22, color: '#ddd5c8', fontWeight: 700 }}>—</span>
                  ) : (
                    <>
                      <strong style={{ display: 'block', fontSize: 28, color: '#1a1611', lineHeight: 1 }}>{jobs}</strong>
                      <small style={{ fontSize: 11, color: '#8a7a6a' }}>jobs</small>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Help Banner */}
      <div style={{
        background: '#faf7f3', border: '1px solid #eee5da', borderRadius: 12,
        padding: '14px 18px', display: 'flex', alignItems: 'center', gap: 14,
      }}>
        <HelpCircle size={20} strokeWidth={1.5} style={{ color: '#c97b08', flexShrink: 0 }} />
        <div style={{ flex: 1 }}>
          <strong style={{ fontSize: 14, color: '#1a1611' }}>Need help?</strong>
          <span style={{ fontSize: 13, color: '#8a7a6a', marginLeft: 8 }}>
            Contact your Production Manager if you have any questions.
          </span>
        </div>
      </div>


      {openWeek ? <WeekLogDetails weekStart={openWeek} onClose={() => setOpenWeek('')} /> : null}
    </div>
  );
}
