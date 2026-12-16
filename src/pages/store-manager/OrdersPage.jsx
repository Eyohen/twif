import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Clock, Package, CheckCircle, AlertCircle, Search, ChevronRight, Eye, Plus, FileText } from 'lucide-react';
import { useStores, money, invoiceApprovalStatus, amountReceived, formatMoment, daysUntilDue, dueDateLabel, toNumber, filterByPeriod, leadTimeStatus } from '../../utils/oms';
import { periodFromParams } from '../../utils/periodNav';
import PeriodFilter, { ALL_TIME, DEFAULT_PERIODS, periodsWithAllTime, initialCustomRange } from '../../components/oms/PeriodFilter';
import { api } from '../../lib/api';
import { Status } from '../../components/oms/Common';
import OrderDetailsPage from './OrderDetailsPage';
import Pagination from '../../components/oms/Pagination';

const KPI_COUNT = 5;
const READY_STATES = ['Ready', 'Ready for Collection'];
// An order is an invoice that has been paid for, in full or in part. "Orders"
// is therefore the view the register opens on, and "All" (which also holds
// invoices nobody has paid anything on yet) comes last.
const FILTER_TABS = ['Orders', 'Pending Accounts', 'In Production', 'Ready for Collection', 'Unpaid', 'Partial Paid', 'Paid', 'All'];
const PERIODS = periodsWithAllTime();
// An order is paid in full or in part, or has been approved for production by
// the Owner or an Admin without the payment the shop asks for. Those are real
// orders however little has been paid, so they are listed with the rest.
const approvedWithoutPayment = (order) => Boolean(order.job?.productionOverride);
const isPaidOrPart = (order) => ['Fully Paid', 'Paid', 'Partial Paid'].includes(order.paymentStatus) || approvedWithoutPayment(order);
// When production marked the order ready. Orders finished before that moment
// was recorded fall back to the last time the sheet changed.
// On Time / Delayed under the Marked Ready date, once the order has been marked ready.
const leadTimeOf = (order) => leadTimeStatus(order.job?.delivery || order.deliveryDate, readyOn(order));
const LeadTime = ({ order }) => {
  const status = leadTimeOf(order);
  return status ? <div className={`lead-time ${status === 'Delayed' ? 'is-delayed' : 'is-on-time'}`} style={{ marginTop: 2 }}>{status}</div> : null;
};
const readyOn = (order) => (READY_STATES.includes(order.job?.status) ? (order.job.readyAt || order.job.updatedAt || null) : null);
const shortDate = (value) => (value ? new Date(value).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');

// The date an order counts as created: the day the customer first paid, in full
// or in part — not the day the invoice was raised. Nothing is shown until they
// have paid. A date typed without a time is read as that calendar day.
const createdOn = (order) => {
  const value = order.firstPaymentAt;
  if (!value) return '—';
  const day = String(value).length === 10 ? `${value}T00:00:00` : value;
  return shortDate(day);
};

export default function StoreManagerOrdersPage({ sentInvoices = [], onNavigate, currentRole, role = 'store_manager', onInvoiceChanged, onInvoiceDeleted, onOrderSheetRemoved, onOrderSheetUpdated }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState(() => {
    const requested = searchParams.get('filter');
    return FILTER_TABS.includes(requested) ? requested : 'Orders';
  });
  // The Overview opens this page on the period its figure was counted over.
  const carried = periodFromParams(searchParams, ['all', 'lastMonth', 'lastWeek', 'yesterday', 'today', 'week', 'month', 'year', 'custom'], 'today');
  const [period, setPeriod] = useState(carried.period);
  const [range, setRange] = useState(carried.range);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [activeKpiDot, setActiveKpiDot] = useState(0);
  const [sortOrder, setSortOrder] = useState('Newest First');
  // The Owner and Admin see every store's orders and can narrow to one.
  const knownStores = useStores();
  const [storeFilter, setStoreFilter] = useState('All');
  const [page, setPage] = useState(1);
  const kpiScrollRef = useRef(null);
  const showStore = role === 'owner' || role === 'admin';
  // Deleting an order sheet is the Owner's alone.
  const [deleteNotice, setDeleteNotice] = useState('');
  const deleteSheet = async (order) => {
    if (!window.confirm(`Delete the order sheet for ${order.invoiceNumber}? This cannot be undone. The invoice stays and a new sheet can be raised.`)) return;
    try {
      const response = await api.delete(`/oms/invoices/${order.invoiceNumber}/order-sheet`);
      const data = response.data?.data || {};
      if (data.removedInvoice) onInvoiceDeleted?.(order.invoiceNumber);
      else if (data.invoice) { onInvoiceChanged?.(data.invoice); onOrderSheetRemoved?.(order.invoiceNumber); }
      setSelectedOrder(null);
      setDeleteNotice(`The order sheet for ${order.invoiceNumber} was deleted.`);
    } catch (error) {
      setDeleteNotice(error.response?.data?.message || 'That order sheet could not be deleted.');
    }
  };

  const handleKpiScroll = () => {
    if (!kpiScrollRef.current) return;
    const { scrollLeft, scrollWidth } = kpiScrollRef.current;
    const cardWidth = scrollWidth / KPI_COUNT;
    setActiveKpiDot(Math.round(scrollLeft / cardWidth));
  };

  const allOrders = useMemo(
    () => sentInvoices.map((invoice) => ({ ...invoice, job: invoice.orderSheet || {}, approval: invoiceApprovalStatus(invoice) })),
    [sentInvoices]
  );
  const storeOptions = useMemo(() => {
    const names = new Map();
    (knownStores || []).filter((store) => store.status === 'active').forEach((store) => {
      const name = String(store.name || store.key || '').replace(/\s+Store$/i, '').trim();
      if (name) names.set(name.toLowerCase(), name);
    });
    allOrders.forEach((order) => {
      const name = String(order.store || '').trim();
      if (name && !names.has(name.toLowerCase())) names.set(name.toLowerCase(), name);
    });
    return [...names.values()].sort((a, b) => a.localeCompare(b));
  }, [knownStores, allOrders]);
  // Every figure and list below reads over the chosen store and period.
  const orders = useMemo(() => {
    const inStore = showStore && storeFilter !== 'All'
      ? allOrders.filter((order) => String(order.store || '').trim().toLowerCase() === storeFilter.toLowerCase())
      : allOrders;
    return filterByPeriod(inStore, (order) => order.createdAt || order.invoiceDate, period, range.from, range.to);
  }, [allOrders, showStore, storeFilter, period, range]);
  const requestedInvoice = searchParams.get('invoice');

  // Notification links carry the invoice number. Open the matching order
  // detail once invoices have loaded instead of stopping at the register.
  useEffect(() => {
    if (!requestedInvoice) return;
    const match = allOrders.find((order) => order.invoiceNumber === requestedInvoice);
    if (!match) return;
    setSelectedOrder(match);
    setSearchParams({}, { replace: true });
  }, [requestedInvoice, allOrders, setSearchParams]);
  // Arriving with ?filter=... (the overview's Ready for Pickup link) is read
  // once, then cleared so the address does not keep re-applying it.
  useEffect(() => {
    if (!searchParams.get('filter')) return;
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);
  const matchesFilter = (order) => filter === 'All'
    || (filter === 'Orders' && isPaidOrPart(order))
    || (filter === 'Unpaid' && !['Fully Paid', 'Paid', 'Partial Paid'].includes(order.paymentStatus))
    || (filter === 'Partial Paid' && order.paymentStatus === 'Partial Paid')
    || (filter === 'Paid' && ['Fully Paid', 'Paid'].includes(order.paymentStatus))
    || (filter === 'Pending Accounts' && order.approval === 'Pending Accounts')
    || (filter === 'In Production' && ['Assigned', 'In Progress'].includes(order.job.status))
    || (filter === 'Ready for Collection' && READY_STATES.includes(order.job.status));
  // The sort control offered Newest and Oldest and did neither.
  const orderedAt = (order) => new Date(order.createdAt || order.invoiceDate || 0).getTime();
  const filtered = useMemo(() => orders
    .filter((order) => matchesFilter(order)
      && `${order.invoiceNumber} ${order.customer} ${order.phone || ''}`.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => (sortOrder === 'Oldest First' ? orderedAt(a) - orderedAt(b) : orderedAt(b) - orderedAt(a))),
  [orders, search, filter, sortOrder]);

  // An order sheet is what Production works from, so an invoice without one
  // has not become an order yet however it is paid.
  const awaitingSheet = orders.filter((order) => !order.job?.status);

  const PAGE_SIZE = 50;
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const paidOrders = orders.filter(isPaidOrPart);
  const pendingAccounts = orders.filter((order) => order.approval === 'Pending Accounts');
  const inProduction = orders.filter((order) => ['Assigned', 'In Progress'].includes(order.job.status));
  const ready = orders.filter((order) => ['Ready', 'Ready for Collection'].includes(order.job.status));
  const outstanding = orders.filter((order) => !['Fully Paid', 'Paid'].includes(order.paymentStatus));
  const totalFor = (items) => items.reduce((sum, order) => sum + Number(order.total || 0), 0);
  const productionStatus = (order) => order.approval === 'Pending Accounts' ? 'Pending Accounts' : order.job.status === 'Ready' ? 'Ready for Collection' : order.job.status || order.orderStatus || 'In Production';

  useEffect(() => { window.scrollTo(0, 0); }, []);

  if (selectedOrder) {
    return <OrderDetailsPage order={selectedOrder} currentRole={currentRole} role={role} onDeleteSheet={['owner', 'admin'].includes(role) ? () => deleteSheet(selectedOrder) : undefined} onSheetChanged={(invoiceNumber, sheet) => { onOrderSheetUpdated?.(invoiceNumber, sheet); setSelectedOrder((current) => (current ? { ...current, orderSheet: sheet, job: sheet } : current)); }} onBack={() => { setSelectedOrder(null); window.scrollTo(0, 0); }} />;
  }

  const kpis = [
    { Icon: FileText, label: 'Orders', count: paidOrders.length, total: totalFor(paidOrders), tone: '#f6f1ff', iconColor: '#5b3fa0', textColor: '#5b3fa0' },
    { Icon: Clock, label: 'Pending Accounts', count: pendingAccounts.length, total: totalFor(pendingAccounts), tone: '#fffbf0', iconColor: '#c97b08', textColor: '#7a6030' },
    { Icon: Package, label: 'In Production', count: inProduction.length, total: totalFor(inProduction), tone: '#f0f4ff', iconColor: '#3a5098', textColor: '#3a5098' },
    { Icon: CheckCircle, label: 'Ready for Collection', count: ready.length, total: totalFor(ready), tone: '#f0faf4', iconColor: '#2a7d4f', textColor: '#2a7d4f' },
    { Icon: AlertCircle, label: 'Outstanding Payments', count: outstanding.length, total: totalFor(outstanding), tone: '#fff5f0', iconColor: '#8a3520', textColor: '#8a3520' },
  ];

  const filterTabs = FILTER_TABS;

  return (
    <div className="os-page">
      {deleteNotice ? (
        <div className={`os-message ${/could not|already|cannot/i.test(deleteNotice) ? 'os-msg-error' : 'os-msg-success'}`} role="status">{deleteNotice}</div>
      ) : null}
      {/* Page header */}
      <div className="os-page-header">
        <div className="os-page-title">
          <Package size={22} strokeWidth={1.8} />
          <div>
            <h2>Orders</h2>
            <p>Track production, payments and deliveries across all orders</p>
          </div>
        </div>
        <button
          type="button"
          className="os-release-btn"
          style={{ width: 'auto', padding: '10px 20px', fontSize: 14 }}
          onClick={() => onNavigate?.('Order Sheet')}
        >
          <Plus size={15} strokeWidth={2} />
          New Order
        </button>
      </div>

      {/* An invoice with no order sheet is not yet an order: nothing has been
          written down for Production to work from. They are called out here
          because the register gives no other sign of it. */}
      {awaitingSheet.length ? (
        <div className="orders-awaiting">
          <div>
            <strong>{awaitingSheet.length} invoice{awaitingSheet.length === 1 ? '' : 's'} without an order sheet</strong>
            <p>Raise one and it goes to Production as soon as Accounts approve the invoice.</p>
          </div>
          <div className="orders-awaiting-list">
            {awaitingSheet.slice(0, 6).map((order) => (
              <button
                type="button"
                key={order.invoiceNumber}
                onClick={() => onNavigate?.('Order Sheet', { invoice: order.invoiceNumber })}
              >
                <span>{order.customer}</span>
                <small>{order.invoiceNumber}</small>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {/* KPI stat cards */}
      <div className="os-kpi-row os-kpi-row-five" ref={kpiScrollRef} onScroll={handleKpiScroll}>
        {kpis.map(({ Icon, label, count, total, tone, iconColor, textColor }) => (
          <div key={label} className="os-card" style={{ background: tone, borderColor: '#eee5da' }}>
            <div style={{ padding: '16px 18px', display: 'flex', alignItems: 'flex-start', gap: 12 }}>
              <div style={{
                width: 38, height: 38, borderRadius: 10, background: '#fff',
                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
              }}>
                <Icon size={18} strokeWidth={1.8} style={{ color: iconColor }} />
              </div>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#8a7a6a', textTransform: 'uppercase', letterSpacing: '0.06em', lineHeight: 1.3 }}>{label}</div>
                <div style={{ fontSize: 24, fontWeight: 800, color: '#1a1611', lineHeight: 1.2, marginTop: 4 }}>{count}</div>
                <div style={{ fontSize: 12, color: textColor, fontWeight: 600 }}>{money.format(total)}</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Filter bar */}
      <div className="os-card">
        <div className="os-card-body" style={{ gap: 10 }}>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <label style={{
              flex: 1, minWidth: 240, display: 'flex', alignItems: 'center', gap: 8,
              padding: '9px 12px', border: '1px solid #ddd5c8', borderRadius: 8, background: '#fff',
            }}>
              <Search size={15} strokeWidth={1.8} style={{ color: '#b0a090', flexShrink: 0 }} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by invoice number, customer name or phone..."
                style={{ border: 'none', outline: 'none', fontSize: 14, color: '#1a1611', background: 'transparent', flex: 1 }}
              />
            </label>
            <label className="os-field" style={{ minWidth: 160 }}>
              <select value={sortOrder} onChange={(event) => setSortOrder(event.target.value)}>
                <option>Newest First</option>
                <option>Oldest First</option>
              </select>
            </label>
            {showStore ? (
              <label className="os-field" style={{ minWidth: 160 }}>
                <select value={storeFilter} onChange={(event) => { setStoreFilter(event.target.value); setPage(1); }} aria-label="Filter orders by store">
                  <option value="All">All stores</option>
                  {storeOptions.map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
              </label>
            ) : null}
          </div>
          <PeriodFilter period={period} onPeriod={setPeriod} from={range.from} to={range.to} onFrom={(from) => setRange((current) => ({ ...current, from }))} onTo={(to) => setRange((current) => ({ ...current, to }))} periods={PERIODS} />
          {/* Tab pills */}
          <nav className="os-filter-pills" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {filterTabs.map((item) => (
              <button
                key={item}
                aria-pressed={filter === item}
                onClick={() => setFilter(item)}
                style={{
                  padding: '7px 14px', borderRadius: 20, fontSize: 12, fontWeight: 600,
                  border: filter === item ? 'none' : '1px solid #ddd5c8',
                  background: filter === item ? '#1a1611' : 'transparent',
                  color: filter === item ? '#fff' : '#5a4e42',
                  cursor: 'pointer', transition: 'all 0.15s',
                }}
              >{item}</button>
            ))}
          </nav>
        </div>
      </div>

      {/* Desktop table */}
      <div className="os-desktop-table" style={{ overflowX: 'auto', borderRadius: 12, border: '1px solid #eee5da', background: '#fff' }}>
        <table style={{ width: '100%', minWidth: 1180, borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: '#faf7f3' }}>
              {['Invoice No.', 'Customer', ...(showStore ? ['Store'] : []), 'Items', 'Invoice Total', 'Payment', 'Delivery Date', 'Production', 'Marked Ready', 'Created', 'Actions'].map((col) => (
                <th key={col} style={{
                  padding: '11px 14px', textAlign: 'left', fontSize: 11,
                  fontWeight: 700, color: '#8a7a6a', textTransform: 'uppercase',
                  letterSpacing: '0.08em', whiteSpace: 'nowrap',
                }}>{col}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((order) => {
              const delivery = order.job.delivery || order.deliveryDate;
              const status = productionStatus(order);
              const custInitials = order.customer?.split(' ').map((part) => part[0]).join('').slice(0, 2);
              const received = amountReceived(order);
              // Older invoices stored the entered amount as the invoice total
              // without a separate `paid` property. The Store Orders register
              // should still report that real recorded amount instead of
              // claiming that no amount exists.
              const paymentAmount = received ?? toNumber(order.balanceDue ?? order.total);
              return (
                <tr
                  key={order.invoiceNumber}
                  style={{ borderBottom: '1px solid #f3ede5', cursor: 'pointer' }}
                  onMouseEnter={(e) => e.currentTarget.style.background = '#faf7f3'}
                  onMouseLeave={(e) => e.currentTarget.style.background = ''}
                  onClick={() => setSelectedOrder(order)}
                >
                  <td style={{ padding: '12px 14px' }}>
                    <div style={{ fontWeight: 800, fontSize: 14, color: '#0f0b06', whiteSpace: 'nowrap' }}>{order.invoiceNumber}</div>
                    {/* An "Order #" was printed here, counted down from 1256 by
                        the row's position — a number that existed nowhere. */}
                    {!showStore ? <div style={{ fontSize: 11, color: '#8a7a6a' }}>{order.store || order.job.store || ''}</div> : null}
                  </td>
                  <td style={{ padding: '12px 14px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{
                        width: 30, height: 30, borderRadius: '50%', background: '#0f0b06',
                        color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: 11, fontWeight: 800, flexShrink: 0,
                      }}>{custInitials}</div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 13, color: '#3d352c' }}>{order.customer}</div>
                        <div style={{ fontSize: 11, color: '#8a7a6a' }}>{order.phone || order.job.phone || '—'}</div>
                      </div>
                    </div>
                  </td>
                  {showStore ? (
                    <td style={{ padding: '12px 14px', fontSize: 13, color: '#5a4e42', whiteSpace: 'nowrap' }}>
                      {order.store || order.job.store || 'Not assigned'}
                    </td>
                  ) : null}
                  <td style={{ padding: '12px 14px', fontSize: 13, color: '#5a4e42' }}>
                    {order.pieces || order.job.pieces || 1}
                    <span style={{ fontSize: 11, color: '#8a7a6a', marginLeft: 3 }}>pcs</span>
                  </td>
                  <td style={{ padding: '12px 14px', fontWeight: 700, fontSize: 13, color: '#1a1611' }}>{money.format(order.total)}</td>
                  <td style={{ padding: '12px 14px' }} onClick={(e) => e.stopPropagation()}>
                    <Status>{order.paymentStatus}</Status>
                    <div style={{ fontSize: 11, color: '#8a7a6a', marginTop: 3 }}>
                      {order.paymentStatus === 'Fully Paid'
                        ? 'Paid in Full'
                        : `${money.format(paymentAmount)} paid`}
                    </div>
                  </td>
                  <td style={{ padding: '12px 14px' }}>
                    <div style={{ fontSize: 13, color: '#5a4e42' }}>
                      {delivery ? formatMoment(delivery) : 'Not set'}
                    </div>
                    {/* This read "Overdue" for every row past the third, and
                        counted 4, 3, 2 days left for the first three — from the
                        row's position, not the delivery date. */}
                    <div style={{ fontSize: 11, fontWeight: 600, color: daysUntilDue(delivery) !== null && daysUntilDue(delivery) < 0 ? '#8a3520' : '#2a7d4f', marginTop: 2 }}>
                      {dueDateLabel(delivery, order.job?.status)}
                    </div>
                  </td>
                  <td style={{ padding: '12px 14px' }} onClick={(e) => e.stopPropagation()}>
                    <Status>{status}</Status>
                    <div style={{ fontSize: 11, color: '#8a7a6a', marginTop: 3 }}>
                      {status === 'Pending Accounts' ? 'Awaiting confirm' : status === 'Ready for Collection' ? 'Awaiting pickup' : 'With Production'}
                    </div>
                  </td>
                  <td style={{ padding: '12px 14px', fontSize: 13, color: '#5a4e42', whiteSpace: 'nowrap' }}>
                    {shortDate(readyOn(order))}
                    <LeadTime order={order} />
                  </td>
                  <td style={{ padding: '12px 14px', fontSize: 13, color: '#5a4e42' }}>
                    {createdOn(order)}
                  </td>
                  {/* View opened a menu of five items, four of which did
                      nothing — including Email Customer and Email Accounts —
                      and the fifth repeated what clicking the row already does. */}
                  <td style={{ padding: '12px 14px' }} onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => setSelectedOrder(order)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 4,
                        padding: '5px 10px', border: '1px solid #ddd5c8', borderRadius: 6,
                        fontSize: 12, fontWeight: 600, background: '#fff', color: '#1a1611', cursor: 'pointer', fontFamily: 'inherit',
                      }}
                    >
                      <Eye size={12} strokeWidth={1.8} /> View
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!filtered.length ? (
          <div style={{ textAlign: 'center', padding: '40px 20px', color: '#8a7a6a', fontSize: 14 }}>
            No orders match this view.
          </div>
        ) : null}
      </div>

      {/* Mobile card list */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }} className="os-customers-mobile-list">
        {visible.map((order, index) => {
          const delivery = order.job.delivery || order.deliveryDate;
          const status = productionStatus(order);
          const custInitials = order.customer?.split(' ').map((part) => part[0]).join('').slice(0, 2);
          return (
            <div key={`m-${order.invoiceNumber}`} className="os-card">
              <div style={{ padding: '12px 16px', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{
                    width: 38, height: 38, borderRadius: '50%', background: '#0f0b06',
                    color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 13, fontWeight: 800, flexShrink: 0,
                  }}>{custInitials}</div>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 800, color: '#0f0b06' }}>{order.invoiceNumber}</div>
                    <div style={{ fontWeight: 700, fontSize: 14, color: '#3d352c' }}>{order.customer}</div>
                    <div style={{ fontSize: 12, color: '#8a7a6a' }}>{order.phone || order.job.phone || 'No phone'}</div>
                  </div>
                </div>
                <Status>{status}</Status>
              </div>
              <div style={{ borderTop: '1px solid #f3ede5', display: 'grid', gridTemplateColumns: '1fr 1fr', padding: '10px 16px', gap: 8 }}>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#8a7a6a', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Invoice Total</div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#1a1611', marginTop: 2 }}>{money.format(order.total)}</div>
                </div>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#8a7a6a', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Payment</div>
                  <div style={{ marginTop: 2 }}><Status>{order.paymentStatus}</Status></div>
                </div>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#8a7a6a', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Delivery</div>
                  <div style={{ fontSize: 12, color: '#1a1611', marginTop: 2 }}>
                    {delivery ? new Date(`${String(delivery).slice(0, 10)}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Not set'}
                  </div>
                  {/* Same row-position count as the table above had: on a
                      phone every order past the third read "Overdue". */}
                  <div style={{ fontSize: 11, fontWeight: 600, color: daysUntilDue(delivery) !== null && daysUntilDue(delivery) < 0 ? '#8a3520' : '#2a7d4f', marginTop: 1 }}>
                    {dueDateLabel(delivery, order.job?.status)}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#8a7a6a', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Items</div>
                  <div style={{ fontSize: 12, color: '#1a1611', marginTop: 2 }}>{order.pieces || order.job.pieces || 1} pieces</div>
                </div>
                {readyOn(order) ? (
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#8a7a6a', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Marked Ready</div>
                    <div style={{ fontSize: 12, color: '#1a1611', marginTop: 2 }}>{shortDate(readyOn(order))}</div>
                    <LeadTime order={order} />
                  </div>
                ) : null}
                {showStore ? (
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#8a7a6a', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Store</div>
                    <div style={{ fontSize: 12, color: '#1a1611', marginTop: 2 }}>{order.store || order.job.store || 'Not assigned'}</div>
                  </div>
                ) : null}
              </div>
              <div style={{ borderTop: '1px solid #f3ede5', padding: '10px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 12, color: '#8a7a6a' }}>
                  Created {createdOn(order)}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedOrder(order)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 6,
                    padding: '7px 14px', border: '1px solid #ddd5c8', borderRadius: 8,
                    fontSize: 13, fontWeight: 600, background: '#fff', color: '#1a1611', cursor: 'pointer',
                  }}
                >
                  View Order <ChevronRight size={13} strokeWidth={2} />
                </button>
              </div>
            </div>
          );
        })}
        {!filtered.length ? (
          <div className="os-card" style={{ textAlign: 'center', padding: '40px 20px', color: '#8a7a6a', fontSize: 14 }}>
            No orders match this view.
          </div>
        ) : null}
      </div>

      <Pagination
        page={currentPage}
        pageSize={PAGE_SIZE}
        total={filtered.length}
        onPage={setPage}
        noun="orders"
      />
    </div>
  );
}
