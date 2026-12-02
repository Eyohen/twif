import { useCallback, useEffect, useRef, useState } from 'react';
import { ShoppingBag, RefreshCw, ExternalLink, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '../../lib/api';

// Shopify Orders: what the store has sold, kept apart from the bespoke invoices.
// The figures and the list share one period, and a Sync now button brings across
// anything the live updates missed.

const PAGE_SIZE = 50;
const lagosDay = (date) => new Date(date.getTime() + 60 * 60 * 1000).toISOString().slice(0, 10);
const today = () => lagosDay(new Date());
const daysAgo = (days) => lagosDay(new Date(Date.now() - days * 86400000));

const PERIODS = {
  today: { label: 'Today', range: () => [today(), today()] },
  yesterday: { label: 'Yesterday', range: () => [daysAgo(1), daysAgo(1)] },
  month: { label: 'This month', range: () => [`${today().slice(0, 8)}01`, today()] },
  last30: { label: 'Last 30 days', range: () => [daysAgo(29), today()] },
  year: { label: 'This year', range: () => [`${today().slice(0, 4)}-01-01`, today()] },
  all: { label: 'All time', range: () => ['', ''] },
  custom: { label: 'Custom', range: () => null },
};

const PAYMENT = [['', 'Any payment'], ['paid', 'Paid'], ['pending', 'Awaiting payment'], ['partially_paid', 'Partly paid'], ['refunded', 'Refunded'], ['voided', 'Voided']];
const FULFILMENT = [['', 'Any fulfilment'], ['unfulfilled', 'Not fulfilled'], ['partial', 'Partly fulfilled'], ['fulfilled', 'Fulfilled']];
const label = (value) => String(value || '').replace(/_/g, ' ').replace(/^./, (letter) => letter.toUpperCase());
const naira = (value, currency = 'NGN') => {
  try { return new Intl.NumberFormat('en-NG', { style: 'currency', currency, maximumFractionDigits: 0 }).format(Number(value || 0)); } catch { return `${currency} ${Number(value || 0).toLocaleString('en-NG')}`; }
};
const when = (value) => (value ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

function Pill({ value, kind }) {
  const good = kind === 'payment' ? value === 'paid' : value === 'fulfilled';
  const bad = ['refunded', 'voided'].includes(value);
  return <span className={`shopify-pill${good ? ' is-good' : ''}${bad ? ' is-bad' : ''}`}>{label(value)}</span>;
}

function OrderDetails({ orderId, onClose, canSync }) {
  const [order, setOrder] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api.get(`/oms/shopify/orders/${orderId}`)
      .then((response) => { if (!cancelled) setOrder(response.data?.data?.order || null); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [orderId]);

  const details = order?.details;
  const address = details?.shippingAddress;
  return (
    <div className="shopify-drawer-backdrop" onClick={onClose}>
      <aside className="shopify-drawer" role="dialog" aria-label="Order details" onClick={(event) => event.stopPropagation()}>
        <header>
          <div>
            <strong>{order ? `Order ${order.orderNumber || ''}` : 'Order'}</strong>
            {order ? <small>{when(order.placedAt)}</small> : null}
          </div>
          <button type="button" onClick={onClose} aria-label="Close order details"><X size={16} /></button>
        </header>
        {failed ? <p className="shopify-muted">The order could not be loaded.</p> : null}
        {!order && !failed ? <p className="shopify-muted">Loading…</p> : null}
        {order ? (
          <div className="shopify-drawer-body">
            <div className="shopify-drawer-status">
              <Pill value={order.financialStatus} kind="payment" />
              <Pill value={order.fulfillmentStatus} kind="fulfilment" />
            </div>

            {order.store && (order.store.channel || order.store.location) ? (
              <section>
                <h4>Store</h4>
                <p>{[order.store.location, order.store.channel].filter(Boolean).join(' · ')}</p>
              </section>
            ) : null}

            <section>
              <h4>Customer</h4>
              <p>{order.customer?.fullName || details?.customerName || 'Unknown'}</p>
              <p className="shopify-muted">{[order.customer?.phone || details?.phone, order.customer?.email || details?.email].filter(Boolean).join(' · ') || 'No contact details'}</p>
            </section>

            <section>
              <h4>Items</h4>
              {details?.lineItems?.length ? (
                <div className="shopify-items">
                  {details.lineItems.map((item, index) => (
                    <div key={`${item.title}-${index}`} className="shopify-item">
                      <div>
                        <span>{item.title}</span>
                        {item.variantTitle ? <small>{item.variantTitle}</small> : null}
                        {item.sku ? <small>SKU {item.sku}</small> : null}
                      </div>
                      <div className="shopify-item-qty">{item.quantity} × {naira(item.price, order.currency)}</div>
                      <div className="shopify-item-total">{naira(item.quantity * item.price, order.currency)}</div>
                    </div>
                  ))}
                </div>
              ) : <p className="shopify-muted">The items are not stored for this order yet. {canSync ? 'Press Sync now to bring them across.' : 'Ask the Owner to run a sync to bring them across.'}</p>}
            </section>

            {details ? (
              <section>
                <h4>Totals</h4>
                <div className="shopify-totals">
                  <div><span>Subtotal</span><span>{naira(details.subtotal, order.currency)}</span></div>
                  {details.discounts ? <div><span>Discounts</span><span>−{naira(details.discounts, order.currency)}</span></div> : null}
                  {details.shipping ? <div><span>Shipping</span><span>{naira(details.shipping, order.currency)}</span></div> : null}
                  {details.tax ? <div><span>Tax</span><span>{naira(details.tax, order.currency)}</span></div> : null}
                  <div className="is-total"><span>Total</span><span>{naira(order.total, order.currency)}</span></div>
                </div>
              </section>
            ) : <p><strong>Total</strong> {naira(order.total, order.currency)}</p>}

            {address ? (
              <section>
                <h4>Delivery</h4>
                <p>{[address.name, address.line1, address.line2, address.city, address.state, address.country].filter(Boolean).join(', ')}</p>
                {address.phone ? <p className="shopify-muted">{address.phone}</p> : null}
              </section>
            ) : null}

            {details?.note ? <section><h4>Note</h4><p>{details.note}</p></section> : null}
            {details?.gateway ? <p className="shopify-muted">Paid via {details.gateway}</p> : null}
            {order.shopifyAdminUrl && /^https?:/.test(order.shopifyAdminUrl)
              ? <a className="shopify-action" href={order.shopifyAdminUrl} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Open in Shopify</a> : null}
          </div>
        ) : null}
      </aside>
    </div>
  );
}

// Only the Owner can run a sync, so the button is not offered to anyone else.
export default function ShopifyOrdersPage({ canSync = false }) {
  const [period, setPeriod] = useState('today');
  const [custom, setCustom] = useState({ from: '', to: '' });
  const [search, setSearch] = useState('');
  const [payment, setPayment] = useState('');
  const [fulfillment, setFulfillment] = useState('');
  const [page, setPage] = useState(1);
  const [list, setList] = useState(null);
  const [metrics, setMetrics] = useState(null);
  const [failed, setFailed] = useState(false);
  const [openId, setOpenId] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [notice, setNotice] = useState(null);
  const [searchText, setSearchText] = useState('');
  const pollRef = useRef(null);

  const [from, to] = period === 'custom' ? [custom.from, custom.to] : PERIODS[period].range();

  // The search box waits for a pause in typing rather than asking on every key.
  useEffect(() => {
    const timer = setTimeout(() => { setSearch(searchText.trim()); setPage(1); }, 350);
    return () => clearTimeout(timer);
  }, [searchText]);

  const load = useCallback(() => {
    setFailed(false);
    const base = { ...(from ? { from } : {}), ...(to ? { to } : {}) };
    api.get('/oms/shopify/orders', { params: { ...base, ...(search ? { search } : {}), ...(payment ? { payment } : {}), ...(fulfillment ? { fulfillment } : {}), page, pageSize: PAGE_SIZE } })
      .then((response) => setList(response.data?.data || null))
      .catch(() => setFailed(true));
    api.get('/oms/shopify/metrics', { params: base })
      .then((response) => setMetrics(response.data?.data?.metrics || null))
      .catch(() => {});
  }, [from, to, search, payment, fulfillment, page]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => () => { if (pollRef.current) clearInterval(pollRef.current); }, []);

  const syncNow = async () => {
    setNotice(null);
    setSyncing(true);
    try {
      await api.post('/oms/shopify/import');
      pollRef.current = setInterval(async () => {
        try {
          const progress = (await api.get('/oms/shopify/import-status')).data?.data;
          if (progress && !progress.running) {
            clearInterval(pollRef.current);
            pollRef.current = null;
            setSyncing(false);
            setNotice({ tone: progress.error ? 'error' : 'success', text: progress.error || `Synced ${progress.customers} customers and ${progress.orders} orders.` });
            load();
          }
        } catch { clearInterval(pollRef.current); pollRef.current = null; setSyncing(false); }
      }, 1500);
    } catch (error) {
      setSyncing(false);
      setNotice({ tone: 'error', text: error.response?.data?.message || 'The sync could not be started.' });
    }
  };

  const orders = list?.orders || [];
  const pages = Math.max(1, Math.ceil((list?.total || 0) / PAGE_SIZE));
  const currency = metrics?.currency || 'NGN';
  const cards = metrics ? [
    ['Revenue (paid)', naira(metrics.revenue, currency), `${metrics.paidCount} paid order${metrics.paidCount === 1 ? '' : 's'}`],
    ['Orders', metrics.orderCount, metrics.refundedOrVoidedCount ? `${metrics.refundedOrVoidedCount} refunded or voided not counted` : 'In this period'],
    ['Average order', naira(metrics.averageOrderValue, currency), 'Paid orders'],
    ['Awaiting payment', naira(metrics.awaitingPaymentAmount, currency), `${metrics.awaitingPaymentCount} order${metrics.awaitingPaymentCount === 1 ? '' : 's'}`],
    ['Not yet fulfilled', metrics.unfulfilledCount, 'Orders to send'],
    ['Customers', metrics.customers, `${metrics.newCustomers} new · ${metrics.returningCustomers} returning`],
  ] : [];

  return (
    <div className="os-page">
      <div className="os-page-header">
        <div className="os-page-title">
          <ShoppingBag size={22} strokeWidth={1.8} />
          <div>
            <h2>Shopify Orders</h2>
            <p>What the online store has sold. These are kept separate from bespoke invoices and revenue.</p>
          </div>
        </div>
        {canSync ? (
          <button type="button" className="shopify-action" onClick={syncNow} disabled={syncing}>
            <RefreshCw size={14} /> {syncing ? 'Syncing…' : 'Sync now'}
          </button>
        ) : null}
      </div>

      {notice ? <div className={`os-message ${notice.tone === 'error' ? 'os-msg-error' : 'os-msg-success'}`} role="status">{notice.text}</div> : null}

      <div className="shopify-filters" role="group" aria-label="Period and filters">
        <select aria-label="Period" value={period} onChange={(event) => { setPeriod(event.target.value); setPage(1); }}>
          {Object.entries(PERIODS).map(([key, entry]) => <option key={key} value={key}>{entry.label}</option>)}
        </select>
        {period === 'custom' ? (
          <>
            <input type="date" aria-label="From" value={custom.from} max={custom.to || undefined} onChange={(event) => { setCustom({ ...custom, from: event.target.value }); setPage(1); }} />
            <input type="date" aria-label="To" value={custom.to} min={custom.from || undefined} onChange={(event) => { setCustom({ ...custom, to: event.target.value }); setPage(1); }} />
          </>
        ) : null}
        <select aria-label="Payment" value={payment} onChange={(event) => { setPayment(event.target.value); setPage(1); }}>
          {PAYMENT.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
        </select>
        <select aria-label="Fulfilment" value={fulfillment} onChange={(event) => { setFulfillment(event.target.value); setPage(1); }}>
          {FULFILMENT.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
        </select>
        <input type="search" aria-label="Search orders" placeholder="Search order no., name, email or phone" value={searchText} onChange={(event) => setSearchText(event.target.value)} />
      </div>

      {cards.length ? (
        <div className="shopify-metrics">
          {cards.map(([title, value, note]) => (
            <div key={title} className="os-card shopify-metric">
              <span>{title}</span>
              <strong>{value}</strong>
              <small>{note}</small>
            </div>
          ))}
        </div>
      ) : null}

      {metrics?.topProducts?.length ? (
        <section className="os-card">
          <div className="os-card-head"><div><strong>Top products</strong><p>By quantity sold in this period</p></div></div>
          <div className="os-card-body" style={{ gap: 0 }}>
            {metrics.topProducts.map((product) => (
              <div key={product.title} className="shopify-product-row">
                <span>{product.title}</span>
                <span>{product.quantity} sold</span>
                <span>{naira(product.revenue, currency)}</span>
              </div>
            ))}
            {metrics.ordersWithoutItems ? <p className="shopify-muted">{metrics.ordersWithoutItems} order{metrics.ordersWithoutItems === 1 ? '' : 's'} not counted here yet. {canSync ? 'Press Sync now to bring their items across.' : 'Ask the Owner to run a sync to bring their items across.'}</p> : null}
          </div>
        </section>
      ) : null}

      <section className="os-card">
        <div className="os-card-head"><div><strong>Orders</strong><p>{list ? `${list.total} order${list.total === 1 ? '' : 's'}` : 'Loading…'}</p></div></div>
        <div className="os-card-body" style={{ padding: 0 }}>
          {failed ? <p className="shopify-muted" style={{ padding: 16 }}>The orders could not be loaded.</p> : null}
          {list && !orders.length && !failed ? <p className="shopify-muted" style={{ padding: 16 }}>No orders match these filters.</p> : null}
          {orders.length ? (
            <div className="shopify-table-wrap">
              <table className="shopify-orders-table">
                <thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Store</th><th>Payment</th><th>Fulfilment</th><th>Items</th><th>Total</th></tr></thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order.id} tabIndex={0} onClick={() => setOpenId(order.id)} onKeyDown={(event) => { if (event.key === 'Enter') setOpenId(order.id); }}>
                      <td><strong>{order.orderNumber || '—'}</strong></td>
                      <td>{when(order.placedAt)}</td>
                      <td>{order.customer?.fullName || '—'}<small>{order.customer?.phone || order.customer?.email || ''}</small></td>
                      <td>
                        {order.store && (order.store.location || order.store.channel)
                          ? <>{order.store.location || order.store.channel}{order.store.location && order.store.channel ? <small>{order.store.channel}</small> : null}</>
                          : '—'}
                      </td>
                      <td><Pill value={order.financialStatus} kind="payment" /></td>
                      <td><Pill value={order.fulfillmentStatus} kind="fulfilment" /></td>
                      <td>{order.itemCount ?? '—'}</td>
                      <td>{naira(order.total, order.currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
        {pages > 1 ? (
          <div className="shopify-pager">
            <button type="button" className="shopify-action" onClick={() => setPage(page - 1)} disabled={page <= 1} aria-label="Previous page"><ChevronLeft size={14} /></button>
            <span>Page {page} of {pages}</span>
            <button type="button" className="shopify-action" onClick={() => setPage(page + 1)} disabled={page >= pages} aria-label="Next page"><ChevronRight size={14} /></button>
          </div>
        ) : null}
      </section>

      {openId ? <OrderDetails orderId={openId} onClose={() => setOpenId('')} canSync={canSync} /> : null}
    </div>
  );
}
