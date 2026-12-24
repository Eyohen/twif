import { orderedMeasurementEntries } from '../../utils/measurements';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckSquare, Clock, User, Package, ArrowRight, Play, CheckCircle, ChevronDown, ChevronUp, Calendar, Ruler, Image, Scissors, Filter } from 'lucide-react';
import { worksOnJob, tailorJobStatus, useDepartments, tailorFinishedAt, scoresForTailor, fabricEntryLabel, fabricRequirementOf, tailorDueDateOf, tailorDueDateFor, tailorTiming, tailorPiecesOnItem, tailorPiecesOnJob, pieceShareLabel } from '../../utils/oms';
import { departmentConfig } from '../../config/departmentFields';
import JobCommentThread from '../../components/oms/JobCommentThread';
import Pagination from '../../components/oms/Pagination';
import { api } from '../../lib/api';
import { displayPictures, mergeStyleImages, safePictureUrl, useStyleImages } from '../../utils/styleImages';

// Mark Ready marks this tailor's own department as done, with the time it
// happened. It never makes the order itself Ready: the Production Manager does
// that, after looking at every department. Switched with TAILOR_MAY_MARK_READY
// on the server as well.
const TAILOR_MAY_MARK_READY = true;

// Every garment on the order, not just the first — a card or a confirmation
// that only ever named item 1 read like a one-item job even when there were
// several.
const itemsLabelFor = (order) => {
  const names = (order.items?.length ? order.items.map((line) => line.item) : [order.item])
    .map((name) => (name || '').trim()).filter(Boolean);
  return names.length ? names.join(', ') : (order.item || 'Not specified');
};

const fabricNamesOf = (list) => (Array.isArray(list) ? list : [])
  .map((entry) => (entry?.clientSupplied ? fabricEntryLabel(entry) : entry?.name))
  .filter(Boolean);

// Production stores every department's choices in the item's fabrics array,
// tagged with departmentKey. Untagged legacy entries belong to the first
// department, matching the compatibility rule on the Production page.
const fabricsForDepartment = (list, departmentKey, departments = []) => (Array.isArray(list) ? list : [])
  .filter((entry) => entry?.departmentKey === departmentKey
    || (!entry?.departmentKey && (!departmentKey || !departments.length || departments[0] === departmentKey)));

const itemFabricLabelFor = (item, order, departmentKey) => {
  const departments = Array.isArray(item?.departments) ? item.departments : [];
  if (Array.isArray(item?.fabrics) && item.fabrics.length) {
    return fabricNamesOf(fabricsForDepartment(item.fabrics, departmentKey, departments)).join(', ');
  }
  if (Array.isArray(order?.fabrics) && order.fabrics.length) {
    return fabricNamesOf(fabricsForDepartment(order.fabrics, departmentKey, departments)).join(', ');
  }
  // Truly old single-department jobs only have the scalar fabric fields.
  return !departmentKey || !departments.length || departments[0] === departmentKey
    ? (item?.fabric || order?.fabric || '')
    : '';
};

// A reference image is stored as a data URL, so the browser can save it
// directly; the file is named after its label so a folder of them makes sense.
const imageFileName = (image, fallback) => {
  const type = /^data:image\/([a-z0-9+.-]+)/i.exec(image.dataUrl || '')?.[1] || 'png';
  const extension = type === 'jpeg' ? 'jpg' : type.replace(/\+.*/, '');
  const base = String(image.label || image.name || fallback).replace(/\.[a-z0-9]{2,4}$/i, '').replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '') || fallback;
  return `${base}.${extension}`;
};

// The date ranges a tailor can look at their tasks through. Weeks run Monday to
// Sunday, like the weekly targets, and each range is the whole calendar period
// (so work due later this week is in "This Week" today). `from`/`to` are the
// inputs of the custom range; either may be left open.
export const TASK_PERIODS = [
  ['all', 'All dates'],
  ['week', 'This Week'],
  ['lastWeek', 'Last Week'],
  ['month', 'This Month'],
  ['year', 'This Year'],
  ['custom', 'Custom Date Range'],
];

export const taskWindow = (period, from = '', to = '', now = new Date()) => {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOf = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
  if (period === 'week' || period === 'lastWeek') {
    const monday = new Date(day);
    monday.setDate(day.getDate() - ((day.getDay() + 6) % 7) - (period === 'lastWeek' ? 7 : 0));
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    return { start: monday, end: endOf(sunday) };
  }
  if (period === 'month') return { start: new Date(day.getFullYear(), day.getMonth(), 1), end: endOf(new Date(day.getFullYear(), day.getMonth() + 1, 0)) };
  if (period === 'year') return { start: new Date(day.getFullYear(), 0, 1), end: endOf(new Date(day.getFullYear(), 11, 31)) };
  if (period === 'custom') {
    const start = from ? new Date(`${from}T00:00:00`) : new Date(-8.64e15);
    const end = to ? new Date(`${to}T23:59:59.999`) : new Date(8.64e15);
    return { start, end };
  }
  return null;
};

// The day a task belongs to: the date Production set for this tailor to finish
// it, or, for a task with none, the day it was last updated, so no task falls
// out of every range.
const taskDate = (value) => {
  if (!value) return null;
  const at = /^\d{4}-\d{2}-\d{2}$/.test(String(value)) ? new Date(`${value}T12:00:00`) : new Date(value);
  return Number.isNaN(at.valueOf()) ? null : at;
};

const formatDue = (value) => new Date(`${value}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });

export default function MyTasksPage({ compact = false, currentRole, productionJobs = [], onUpdateJob }) {
  const departmentDirectory = useDepartments();
  const tailorName = currentRole?.name?.split(' (')[0] || '';
  const tailorDepartments = [...new Set([
    ...(Array.isArray(currentRole?.tailorDepartments) ? currentRole.tailorDepartments : []),
    currentRole?.tailorDepartment,
  ].filter(Boolean))];
  const tailorDepartment = tailorDepartments[0];
  const itemBelongsToTailor = (item) => {
    const departments = Array.isArray(item?.departments) ? item.departments : [];
    // A real multi-item sheet carries an array even when nobody is assigned;
    // an absent array is the legacy, single-item shape whose top-level tailor
    // was already checked by worksOnJob above.
    const assigned = Array.isArray(item?.tailors) ? item.tailors.includes(tailorName) : true;
    return assigned && (!departments.length || departments.some((department) => tailorDepartments.includes(department)));
  };
  const allAssigned = productionJobs.filter((order) => (
    worksOnJob(order, tailorName)
    && (order.items?.length ? order.items.some(itemBelongsToTailor) : itemBelongsToTailor(order))
  ));
  const [expandedId, setExpandedId] = useState(null);
  const [filter, setFilter] = useState('All tasks');
  const [period, setPeriod] = useState('all');
  const [rangeFrom, setRangeFrom] = useState('');
  const [rangeTo, setRangeTo] = useState('');
  const [viewingImage, setViewingImage] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [error, setError] = useState('');

  // A notification naming a job by invoice number should expand that task,
  // not just land on the generic list.
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedInvoice = searchParams.get('invoice');
  useEffect(() => {
    if (!requestedInvoice) return;
    const match = allAssigned.find((order) => order.invoiceNumber === requestedInvoice);
    if (!match) return;
    setExpandedId(match.id);
    setSearchParams({}, { replace: true });
  }, [requestedInvoice, allAssigned, setSearchParams]);

  const getStatus = (order) => tailorJobStatus(order, tailorName, tailorDepartments);

  const openConfirm = (next) => {
    setError('');
    setConfirm(next);
  };

  const confirmAction = async () => {
    if (!confirm) return;
    setError('');
    try {
      await onUpdateJob?.(confirm.jobId, { status: confirm.action === 'start' ? 'In Progress' : 'Ready' });
      setConfirm(null);
    } catch (requestError) {
      // The board reverts itself on a rejected change — this just tells the
      // tailor why nothing moved, instead of the button quietly resetting.
      setError(requestError.response?.data?.message || 'That could not be saved. Please try again.');
    }
  };

  const statusConfig = {
    in_queue:    { label: 'In Queue',    bg: '#fffbf0', color: '#7a6030', border: '#f0d88a' },
    in_progress: { label: 'In Progress', bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' },
    ready:       { label: 'Ready',       bg: '#f0faf4', color: '#2a7d4f', border: '#a7f3d0' },
  };

  // The date range narrows the tasks first; the figures above the list and the
  // status filter then work on what is left. The overview's compact card is
  // never narrowed.
  const range = compact ? null : taskWindow(period, rangeFrom, rangeTo);
  // The date Production gave this tailor, for the departments they are on.
  const dueDateOf = (order) => tailorDueDateOf(order, tailorName, tailorDepartments);
  // Finished work is counted the way My Log counts it: the server's own list of
  // what this tailor finished in the range. The two pages used to date it
  // differently (this one by the day it was finished, the log by the day it was
  // handed over), so the same year gave different totals.
  const [finishedLog, setFinishedLog] = useState(null);
  const logFrom = range ? new Date(Math.max(range.start.getTime(), Date.UTC(2000, 0, 1))).toISOString() : '';
  const logTo = range ? new Date(Math.min(range.end.getTime(), Date.UTC(2100, 0, 1))).toISOString() : '';
  useEffect(() => {
    if (!range) { setFinishedLog(null); return undefined; }
    let cancelled = false;
    setFinishedLog(null);
    api.get('/oms/tailor-targets/me/jobs', { params: { from: logFrom, to: logTo } })
      .then((response) => { if (!cancelled) setFinishedLog(response.data?.data?.jobs || []); })
      .catch(() => { if (!cancelled) setFinishedLog(null); });
    return () => { cancelled = true; };
  }, [logFrom, logTo]);
  const finishedInvoices = finishedLog ? new Map(finishedLog.map((job) => [job.invoiceNumber, job.pieces || 1])) : null;
  const inPeriod = range
    ? allAssigned.filter((order) => {
      if (getStatus(order) === 'ready' && finishedInvoices) return finishedInvoices.has(order.invoiceNumber);
      // Until the server's list arrives (or if it cannot be read), finished work is dated by its finish day.
      const finished = getStatus(order) === 'ready' ? taskDate(tailorFinishedAt(order, tailorName, tailorDepartments)) : null;
      const at = finished || taskDate(dueDateOf(order)) || taskDate(order.updatedAt);
      return at && at >= range.start && at <= range.end;
    })
    : allAssigned;

  // The figures count garment pieces, the same as the weekly target.
  // Completed is the server's own count of what this tailor finished in the range, the
  // figure My Log shows, which counts a garment as soon as the tailor's own part of it is
  // marked ready even while another garment on the same order is still open.
  const piecesIn = (status) => (status === 'ready' && finishedLog
    ? finishedLog.reduce((sum, job) => sum + (job.pieces || 1), 0)
    : inPeriod.filter((order) => getStatus(order) === status)
      .reduce((sum, order) => sum + tailorPiecesOnJob(order, tailorName, tailorDepartments), 0));
  const tasksIn = (status) => (status === 'ready' && finishedLog
    ? finishedLog.length
    : inPeriod.filter((order) => getStatus(order) === status).length);
  const inQueue = piecesIn('in_queue');
  const inProgress = piecesIn('in_progress');
  const ready = piecesIn('ready');
  const shareOf = (item) => pieceShareLabel(tailorPiecesOnItem(item, tailorName, tailorDepartments) || Number(item.pieces) || 1, item.pieces);

  const FILTER_STATUS = { 'In Queue': 'in_queue', 'In Progress': 'in_progress', Ready: 'ready' };
  const assignedJobs = filter === 'All tasks'
    ? inPeriod
    : inPeriod.filter((order) => getStatus(order) === FILTER_STATUS[filter]);

  // Every job ever assigned to this tailor stays in the list forever — there
  // is no archive — so rendering every one of them, each an expandable card
  // with its own images, is what made this page slower to open the longer a
  // tailor had been working.
  const [page, setPage] = useState(1);
  const TASKS_PAGE_SIZE = 10;
  const taskPageCount = Math.max(1, Math.ceil(assignedJobs.length / TASKS_PAGE_SIZE));
  const currentTaskPage = Math.min(page, taskPageCount);
  const visibleJobs = assignedJobs.slice((currentTaskPage - 1) * TASKS_PAGE_SIZE, currentTaskPage * TASKS_PAGE_SIZE);
  // Pictures are loaded for the task that is open, not for every task listed.
  const expandedPictures = useStyleImages(visibleJobs.find((job) => job.id === expandedId)?.invoiceNumber);

  return (
    <div className="os-page">

      {/* Page Header */}
      <div className="os-page-header">
        <div className="os-page-title">
          <CheckSquare size={22} strokeWidth={1.5} style={{ color: '#c97b08' }} />
          <div>
            <h2>{compact ? 'Assigned This Week' : 'My Task Queue'}</h2>
            <p>Your assigned production jobs and their current status</p>
          </div>
        </div>
        <label className="os-field tailor-filter">
          <Filter size={13} strokeWidth={1.8} />
          <select value={filter} onChange={(event) => { setFilter(event.target.value); setPage(1); }} aria-label="Filter tasks">
            {['All tasks', 'In Queue', 'In Progress', 'Ready'].map((option) => <option key={option}>{option}</option>)}
          </select>
        </label>
        {!compact ? (
          <div className="tailor-date-filter">
            <label className="os-field tailor-filter">
              <Calendar size={13} strokeWidth={1.8} />
              <select value={period} onChange={(event) => { setPeriod(event.target.value); setPage(1); }} aria-label="Filter by date">
                {TASK_PERIODS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            {period === 'custom' ? (
              <div className="tailor-date-range">
                <label className="os-field"><span>From</span><input type="date" value={rangeFrom} max={rangeTo || undefined} onChange={(event) => { setRangeFrom(event.target.value); setPage(1); }} aria-label="From date" /></label>
                <label className="os-field"><span>To</span><input type="date" value={rangeTo} min={rangeFrom || undefined} onChange={(event) => { setRangeTo(event.target.value); setPage(1); }} aria-label="To date" /></label>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* KPI Row */}
      <div className="os-kpi-row os-kpi-row-3" style={{ gap: 12 }}>
        {[
          { label: 'In Queue', value: inQueue, tasks: tasksIn('in_queue'), bg: '#fffbf0', color: '#7a6030', icon: Clock },
          { label: 'In Progress', value: inProgress, tasks: tasksIn('in_progress'), bg: '#eff6ff', color: '#1d4ed8', icon: ArrowRight },
          { label: 'Completed', value: ready, tasks: tasksIn('ready'), bg: '#f0faf4', color: '#2a7d4f', icon: CheckCircle },
        ].map(({ label, value, tasks, bg, color, icon: Icon }) => (
          <div key={label} style={{
            background: bg, borderRadius: 12, padding: '14px 18px',
            border: '1px solid #eee5da', display: 'flex', alignItems: 'center', gap: 12,
          }}>
            <Icon size={18} strokeWidth={1.75} style={{ color }} />
            <div>
              <strong style={{ display: 'block', fontSize: 22, fontWeight: 700, color: '#1a1611', lineHeight: 1.1 }}>{value}</strong>
              <small style={{ fontSize: 12, color: '#8a7a6a' }}>{label}</small>
              {/* Counted in garment pieces, so say how many tasks they are on the list below. */}
              <small data-testid="kpi-tasks" style={{ display: 'block', fontSize: 11, color: '#8a7a6a' }}>pieces · {tasks} task{tasks === 1 ? '' : 's'}</small>
            </div>
          </div>
        ))}
      </div>

      {/* Task List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {assignedJobs.length ? visibleJobs.map((listed) => {
          const order = listed.id === expandedId ? mergeStyleImages(listed, expandedPictures) : listed;
          const status = getStatus(order);
          const isExpanded = expandedId === order.id;
          const canStart = status === 'in_queue';
          // Available once work has started, and until this tailor's own
          // department has been marked.
          const canReady = TAILOR_MAY_MARK_READY && status === 'in_progress';
          const { label, bg, color, border } = statusConfig[status];
          const initials = order.customer.split(' ').map(p => p[0]).join('').slice(0, 2);
          const scopedItems = order.items?.length ? order.items.filter(itemBelongsToTailor) : [];
          // Only the pictures of the garments this tailor holds; the order-level list is the first garment's.
          const styleImages = scopedItems.length ? scopedItems.flatMap((item) => (Array.isArray(item.styleImages) ? item.styleImages : [])) : (Array.isArray(order.styleImages) ? order.styleImages : []);
          const itemsLabel = scopedItems.length ? itemsLabelFor({ ...order, items: scopedItems }) : itemsLabelFor(order);
          const scopedDueDate = dueDateOf(order);
          // On time or late: when this tailor marked their own department ready,
          // against the date Production gave them. The order being Ready is a
          // different thing (the Production Manager's), and it is what makes the
          // score appear, once someone has given one.
          const finishedAt = tailorFinishedAt(order, tailorName, tailorDepartments);
          const orderReady = ['Ready', 'Ready for Collection'].includes(order.status);
          const myScores = scoresForTailor(order, tailorName, tailorDepartments);
          const performance = {
            timing: finishedAt && scopedDueDate ? {
              late: tailorTiming(finishedAt, scopedDueDate) === 'Delayed',
              at: finishedAt.toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }),
              detail: `Due ${formatDue(scopedDueDate)}`,
            } : null,
            score: orderReady ? (myScores.length ? Number((myScores.reduce((sum, value) => sum + value, 0) / myScores.length).toFixed(1)) : null) : undefined,
          };
          const fabricLabelFor = (item) => {
            const chosen = [...new Set(tailorDepartments
              .map((department) => itemFabricLabelFor(item, order, department))
              .filter(Boolean))].join(', ') || itemFabricLabelFor(item, order, tailorDepartment);
            // What the store asked the Inventory Manager to provide, in its words.
            const requirement = fabricRequirementOf(item);
            return [chosen, requirement ? `Inventory Manager to provide — ${requirement}` : ''].filter(Boolean).join(' · ');
          };
          const orderFabricLabel = [...new Set((scopedItems.length ? scopedItems : [order])
            .map(fabricLabelFor).filter(Boolean))].join(', ');

          return (
            <div
              className="tailor-my-task-card"
              key={order.id}
              style={{
                background: '#fff', border: `1px solid ${isExpanded ? '#c97b08' : '#eee5da'}`,
                borderRadius: 12, overflow: 'hidden',
                boxShadow: isExpanded ? '0 0 0 3px #fdf3e0' : 'none',
                transition: 'border-color 0.15s, box-shadow 0.15s',
              }}
            >
              {/* Card Header */}
              <div className="tailor-my-task-header" style={{
                display: 'flex', alignItems: 'center', gap: 14,
                padding: '14px 18px', cursor: 'pointer',
                borderBottom: isExpanded ? '1px solid #eee5da' : 'none',
              }}
                onClick={() => setExpandedId(isExpanded ? null : order.id)}
              >
                <span style={{
                  width: 40, height: 40, borderRadius: '50%', background: '#e8f0fc',
                  color: '#2a65c7', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 13, fontWeight: 700, flexShrink: 0,
                }}>{initials}</span>

                <div className="tailor-my-task-heading" style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: 14, color: '#1a1611' }}>{order.customer}</strong>
                    <span style={{ fontSize: 12, color: '#8a7a6a' }}>·</span>
                    <span style={{ fontSize: 13, color: '#5a4e42' }}>{itemsLabel}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3 }}>
                    <Calendar size={11} style={{ color: '#8a7a6a' }} />
                    {/* The customer's delivery date is not a tailor's to see;
                        Production sets the date they work to. */}
                    <span style={{ fontSize: 12, color: '#8a7a6a' }}>
                      Due: {scopedDueDate
                        ? new Date(`${scopedDueDate}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })
                        : 'Ask your production manager'}
                      {/* How many of an item's pieces this tailor was given, where it was shared. */}
                      {(() => {
                        const shares = scopedItems.map(shareOf).filter(Boolean);
                        return shares.length ? ` · ${shares.join(', ')}` : null;
                      })()}
                    </span>
                  </div>
                  {performance.timing || performance.score !== undefined ? (
                    <div className="task-performance">
                      {performance.timing ? (
                        <span className={`task-chip ${performance.timing.late ? 'is-late' : 'is-on-time'}`} title={performance.timing.detail}>
                          {performance.timing.late ? 'Delayed' : 'On Time'} · marked ready {performance.timing.at}
                        </span>
                      ) : null}
                      {performance.score !== undefined ? (
                        <span className={`task-chip ${performance.score === null ? 'is-pending' : 'is-score'}`}>
                          {performance.score === null ? 'Not scored yet' : `Score ${performance.score} / 10`}
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                <span className="tailor-my-task-status-wrap" style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4, flexShrink: 0 }}>
                  <span className="tailor-my-task-status" style={{
                    fontSize: 11, fontWeight: 700, padding: '4px 10px', borderRadius: 20,
                    background: bg, color, border: `1px solid ${border}`, flexShrink: 0,
                  }}>{label}</span>
                  {/* Shown the moment the tailor marks their part ready, in the
                      same words and colours as My Log. */}
                  {performance.timing ? (
                    <small className={`task-timing ${performance.timing.late ? 'is-late' : 'is-on-time'}`}>{performance.timing.late ? 'Delayed' : 'On Time'}</small>
                  ) : null}
                </span>

                <button
                  type="button"
                  style={{
                    width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    border: '1px solid #ddd5c8', borderRadius: 6, background: '#faf7f3',
                    cursor: 'pointer', color: '#5a4e42', flexShrink: 0,
                  }}
                  onClick={(e) => { e.stopPropagation(); setExpandedId(isExpanded ? null : order.id); }}
                  aria-label={isExpanded ? 'Collapse' : 'Expand'}
                >
                  {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
              </div>

              {/* Info Grid */}
              <div className="os-info-grid" style={{ borderBottom: '1px solid #f3ede5', background: '#faf7f3' }}>
                {[
                  { icon: Package, label: 'Product', value: itemsLabel },
                  { icon: Scissors, label: 'Fabric', value: orderFabricLabel || 'Not specified' },
                  { icon: Ruler, label: 'Measurements', value: order.measurements ? 'Included' : 'Not taken' },
                  { icon: Image, label: 'Ref Images', value: `${styleImages.length} ${styleImages.length === 1 ? 'Photo' : 'Photos'}` },
                  { icon: User, label: 'Your Pieces', value: tailorPiecesOnJob(order, tailorName, tailorDepartments) },
                ].map(({ icon: Icon, label, value }, i) => (
                  <div key={label} style={{
                    padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 8,
                    borderRight: i < 4 ? '1px solid #eee5da' : 'none',
                  }}>
                    <Icon size={13} style={{ color: '#8a7a6a', flexShrink: 0 }} />
                    <div>
                      <small style={{ display: 'block', fontSize: 11, color: '#8a7a6a', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</small>
                      <strong style={{
                        display: 'block', fontSize: 12, color: order.measurements === false && label === 'Measurements' ? '#8a3520' : '#1a1611',
                      }}>{String(value)}</strong>
                    </div>
                  </div>
                ))}
              </div>

              {/* Expanded Details */}
              {isExpanded && (() => {
                // Fabric, design notes and reference images are per garment —
                // a jacket and its trousers rarely match. Measurements,
                // production notes and the customer note are the same for
                // every item on the order, so those stay shown once. Older
                // orders raised before items carried their own fabric/images
                // have nothing in `order.items`; falling back to the order
                // itself here means this still renders exactly as before
                // for those, with no regression.
                const rawDetailItems = order.items?.length ? order.items : [order];
                // A tailor assigned to one garment on a multi-item order
                // should only see that garment's detail, not every other
                // department's on the same order. Items with no per-item
                // assignment at all (older sheets) are left visible rather
                // than hidden — only a real, non-matching assignment filters
                // an item out. If that somehow filters everything away, the
                // order-level match that put this job on the list in the
                // first place is trusted over an empty screen.
                const detailItems = rawDetailItems.filter(itemBelongsToTailor);
                return (
                <div className="tailor-task-expanded" style={{ padding: '16px 18px' }}>
                  {/* Orders that cover several garments list each one, so the
                      tailor sees the whole job rather than only the first item. */}
                  {detailItems.length > 1 ? (
                    <div className="job-item-list" style={{ marginBottom: 16 }}>
                      <div className="job-item-list-label">{detailItems.length} items assigned to your department</div>
                      {detailItems.map((line, lineIndex) => (
                        <div key={`${line.item}-${lineIndex}`} className="job-item-row">
                          <span className="job-item-index">{lineIndex + 1}</span>
                          <div>
                            <strong>{line.item || 'Unnamed item'}</strong>
                            <small>
                              {shareOf(line) || '1 piece'}
                              {fabricLabelFor(line) ? ` · ${fabricLabelFor(line)}` : ''}
                            </small>
                            {line.measurements ? <small className="job-item-note">Measurements: {line.measurements}</small> : null}
                            {line.designNotes ? <small className="job-item-note">{line.designNotes}</small> : null}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : null}

                  {(order.productionNote || order.note) ? (
                    <div style={{ marginBottom: 16 }}>
                      <h4 style={{ margin: '0 0 8px', fontSize: 12, color: '#5a4e42', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Order Notes</h4>
                      <ul style={{ margin: 0, padding: 0, listStyle: 'none', fontSize: 13, color: '#5a4e42' }}>
                        {order.productionNote && <li style={{ marginBottom: 4 }}>{order.productionNote}</li>}
                        {order.note && <li style={{ marginBottom: 4 }}>Customer Note: {order.note}</li>}
                      </ul>
                    </div>
                  ) : null}

                  {/* "Anything else the tailor should know about the fit" —
                      the store manager's free-text note from raising the
                      order sheet, distinct from the structured measurements
                      shown per item below. */}
                  {order.fitNote ? (
                    <div style={{ marginBottom: 16 }}>
                      <h4 style={{ margin: '0 0 8px', fontSize: 12, color: '#5a4e42', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Fit Notes</h4>
                      <p style={{ margin: 0, fontSize: 13, color: '#5a4e42' }}>{order.fitNote}</p>
                    </div>
                  ) : null}

                  {detailItems.map((item, itemIndex) => {
                    const itemImages = displayPictures(item.styleImages);
                    const itemVideos = Array.isArray(item.styleVideos) ? item.styleVideos : [];
                    return (
                      <div className="tailor-task-detail-item" key={`${item.item}-${itemIndex}`} style={{ marginBottom: 16 }}>
                        {detailItems.length > 1 ? (
                          <h4 style={{ margin: '0 0 8px', fontSize: 12, color: '#8a7a6a', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                            Item {(Number.isInteger(item.orderPosition) ? item.orderPosition : itemIndex) + 1}: {item.item || 'Unnamed item'}
                            {tailorDueDateFor(item, (item.departments || []).filter((department) => tailorDepartments.includes(department)), tailorName) ? <span style={{ marginLeft: 10, textTransform: 'none', letterSpacing: 0, color: '#a76900' }}>Due {formatDue(tailorDueDateFor(item, (item.departments || []).filter((department) => tailorDepartments.includes(department)), tailorName))}</span> : null}
                          </h4>
                        ) : null}
                        <div className="tailor-task-detail-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
                          <section>
                            <h4 style={{ margin: '0 0 8px', fontSize: 12, color: '#5a4e42', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Product Details</h4>
                            <ul style={{ margin: 0, padding: 0, listStyle: 'none', fontSize: 13, color: '#5a4e42' }}>
                              {item.item && <li style={{ marginBottom: 4 }}>Style: {item.item}</li>}
                              {shareOf(item) && <li style={{ marginBottom: 4 }}>Quantity: {item.pieces} ({shareOf(item)})</li>}
                              {item.designNotes && <li style={{ marginBottom: 4 }}>{item.designNotes}</li>}
                              {!item.item && !item.designNotes && <li style={{ color: '#b0a090' }}>No additional details</li>}
                            </ul>
                          </section>
                          <section>
                            <h4 style={{ margin: '0 0 8px', fontSize: 12, color: '#5a4e42', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Fabric</h4>
                            <ul style={{ margin: 0, padding: 0, listStyle: 'none', fontSize: 13, color: '#5a4e42' }}>
                              <li style={{ marginBottom: 4 }}>Fabric: {fabricLabelFor(item) || 'Not specified'}</li>
                              {item.fabricQuality && <li style={{ marginBottom: 4 }}>Quality: {item.fabricQuality}</li>}
                              {item.fabricColour && <li style={{ marginBottom: 4 }}>Colour: {item.fabricColour}</li>}
                              {item.fabricNote && <li style={{ marginBottom: 4 }}>{item.fabricNote}</li>}
                            </ul>
                          </section>
                          <section>
                            <h4 style={{ margin: '0 0 8px', fontSize: 12, color: '#5a4e42', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Reference Images ({itemImages.length})</h4>
                            {itemImages.length ? (
                              <div className="tailor-task-reference-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                                {itemImages.map((image, index) => (
                                  image.dataUrl ? (
                                    <div key={`${image.label}-${index}`} style={{ display: 'grid', gap: 4 }}>
                                      <button
                                        type="button"
                                        className="tailor-style-image"
                                        onClick={() => setViewingImage(image)}
                                        title={image.label}
                                      >
                                        <img src={image.dataUrl} alt={image.label || `Reference ${index + 1}`} />
                                        <span>{image.label || `Image ${index + 1}`}</span>
                                      </button>
                                      <a
                                        className="tailor-style-download"
                                        href={safePictureUrl(image.url) ? safePictureUrl(image.url).replace('/upload/', '/upload/fl_attachment/') : (/^data:image\//i.test(image.dataUrl || '') ? image.dataUrl : undefined)}
                                        download={imageFileName(image, `reference-${index + 1}`)}
                                      >
                                        Download
                                      </a>
                                    </div>
                                  ) : (
                                    // Older order sheets recorded a filename rather
                                    // than an upload; naming it still helps.
                                    <span key={`${image.label}-${index}`} className="tailor-style-ref">
                                      <strong>{image.label || `Image ${index + 1}`}</strong>
                                      <small>{image.name}</small>
                                    </span>
                                  )
                                ))}
                              </div>
                            ) : (
                              <p style={{ margin: 0, fontSize: 13, color: '#b0a090' }}>No reference images uploaded</p>
                            )}
                          </section>
                          {itemVideos.length ? (
                            <section>
                              <h4 style={{ margin: '0 0 8px', fontSize: 12, color: '#5a4e42', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Reference Videos ({itemVideos.length})</h4>
                              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                                {itemVideos.map((video, videoIndex) => (
                                  <video key={video.publicId || `${video.url}-${videoIndex}`} src={video.url} controls style={{ width: '100%', borderRadius: 8, border: '1px solid #eee5da' }} />
                                ))}
                              </div>
                            </section>
                          ) : null}
                        </div>

                        {/* Which department(s) this garment needs — embroidery,
                            native, etc. — and the construction/style details
                            entered for each when the order sheet was raised.
                            A tailor only needs their own department's detail;
                            shown unfiltered if they have none set, or if the
                            item doesn't carry their department at all. */}
                        {(() => {
                          const allDepartments = Array.isArray(item.departments) ? item.departments : [];
                          const myDepartments = [...new Set([...(currentRole?.tailorDepartments || []), currentRole?.tailorDepartment].filter(Boolean))];
                          const visibleDepartments = myDepartments.length
                            ? allDepartments.filter((department) => myDepartments.includes(department))
                            : allDepartments;
                          if (!visibleDepartments.length) return null;
                          return (
                          <div style={{ marginTop: 12 }}>
                            <h4 style={{ margin: '0 0 8px', fontSize: 12, color: '#5a4e42', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                              Department{visibleDepartments.length > 1 ? 's' : ''}
                            </h4>
                            <div className="tailor-task-department-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16 }}>
                              {visibleDepartments.map((departmentKey) => {
                                const config = departmentConfig(departmentDirectory, departmentKey);
                                const values = item.departmentFields?.[departmentKey] || {};
                                return (
                                  <section key={departmentKey}>
                                    <h5 style={{ margin: '0 0 6px', fontSize: 12, fontWeight: 700, color: '#a76900' }}>{config?.label || departmentKey}</h5>
                                    {config?.fields?.length ? (
                                      <div style={{ overflowX: 'auto', border: '1px solid #eee5da', borderRadius: 8 }}>
                                        <table className="tailor-detail-table">
                                          <thead><tr><th>Department detail</th><th>Value</th></tr></thead>
                                          <tbody>
                                            {config.fields.map((field) => (
                                              <tr key={field.key}>
                                                <th scope="row">{field.label}</th>
                                                <td className={values[field.key] ? '' : 'empty'}>{values[field.key] || 'Not filled in'}</td>
                                              </tr>
                                            ))}
                                            {item.departmentNotes?.[departmentKey] ? (
                                              <tr><th scope="row">Instructions</th><td>{item.departmentNotes[departmentKey]}</td></tr>
                                            ) : null}
                                          </tbody>
                                        </table>
                                      </div>
                                    ) : (
                                      <p style={{ margin: 0, fontSize: 13, color: '#b0a090' }}>No fields configured for this department.</p>
                                    )}
                                  </section>
                                );
                              })}
                            </div>
                          </div>
                          );
                        })()}
                      </div>
                    );
                  })}

                  {/* One set of measurements for the whole order, not per item —
                      full width rather than squeezed into one of the four
                      per-item detail columns, where long figures and labels
                      were wrapping and clipping against each other. Same
                      label/value grid Production reads from. */}
                  <div style={{ marginBottom: 16 }}>
                    <h4 style={{ margin: '0 0 8px', fontSize: 12, color: '#5a4e42', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Measurements</h4>
                    {order.measurementDetails || order.measurements ? (
                      <div className="tailor-task-measurements" style={{ overflowX: 'auto', border: '1px solid #eee5da', borderRadius: 8 }}>
                        <table className="tailor-detail-table">
                          <thead><tr><th>Measurement</th><th>Value</th></tr></thead>
                          <tbody>
                        {(order.measurementDetails
                          ? orderedMeasurementEntries(order.measurementDetails).map(({ label, value }) => [label, value])
                          : String(order.measurements).split(/[\n,]/).map((line) => line.trim()).filter(Boolean).map((line) => {
                            const [label, ...rest] = line.split(':');
                            return rest.length ? [label.trim(), rest.join(':').trim()] : [line, ''];
                          })
                        ).map(([label, value], index) => (
                          <tr key={`${label}-${index}`}>
                            <th scope="row">{label}</th>
                            <td>{value || '—'}</td>
                          </tr>
                        ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p style={{ margin: 0, fontSize: 13, color: '#b0a090' }}>No measurements attached</p>
                    )}
                  </div>

                  {/* The same thread the Production Manager reads, so a query
                      about a garment is answered against the job. */}
                  <JobCommentThread
                    invoiceNumber={order.invoiceNumber}
                    currentRole={currentRole}
                    role="tailor"
                    compact
                  />

                </div>
                );
              })()}

              {/* Action Buttons */}
              <div className="tailor-task-actions" style={{
                display: 'flex', gap: 10, padding: '12px 18px',
                borderTop: '1px solid #f3ede5', background: '#fff',
              }}>
                {/* Once work has started the button says so, rather than
                    still reading "Start Work" while greyed out. */}
                <button
                  type="button"
                  disabled={!canStart}
                  onClick={() => canStart && openConfirm({ jobId: order.id, action: 'start', order })}
                  style={{
                    flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                    padding: '9px 16px', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: canStart ? 'pointer' : 'default',
                    background: canStart ? '#eff6ff' : status === 'in_queue' ? '#f5f0e8' : '#eef4ff',
                    color: canStart ? '#1d4ed8' : status === 'in_queue' ? '#b0a090' : '#4a6fb5',
                    border: `1px solid ${canStart ? '#bfdbfe' : status === 'in_queue' ? '#eee5da' : '#d5e3fb'}`,
                    transition: 'all 0.15s',
                  }}
                >
                  {canStart ? <><Play size={13} /> Start Work</>
                    : status === 'in_progress' ? <><Clock size={13} /> Work in progress</>
                    : <><CheckCircle size={13} /> Work completed</>}
                </button>
                <button
                  type="button"
                  disabled={!canReady}
                  title={status === 'ready' ? 'Your department is marked ready' : status === 'in_queue' ? 'Start work first' : 'Mark your department as ready'}
                  onClick={() => canReady && openConfirm({ jobId: order.id, action: 'ready', order })}
                  style={{
                    flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                    padding: '9px 16px', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: canReady ? 'pointer' : 'not-allowed',
                    background: canReady ? '#f0faf4' : '#f5f0e8', color: canReady ? '#2a7d4f' : '#b0a090',
                    border: `1px solid ${canReady ? '#a7f3d0' : '#eee5da'}`,
                    transition: 'all 0.15s',
                  }}
                >
                  <CheckCircle size={13} />
                  {status === 'ready' ? 'Marked ready' : 'Mark Ready'}
                </button>
              </div>
            </div>
          );
        }) : (
          <div style={{
            background: '#fff', border: '1px solid #eee5da', borderRadius: 12,
            padding: '48px 24px', textAlign: 'center',
          }}>
            <CheckSquare size={36} strokeWidth={1.5} style={{ color: '#ddd5c8', marginBottom: 12 }} />
            <p style={{ margin: 0, fontSize: 14, color: '#8a7a6a' }}>
              {allAssigned.length
                ? 'No tasks match these filters.'
                : 'Assigned jobs will appear here once Production Manager assigns a tailor.'}
            </p>
          </div>
        )}
      </div>

      {assignedJobs.length ? (
        <Pagination page={currentTaskPage} pageSize={TASKS_PAGE_SIZE} total={assignedJobs.length} onPage={setPage} noun="tasks" />
      ) : null}

      {viewingImage?.dataUrl ? (
        <div
          className="review-evidence-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={viewingImage.label || 'Style reference'}
          onClick={() => setViewingImage(null)}
        >
          <button type="button" className="review-evidence-close" onClick={() => setViewingImage(null)} aria-label="Close">×</button>
          <div className="review-evidence-lightbox-body" onClick={(event) => event.stopPropagation()}>
            <img src={viewingImage.dataUrl} alt={viewingImage.label || 'Style reference'} />
            <a
              className="tailor-style-download tailor-style-download-large"
              href={viewingImage.dataUrl}
              download={imageFileName(viewingImage, 'reference')}
            >
              Download image
            </a>
          </div>
        </div>
      ) : null}

      {/* Confirm Modal */}
      {confirm && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000,
        }}>
          <div style={{
            background: '#fff', borderRadius: 16, padding: 32, maxWidth: 420, width: '90%',
            boxShadow: '0 20px 60px rgba(0,0,0,0.2)', textAlign: 'center',
          }}>
            <div style={{
              width: 56, height: 56, borderRadius: '50%', margin: '0 auto 16px',
              background: confirm.action === 'start' ? '#eff6ff' : '#f0faf4',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              {confirm.action === 'start'
                ? <Play size={22} style={{ color: '#1d4ed8' }} />
                : <CheckCircle size={22} style={{ color: '#2a7d4f' }} />}
            </div>
            <h3 style={{ margin: '0 0 10px', fontSize: 18, color: '#1a1611' }}>
              {confirm.action === 'start' ? 'Start Work?' : 'Mark your department as ready?'}
            </h3>
            <p style={{ margin: '0 0 24px', fontSize: 14, color: '#5a4e42', lineHeight: 1.5 }}>
              {confirm.action === 'start'
                ? `Are you ready to start working on ${confirm.order.customer}'s ${itemsLabelFor(confirm.order)}?`
                : `Confirm that your work on ${confirm.order.customer}'s ${itemsLabelFor(confirm.order)} is complete? This marks your department as ready. The Production Manager confirms when the whole order is ready.`}
            </p>
            {error ? (
              <p style={{ margin: '-12px 0 20px', fontSize: 13, color: '#8a3520', background: '#fff5f0', border: '1px solid #f0c8b8', borderRadius: 8, padding: '8px 12px', textAlign: 'left' }}>
                {error}
              </p>
            ) : null}
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                onClick={() => setConfirm(null)}
                style={{
                  flex: 1, padding: '10px 16px', border: '1px solid #ddd5c8', borderRadius: 8,
                  background: '#fff', fontSize: 14, color: '#5a4e42', cursor: 'pointer', fontWeight: 600,
                }}
              >Cancel</button>
              <button
                type="button"
                onClick={confirmAction}
                style={{
                  flex: 1, padding: '10px 16px', border: 'none', borderRadius: 8,
                  background: confirm.action === 'start' ? '#2563eb' : '#2a7d4f',
                  color: '#fff', fontSize: 14, cursor: 'pointer', fontWeight: 700,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                }}
              >
                {confirm.action === 'start'
                  ? <><Play size={13} /> Yes, Start Work</>
                  : <><CheckCircle size={13} /> Yes, Mark Ready</>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
