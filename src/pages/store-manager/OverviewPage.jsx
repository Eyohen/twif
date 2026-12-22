import { useEffect, useState } from 'react';
import LeadTimePerformance from '../../components/oms/LeadTimePerformance';
import { FileText, Package, Bell, TrendingUp, Clock, CheckCircle, AlertCircle } from 'lucide-react';
import { isOrder, invoiceApprovalStatus, invoiceDisplayApproval, isFullyPaid, filterByPeriod, addDaysIso, todayIso, money, toNumber } from '../../utils/oms';
import { api } from '../../lib/api';
import { reportRange } from '../../components/oms/ReportPeriodFilter';
import { periodParams } from '../../utils/periodNav';
import PeriodFilter, { initialCustomRange } from '../../components/oms/PeriodFilter';

const PERIOD_NAMES = { today: 'Today', yesterday: 'Yesterday', week: 'This Week', lastWeek: 'Last Week', month: 'This Month', lastMonth: 'Last Month', year: 'This Year', custom: 'In Range' };
const READY_STATES = ['Ready', 'Ready for Collection'];
const dayLabel = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });

export default function StoreManagerOverviewPage({ sentInvoices = [], productionJobs = [], onNavigate }) {
  const [customers, setCustomers] = useState([]);
  // The tiles used to count every invoice ever sent under "Orders Today". They
  // read over the period picked here, and open on Today.
  const [period, setPeriod] = useState('today');
  const [range, setRange] = useState(initialCustomRange);

  useEffect(() => {
    let cancelled = false;
    api.get('/oms/customers')
      .then((response) => { if (!cancelled) setCustomers(response.data?.data?.customers || []); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const periodInvoices = filterByPeriod(sentInvoices, (invoice) => invoice.createdAt, period, range.from, range.to);
  const periodName = PERIOD_NAMES[period] || 'Today';
  const pageRange = period === 'all' ? { from: '', to: '' } : reportRange(period, range.from, range.to);
  // Only paid or part-paid invoices are orders.
  const periodOrders = periodInvoices.filter(isOrder);
  const periodInvoiced = periodInvoices.reduce((sum, invoice) => sum + toNumber(invoice.total), 0);
  const periodValue = periodOrders.reduce((sum, invoice) => sum + toNumber(invoice.total), 0);
  // Standing figure, for the Pending Actions list.
  const awaitingPayment = sentInvoices.filter((invoice) => !isFullyPaid(invoice));
  const readyJobs = productionJobs.filter((job) => READY_STATES.includes(job.status));
  // The tiles read over the period picked above, like everything else here, so
  // they move with it. Awaiting payment is what was raised in the period and is
  // still owed; Ready for Pickup is finished work the customer is due to collect
  // in the period (its delivery date falls in it).
  const owedInPeriod = periodInvoices.filter((invoice) => !isFullyPaid(invoice) && toNumber(invoice.total) > 0);
  const owedAmount = owedInPeriod.reduce((sum, invoice) => sum + Math.max(0, toNumber(invoice.total) - toNumber(invoice.paid)), 0);
  const readyInPeriod = filterByPeriod(readyJobs, (job) => (String(job.delivery || '').slice(0, 10) ? `${String(job.delivery).slice(0, 10)}T12:00:00` : null), period, range.from, range.to);
  const pendingApproval = sentInvoices.filter((invoice) => invoiceDisplayApproval(invoice) === 'Pending Accounts');
  // Counted against the customer register, since this tile links there.
  const customersWithoutMeasurements = customers.filter((customer) => !customer.measurementsAdded).length;
  const activities = [...periodInvoices]
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
    .slice(0, 4);

  // Orders that are ready, set against the day the customer is due to collect
  // them. These used to be the first nine jobs with a delivery date, whatever
  // their state, split into three fixed groups under invented dates.
  const todayKey = todayIso();
  const tomorrowKey = addDaysIso(todayKey, 1);
  const deliveryDay = (job) => String(job.delivery || '').slice(0, 10);
  const readyWithDate = readyJobs.filter((job) => deliveryDay(job));
  const collectionGroups = [
    { title: 'Today & overdue', note: 'Due now or already past', jobs: readyWithDate.filter((job) => deliveryDay(job) <= todayKey) },
    { title: `Tomorrow`, note: dayLabel(tomorrowKey), jobs: readyWithDate.filter((job) => deliveryDay(job) === tomorrowKey) },
    { title: 'Later', note: 'Due after tomorrow', jobs: readyWithDate.filter((job) => deliveryDay(job) > tomorrowKey) },
  ];
  const readyWithoutDate = readyJobs.length - readyWithDate.length;
  // The collection to-do: every ready order, those the customer still has to be told about first,
  // then those waiting to be collected, oldest first within each.
  const collectionTodo = [...readyJobs].sort((a, b) => (Boolean(a.collectionNotifiedAt) - Boolean(b.collectionNotifiedAt))
    || String(a.delivery || '9999').localeCompare(String(b.delivery || '9999')));
  const todoToTell = collectionTodo.filter((job) => !job.collectionNotifiedAt).length;

  // Each tile opens its page on the period chosen above.
  const carry = periodParams(period, range.from, range.to);
  const kpis = [
    { Icon: FileText, label: `Orders ${periodName}`, value: periodOrders.length, detail: money.format(periodValue), tone: 'blue', dest: 'Orders', params: { ...carry } },
    { Icon: TrendingUp, label: `Awaiting Payment ${periodName}`, value: owedInPeriod.length, detail: `${money.format(owedAmount)} still owed`, tone: 'gold', dest: 'Invoices', params: { status: 'AwaitingPayment', ...carry } },
    { Icon: Package, label: `Ready for Pickup ${periodName}`, value: readyInPeriod.length, detail: 'Ready and due for collection', tone: 'green', dest: 'Orders', params: { filter: 'Ready for Collection', ...carry } },
    { Icon: FileText, label: `Invoices ${periodName}`, value: periodInvoices.length, detail: `${money.format(periodInvoiced)} invoiced`, tone: 'purple', dest: 'Invoices', params: { status: 'All', ...carry } },
  ];

  const pendingItems = [
    { Icon: Package, label: 'Orders to Collect', detail: `${collectionTodo.length} order${collectionTodo.length === 1 ? '' : 's'}${todoToTell ? `, ${todoToTell} to tell` : ''}`, tone: 'green', dest: 'Orders', params: { filter: 'Ready for Collection' } },
    { Icon: AlertCircle, label: 'Awaiting Measurements', detail: `${customersWithoutMeasurements} customers`, tone: 'orange', dest: 'Customers', params: { filter: 'No Measurements' } },
    { Icon: TrendingUp, label: 'Awaiting Payment', detail: `${awaitingPayment.length} invoices`, tone: 'gold', dest: 'Invoices', params: { status: 'AwaitingPayment' } },
    { Icon: FileText, label: 'Waiting for Accounts Approval', detail: `${pendingApproval.length} invoices`, tone: 'purple', dest: 'Invoices', params: { status: 'Pending' } },
    { Icon: Clock, label: 'Production Questions', detail: `${productionJobs.filter((job) => job.productionNote).length} orders`, tone: 'blue', dest: 'Orders' },
  ];

  const notificationItems = [
    { Icon: CheckCircle, text: `Payment confirmed for ${activities[0]?.invoiceNumber || 'invoice'} – ${activities[0]?.customer || 'Customer'}`, time: '2:20 PM', tone: 'green' },
    { Icon: FileText, text: `${activities[1]?.invoiceNumber || 'Invoice'} has been approved by Accounts`, time: '11:30 AM', tone: 'blue' },
    { Icon: Package, text: `Order sheet for ${activities[2]?.invoiceNumber || 'invoice'} is now in production`, time: '10:15 AM', tone: 'gold' },
  ];

  return (
    <div className="store-overview">

      <PeriodFilter period={period} onPeriod={setPeriod} from={range.from} to={range.to} onFrom={(from) => setRange((current) => ({ ...current, from }))} onTo={(to) => setRange((current) => ({ ...current, to }))} />

      <section className="store-overview-kpis">
        {kpis.map(({ Icon, label, value, detail, tone, dest, params }) => (
          <article
            className={tone}
            key={label}
            style={{ cursor: onNavigate ? 'pointer' : 'default' }}
            onClick={() => onNavigate?.(dest, params)}
          >
            <i><Icon size={22} strokeWidth={1.8} /></i>
            <span><small>{label}</small><strong>{value}</strong><b>{detail}</b></span>
          </article>
        ))}
      </section>

      <section className="store-overview-main-grid">
        <article className="store-overview-panel todays-activity">
          <h2>{period === 'today' ? 'Today\u2019s Activity' : `Activity \u00b7 ${periodName}`}</h2>
          <div>
            {activities.map((invoice) => (
              <section
                key={invoice.invoiceNumber}
                style={{ cursor: onNavigate ? 'pointer' : 'default' }}
                onClick={() => onNavigate?.('Invoices', { invoice: invoice.invoiceNumber })}
              >
                <i>{invoice.customer?.split(' ').map((part) => part[0]).join('').slice(0, 2)}</i>
                <span>
                  <small>{invoice.invoiceNumber}</small>
                  <strong>{invoice.customer}</strong>
                  <p>{invoice.paymentStatus || 'Invoice sent to customer'}</p>
                </span>
                <time>{invoice.createdAt ? new Date(invoice.createdAt).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true }) : ''}</time>
                <b className="activity-0">Invoice Sent</b>
              </section>
            ))}
            {!activities.length ? <p className="store-overview-empty">No invoices for this period yet.</p> : null}
          </div>
        </article>

        <article className="store-overview-panel pending-actions">
          <h2>Pending Actions</h2>
          <div>
            {pendingItems.map(({ Icon, label, detail, tone, dest, params }) => (
              <section
                key={label}
                style={{ cursor: onNavigate ? 'pointer' : 'default' }}
                onClick={() => onNavigate?.(dest, params)}
              >
                <i className={tone}><Icon size={20} strokeWidth={1.8} /></i>
                <span><strong>{label}</strong><small>{detail}</small></span>
                <b className="pending-chevron">›</b>
              </section>
            ))}
          </div>
        </article>
      </section>

      {/* This store's own figures only: the server answers for the signed-in Store Manager's store. */}
      <LeadTimePerformance mode="own" followPage from={pageRange.from} to={pageRange.to} />

      <section className="store-overview-bottom-grid">
        <article className="store-overview-panel upcoming-deliveries">
          <header>
            <h2><Package size={16} strokeWidth={1.8} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 7 }} />Ready for Collection</h2>
          </header>
          <div>
            {collectionGroups.map(({ title, note, jobs }) => (
              <section key={title}>
                <header>
                  <strong>{title}</strong>
                  <i><Package size={14} strokeWidth={1.8} /></i>
                </header>
                <b>{jobs.length} order{jobs.length === 1 ? '' : 's'}</b>
                <p>{jobs.map((job) => job.invoiceNumber).join(', ') || note}</p>
              </section>
            ))}
            <section aria-label="Collection to-do">
              <header><strong>To-do{collectionTodo.length ? ` · ${collectionTodo.length}` : ''}</strong><i><CheckCircle size={14} strokeWidth={1.8} /></i></header>
              {collectionTodo.length ? <small>{todoToTell ? `${todoToTell} to tell the customer · ` : ''}{collectionTodo.length - todoToTell} waiting to be collected</small> : null}
              {/* Every ready order is here, not the first few: a task that is not listed cannot be found. */}
              <div style={{ maxHeight: 260, overflowY: 'auto' }}>
                {collectionTodo.length ? collectionTodo.map((job) => (
                  <p key={job.invoiceNumber} style={{ cursor: 'pointer', margin: '4px 0' }} onClick={() => onNavigate?.('Orders', { invoice: job.invoiceNumber })}>
                    <b>{job.invoiceNumber}</b> · {job.customer} — {job.collectionNotifiedAt ? 'customer told, waiting to collect' : 'tell the customer it is ready'}
                  </p>
                )) : <p>Nothing waiting for collection.</p>}
              </div>
            </section>
            {readyWithoutDate ? <p className="store-overview-empty">{readyWithoutDate} ready order{readyWithoutDate === 1 ? ' has' : 's have'} no delivery date set.</p> : null}
          </div>
          <button type="button" onClick={() => onNavigate?.('Orders', { filter: 'Ready for Collection' })}>View all collections &nbsp;›</button>
        </article>

        <article className="store-overview-panel recent-store-notifications">
          <header>
            <h2>
              <Bell size={15} strokeWidth={1.8} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 7 }} />
              Recent Notifications
            </h2>
            <button type="button" onClick={() => onNavigate?.('Notifications')}>View all</button>
          </header>
          <div>
            {notificationItems.map(({ Icon, text, time, tone }) => (
              <section key={text}>
                <i className={tone}><Icon size={17} strokeWidth={1.8} /></i>
                <span><strong>{text}</strong><small>{time}</small></span>
              </section>
            ))}
          </div>
        </article>
      </section>
    </div>
  );
}
