import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { LayoutDashboard, Package, Users, FileText, CreditCard, Factory, Boxes, Bell, BarChart2, Settings as Settings2, ClipboardList, CheckSquare, Calendar, Users2, UserCog, Building2, Star, Download, LoaderCircle, TrendingUp, TrendingDown, ArrowRight, PieChart, AlertTriangle, AlertCircle, CheckCircle, Clock, DollarSign, BarChart, Activity, Filter, RefreshCw, MessageCircle, MapPin, Phone, Edit2, Trash2, Plus, Store, ShoppingCart, MoreHorizontal, Search, Eye, ArrowLeft, ChevronRight, Tag, Scissors, Ruler, Award, Camera, Image, Layers, ListChecks, Save } from 'lucide-react';
import { api, getStoredAccessToken, setStoredAccessToken } from './lib/api';
import LoginPage from './pages/auth/LoginPage';
import MyTasksPage from './pages/tailor/MyTasksPage';
import WeeklyLogPage from './pages/tailor/WeeklyLogPage';
import TailorReportsPage from './pages/production/TailorReportsPage';
import StoreManagerOverviewPage from './pages/store-manager/OverviewPage';
import StoreManagerCustomersPage from './pages/store-manager/CustomersPage';
import StoreManagerOrdersPage from './pages/store-manager/OrdersPage';
import StoreManagerOrderSheetsPage from './pages/store-manager/OrderSheetsPage';
import OrderSheetDetailsPage from './pages/store-manager/OrderSheetDetailsPage';
import AccountsInvoicesPage from './pages/accounts/InvoicesPage';
import AccountsPaymentsPage from './pages/accounts/PaymentsPage';
import AccountsInventoryReconciliationPage from './pages/accounts/InventoryReconciliationPage';
import UserManagementPage from './pages/owner/UserManagementPage';
import MembershipsPage from './pages/owner/MembershipsPage';
import SettingsPage from './pages/owner/SettingsPage';
import ChangePinDialog from './components/oms/ChangePinDialog';
import ShopifySyncPage from './pages/owner/ShopifySyncPage';
import ShopifyOrdersPage from './pages/owner/ShopifyOrdersPage';
import DepartmentsPage from './pages/owner/DepartmentsPage';
import InventoryManagerOverviewPage from './pages/inventory/OverviewPage';
import InventoryListPage from './pages/inventory/InventoryListPage';
import LeadTimePerformance from './components/oms/LeadTimePerformance';
import InventoryAssignFabricTab from './pages/inventory/AssignFabricTab';
import { roles, inventoryCategories, navByRole, accountTypeByRole } from './config/oms';
import { Stat, Status, SectionHeader } from './components/oms/Common';
import useLabelledTables from './hooks/useLabelledTables';
import useCarouselIndicators from './hooks/useCarouselIndicators';
import { usePaymentEvidence } from './hooks/usePaymentEvidence';
import InvoiceActionConfirmModal from './components/oms/InvoiceActionConfirmModal';
import JobCommentThread from './components/oms/JobCommentThread';
import RecordPaymentForm from './components/oms/RecordPaymentForm';
import PaymentEvidenceGallery from './components/oms/PaymentEvidenceGallery';
import Pagination from './components/oms/Pagination';
import {
  money, todayIso, addDaysIso, invoiceSeed, invoiceItemSeed, trackingTokenSeed, toNumber,
  dateInputValue, customerStatus, paymentStatusLabels, invoiceApprovalStatus, invoiceDisplayApproval, invoiceReviewLabel,
  isInvoiceApproved, canShowJobInProduction, productionBlockReason, productionJobFromInvoice,
  mergeJobsByInvoice, classNames, isAwaitingPayment, isFullyPaid, paidPercent, DEFAULT_RELEASE_PERCENT,
  worksOnJob, jobTailors, jobPieceTotal, scoreDepartmentsOf, departmentScoreOf, tailorPiecesOnJob, averageScore, byRecentUpdate, wasStopped,
  invoiceDocumentPayload, PERIOD_OPTIONS, filterByPeriod, periodTrend, isEliteCustomer,
  periodWindow, previousWindow, withinWindow, changeAgainst, changeLabel, LOG_PERIODS, paymentsRecordedIn, lineDiscountAmount, fabricEntryLabel, fabricRequirementOf,
  amountReceived, invoicePayable, formatMoment, CUSTOMER_TRACKING_STEPS,
  fitNoteFromOrderSheet, orderNoteFromOrderSheet,
  openDocumentTab, presentInvoiceDocument, downloadInvoicePdf as saveInvoicePdf, PENDING_APPROVAL_MARK, PENDING_APPROVAL_MESSAGE,
  useStores,
  useDepartments,
  daysUntilDue, dueDateLabel, isFinishedStatus, isOrder, readyBlockReason,
  paymentsAwaitingReview, paymentReviewLabel, reviewPayment, clarifyPayment, hasFlaggedPayment, discountHoldsApproval,
} from './utils/oms';
import { startVisiblePolling } from './utils/polling';
import { DEPARTMENT_FIELDS, departmentConfig, missingDepartmentDetails } from './config/departmentFields';
import { isValidPhone, phoneDigits, PHONE_ERROR, PHONE_MAX_LENGTH, PHONE_PATTERN } from './utils/phone';
import DiscountField from './components/oms/DiscountField';
import { orderedMeasurementEntries } from './utils/measurements';
import { compressedImageDataUrl } from './utils/image';
import ClarificationImagePicker from './components/oms/ClarificationImagePicker';
import { periodParams, periodFromParams } from './utils/periodNav';
import ReportPeriodFilter, { reportRange, REPORT_PERIODS } from './components/oms/ReportPeriodFilter';
import DiscountApprovalPanel from './components/oms/DiscountApprovalPanel';
import PeriodFilter, { ALL_TIME, DEFAULT_PERIODS, periodsWithAllTime, initialCustomRange } from './components/oms/PeriodFilter';
import { TailorTargetBoard } from './components/oms/TailorTargets';
import { deleteDraftsOf, purgeStaleDrafts } from './utils/sheetDrafts';
import PushToggle from './components/oms/PushToggle';
import { displayPictures, fetchStyleImages, mergeStyleImages, useWithStyleImages } from './utils/styleImages';
import useSheetDraft from './hooks/useSheetDraft';
import TailorTargetPage from './pages/production/TailorTargetPage';

const trackingBaseUrl = (
  import.meta.env.VITE_TRACKING_BASE_URL ||
  window.location.origin ||
  'http://localhost:5173'
).replace(/\/+$/, '');

const trackingUrlForToken = (token) => `${trackingBaseUrl}/c/${token}`;
const OMS_SESSION_KEY = 'twif_oms_session';
// Approving an invoice releases it toward production, so enough of the money
// has to be in first — the same rule Production itself checks, so the two
// gates cannot fall out of sync (see the account-approval route on the
// server, which enforces this too).
const canApproveInvoice = (invoice, releasePercent = DEFAULT_RELEASE_PERCENT) => (
  !discountHoldsApproval(invoice) && (isFullyPaid(invoice) || paidPercent(invoice) >= releasePercent)
);
const tailorDepartmentsOf = (person = {}) => [...new Set([
  ...(Array.isArray(person.tailorDepartments) ? person.tailorDepartments : []),
  person.tailorDepartment,
].filter(Boolean))];

const roleSlug = (value = '') => String(value || '').replaceAll('_', '-');
const viewSlug = (value = '') => String(value || '').toLowerCase().replaceAll('&', 'and').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
// Sessions are persistent by design, but the scope requires re-authentication
// after 8 hours idle so an unattended shop-floor device cannot be picked up
// and used. Stored alongside the session so it survives a reload or a device
// being locked overnight.
const IDLE_LIMIT_MS = 8 * 60 * 60 * 1000;
const draftOwnerOf = (role) => role?.staffId || role?.phone || role?.name || role?.id || 'staff';
const LAST_ACTIVE_KEY = 'twif_oms_last_active';

const readLastActive = () => {
  const stored = Number(window.localStorage.getItem(LAST_ACTIVE_KEY));
  return Number.isFinite(stored) && stored > 0 ? stored : 0;
};

const markActive = () => window.localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now()));

const clearSessionStorage = () => {
  window.localStorage.removeItem(OMS_SESSION_KEY);
  window.localStorage.removeItem(LAST_ACTIVE_KEY);
  // The token is what actually opens the API, so signing out has to drop it.
  setStoredAccessToken(null);
};

// Set when a stored session is discarded for being stale, so the login screen
// can say why. Read once at start-up.
let sessionExpiredOnLoad = false;
const expiredOnLoad = () => sessionExpiredOnLoad;

const sessionFromStorage = () => {
  try {
    const saved = JSON.parse(window.localStorage.getItem(OMS_SESSION_KEY) || 'null');
    if (!saved?.role || !navByRole[saved.role]) return null;

    // An unknown last-active stamp is treated as expired rather than trusted.
    const lastActive = readLastActive();
    if (!lastActive || Date.now() - lastActive > IDLE_LIMIT_MS) {
      clearSessionStorage();
      sessionExpiredOnLoad = true;
      return null;
    }

    // What is in storage is only a hint for the first paint — the token is what
    // actually grants anything, and the server is asked who the caller is as
    // soon as the app mounts.
    if (!getStoredAccessToken()) {
      clearSessionStorage();
      return null;
    }

    const roleDetails = roles.find((item) => item.id === saved.role);
    return { ...roleDetails, ...saved };
  } catch {
    return null;
  }
};


const NAV_ICONS = {
  Overview: LayoutDashboard,
  Orders: Package,
  Customers: Users,
  Invoices: FileText,
  Payments: CreditCard,
  Production: Factory,
  Inventory: Boxes,
  'Assign Fabric': Package,
  Notifications: Bell,
  Reports: BarChart2,
  Settings: Settings2,
  'Order Sheet': ClipboardList,
  'Order Sheets': ListChecks,
  'My Tasks': CheckSquare,
  'My Log': Calendar,
  'Tailor List': Users2,
  'Tailor Performance': Award,
  'Tailor Target': Award,
  Staff: Users2,
  'Tailors & Staff': Users2,
  'User Management': UserCog,
  Stores: Building2,
  Departments: Layers,
  Memberships: Star,
  'Shopify Orders': ShoppingCart,
  'Shopify Sync': RefreshCw,
};

// The single-sheet screen is where a role raises a new order sheet, so it
// reads as "Create Order Sheet" in the nav for everyone who has it — the
// identifier itself is still the plain 'Order Sheet' view/route, unchanged.
const NAV_LABEL_OVERRIDES = {
  store_manager: { 'Order Sheet': 'Create Order Sheet' },
  owner: { 'Order Sheet': 'Create Order Sheet' },
  admin: { 'Order Sheet': 'Create Order Sheet' },
};

// Today, Yesterday, This Week, This Month, All Time and a Custom range.
const INVOICE_PERIODS = periodsWithAllTime();

// Whether an invoice belongs under one of the status tabs on the Invoices page.
// The tab counts, the list and the Total Invoice summary all read through this,
// so they always agree.
const matchesInvoiceStatus = (invoice, key) => key === 'All'
  || (key === 'Revenue' && ['Fully Paid', 'Paid', 'Partial Paid'].includes(invoice.paymentStatus))
  || (key === 'Pending' && invoiceDisplayApproval(invoice) === 'Pending Accounts')
  || (key === 'Flagged' && (invoiceApprovalStatus(invoice) === 'Flagged' || hasFlaggedPayment(invoice)))
  || (key === 'FullyPaid' && invoice.paymentStatus === 'Fully Paid')
  || (key === 'Partial' && invoice.paymentStatus === 'Partial Paid')
  || (key === 'AwaitingPayment' && isAwaitingPayment(invoice));

function navLabel(role, item) {
  return NAV_LABEL_OVERRIDES[role]?.[item] || item;
}

// Every tailor on a job, one pill each, so a job shared between several people
// reads as such from the list without opening it.
function JobTailorNames({ job, plain = false }) {
  const names = jobTailors(job);
  if (!names.length) {
    return plain
      ? <>Unassigned</>
      : <span className="tailor-unassigned" style={{ padding: '4px 10px', borderRadius: 20, fontSize: 12, fontWeight: 600, background: '#fffbf0', color: '#7a6030', border: '1px solid #e8d9a0' }}>Unassigned</span>;
  }
  if (plain) return <>{names.join(', ')}</>;
  return (
    <span style={{ display: 'inline-flex', flexWrap: 'wrap', gap: 4 }}>
      {names.map((name) => (
        <span key={name} className="tailor-assigned" style={{ padding: '4px 10px', borderRadius: 20, fontSize: 12, fontWeight: 600, background: '#f0faf4', color: '#2a7d4f', border: '1px solid #c3e8d4', whiteSpace: 'nowrap' }}>{name}</span>
      ))}
    </span>
  );
}

function Overview({ role, currentRole, sentInvoices = [], productionJobs = [], onUpdateJob, onApproveInvoice, onInvoiceUpdated, onNavigate, releasePercent }) {
  const isTailor = role === 'tailor';

  if (isTailor) {
    return <TailorOverview currentRole={currentRole} productionJobs={productionJobs} onUpdateJob={onUpdateJob} />;
  }

  if (role === 'inventory_manager') return <InventoryManagerOverviewPage onNavigate={onNavigate} />;

  if (role === 'production_manager') {
    return <ProductionOverview productionJobs={productionJobs} onNavigate={onNavigate} />;
  }

  // The Admin has the Owner's Overview; the few shortcuts to Owner-only pages are redirected inside it.
  if (role === 'owner' || role === 'admin') {
    return <OwnerOverview role={role} sentInvoices={sentInvoices} productionJobs={productionJobs} onNavigate={onNavigate} />;
  }

  if (role === 'accounts') {
    return <AccountsOverview sentInvoices={sentInvoices} onApproveInvoice={onApproveInvoice} onInvoiceUpdated={onInvoiceUpdated} onNavigate={onNavigate} releasePercent={releasePercent} />;
  }

  if (role === 'store_manager') {
    return <StoreManagerOverviewPage sentInvoices={sentInvoices} productionJobs={productionJobs} onNavigate={onNavigate} />;
  }

  return <OperationsOverview role={role} sentInvoices={sentInvoices} productionJobs={productionJobs} onNavigate={onNavigate} />;
}

function OperationsOverview({ role, sentInvoices = [], productionJobs = [], onNavigate }) {
  const [inventory, setInventory] = useState([]);

  useEffect(() => {
    api.get('/oms/fabrics')
      .then((response) => setInventory(response.data?.data?.fabrics || []))
      .catch(() => setInventory([]));
  }, []);

  const approved = sentInvoices.filter((invoice) => invoiceApprovalStatus(invoice) === 'Approved');
  const pendingAccounts = sentInvoices.filter((invoice) => invoiceApprovalStatus(invoice) === 'Pending Accounts');
  const partialPayments = sentInvoices.filter((invoice) => invoice.paymentStatus === 'Partial Paid');
  const readyJobs = productionJobs.filter((job) => job.status === 'Ready');
  const activeJobs = productionJobs.filter((job) => job.status !== 'Ready');
  const lowStock = inventory.filter((item) => toNumber(item.quantity) <= toNumber(item.lowStockThreshold));
  const invoiceTotal = sentInvoices.reduce((sum, invoice) => sum + toNumber(invoice.total), 0);
  const metricSets = {
    accounts: [
      { label: 'Awaiting review', value: pendingAccounts.length, detail: 'Pending Accounts approval', tone: pendingAccounts.length ? 'gold' : undefined },
      { label: 'Approved invoices', value: approved.length, detail: `${sentInvoices.length} invoices received` },
      { label: 'Partial payments', value: partialPayments.length, detail: 'Outstanding payment status', tone: partialPayments.length ? 'alert' : undefined },
      { label: 'Total invoiced', value: money.format(invoiceTotal), detail: 'Across live invoice records' },
    ],
    store_manager: [
      { label: 'Invoices sent', value: sentInvoices.length, detail: 'Live customer invoices' },
      { label: 'Pending approval', value: pendingAccounts.length, detail: 'Waiting for Accounts', tone: pendingAccounts.length ? 'gold' : undefined },
      { label: 'Active orders', value: activeJobs.length, detail: 'Currently in production' },
      { label: 'Ready orders', value: readyJobs.length, detail: 'Ready for customer handoff' },
    ],
    owner: [
      { label: 'Invoices', value: sentInvoices.length, detail: money.format(invoiceTotal) },
      { label: 'Active production', value: activeJobs.length, detail: `${productionJobs.length} total job sheets` },
      { label: 'Ready orders', value: readyJobs.length, detail: 'Awaiting handoff' },
      { label: 'Low stock', value: lowStock.length, detail: `${inventory.length} inventory records`, tone: lowStock.length ? 'alert' : undefined },
    ],
    admin: [
      { label: 'Invoices', value: sentInvoices.length, detail: money.format(invoiceTotal) },
      { label: 'Pending Accounts', value: pendingAccounts.length, detail: 'Requiring approval', tone: pendingAccounts.length ? 'gold' : undefined },
      { label: 'Production jobs', value: productionJobs.length, detail: `${readyJobs.length} ready` },
      { label: 'Low stock', value: lowStock.length, detail: `${inventory.length} inventory records`, tone: lowStock.length ? 'alert' : undefined },
    ],
  };
  const metrics = metricSets[role] || metricSets.owner;

  return (
    <div className="stack operations-overview">
      <section className="metrics-grid">
        {metrics.map((metric) => <Stat key={metric.label} label={metric.label} value={String(metric.value)} detail={metric.detail} tone={metric.tone} />)}
      </section>

      <section className="panel">
        <SectionHeader eyebrow="Live records" title={role === 'accounts' ? 'Invoice Review Queue' : 'Recent Orders'} />
        {sentInvoices.length ? (
          <div className="table-wrap">
            <table className="operations-overview-table">
              <thead><tr><th>Invoice</th><th>Customer</th><th>Store</th><th>Total</th><th>Payment</th><th>Accounts</th><th>Order</th></tr></thead>
              <tbody>{sentInvoices.slice(0, 10).map((invoice) => (
                <tr key={invoice.invoiceNumber} style={{ cursor: 'pointer' }} onClick={() => onNavigate?.('Invoices')}>
                  <td data-label="Invoice"><strong>{invoice.invoiceNumber}</strong></td>
                  <td data-label="Customer">{invoice.customer}</td>
                  <td data-label="Store">{invoice.store}</td>
                  <td data-label="Total">{money.format(invoice.total)}</td>
                  <td data-label="Payment"><Status>{invoice.paymentStatus}</Status></td>
                  <td data-label="Accounts"><Status>{invoiceApprovalStatus(invoice)}</Status></td>
                  <td data-label="Order"><Status>{invoice.orderStatus}</Status></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <div className="invoice-preview-empty">No invoice or order records are available yet.</div>}
      </section>

      {(role === 'owner' || role === 'admin') ? (
        <section className="operations-health-grid">
          <div className="panel"><SectionHeader eyebrow="Production" title="Current Workload" /><div className="inventory-category-list"><div><span>Active</span><strong>{activeJobs.length}</strong></div><div><span>Ready</span><strong>{readyJobs.length}</strong></div><div><span>Unassigned</span><strong>{productionJobs.filter((job) => !job.tailor || job.tailor === 'Unassigned').length}</strong></div></div></div>
          <div className="panel"><SectionHeader eyebrow="Inventory" title="Stock Health" /><div className="inventory-category-list"><div><span>Healthy</span><strong>{inventory.length - lowStock.length}</strong></div><div><span>Low or out</span><strong>{lowStock.length}</strong></div><div><span>Total records</span><strong>{inventory.length}</strong></div></div></div>
        </section>
      ) : null}
    </div>
  );
}

function AccountsOverview({ sentInvoices = [], onApproveInvoice, onInvoiceUpdated, onNavigate, releasePercent }) {
  const [inventory, setInventory] = useState([]);
  const [pendingInvoiceAction, setPendingInvoiceAction] = useState(null);
  const [pendingPaymentAction, setPendingPaymentAction] = useState(null);
  const [actionError, setActionError] = useState('');
  const [activeKpiDot, setActiveKpiDot] = useState(0);
  const kpiScrollRef = useRef(null);
  const KPI_COUNT = 7;
  const handleKpiScroll = () => {
    if (!kpiScrollRef.current) return;
    const { scrollLeft, scrollWidth } = kpiScrollRef.current;
    const cardWidth = scrollWidth / KPI_COUNT;
    setActiveKpiDot(Math.round(scrollLeft / cardWidth));
  };

  useEffect(() => {
    api.get('/oms/fabrics')
      .then((response) => setInventory(response.data?.data?.fabrics || []))
      .catch(() => setInventory([]));
  }, []);

  // Every figure and list on this page follows the period chosen here; it opens
  // on Today. The counts and totals come from the same report the Reports page
  // reads, so the two always agree for the same dates.
  const [period, setPeriod] = useState('today');
  const [customFrom, setCustomFrom] = useState(() => `${todayIso().slice(0, 7)}-01`);
  const [customTo, setCustomTo] = useState(todayIso());
  const { from, to } = reportRange(period, customFrom, customTo);
  const [report, setReport] = useState(null);
  const reportRequest = useRef(0);
  useEffect(() => {
    reportRequest.current += 1;
    const mine = reportRequest.current;
    setReport(null);
    api.get('/oms/reports/end-of-period', { params: { from, to } })
      .then((response) => { if (mine === reportRequest.current) setReport(response.data?.data?.report || false); })
      .catch(() => { if (mine === reportRequest.current) setReport(false); });
  }, [from, to, sentInvoices.length]);
  // The invoice pages open on the period these figures were counted over. Their
  // period choices have no "Yesterday", so that goes across as a custom range.
  const carryPeriod = periodParams(period, customFrom, customTo);
  const ready = Boolean(report);
  const periodRows = ready ? report.invoices : [];
  const inRange = (value) => {
    if (!value) return false;
    const at = new Date(value);
    return at >= new Date(`${from}T00:00:00`) && at <= new Date(`${to}T23:59:59.999`);
  };
  const pending = periodRows.filter((invoice) => invoice.approvalStatus === 'Pending Accounts');
  const approved = periodRows.filter((invoice) => invoice.approvalStatus === 'Approved');
  const flagged = periodRows.filter((invoice) => ['Flagged', 'Rejected'].includes(invoice.approvalStatus));
  const partial = periodRows.filter((invoice) => invoice.paymentStatus === 'Partial Paid');
  const paid = periodRows.filter((invoice) => invoice.paymentStatus === 'Fully Paid');
  const unpaid = periodRows.filter((invoice) => !['Fully Paid', 'Partial Paid'].includes(invoice.paymentStatus));
  // The invoices themselves (not the report's summary rows) are what the review
  // queue acts on, so those come from the list held here, limited to the period.
  const queuedPending = sentInvoices.filter((invoice) => invoiceApprovalStatus(invoice) === 'Pending Accounts' && inRange(invoice.createdAt));
  const queuedInPeriod = sentInvoices.filter((invoice) => inRange(invoice.createdAt));
  const activityRows = sentInvoices.filter((invoice) => inRange(invoice.paymentUpdatedAt || invoice.updatedAt || invoice.createdAt)).slice(0, 5);
  const total = ready ? report.summary.totalInvoiced : 0;
  const revenueReceived = ready ? report.summary.totalRevenue : 0;
  const shown = (value) => (ready ? value : '…');
  const pendingTotal = pending.reduce((sum, invoice) => sum + toNumber(invoice.total), 0);
  const approvedTotal = approved.reduce((sum, invoice) => sum + toNumber(invoice.total), 0);
  const partialTotal = partial.reduce((sum, invoice) => sum + Math.max(0, toNumber(invoice.total) - toNumber(invoice.paid)), 0);
  const lowStock = inventory.filter((item) => toNumber(item.quantity) <= toNumber(item.lowStockThreshold || 5));
  const outOfStock = inventory.filter((item) => toNumber(item.quantity) <= 0);
  const healthyStock = inventory.filter((item) => toNumber(item.quantity) > toNumber(item.lowStockThreshold || 5));
  // Every payment recorded after the invoice was raised is its own entry here,
  // reviewed apart from the invoice and from the other payments on it.
  const paymentQueue = paymentsAwaitingReview(sentInvoices).filter(({ payment }) => inRange(payment.recordedAt));
  // An invoice whose payment is already listed above is not listed a second
  // time as the invoice: it was showing twice, once under each status.
  const invoicesWithPaymentRow = new Set(paymentQueue.map(({ invoice }) => invoice.invoiceNumber));
  const queue = [...(queuedPending.length ? queuedPending : queuedInPeriod)]
    .filter((invoice) => !invoicesWithPaymentRow.has(invoice.invoiceNumber))
    .sort(byRecentUpdate)
    .slice(0, 5);
  // Keep the Overview queue aligned with the full Accounts invoice page.
  // `orderStatus` describes production/payment-derived order progress and can
  // read "Fully Paid"; it is not the Accounts review decision.
  const reviewStatus = (invoice) => invoiceReviewLabel(invoice);

  return (
    <div className="accounts-dashboard" aria-busy={!ready || undefined}>
      <ReportPeriodFilter period={period} onPeriod={setPeriod} from={customFrom} to={customTo} onFrom={setCustomFrom} onTo={setCustomTo} />
      <div className="kpi-carousel-wrap">
        <section className="accounts-kpis" ref={kpiScrollRef} onScroll={handleKpiScroll}>
          {[
            // The last entry is where the header leads: the page, and the
            // filter that page opens with.
            ['Awaiting Review', shown(pending.length), 'Invoices', shown(money.format(pendingTotal)), 'Total Amount', 'dark', '▣', ['Invoices', { filter: 'awaiting-review', ...carryPeriod }]],
            ['Approved', shown(approved.length), 'Invoices', shown(money.format(approvedTotal)), 'Total Amount', 'green', '▤', ['Invoices', { filter: 'approved', ...carryPeriod }]],
            ['Rejected / Flagged', shown(flagged.length), 'Invoices', shown(money.format(flagged.reduce((sum, invoice) => sum + toNumber(invoice.total), 0))), 'Total Amount', 'red', '⚑', ['Invoices', { filter: 'rejected-flagged', ...carryPeriod }]],
            ['Partial Payments', shown(partial.length), 'Invoices', shown(money.format(partialTotal)), 'Outstanding', 'gold', '◔', ['Invoices', { filter: 'partial', ...carryPeriod }]],
            ['Total Invoiced', shown(money.format(total)), 'Invoices in this period', from === to ? from : `${from} – ${to}`, '', 'chart', '⌁', ['Invoices', { filter: 'all', ...carryPeriod }]],
            // What customers have actually paid, as against the invoiced value
            // beside it — an unpaid invoice is not revenue.
            ['Total Revenue', shown(money.format(revenueReceived)), 'Payments received', 'In this period', '', 'green', '₦', ['Invoices', { filter: 'revenue', ...carryPeriod }]],
            ['Inventory Alerts', lowStock.length, 'Items', 'Requires attention', '', 'alert', '△', ['Inventory', { stock: 'low' }]],
          ].map(([label, value, line, amount, caption, tone, icon, target]) => (
            <article
              className={`accounts-kpi accounts-${tone}${target ? ' is-link' : ''}`}
              key={label}
              {...(target ? {
                role: 'link',
                tabIndex: 0,
                'aria-label': `${label}: open ${target[0]}`,
                onClick: () => onNavigate?.(...target),
                onKeyDown: (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onNavigate?.(...target); } },
              } : {})}
            >
              <i>{icon}</i><span>{label}</span><strong>{value}</strong><small>{line}</small><b>{amount}</b>{caption ? <em>{caption}</em> : null}
            </article>
          ))}
        </section>
      </div>

      <section className="accounts-primary-grid">
        <section className="accounts-panel invoice-review">
          <header><div><h2>Invoice Review Queue</h2><p>Invoices awaiting your action.</p></div><button onClick={() => onNavigate?.('Invoices')}>View all invoices →</button></header>
          <div className="accounts-table-wrap">
            <table><thead><tr><th>Invoice</th><th>Customer</th><th>Store</th><th>Total</th><th>Review Status</th><th>Payment</th><th>Action</th></tr></thead>
            <tbody>{paymentQueue.map(({ key, invoice, payment, number }) => <tr key={key} style={{ cursor: 'pointer' }} onClick={() => onNavigate?.('Invoices', { review: invoice.invoiceNumber })}>
              <td><strong>{invoice.invoiceNumber}</strong><small style={{ display: 'block', color: '#8a7a6a' }}>Payment {number}</small></td><td>{invoice.customer}</td><td>{invoice.store}</td><td><strong>{money.format(Number(payment.amount || 0))}</strong><small style={{ display: 'block', color: '#8a7a6a' }}>of {money.format(invoice.total)}</small></td>
              <td><Status>{paymentReviewLabel(payment)}</Status></td><td><Status>{invoice.paymentStatus}</Status></td>
              <td><div className="accounts-row-actions" onClick={(event) => event.stopPropagation()}>
                <button title="Approve payment" onClick={() => setPendingPaymentAction({ invoice, payment, status: 'PaymentApproved' })}>✓</button>
                {payment.reviewStatus === 'Pending Accounts' ? <button title="Flag payment for clarification" onClick={() => setPendingPaymentAction({ invoice, payment, status: 'PaymentFlagged' })}>⚑</button> : null}
                <button title="Open payment" onClick={() => onNavigate?.('Invoices', { review: invoice.invoiceNumber })}>•••</button>
              </div></td>
            </tr>)}
            {queue.map((invoice) => <tr key={invoice.invoiceNumber} style={{ cursor: 'pointer' }} onClick={() => onNavigate?.('Invoices', { review: invoice.invoiceNumber })}>
              <td><strong>{invoice.invoiceNumber}</strong></td><td>{invoice.customer}</td><td>{invoice.store}</td><td><strong>{money.format(invoice.total)}</strong></td>
              <td><Status>{reviewStatus(invoice)}</Status></td><td><Status>{invoice.paymentStatus}</Status></td>
              <td><div className="accounts-row-actions" onClick={(event) => event.stopPropagation()}>
                {/* Unpaid invoices have nothing to approve, reject, or flag yet —
                    they sit in the queue as a record until a payment comes in.
                    A partially paid invoice can still be rejected or flagged,
                    but Approve specifically needs to clear the same payment
                    threshold Production checks. */}
                {!isAwaitingPayment(invoice) && canApproveInvoice(invoice, releasePercent) && <button title="Approve" onClick={() => setPendingInvoiceAction({ invoice, status: 'Approved' })}>✓</button>}
                {!isAwaitingPayment(invoice) && <button title="Reject" onClick={() => setPendingInvoiceAction({ invoice, status: 'Rejected' })}>×</button>}
                {!isAwaitingPayment(invoice) && <button title="Flag" onClick={() => setPendingInvoiceAction({ invoice, status: 'Flagged' })}>⚑</button>}
                <button title="Open full invoice" onClick={() => onNavigate?.('Invoices', { review: invoice.invoiceNumber })}>•••</button>
              </div></td>
            </tr>)}</tbody></table>
            {!queue.length && !paymentQueue.length ? <div className="accounts-empty">No invoices are awaiting review.</div> : null}
          </div>
          <footer style={{cursor:'pointer'}} onClick={() => onNavigate?.('Invoices')}>View full queue →</footer>
        </section>

        <section className="accounts-panel payment-overview">
          <header><h2>Payment Overview</h2></header>
          <div className="payment-overview-body">
            <div className="payment-donut" style={{ '--paid': `${periodRows.length ? (paid.length / periodRows.length) * 100 : 0}%`, '--partial': `${periodRows.length ? ((paid.length + partial.length) / periodRows.length) * 100 : 0}%` }}><span><strong>{periodRows.length}</strong>Total</span></div>
            <div className="payment-legend">
              {[['Paid in Full', paid.length, paid.reduce((sum, invoice) => sum + toNumber(invoice.total), 0), 'green'], ['Partial Paid', partial.length, partialTotal, 'gold'], ['Unpaid', unpaid.length, unpaid.reduce((sum, invoice) => sum + toNumber(invoice.total), 0), 'gray'], ['Overdue', flagged.length, flagged.reduce((sum, invoice) => sum + toNumber(invoice.total), 0), 'red']].map(([label, count, amount, tone]) => <article key={label}><i className={tone}/><span><strong>{label}</strong><small>{count} ({periodRows.length ? Math.round((count / periodRows.length) * 100) : 0}%)</small></span><b>{money.format(amount)}</b></article>)}
            </div>
          </div>
          <footer><span>Total Outstanding</span><strong>{money.format(partialTotal)}</strong></footer>
        </section>
      </section>

      <section className="accounts-secondary-grid">
        <section className="accounts-panel stock-snapshot"><header><h2>Inventory Reconciliation Snapshot</h2><small>As of {new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</small></header><div>
          {[['Total Items', inventory.length, 'Across all categories', '◇'], ['In Stock', healthyStock.length, 'Available inventory', '✓'], ['Low Stock', lowStock.length, 'Below reorder level', '△'], ['Out of Stock', outOfStock.length, 'Requires attention', '⊖']].map(([label, value, detail, icon]) => <article key={label}><span>{label}</span><strong>{value}</strong><small>{detail}</small><i>{icon}</i></article>)}
        </div><footer style={{cursor:'pointer'}} onClick={() => onNavigate?.('Inventory')}>View inventory →</footer></section>

        <section className="accounts-panel recent-alerts"><header><h2>Recent Inventory Alerts</h2><button onClick={() => onNavigate?.('Inventory')}>View all alerts →</button></header><div>
          {(lowStock.length ? lowStock : [{ id: 'a1', name: 'Satin Fabric (Black)', type: 'Fabrics', quantity: 4.2, unit: 'yards' }, { id: 'a2', name: 'Buttons (Metal)', type: 'Accessories', quantity: 8, unit: 'sets' }, { id: 'a3', name: 'Thread (Black)', type: 'Accessories', quantity: 0, unit: '' }]).slice(0, 5).map((item) => <article key={item.id}><i className={toNumber(item.quantity) <= 0 ? 'red' : ''}/><strong>{item.name}</strong><span>{item.type}</span><small className={toNumber(item.quantity) <= 0 ? 'red' : ''}>{toNumber(item.quantity) <= 0 ? 'Out of stock' : `${item.quantity} ${item.unit} left`}</small></article>)}
        </div></section>
      </section>

      <section className="accounts-panel accounts-activity"><header><h2>Recent Activity</h2></header><div>
        {activityRows.map((invoice, index) => <article key={invoice.invoiceNumber}><i>{['✓', '▣', '⚑', '◇', '▤'][index]}</i><span><strong>{invoice.invoiceNumber} {invoiceApprovalStatus(invoice).toLowerCase()}</strong><small>by Funke</small><time>{invoice.createdAtLabel || formatMoment(invoice.createdAt)}</time></span></article>)}
        {!activityRows.length ? <div className="accounts-empty">No account activity in this period.</div> : null}
        <button onClick={() => onNavigate?.('Invoices')}>View full activity →</button>
      </div></section>
      {actionError ? (
        <p style={{ margin: 0, fontSize: 13, color: '#8a3520', background: '#fff5f0', border: '1px solid #f0c8b8', borderRadius: 8, padding: '10px 14px' }}>
          {actionError}
        </p>
      ) : null}
      {pendingInvoiceAction && <InvoiceActionConfirmModal
        invoice={pendingInvoiceAction.invoice}
        status={pendingInvoiceAction.status}
        onCancel={() => setPendingInvoiceAction(null)}
        onConfirm={async (note) => {
          setActionError('');
          try {
            await onApproveInvoice?.(pendingInvoiceAction.invoice.invoiceNumber, pendingInvoiceAction.status, note);
          } catch (error) {
            setActionError(error.response?.data?.message || 'That decision could not be saved.');
          }
          setPendingInvoiceAction(null);
        }}
      />}
      {pendingPaymentAction && <InvoiceActionConfirmModal
        invoice={pendingPaymentAction.invoice}
        payment={pendingPaymentAction.payment}
        status={pendingPaymentAction.status}
        onCancel={() => setPendingPaymentAction(null)}
        onConfirm={async (note) => {
          setActionError('');
          try {
            const updated = await reviewPayment(
              pendingPaymentAction.invoice.invoiceNumber,
              pendingPaymentAction.payment.id,
              pendingPaymentAction.status === 'PaymentApproved' ? 'Approved' : 'Flagged',
              note,
            );
            if (updated) onInvoiceUpdated?.(updated);
          } catch (error) {
            setActionError(error.response?.data?.message || 'That decision could not be saved.');
          }
          setPendingPaymentAction(null);
        }}
      />}
    </div>
  );
}

function OwnerOverview({ role = 'owner', sentInvoices = [], productionJobs = [], onNavigate: navigateTo }) {
  // The Admin sees this same screen. Staff and Stores are the Owner's pages: the Admin's
  // nearest page for people is the Tailor List, and there is no Stores page to go to.
  const isAdmin = role === 'admin';
  const onNavigate = navigateTo ? (view, params) => {
    if (isAdmin && view === 'Stores') return undefined;
    return navigateTo(isAdmin && view === 'Staff' ? 'Tailor List' : view, params);
  } : undefined;
  const stores = useStores();
  const [inventory, setInventory] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [staff, setStaff] = useState([]);
  const [period, setPeriod] = useState('today');
  const [salesPeriod, setSalesPeriod] = useState('month');
  const [productionPeriod, setProductionPeriod] = useState('week');
  const [storePeriod, setStorePeriod] = useState('month');
  // Top customers were ranked on lifetime spend under a heading that said "this
  // month", with "Recently" printed for every last order. It reads over a real
  // period now, with the period on the panel.
  const [customerPeriod, setCustomerPeriod] = useState('month');
  const [customerFrom, setCustomerFrom] = useState('');
  const [customerTo, setCustomerTo] = useState(todayIso());
  // Custom used to start with no From date, and filterByPeriod passes every
  // record through until one is set — so picking Custom appeared to do nothing.
  // It opens on the start of this month, which the reader can then move.
  const [customFrom, setCustomFrom] = useState(() => `${todayIso().slice(0, 7)}-01`);
  const [customTo, setCustomTo] = useState(todayIso());
  const [activeKpiDot, setActiveKpiDot] = useState(0);
  const kpiScrollRef = useRef(null);
  const OWNER_KPI_COUNT = 7;
  const handleKpiScroll = () => {
    if (!kpiScrollRef.current) return;
    const { scrollLeft, scrollWidth } = kpiScrollRef.current;
    const cardWidth = scrollWidth / OWNER_KPI_COUNT;
    setActiveKpiDot(Math.round(scrollLeft / cardWidth));
  };

  useEffect(() => {
    Promise.allSettled([api.get('/oms/fabrics'), api.get('/oms/customers'), api.get('/oms/staff')]).then(([fabricsResult, customersResult, staffResult]) => {
      if (fabricsResult.status === 'fulfilled') setInventory(fabricsResult.value.data?.data?.fabrics || []);
      if (customersResult.status === 'fulfilled') setCustomers(customersResult.value.data?.data?.customers || []);
      if (staffResult.status === 'fulfilled') setStaff(staffResult.value.data?.data?.staffUsers || []);
    });
  }, []);

  const filteredInvoices = useMemo(
    () => filterByPeriod(sentInvoices, (invoice) => invoice.createdAt, period, customFrom, customTo),
    [sentInvoices, period, customFrom, customTo]
  );

  // Each panel filters on its own, because a control that sits inside a panel
  // reads as belonging to that panel. They were fixed labels over a select
  // with a single option and no handler, so nothing happened when used.
  const salesInvoices = useMemo(
    () => filterByPeriod(sentInvoices, (invoice) => invoice.createdAt, salesPeriod),
    [sentInvoices, salesPeriod]
  );
  const storeInvoices = useMemo(
    () => filterByPeriod(sentInvoices, (invoice) => invoice.createdAt, storePeriod),
    [sentInvoices, storePeriod]
  );
  // Jobs carry no created date, so their most recent activity stands in.
  const periodJobs = useMemo(
    () => filterByPeriod(productionJobs, (job) => job.updatedAt || job.assignedAt, productionPeriod),
    [productionJobs, productionPeriod]
  );

  const salesRevenue = salesInvoices.reduce((sum, invoice) => sum + toNumber(invoice.total), 0);
  const salesTrend = periodTrend(salesInvoices, salesPeriod);
  const periodCompleted = periodJobs.filter((job) => isFinishedStatus(job.status));
  const periodInProgress = periodJobs.filter((job) => ['Assigned', 'In Progress'].includes(job.status));
  const periodPending = periodJobs.filter((job) => job.status === 'Order Sheet Confirmed');
  const periodDelayed = periodJobs.filter((job) => job.delivery && new Date(`${job.delivery}T23:59:59`) < new Date() && !isFinishedStatus(job.status));

  const totalRevenue = filteredInvoices.reduce((sum, invoice) => sum + toNumber(invoice.total), 0);

  // The same window, one length earlier, so each headline figure can be set
  // against something real rather than a number typed into the source.
  const thisWindow = periodWindow(period, customFrom, customTo);
  const lastWindow = previousWindow(thisWindow);
  const priorInvoices = withinWindow(sentInvoices, (invoice) => invoice.createdAt, lastWindow);
  const priorRevenue = priorInvoices.reduce((sum, invoice) => sum + toNumber(invoice.total), 0);
  // Completed jobs are counted in the period they were finished in, like every
  // other figure on this page, not as one fixed total of everything ever done.
  const finishedAt = (job) => job.readyAt || job.updatedAt;
  const priorCompleted = withinWindow(productionJobs.filter((job) => isFinishedStatus(job.status)), finishedAt, lastWindow);
  const nowCompleted = withinWindow(productionJobs.filter((job) => isFinishedStatus(job.status)), finishedAt, thisWindow);
  // The lists carry only the latest hundred invoices, so finished jobs are
  // counted by the server across all of them, dated by the day each was marked
  // ready. The local count stands in until it answers, or if it cannot.
  const [completedStats, setCompletedStats] = useState(null);
  useEffect(() => {
    const now = periodWindow(period, customFrom, customTo);
    if (!now) { setCompletedStats(null); return undefined; }
    const before = previousWindow(now);
    let cancelled = false;
    api.get('/oms/stats/completed-jobs', {
      params: {
        from: now.start.toISOString(),
        to: now.end.toISOString(),
        ...(before ? { prevFrom: before.start.toISOString(), prevTo: before.end.toISOString() } : {}),
      },
    })
      .then((response) => { if (!cancelled) setCompletedStats(response.data?.data || null); })
      .catch(() => { if (!cancelled) setCompletedStats(null); });
    return () => { cancelled = true; };
  }, [period, customFrom, customTo]);
  const completedCount = completedStats && completedStats.count !== null ? completedStats.count : nowCompleted.length;
  const completedChange = completedStats && completedStats.count !== null && completedStats.previous !== null
    ? changeAgainst(completedStats.count, completedStats.previous)
    : changeAgainst(nowCompleted.length, priorCompleted.length);
  // Orders are paid or part-paid invoices; the rest are not orders yet.
  const periodOrders = filteredInvoices.filter(isOrder);
  const priorOrders = priorInvoices.filter(isOrder);
  // Total Revenue and Total Invoice are counted by the server over every invoice,
  // by the same code the Reports page uses, so the two pages agree. The invoices
  // held here are only the latest hundred, which fell short for a long period.
  // `null` while it loads, `false` if it cannot answer (the local count stands in).
  const [figures, setFigures] = useState(null);
  useEffect(() => {
    const now = periodWindow(period, customFrom, customTo);
    const before = previousWindow(now);
    const day = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    let cancelled = false;
    setFigures(null);
    api.get('/oms/stats/period-figures', {
      params: {
        ...(now ? { from: day(now.start), to: day(now.end) } : {}),
        ...(now && before ? { prevFrom: before.start.toISOString(), prevTo: before.end.toISOString() } : {}),
      },
    })
      .then((response) => { if (!cancelled) setFigures(response.data?.data || false); })
      .catch(() => { if (!cancelled) setFigures(false); });
    return () => { cancelled = true; };
  }, [period, customFrom, customTo]);
  const invoicedFigure = figures ? figures.current.totalInvoiced : totalRevenue;
  const revenueChange = figures?.previous
    ? changeAgainst(figures.current.totalInvoiced, figures.previous.totalInvoiced)
    : changeAgainst(totalRevenue, priorRevenue);
  // Revenue is money that has actually come in. What was invoiced in the period
  // is a different figure (an invoice nobody has paid yet is not revenue), so
  // it is read from the payments recorded in the same window.
  const receivedRevenue = figures ? figures.current.totalRevenue : paymentsRecordedIn(sentInvoices, thisWindow);
  const receivedChange = figures?.previous
    ? changeAgainst(figures.current.totalRevenue, figures.previous.totalRevenue)
    : changeAgainst(receivedRevenue, paymentsRecordedIn(sentInvoices, lastWindow));
  // Overdue jobs are a standing concern, so this one is measured across the
  // whole board rather than the selected period.
  const delayed = productionJobs.filter((job) => job.delivery && new Date(`${job.delivery}T23:59:59`) < new Date() && !isFinishedStatus(job.status));
  const lowStock = inventory.filter((item) => toNumber(item.quantity) <= toNumber(item.lowStockThreshold || 5));
  const outstanding = filteredInvoices.filter((invoice) => invoice.paymentStatus !== 'Fully Paid').reduce((sum, invoice) => sum + Math.max(0, toNumber(invoice.total) - toNumber(invoice.paid)), 0);
  const storeRows = stores.filter((store) => store.status === 'active').map((store) => {
    const storeName = String(store.name || store.key || '').replace(/\s+Store$/i, '').trim();
    const rowInvoices = storeInvoices.filter((invoice) => String(invoice.store || '').toLowerCase() === storeName.toLowerCase());
    return { store: storeName, revenue: rowInvoices.reduce((sum, invoice) => sum + toNumber(invoice.total), 0), orders: rowInvoices.filter(isOrder).length };
  });
  const storeRevenue = storeRows.reduce((sum, row) => sum + row.revenue, 0);
  // Ranked on what they actually spent in the period on screen, from the
  // invoices raised against them.
  const customerWindow = periodWindow(customerPeriod === 'custom' && !customerFrom ? 'month' : customerPeriod, customerFrom, customerTo);
  const topCustomers = useMemo(() => {
    const inWindow = customerWindow
      ? withinWindow(sentInvoices, (invoice) => invoice.createdAt, customerWindow)
      : sentInvoices;
    const totals = new Map();
    // A top customer is one who has paid. An invoice nobody has paid anything
    // on says nothing about them, so it neither ranks them nor counts as an
    // order here, and what is totalled is what they actually paid.
    inWindow.forEach((invoice) => {
      const paidSoFar = amountReceived(invoice) ?? 0;
      if (!(paidSoFar > 0)) return;
      const name = invoice.customer || 'Unnamed';
      const entry = totals.get(name) || { id: name, fullName: name, spend: 0, orders: 0, lastOrder: null };
      entry.spend += paidSoFar;
      entry.orders += 1;
      const at = invoice.createdAt ? new Date(invoice.createdAt) : null;
      if (at && (!entry.lastOrder || at > entry.lastOrder)) entry.lastOrder = at;
      totals.set(name, entry);
    });
    return [...totals.values()].sort((a, b) => b.spend - a.spend).slice(0, 5);
  }, [sentInvoices, customerWindow]);
  const tailorRows = staff.filter((person) => person.role === 'tailor').slice(0, 5);
  // Total Orders counts the period on screen, so the Orders page opens on the same one.
  const ordersPeriodParams = periodParams(period, customFrom, customTo);

  return (
    <div className="owner-dashboard">
      <div className="owner-period-filter">
        {REPORT_PERIODS.map(([key,label]) => (
          <button key={key} className={period === key ? 'active' : ''} aria-pressed={period === key} onClick={() => setPeriod(key)}>{label}</button>
        ))}
        {period === 'custom' && (
          <div className="owner-custom-range">
            <input type="date" aria-label="From date" value={customFrom} max={customTo} onChange={e => setCustomFrom(e.target.value)} placeholder="From" />
            <span>→</span>
            <input type="date" aria-label="To date" value={customTo} min={customFrom} max={todayIso()} onChange={e => setCustomTo(e.target.value)} placeholder="To" />
          </div>
        )}
      </div>
      <div className="kpi-carousel-wrap">
        <section className="owner-kpis" ref={kpiScrollRef} onScroll={handleKpiScroll}>{[
          // A caption only appears where there is an earlier window to measure
          // against; the last three are counts of how things stand today, which
          // nothing in the period before them speaks to.
          ['Total Revenue', figures === null ? '…' : money.format(receivedRevenue), changeLabel(receivedChange) || 'Payments recorded in this period', 'green', '▣', ['Invoices', { status: 'Revenue', ...ordersPeriodParams }]],
          ['Total Invoice', figures === null ? '…' : money.format(invoicedFigure), changeLabel(revenueChange) || 'No earlier period to compare', 'gold', '▣', ['Invoices', { status: 'All', ...ordersPeriodParams }]],
          ['Total Orders', periodOrders.length, changeLabel(changeAgainst(periodOrders.length, priorOrders.length)) || 'Paid or part-paid invoices', 'gold', '▤', ['Orders', { filter: 'Orders', ...ordersPeriodParams }]],
          ['Completed Jobs', completedCount, changeLabel(completedChange) || 'Finished in this period', 'green', '▥', ['Orders', { filter: 'Ready for Collection', ...ordersPeriodParams }]],
          ['Active Customers', customers.length, 'On the books now', 'blue', '♙', ['Customers', { filter: 'All Customers' }]],
          ['Low Stock Items', lowStock.length, lowStock.length ? 'At or below threshold' : 'Nothing below threshold', 'red', '△', ['Inventory', { stock: 'alerts' }]],
          ['Outstanding Payments', money.format(outstanding), `${filteredInvoices.filter((invoice) => invoice.paymentStatus !== 'Fully Paid').length} invoices not settled`, 'red', '▣', ['Invoices', { status: 'AwaitingPayment', ...ordersPeriodParams }]],
        ].map(([label, value, change, tone, icon, target], index) => <article
          className={`owner-kpi tone-${tone}${target ? ' is-link' : ''}`}
          key={label}
          {...(target ? {
            role: 'link',
            tabIndex: 0,
            'aria-label': `${label}: open ${target[0]}`,
            onClick: () => onNavigate?.(...target),
            onKeyDown: (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onNavigate?.(...target); } },
          } : {})}
        ><span>{label}</span><strong>{value}</strong><small>{change}</small><i>{icon}</i>{index < 6 ? <div className="owner-sparkline"><b/><b/><b/><b/><b/><b/><b/></div> : null}</article>)}</section>
      </div>

      <section className="owner-action-row">
        <section className="owner-panel action-insights"><header>Action Insights</header><div>
          {[
            ['▤', `${filteredInvoices.filter((invoice) => invoiceDisplayApproval(invoice) === 'Pending Accounts').length} invoices are awaiting Accounts approval.`, 'Review', 'gold', 'Invoices'],
            ['△', `${delayed.length} orders are overdue by more than 2 days.`, 'View', 'red', 'Orders'],
            ['△', `${lowStock[0] ? `${lowStock[0].name}${lowStock[0].sku ? ` (SKU ${lowStock[0].sku})` : ''}` : 'Inventory'} requires restocking.`, 'Restock', 'blue', 'Inventory'],
            [revenueChange && !revenueChange.up ? '↘' : '↗',
              revenueChange
                ? `Revenue is ${revenueChange.up ? 'up' : 'down'} ${Math.abs(revenueChange.percent).toFixed(1)}% on the period before.`
                : 'There is no earlier period to compare revenue against yet.',
              'View Report', revenueChange && !revenueChange.up ? 'red' : 'green', 'Reports'],
            ['♙', `${topCustomers[0]?.fullName || 'A customer'} is a top customer this month.`, 'View Customer', 'blue', 'Customers'],
            ['♧', `${tailorRows[0]?.displayName || 'Production staff'} leads weekly production.`, 'View Performance', 'purple', 'Staff'],
          ].map(([icon, text, action, tone, dest]) => <article key={text}><i className={tone}>{icon}</i><span>{text}</span><button className={tone} onClick={() => onNavigate?.(dest)}>{action}</button></article>)}
        </div><footer style={{cursor:'pointer'}} onClick={() => onNavigate?.('Reports')}>View all insights &nbsp; →</footer></section>
      </section>

      <section className="owner-analytics-grid">
        <section className="owner-panel sales-overview">
          <header>
            <span>Sales Overview</span>
            <select value={salesPeriod} onChange={(event) => setSalesPeriod(event.target.value)} aria-label="Sales period">
              {PERIOD_OPTIONS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </header>
          <div className="sales-chart">
            <div className="chart-bars">
              {salesTrend.map((point, index) => (
                <i style={{ height: `${point.height}%` }} key={index} title={money.format(point.value)} />
              ))}
            </div>
          </div>
          <footer>{[
            [money.format(salesRevenue), 'Total Invoice'],
            [salesInvoices.filter(isOrder).length, 'Total Orders'],
            [salesInvoices.length ? money.format(salesRevenue / salesInvoices.length) : money.format(0), 'Avg. Order Value'],
            [`${salesInvoices.filter((invoice) => isFullyPaid(invoice)).length}/${salesInvoices.length}`, 'Fully Paid'],
          ].map(([value, label]) => <div key={label}><strong>{value}</strong><small>{label}</small></div>)}</footer>
        </section>
        <section className="owner-panel owner-production">
          <header>
            <span>Production Overview</span>
            <select value={productionPeriod} onChange={(event) => setProductionPeriod(event.target.value)} aria-label="Production period">
              {PERIOD_OPTIONS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </header>
          <div>
            <div className="owner-production-donut"><span><strong>{periodJobs.length}</strong>Total Jobs</span></div>
            <div>{[
              // Named for the state it counts: Ready is where a job ends.
              ['Ready', periodCompleted.length, 'green'],
              ['In Progress', periodInProgress.length, 'gold'],
              ['Pending', periodPending.length, 'blue'],
              ['Delayed', periodDelayed.length, 'red'],
            ].map(([label, value, tone]) => <article key={label}><i className={tone}/><span>{label}</span><strong>{value}</strong></article>)}</div>
          </div>
          <footer>
            <div><strong>{periodCompleted.length}</strong><small>Ready for Collection</small></div>
            <div><strong className="red">{periodDelayed.length}</strong><small>Delayed Jobs</small></div>
            <div><strong className="green">{periodJobs.length ? Math.round((periodCompleted.length / periodJobs.length) * 100) : 0}%</strong><small>Completion Rate</small></div>
          </footer>
        </section>
        <section className="owner-panel store-performance">
          <header>
            <span>Store Performance</span>
            <select value={storePeriod} onChange={(event) => setStorePeriod(event.target.value)} aria-label="Store performance period">
              {PERIOD_OPTIONS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </header>
          <table>
            <thead><tr><th>Store</th><th>Revenue</th><th>Orders</th><th>% Revenue</th><th>Status</th></tr></thead>
            <tbody>{storeRows.map((row) => {
              const share = storeRevenue ? Math.round((row.revenue / storeRevenue) * 100) : 0;
              // Ranked on the actual share rather than row order, so the
              // labels stay true when the period changes.
              const tone = share >= 40 ? 'green' : share >= 15 ? 'gold' : 'red';
              const label = share >= 40 ? 'Excellent' : share >= 15 ? 'Average' : 'Needs Attention';
              return (
                <tr key={row.store} style={{ cursor: 'pointer' }} onClick={() => onNavigate?.('Stores')}>
                  <td>{row.store}</td>
                  <td>{money.format(row.revenue)}</td>
                  <td>{row.orders}</td>
                  <td>{share}%</td>
                  <td><i className={tone}/>{label}</td>
                </tr>
              );
            })}</tbody>
          </table>
          {isAdmin ? null : <footer style={{cursor:'pointer'}} onClick={() => onNavigate?.('Stores')}>View all stores &nbsp; →</footer>}
        </section>
      </section>

      <section className="owner-bottom-grid">
        <section className="owner-panel owner-table-panel">
          <header>
            <span>Top Customers</span>
            <select value={customerPeriod} onChange={(event) => setCustomerPeriod(event.target.value)} aria-label="Top customers period">
              {[['today', 'Today'], ['yesterday', 'Yesterday'], ...LOG_PERIODS].map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </header>
          {customerPeriod === 'custom' ? (
            <div className="owner-panel-range">
              <input type="date" value={customerFrom} max={customerTo} onChange={(event) => setCustomerFrom(event.target.value)} />
              <span>→</span>
              <input type="date" value={customerTo} min={customerFrom} max={todayIso()} onChange={(event) => setCustomerTo(event.target.value)} />
            </div>
          ) : null}
          <table>
            <thead><tr><th>Customer</th><th>Spend</th><th>Orders</th><th>Last Order</th></tr></thead>
            <tbody>
              {topCustomers.length ? topCustomers.map((customer) => (
                <tr key={customer.id} style={{ cursor: 'pointer' }} onClick={() => onNavigate?.('Customers')}>
                  <td><i>{customer.fullName?.slice(0, 1)}</i>{customer.fullName}</td>
                  <td>{money.format(customer.spend)}</td>
                  <td>{customer.orders}</td>
                  <td>{customer.lastOrder ? customer.lastOrder.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) : '—'}</td>
                </tr>
              )) : (
                <tr><td colSpan={4} style={{ color: '#8a7a6a' }}>No invoices in this period.</td></tr>
              )}
            </tbody>
          </table>
        </section>
        <section className="owner-panel owner-table-panel"><header><span>Inventory Alerts</span><button onClick={() => onNavigate?.('Inventory')}>View full inventory →</button></header><table><thead><tr><th>Item</th><th>SKU</th><th>Category</th><th>Stock</th><th>Status</th><th>Location</th></tr></thead><tbody>{lowStock.slice(0, 5).map((item) => <tr key={item.id} style={{ cursor: 'pointer' }} onClick={() => onNavigate?.('Inventory')}><td>{item.name}</td><td>{item.sku || '—'}</td><td>{item.type}</td><td>{item.quantity} {item.unit}</td><td><Status>{toNumber(item.quantity) <= 0 ? 'Out of Stock' : 'Low Stock'}</Status></td><td>{item.store || 'Not assigned'}</td></tr>)}</tbody></table></section>
        <section className="owner-panel owner-table-panel"><header><span>Staff Performance (This Week)</span><button onClick={() => onNavigate?.('Staff')}>View all staff →</button></header><table><thead><tr><th>Staff Member</th><th>Role</th><th>Jobs Completed</th><th>Rating</th></tr></thead><tbody>{tailorRows.map((person, index) => <tr key={person.id} style={{ cursor: 'pointer' }} onClick={() => onNavigate?.('Staff')}><td><i>{person.displayName?.slice(0, 1)}</i>{person.displayName}</td><td>Tailor</td><td>{productionJobs.filter((job) => worksOnJob(job, person.displayName) && job.status === 'Ready').length}</td><td>{(() => { const average = averageScore(productionJobs, person.displayName, tailorDepartmentsOf(person)); return average === null ? <span style={{ color: '#8a7a6a' }}>Not scored</span> : `★ ${average.toFixed(1)} / 10`; })()}</td></tr>)}</tbody></table></section>
      </section>
    </div>
  );
}

function OwnerStoresPage({ sentInvoices = [] }) {
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [viewMode, setViewMode] = useState('cards');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const emptyForm = { name: '', location: '', manager: '', phone: '', email: '', status: 'active' };
  const [form, setForm] = useState(emptyForm);
  // The store's manager is chosen from the active Store Managers on the staff list,
  // not typed in, so the name on the store always belongs to a real account.
  const [storeManagers, setStoreManagers] = useState([]);
  useEffect(() => {
    api.get('/oms/staff')
      .then((response) => setStoreManagers((response.data?.data?.staffUsers || []).filter((person) => person.role === 'store_manager' && person.status === 'active')))
      .catch(() => {});
  }, []);

  const reload = () => {
    setLoading(true);
    api.get('/oms/stores')
      .then((response) => setStores(response.data?.data?.stores || []))
      .catch((error) => setMessage(error.response?.data?.message || 'The store list could not be loaded.'))
      .finally(() => setLoading(false));
  };

  useEffect(reload, []);

  const storeRevenue = (storeName) => {
    const matches = sentInvoices.filter(inv => String(inv.store || '').toLowerCase().includes(String(storeName || '').toLowerCase().split(' ')[0]));
    return { revenue: matches.reduce((s, inv) => s + toNumber(inv.total), 0), orders: matches.length };
  };

  const openCreate = () => { setForm(emptyForm); setEditing(null); setMessage(''); setShowForm(true); };
  const openEdit = (store) => {
    setForm({ name: store.name, location: store.location || '', manager: store.manager || '', phone: store.phone || '', email: store.email || '', status: store.status });
    setEditing(store.id);
    setMessage('');
    setShowForm(true);
  };
  const saveStore = async (event) => {
    event.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      if (editing) {
        await api.patch(`/oms/stores/${editing}`, form);
      } else {
        await api.post('/oms/stores', form);
      }
      setShowForm(false);
      reload();
    } catch (error) {
      setMessage(error.response?.data?.message || 'That store could not be saved.');
    } finally {
      setSaving(false);
    }
  };
  const deleteStore = async () => {
    try {
      await api.delete(`/oms/stores/${deletingId}`);
      setDeletingId(null);
      reload();
    } catch (error) {
      setMessage(error.response?.data?.message || 'That store could not be deleted.');
      setDeletingId(null);
    }
  };

  const statusLabel = (status) => (status === 'active' ? 'Active' : 'Inactive');
  const totalRevenue = stores.reduce((s, store) => s + storeRevenue(store.name).revenue, 0);
  const activeStores = stores.filter(s => s.status === 'active');
  const topStore = activeStores.reduce((best, store) => {
    const { revenue } = storeRevenue(store.name);
    return !best || revenue > storeRevenue(best.name).revenue ? store : best;
  }, null);

  const storeInitials = (name) => (name || '').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

  const storeAccentColors = ['#4a7bb5', '#2a7d4f', '#7b5ea7', '#c97b08'];

  return (
    <div className="os-page">
      <div className="os-page-header">
        <div className="os-page-title">
          <Building2 size={22} strokeWidth={1.5} style={{ color: '#c97b08', flexShrink: 0 }} />
          <div>
            <h2>Stores</h2>
            <p>Manage your store locations, staff and performance</p>
          </div>
        </div>
        <button type="button" onClick={openCreate}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '9px 16px', background: '#1a1611', color: '#fff', border: 'none', borderRadius: 10, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
          <Plus size={14} /> Add Store
        </button>
      </div>

      {message && !showForm && !deletingId ? (
        <div className="os-row-notice is-error" role="status">
          <span>{message}</span>
          <button type="button" onClick={() => setMessage('')} aria-label="Dismiss">×</button>
        </div>
      ) : null}

      {/* KPI row */}
      <div className="os-kpi-row" style={{ gap: 14 }}>
        {[
          { label: 'Total Stores', value: stores.length, detail: `${activeStores.length} active`, icon: <Building2 size={16} />, color: '#c97b08' },
          { label: 'Active Stores', value: activeStores.length, detail: 'Currently operating', icon: <CheckCircle size={16} />, color: '#2a7d4f' },
          { label: 'Total Revenue', value: money.format(totalRevenue), detail: 'Across all stores', icon: <TrendingUp size={16} />, color: '#4a7bb5' },
          { label: 'Top Store', value: topStore?.name || '—', detail: money.format(storeRevenue(topStore?.name || '').revenue), icon: <Star size={16} />, color: '#7b5ea7' },
        ].map(({ label, value, detail, icon, color }) => (
          <div key={label} className="os-card" style={{ padding: '16px 18px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <span style={{ fontSize: 11, textTransform: 'uppercase', color: '#8a7a6a', letterSpacing: '0.06em', fontWeight: 700 }}>{label}</span>
              <span style={{ color }}>{icon}</span>
            </div>
            <div style={{ fontSize: 20, fontWeight: 700, color: '#1a1611', marginBottom: 2 }}>{value}</div>
            <div style={{ fontSize: 11, color: '#8a7a6a' }}>{detail}</div>
          </div>
        ))}
      </div>

      {/* View toggle + store grid/table */}
      <div className="os-card">
        <div className="os-card-head">
          <Building2 size={16} strokeWidth={1.5} style={{ color: '#c0a87a' }} />
          <div><strong>Store Locations</strong><p>{stores.length} location{stores.length !== 1 ? 's' : ''}</p></div>
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
            <button type="button" onClick={() => setViewMode('cards')}
              style={{ padding: '6px 12px', border: '1px solid #ddd5c8', borderRadius: 8, background: viewMode === 'cards' ? '#1a1611' : '#fff', color: viewMode === 'cards' ? '#fff' : '#5a4e42', fontSize: 12, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}>
              <MoreHorizontal size={13} /> Cards
            </button>
            <button type="button" onClick={() => setViewMode('table')}
              style={{ padding: '6px 12px', border: '1px solid #ddd5c8', borderRadius: 8, background: viewMode === 'table' ? '#1a1611' : '#fff', color: viewMode === 'table' ? '#fff' : '#5a4e42', fontSize: 12, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}>
              <Filter size={13} /> Table
            </button>
          </div>
        </div>

        {/* Card Grid View */}
        {loading ? (
          <div style={{ padding: 40, textAlign: 'center', color: '#8a7a6a' }}>Loading stores…</div>
        ) : viewMode === 'cards' && (
          <div style={{ padding: 18, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
            {stores.map((store, idx) => {
              const { revenue, orders } = storeRevenue(store.name);
              const share = totalRevenue > 0 ? Math.round((revenue / totalRevenue) * 100) : 0;
              const accent = storeAccentColors[idx % storeAccentColors.length];
              const isTop = topStore?.id === store.id;
              const inactive = store.status !== 'active';
              return (
                <div key={store.id} style={{ background: '#fff', border: '1px solid #eee5da', borderRadius: 12, overflow: 'hidden', opacity: inactive ? 0.75 : 1, position: 'relative' }}>
                  {/* Accent bar */}
                  <div style={{ height: 4, background: inactive ? '#eee5da' : accent }} />
                  {isTop && store.status === 'active' && (
                    <div style={{ position: 'absolute', top: 12, right: 12, display: 'flex', alignItems: 'center', gap: 3, background: '#fffbf0', border: '1px solid #e8d5a0', borderRadius: 20, padding: '3px 8px', fontSize: 10, fontWeight: 700, color: '#7a6030' }}>
                      <Star size={9} /> Top Store
                    </div>
                  )}
                  <div style={{ padding: '16px 18px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                      <div style={{ width: 44, height: 44, borderRadius: 10, background: inactive ? '#f3ede5' : `${accent}18`, border: `1px solid ${inactive ? '#eee5da' : `${accent}40`}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 700, color: inactive ? '#b0a090' : accent, flexShrink: 0 }}>
                        {storeInitials(store.name)}
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 15, color: '#1a1611', marginBottom: 4 }}>{store.name}</div>
                        <Status>{statusLabel(store.status)}</Status>
                      </div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 14 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#5a4e42' }}>
                        <MapPin size={11} style={{ color: '#b0a090', flexShrink: 0 }} />{store.location || 'No address on file'}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#5a4e42' }}>
                        <Users size={11} style={{ color: '#b0a090', flexShrink: 0 }} />{store.manager || 'No manager assigned'}
                      </div>
                      {store.phone && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#5a4e42' }}>
                          <Phone size={11} style={{ color: '#b0a090', flexShrink: 0 }} />{store.phone}
                        </div>
                      )}
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, paddingTop: 14, borderTop: '1px solid #f3ede5', marginBottom: 14 }}>
                      {[['Revenue', money.format(revenue)], ['Orders', String(orders)], ['Share', `${share}%`]].map(([label, val]) => (
                        <div key={label}>
                          <div style={{ fontSize: 11, textTransform: 'uppercase', color: '#b0a090', letterSpacing: '0.06em', marginBottom: 3 }}>{label}</div>
                          <div style={{ fontSize: 13, fontWeight: 700, color: '#1a1611' }}>{val}</div>
                        </div>
                      ))}
                    </div>
                    {store.status === 'active' && totalRevenue > 0 && (
                      <div style={{ height: 4, background: '#f3ede5', borderRadius: 2, marginBottom: 14, overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${share}%`, background: accent, borderRadius: 2, transition: 'width 0.5s ease' }} />
                      </div>
                    )}
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button type="button" onClick={() => openEdit(store)}
                        style={{ flex: 1, padding: '8px', border: '1px solid #ddd5c8', borderRadius: 8, background: '#fff', color: '#5a4e42', fontSize: 12, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                        <Edit2 size={12} /> Edit
                      </button>
                      <button type="button" onClick={() => setDeletingId(store.id)}
                        style={{ padding: '8px 12px', border: '1px solid #f3d5cc', borderRadius: 8, background: '#fff5f0', color: '#8a3520', fontSize: 12, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Add store card */}
            <button type="button" onClick={openCreate}
              style={{ background: '#faf7f3', border: '2px dashed #ddd5c8', borderRadius: 12, padding: '40px 20px', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, color: '#8a7a6a', transition: 'all 0.15s' }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = '#c97b08'; e.currentTarget.style.color = '#c97b08'; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = '#ddd5c8'; e.currentTarget.style.color = '#8a7a6a'; }}>
              <Plus size={24} strokeWidth={1.5} />
              <span style={{ fontSize: 13, fontWeight: 600 }}>Add New Store</span>
            </button>
          </div>
        )}

        {/* Table View */}
        {!loading && viewMode === 'table' && (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {['Store', 'Location', 'Manager', 'Revenue', 'Orders', 'Share', 'Status', 'Actions'].map((col) => (
                    <th key={col} style={{ textAlign: 'left', padding: '11px 14px', fontSize: 11, textTransform: 'uppercase', color: '#8a7a6a', letterSpacing: '0.08em', background: '#faf7f3', borderBottom: '1px solid #eee5da', whiteSpace: 'nowrap' }}>{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {stores.map((store, idx) => {
                  const { revenue, orders } = storeRevenue(store.name);
                  const share = totalRevenue > 0 ? Math.round((revenue / totalRevenue) * 100) : 0;
                  const accent = storeAccentColors[idx % storeAccentColors.length];
                  return (
                    <tr key={store.id} style={{ borderBottom: '1px solid #f3ede5' }}
                      onMouseEnter={e => e.currentTarget.style.background = '#faf7f3'}
                      onMouseLeave={e => e.currentTarget.style.background = ''}>
                      <td style={{ padding: '12px 14px', fontSize: 13 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span style={{ width: 32, height: 32, borderRadius: 8, background: `${accent}18`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, color: accent, flexShrink: 0 }}>
                            {storeInitials(store.name)}
                          </span>
                          <strong style={{ color: '#1a1611' }}>{store.name}</strong>
                        </div>
                      </td>
                      <td style={{ padding: '12px 14px', fontSize: 12, color: '#5a4e42' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><MapPin size={11} style={{ color: '#b0a090' }} />{store.location || '—'}</span>
                      </td>
                      <td style={{ padding: '12px 14px', fontSize: 13, color: '#5a4e42' }}>{store.manager || <span style={{ color: '#b0a090' }}>—</span>}</td>
                      <td style={{ padding: '12px 14px', fontSize: 13 }}><strong style={{ color: '#1a1611' }}>{money.format(revenue)}</strong></td>
                      <td style={{ padding: '12px 14px', fontSize: 13, color: '#1a1611', fontWeight: 600, textAlign: 'center' }}>{orders}</td>
                      <td style={{ padding: '12px 14px', fontSize: 13 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div style={{ flex: 1, height: 6, background: '#f3ede5', borderRadius: 3, overflow: 'hidden' }}>
                            <div style={{ height: '100%', width: `${share}%`, background: accent, borderRadius: 3 }} />
                          </div>
                          <span style={{ fontSize: 11, fontWeight: 600, color: '#5a4e42', minWidth: 28 }}>{share}%</span>
                        </div>
                      </td>
                      <td style={{ padding: '12px 14px', fontSize: 13 }}><Status>{statusLabel(store.status)}</Status></td>
                      <td style={{ padding: '12px 14px', fontSize: 13 }}>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" onClick={() => openEdit(store)}
                            style={{ padding: '5px 10px', border: '1px solid #ddd5c8', borderRadius: 6, background: '#fff', color: '#5a4e42', fontSize: 12, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}>
                            <Edit2 size={11} /> Edit
                          </button>
                          <button type="button" onClick={() => setDeletingId(store.id)}
                            style={{ padding: '5px 8px', border: '1px solid #f3d5cc', borderRadius: 6, background: '#fff5f0', color: '#8a3520', fontSize: 12, cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
                            <Trash2 size={11} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Store Form Modal */}
      {showForm && (
        <div className="receive-stock-backdrop">
          <form onSubmit={saveStore} style={{ background: '#fff', borderRadius: 16, padding: '28px 28px 24px', width: '100%', maxWidth: 480, position: 'relative', boxShadow: '0 20px 60px rgba(0,0,0,0.15)', display: 'flex', flexDirection: 'column', gap: 16 }}>
            <button type="button" onClick={() => setShowForm(false)}
              style={{ position: 'absolute', top: 16, right: 16, width: 30, height: 30, border: '1px solid #eee5da', borderRadius: 8, background: '#faf7f3', cursor: 'pointer', fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#5a4e42' }}>
              ×
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 4 }}>
              <div style={{ width: 42, height: 42, borderRadius: 10, background: '#faf7f3', border: '1px solid #eee5da', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#c97b08' }}>
                <Building2 size={20} strokeWidth={1.5} />
              </div>
              <div>
                <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: '#1a1611' }}>{editing ? 'Edit Store' : 'New Store'}</h2>
                <p style={{ margin: 0, fontSize: 12, color: '#8a7a6a' }}>{editing ? 'Update store details below.' : 'Add a new store location.'}</p>
              </div>
            </div>
            {message ? (
              <div className="os-row-notice is-error" role="status">
                <span>{message}</span>
                <button type="button" onClick={() => setMessage('')} aria-label="Dismiss">×</button>
              </div>
            ) : null}
            {[
              { label: 'Store Name', key: 'name', required: true, placeholder: 'e.g. Surulere Store' },
              { label: 'Location / Address', key: 'location', required: false, placeholder: 'e.g. Adeniran Ogunsanya St, Surulere, Lagos' },
              { label: 'Phone Number', key: 'phone', required: false, placeholder: 'Store contact number' },
              { label: 'Email Address', key: 'email', required: false, placeholder: 'Store contact email' },
            ].map(({ label, key, required, placeholder }) => (
              <label key={key} className="os-field">
                <span>{label}{required && <span style={{ color: '#d62828', marginLeft: 2 }}>*</span>}</span>
                <input required={required} value={form[key]} onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))} placeholder={placeholder} />
              </label>
            ))}
            <label className="os-field">
              <span>Store Manager</span>
              <select value={form.manager || ''} onChange={e => setForm(f => ({ ...f, manager: e.target.value }))} aria-label="Store Manager">
                <option value="">No manager assigned</option>
                {storeManagers.map((person) => <option key={person.id} value={person.displayName}>{person.displayName}</option>)}
                {form.manager && !storeManagers.some((person) => person.displayName === form.manager)
                  ? <option value={form.manager}>{form.manager} (not an active Store Manager)</option> : null}
              </select>
            </label>
            <label className="os-field">
              <span>Status</span>
              <select value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </label>
            <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
              <button type="button" onClick={() => setShowForm(false)}
                style={{ flex: 1, padding: '10px', border: '1px solid #ddd5c8', borderRadius: 10, background: '#fff', color: '#5a4e42', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
                Cancel
              </button>
              <button type="submit" disabled={saving}
                style={{ flex: 2, padding: '10px', border: 'none', borderRadius: 10, background: '#1a1611', color: '#fff', fontSize: 14, fontWeight: 700, cursor: saving ? 'default' : 'pointer', opacity: saving ? 0.7 : 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <CheckCircle size={15} /> {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Store'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingId && (
        <div className="receive-stock-backdrop">
          <div style={{ background: '#fff', borderRadius: 16, padding: '28px', width: '100%', maxWidth: 400, boxShadow: '0 20px 60px rgba(0,0,0,0.15)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, textAlign: 'center' }}>
            <div style={{ width: 52, height: 52, borderRadius: 12, background: '#fff5f0', border: '1px solid #f3d5cc', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#8a3520' }}>
              <Trash2 size={22} strokeWidth={1.5} />
            </div>
            <div>
              <h2 style={{ margin: '0 0 6px', fontSize: 17, fontWeight: 700, color: '#1a1611' }}>Delete Store?</h2>
              <p style={{ margin: 0, fontSize: 13, color: '#5a4e42', lineHeight: 1.5 }}>
                Are you sure you want to delete <strong>{stores.find(s => s.id === deletingId)?.name}</strong>? This action cannot be undone.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 10, width: '100%' }}>
              <button type="button" onClick={() => setDeletingId(null)}
                style={{ flex: 1, padding: '10px', border: '1px solid #ddd5c8', borderRadius: 10, background: '#fff', color: '#5a4e42', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
                Cancel
              </button>
              <button type="button" onClick={deleteStore}
                style={{ flex: 1, padding: '10px', border: 'none', borderRadius: 10, background: '#8a3520', color: '#fff', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>
                Delete Store
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TailorOverview({ currentRole, productionJobs = [], onUpdateJob }) {
  const [jobError, setJobError] = useState('');
  const applyJobUpdate = (jobId, changes) => {
    setJobError('');
    Promise.resolve(onUpdateJob?.(jobId, changes)).catch((error) => {
      setJobError(error.response?.data?.message || 'That could not be saved. Please try again.');
    });
  };
  const tailorName = currentRole?.name?.split(' (')[0] || '';
  const myJobs = productionJobs.filter((job) => worksOnJob(job, tailorName));
  const readyJobs = myJobs.filter((job) => job.status === 'Ready');
  const activeJobs = myJobs.filter((job) => job.status !== 'Ready');
  const inProgressJobs = myJobs.filter((job) => job.status === 'In Progress');
  const now = new Date();
  const inSevenDays = new Date(now);
  inSevenDays.setDate(now.getDate() + 7);
  const dueSoon = activeJobs.filter((job) => {
    const deliveryDate = new Date(job.delivery);
    return !Number.isNaN(deliveryDate.getTime()) && deliveryDate >= now && deliveryDate <= inSevenDays;
  });
  const overdueJobs = activeJobs.filter((job) => {
    const deliveryDate = new Date(job.delivery);
    return !Number.isNaN(deliveryDate.getTime()) && deliveryDate < now;
  });
  const preparationPending = activeJobs.filter((job) => !job.fabricConfirmed || !job.measurements);
  const sortedActiveJobs = [...activeJobs].sort((a, b) => {
    const first = new Date(a.delivery).getTime();
    const second = new Date(b.delivery).getTime();
    if (Number.isNaN(first)) return 1;
    if (Number.isNaN(second)) return -1;
    return first - second;
  });

  return (
    <div className="stack tailor-overview">
      <section className="metrics-grid">
        <Stat label="My active tasks" value={String(activeJobs.length)} detail={`${myJobs.length} total assignments`} />
        <Stat label="In progress" value={String(inProgressJobs.length)} detail="Currently being worked on" />
        <Stat label="Due in 7 days" value={String(dueSoon.length)} detail={`${overdueJobs.length} overdue`} tone={overdueJobs.length ? 'alert' : 'gold'} />
        <Stat label="Ready" value={String(readyJobs.length)} detail="Marked complete" />
      </section>

      <section className="panel">
        <SectionHeader eyebrow="My schedule" title="Priority Task Queue" />
        {jobError ? <p style={{ margin: '0 0 12px', fontSize: 13, color: '#8a3520', background: '#fff5f0', border: '1px solid #f0c8b8', borderRadius: 8, padding: '8px 12px' }}>{jobError}</p> : null}
        {sortedActiveJobs.length ? (
          <div className="job-list production-job-list tailor-priority-list">
            {sortedActiveJobs.map((job) => (
              <article className="job-card" key={job.id}>
                <div className="job-line production-job-head">
                  <div className="avatar">{job.customer.split(' ').map((part) => part[0]).join('').slice(0, 2)}</div>
                  <div><strong>{job.customer}</strong><span>{job.item}</span><span>Delivery {job.delivery || 'not set'}</span></div>
                  <Status>{job.status}</Status>
                </div>
                <div className="job-detail">
                  <dl>
                    <div><dt>Pieces</dt><dd>{jobPieceTotal(job)}</dd></div>
                    <div><dt>Fabric</dt><dd>{job.fabric || 'Not selected'}</dd></div>
                    <div><dt>Fabric status</dt><dd>{job.fabricConfirmed ? 'Confirmed' : 'Pending'}</dd></div>
                    <div><dt>Measurements</dt><dd>{job.measurements ? 'Included' : 'Missing'}</dd></div>
                  </dl>
                  {(job.productionNote || job.designNotes || job.note) ? <p className="production-note">{job.productionNote || job.designNotes || job.note}</p> : null}
                  <div className="row-actions">
                    <button disabled={job.status === 'In Progress'} onClick={() => applyJobUpdate(job.id, { status: 'In Progress' })}>Start Work</button>
                    <button className="primary-action" onClick={() => applyJobUpdate(job.id, { status: 'Ready' })}>Mark Ready</button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : <div className="invoice-preview-empty">You have no active assigned tasks.</div>}
      </section>

      <section className="tailor-overview-grid">
        <div className="panel">
          <SectionHeader eyebrow="Before sewing" title="Preparation Pending" />
          <div className="production-summary-list">
            {preparationPending.length ? preparationPending.map((job) => (
              <article key={job.id}>
                <div><strong>{job.customer}</strong><Status>Attention</Status></div>
                <span>{!job.fabricConfirmed ? 'Fabric not confirmed' : ''}{!job.fabricConfirmed && !job.measurements ? ' · ' : ''}{!job.measurements ? 'Measurements missing' : ''}</span>
              </article>
            )) : <div className="invoice-preview-empty">All active tasks have fabric and measurements ready.</div>}
          </div>
        </div>

        <div className="panel">
          <SectionHeader eyebrow="Completed work" title="Recently Ready" />
          <div className="production-summary-list">
            {readyJobs.length ? readyJobs.slice(0, 6).map((job) => (
              <article key={job.id}><div><strong>{job.customer}</strong><Status>Ready</Status></div><span>{job.item} · Delivery {job.delivery || 'not set'}</span></article>
            )) : <div className="invoice-preview-empty">No completed tasks yet.</div>}
          </div>
        </div>
      </section>
    </div>
  );
}

// Whether the order and job lists have arrived. The pages used to treat a list
// still on its way, or one that failed to come, as an empty one — the Production
// Manager saw "No active production jobs" and blank tables until they moved
// pages and back. They now say Loading, or offer to try again.
const ListsStatusContext = createContext({ status: 'ready', retry: () => {} });

function ListsEmpty({ children, className = 'invoice-preview-empty' }) {
  const { status, retry } = useContext(ListsStatusContext);
  if (status === 'loading') return <div className={className} role="status">Loading…</div>;
  if (status === 'failed') {
    return (
      <div className={className} role="alert">
        These records could not be loaded.{' '}
        <button type="button" onClick={retry} style={{ background: 'none', border: 'none', padding: 0, color: '#c97b08', fontWeight: 700, cursor: 'pointer', textDecoration: 'underline' }}>Try again</button>
      </div>
    );
  }
  return <div className={className}>{children}</div>;
}

// The jobs that need attention soonest, shared by the Production Manager's
// overview and the Owner's and Admin's Production page so all three read the
// same list the same way. Jobs come from the same live list, so it follows
// every change to a job's status or delivery date.
function PriorityProductionQueue({ productionJobs = [], onOpenJob, onOpenBoard }) {
  const [queuePage, setQueuePage] = useState(1);
  const QUEUE_PAGE_SIZE = 10;
  const activeJobs = productionJobs.filter((job) => !isFinishedStatus(job.status));
  const priorityJobs = [...activeJobs].sort((a, b) => {
    const first = new Date(a.delivery).getTime();
    const second = new Date(b.delivery).getTime();
    if (Number.isNaN(first)) return 1;
    if (Number.isNaN(second)) return -1;
    return first - second;
  });

  return (
    <div className="panel">
      <SectionHeader eyebrow="Work schedule" title="Priority Production Queue" />
      {priorityJobs.length ? (
        <>
        {onOpenBoard ? <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 8 }}>
          <button type="button" onClick={onOpenBoard} style={{ background: 'none', border: 'none', color: '#c97b08', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
            Open Production board →
          </button>
        </div> : null}
        <div className="table-wrap">
          <table className="production-overview-table">
            <thead>
              <tr>
                <th>Delivery</th>
                <th>Customer</th>
                <th>Item</th>
                <th>Tailor</th>
                <th>Fabric</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {priorityJobs.slice((Math.min(queuePage, Math.max(1, Math.ceil(priorityJobs.length / QUEUE_PAGE_SIZE))) - 1) * QUEUE_PAGE_SIZE, Math.min(queuePage, Math.max(1, Math.ceil(priorityJobs.length / QUEUE_PAGE_SIZE))) * QUEUE_PAGE_SIZE).map((job) => {
                const isOverdue = job.delivery && new Date(job.delivery) < new Date();
                return (
                  <tr key={job.id} className={isOverdue ? 'row-overdue' : ''} style={{ cursor: 'pointer' }} onClick={() => onOpenJob?.(job)}>
                    <td data-label="Delivery">
                      <span className={classNames('delivery-date-cell', isOverdue && 'delivery-overdue')}>
                        {isOverdue && <AlertTriangle size={11} />}
                        {job.delivery || 'Not set'}
                      </span>
                      {dueDateLabel(job.delivery, job.status) ? (
                        <small style={{ display: 'block', marginTop: 2, fontWeight: 600, color: daysUntilDue(job.delivery) < 0 ? '#8a3520' : '#2a7d4f' }}>{dueDateLabel(job.delivery, job.status)}</small>
                      ) : null}
                    </td>
                    <td data-label="Customer">
                      <div className="table-customer-cell">
                        <div className="table-avatar">{job.customer.split(' ').map(p => p[0]).join('').slice(0, 2)}</div>
                        {job.customer}
                      </div>
                    </td>
                    <td data-label="Item">{job.item}</td>
                    <td data-label="Tailor">
                      <JobTailorNames job={job} />
                    </td>
                    <td data-label="Fabric"><Status>{job.fabricConfirmed ? 'Confirmed' : 'Pending'}</Status></td>
                    <td data-label="Status"><Status>{job.status}</Status></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Pagination
          page={Math.min(queuePage, Math.max(1, Math.ceil(priorityJobs.length / QUEUE_PAGE_SIZE)))}
          pageSize={QUEUE_PAGE_SIZE}
          total={priorityJobs.length}
          onPage={setQueuePage}
          noun="orders"
        />
        </>
      ) : <ListsEmpty>No active production jobs.</ListsEmpty>}
    </div>
  );
}

function ProductionOverview({ productionJobs = [], onNavigate }) {
  // Ready means waiting for the store; an order already collected is closed.
  const readyJobs = productionJobs.filter((job) => ['Ready', 'Ready for Collection'].includes(job.status));
  const unassignedJobs = productionJobs.filter((job) => job.status === 'Order Sheet Confirmed');
  const fabricPending = productionJobs.filter((job) => !job.fabricConfirmed);
  // Active work is what has a status Production still has to move: Ready to Assign,
  // Assigned and In Progress. Each card counts exactly what its link then shows.
  const activeJobs = productionJobs.filter((job) => ['Order Sheet Confirmed', 'Assigned', 'In Progress'].includes(job.status));
  const dueSoon = productionJobs.filter(dueWithinSevenDays);
  const overdueJobs = productionJobs.filter((job) => job.status === 'In Progress' && job.delivery && String(job.delivery).slice(0, 10) < todayIso());

  return (
    <div className="stack production-overview">
      <section className="metrics-grid">
        <Stat label="Active jobs" value={String(activeJobs.length)} detail={`${productionJobs.length} total job sheets`} onClick={() => onNavigate?.('Production', { filter: 'Active jobs' })} />
        <Stat label="Unassigned" value={String(unassignedJobs.length)} detail="Waiting for a tailor" tone={unassignedJobs.length ? 'alert' : undefined} onClick={() => onNavigate?.('Production', { filter: 'Order Sheet Confirmed' })} />
        <Stat label="Due in 7 days" value={String(dueSoon.length)} detail={`${overdueJobs.length} overdue`} tone={overdueJobs.length ? 'alert' : 'gold'} onClick={() => onNavigate?.('Production', { filter: 'Due in 7 days' })} />
        <Stat label="Ready" value={String(readyJobs.length)} detail="Awaiting collection or handoff" onClick={() => onNavigate?.('Production', { filter: 'Ready' })} />
      </section>

      {/* How well Production keeps the delivery dates: orders marked Ready on or before the date are On Time, after it Delayed. */}
      <LeadTimePerformance mode="stores" ownFilter />

      <section className="production-overview-grid">
        <PriorityProductionQueue
          productionJobs={productionJobs}
          onOpenJob={(job) => onNavigate?.('Production', { invoice: job.invoiceNumber })}
          onOpenBoard={() => onNavigate?.('Production')}
        />

        <div className="panel">
          <SectionHeader eyebrow="Team capacity" title="Tailor Target" />
          <p style={{ margin: '0 0 6px', fontSize: 12, color: '#8a7a6a' }}>Jobs each tailor has completed this week against the weekly target the Owner has set.</p>
          <TailorTargetBoard />
        </div>
      </section>

      <section className="production-overview-alerts">
        <div className="panel">
          <SectionHeader eyebrow="Action required" title="Unassigned Jobs" />
          <div className="production-summary-list">
            {unassignedJobs.length ? unassignedJobs.slice(0, 6).map((job) => (
              <article key={job.id} className="prod-summary-card prod-summary-card--alert" role="button" tabIndex={0} style={{ cursor: 'pointer' }} onClick={() => onNavigate?.('Production', { invoice: job.invoiceNumber })} onKeyDown={(event) => { if (event.key === 'Enter') onNavigate?.('Production', { invoice: job.invoiceNumber }); }}>
                <div className="prod-summary-card-head">
                  <div className="prod-summary-avatar">{job.customer.split(' ').map(p => p[0]).join('').slice(0, 2)}</div>
                  <div className="prod-summary-info">
                    <strong>{job.customer}</strong>
                    <span>{job.item}</span>
                  </div>
                  <Status>{job.status}</Status>
                </div>
                <div className="prod-summary-card-meta">
                  <AlertTriangle size={11} />
                  No tailor assigned · Delivery {job.delivery || 'not set'}
                </div>
              </article>
            )) : <div className="invoice-preview-empty">Every active job has a tailor.</div>}
          </div>
        </div>

        <div className="panel">
          <SectionHeader eyebrow="Materials" title="Fabric Confirmation Pending" />
          <div className="production-summary-list">
            {fabricPending.length ? fabricPending.slice(0, 6).map((job) => (
              <article key={job.id} className="prod-summary-card prod-summary-card--warn" role="button" tabIndex={0} style={{ cursor: 'pointer' }} onClick={() => onNavigate?.('Production', { invoice: job.invoiceNumber })} onKeyDown={(event) => { if (event.key === 'Enter') onNavigate?.('Production', { invoice: job.invoiceNumber }); }}>
                <div className="prod-summary-card-head">
                  <div className="prod-summary-avatar">{job.customer.split(' ').map(p => p[0]).join('').slice(0, 2)}</div>
                  <div className="prod-summary-info">
                    <strong>{job.customer}</strong>
                    <span>{job.item}</span>
                  </div>
                  <Status>Pending</Status>
                </div>
                <div className="prod-summary-card-meta">
                  <Clock size={11} />
                  {job.fabric || 'Fabric not selected'} · Awaiting confirmation
                </div>
              </article>
            )) : <div className="invoice-preview-empty">Fabric is confirmed for every production job.</div>}
          </div>
        </div>
      </section>

      <section className="panel">
        <SectionHeader eyebrow="Latest updates" title="Recent Production Activity" />
        <div className="inventory-recent-list">
          {[...productionJobs].sort((a, b) => new Date(b.updatedAt || b.assignedAt) - new Date(a.updatedAt || a.assignedAt)).slice(0, 6).map((job) => (
            <article key={job.id} className="prod-activity-card" role="button" tabIndex={0} style={{ cursor: 'pointer' }} onClick={() => onNavigate?.('Production', { invoice: job.invoiceNumber })} onKeyDown={(event) => { if (event.key === 'Enter') onNavigate?.('Production', { invoice: job.invoiceNumber }); }}>
              <div className="prod-activity-card-head">
                <div className="prod-summary-avatar prod-summary-avatar--sm">{job.customer.split(' ').map(p => p[0]).join('').slice(0, 2)}</div>
                <div className="prod-summary-info">
                  <strong>{job.customer}</strong>
                  <span>{job.item} · <JobTailorNames job={job} plain /></span>
                </div>
                <Status>{job.status}</Status>
              </div>
              <small className="prod-activity-time">{job.updatedAt ? `Updated ${new Date(job.updatedAt).toLocaleString('en-GB')}` : `Assigned ${job.assignedAt || 'pending'}`}</small>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

function InventoryOverview() {
  const [inventory, setInventory] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/oms/fabrics'), api.get('/oms/fabrics/allocations')])
      .then(([inventoryResponse, allocationResponse]) => {
        setInventory(inventoryResponse.data?.data?.fabrics || []);
        setAllocations(allocationResponse.data?.data?.allocations || []);
      })
      .catch((requestError) => setError(requestError.response?.data?.message || 'Unable to load inventory overview.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <section className="panel"><div className="invoice-preview-empty">Loading inventory overview...</div></section>;
  if (error) return <section className="panel"><div className="invoice-message">{error}</div></section>;

  const lowStock = inventory.filter((item) => toNumber(item.quantity) <= toNumber(item.lowStockThreshold));
  const outOfStock = inventory.filter((item) => toNumber(item.quantity) === 0);
  const healthyStock = inventory.length - lowStock.length;
  const today = todayIso();
  const todayAllocations = allocations.filter((item) => String(item.createdAt).slice(0, 10) === today);
  const categoryCounts = inventory.reduce((counts, item) => ({
    ...counts,
    [item.type]: (counts[item.type] || 0) + 1,
  }), {});

  return (
    <div className="stack inventory-overview">
      <section className="metrics-grid">
        <Stat label="Inventory items" value={String(inventory.length)} detail={`${Object.keys(categoryCounts).length} categories`} />
        <Stat label="Healthy stock" value={String(healthyStock)} detail="Above reorder threshold" />
        <Stat label="Low stock" value={String(lowStock.length)} detail={`${outOfStock.length} currently out of stock`} tone="alert" />
        <Stat label="Allocated today" value={String(todayAllocations.length)} detail="Production usage entries" tone="gold" />
      </section>

      <section className="inventory-overview-grid">
        <div className="panel">
          <SectionHeader eyebrow="Attention required" title="Low-Stock Items" />
          {lowStock.length ? (
            <div className="table-wrap">
              <table className="inventory-overview-table">
                <thead><tr><th>Item</th><th>Category</th><th>Remaining</th><th>Threshold</th><th>Status</th></tr></thead>
                <tbody>{lowStock.map((item) => (
                  <tr key={item.id}>
                    <td data-label="Item"><strong>{item.name}</strong></td>
                    <td data-label="Category">{item.type}</td>
                    <td data-label="Remaining">{toNumber(item.quantity)} {item.unit}</td>
                    <td data-label="Threshold">{toNumber(item.lowStockThreshold)} {item.unit}</td>
                    <td data-label="Status"><Status>{toNumber(item.quantity) === 0 ? 'Out of Stock' : 'Low'}</Status></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <div className="invoice-preview-empty">All inventory items are above their thresholds.</div>}
        </div>

        <div className="panel">
          <SectionHeader eyebrow="Stock mix" title="Categories" />
          <div className="inventory-category-list">
            {Object.entries(categoryCounts).sort(([a], [b]) => a.localeCompare(b)).map(([category, count]) => (
              <div key={category}><span>{category}</span><strong>{count}</strong></div>
            ))}
          </div>
        </div>
      </section>

      <section className="panel">
        <SectionHeader eyebrow="Production usage" title="Recent Allocations" />
        {allocations.length ? (
          <div className="table-wrap">
            <table className="allocation-table">
              <thead><tr><th>Date</th><th>Fabric / item</th><th>Quantity</th><th>Order</th><th>Customer</th><th>Tailor</th></tr></thead>
              <tbody>{allocations.slice(0, 10).map((allocation) => (
                <tr key={allocation.id}>
                  <td data-label="Date">{new Date(allocation.createdAt).toLocaleString('en-GB')}</td>
                  <td data-label="Fabric / item"><strong>{allocation.fabricName}</strong></td>
                  <td data-label="Quantity">{toNumber(allocation.quantity)} {allocation.unit}</td>
                  <td data-label="Order">{allocation.invoiceNumber}</td>
                  <td data-label="Customer">{allocation.customerName}</td>
                  <td data-label="Tailor">{allocation.tailorName}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <div className="invoice-preview-empty">No production allocations have been recorded yet.</div>}
      </section>

      <section className="panel">
        <SectionHeader eyebrow="Latest records" title="Recently Added Inventory" />
        <div className="inventory-recent-list">
          {[...inventory].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 6).map((item) => (
            <article key={item.id}>
              <div><strong>{item.name}</strong><Status>{toNumber(item.quantity) <= toNumber(item.lowStockThreshold) ? 'Low' : 'Healthy'}</Status></div>
              <span>{item.type} · {toNumber(item.quantity)} {item.unit}{item.supplier ? ` · ${item.supplier}` : ''}</span>
              <small>Added {new Date(item.createdAt).toLocaleDateString('en-GB')}</small>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

function OrdersView({ sentInvoices }) {
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [invoicePage, setInvoicePage] = useState(1);
  const invoicePageSize = 8;

  const filteredInvoices = useMemo(() => {
    const query = invoiceSearch.trim().toLowerCase();
    if (!query) return sentInvoices;

    return sentInvoices.filter((invoice) => [
      invoice.invoiceNumber,
      invoice.customer,
      invoice.store,
      invoice.createdBy,
      invoice.paymentStatus,
      invoice.paymentMethod,
      invoice.accountApprovalStatus,
      invoice.emailStatus,
      invoice.orderStatus,
    ].some((value) => String(value || '').toLowerCase().includes(query)));
  }, [invoiceSearch, sentInvoices]);

  const invoicePageCount = Math.max(1, Math.ceil(filteredInvoices.length / invoicePageSize));
  const currentInvoicePage = Math.min(invoicePage, invoicePageCount);
  const visibleInvoices = filteredInvoices.slice(
    (currentInvoicePage - 1) * invoicePageSize,
    currentInvoicePage * invoicePageSize,
  );
  const invoiceStart = filteredInvoices.length ? ((currentInvoicePage - 1) * invoicePageSize) + 1 : 0;
  const invoiceEnd = Math.min(currentInvoicePage * invoicePageSize, filteredInvoices.length);
  const liveOrders = sentInvoices
    .filter((invoice) => invoice.orderSheet)
    .map((invoice) => ({
      ...productionJobFromInvoice(invoice),
      total: toNumber(invoice.total),
      paymentStatus: invoice.paymentStatus,
      accountApprovalStatus: invoiceApprovalStatus(invoice),
    }))
    .filter(Boolean);

  const updateInvoiceSearch = (value) => {
    setInvoiceSearch(value);
    setInvoicePage(1);
  };

  return (
    <div className="os-page">
      <div className="os-page-header">
        <div className="os-page-title">
          <Package size={22} strokeWidth={1.5} style={{ color: '#c97b08', flexShrink: 0 }} />
          <div>
            <h2>Orders</h2>
            <p>All orders across all stores</p>
          </div>
        </div>
        <span style={{ fontSize: 12, color: '#8a7a6a', background: '#faf7f3', border: '1px solid #eee5da', borderRadius: 20, padding: '4px 12px', fontWeight: 600 }}>
          {liveOrders.length} live order{liveOrders.length === 1 ? '' : 's'}
        </span>
      </div>

      {/* Live Orders Row */}
      {liveOrders.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 14 }}>
          {liveOrders.map((order) => (
            <div key={order.invoiceNumber} className="os-card" style={{ borderLeft: '3px solid #c97b08' }}>
              <div className="os-card-head" style={{ padding: '12px 16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1 }}>
                  <span style={{ fontFamily: 'monospace', fontSize: 11, color: '#8a7a6a' }}>{order.invoiceNumber}</span>
                  <Status>{order.status}</Status>
                </div>
              </div>
              <div className="os-card-body" style={{ gap: 10 }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 15, color: '#1a1611' }}>{order.customer}</div>
                  <div style={{ fontSize: 12, color: '#8a7a6a', marginTop: 2 }}>{order.item} · {order.pieces} {order.pieces === 1 ? 'piece' : 'pieces'} · {order.store}</div>
                </div>
                <dl style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 12px', margin: 0 }}>
                  {[
                    ['Total', money.format(order.total)],
                    ['Payment', <Status key="pay">{order.paymentStatus}</Status>],
                    ['Delivery', order.delivery || 'Not set'],
                    ['Tailor', order.tailor || 'Unassigned'],
                  ].map(([label, value]) => (
                    <div key={label} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <dt style={{ fontSize: 11, textTransform: 'uppercase', color: '#b0a090', letterSpacing: '0.06em' }}>{label}</dt>
                      <dd style={{ fontSize: 12, fontWeight: 600, color: '#1a1611', margin: 0 }}>{value}</dd>
                    </div>
                  ))}
                </dl>
                {order.note && <p style={{ fontSize: 12, color: '#8a7a6a', margin: 0, paddingTop: 8, borderTop: '1px solid #f3ede5' }}>{order.note}</p>}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Invoice Register Table */}
      <div className="os-card">
        <div className="os-card-head">
          <FileText size={16} strokeWidth={1.5} style={{ color: '#c0a87a' }} />
          <div><strong>Invoice Register</strong><p>Invoices created by store managers</p></div>
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search size={14} style={{ position: 'absolute', left: 10, color: '#b0a090', pointerEvents: 'none' }} />
              <input
                style={{ paddingLeft: 32, paddingRight: 12, paddingTop: 8, paddingBottom: 8, border: '1px solid #ddd5c8', borderRadius: 8, fontSize: 13, width: 220, outline: 'none' }}
                placeholder="Search invoice or customer"
                value={invoiceSearch}
                onChange={(event) => updateInvoiceSearch(event.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Stats row */}
        <div style={{ display: 'flex', gap: 0, borderBottom: '1px solid #eee5da' }}>
          {[
            { label: 'Total Invoices', value: sentInvoices.length },
            { label: 'Fully Paid', value: sentInvoices.filter(inv => inv.paymentStatus === 'Fully Paid').length },
            { label: 'Partial Paid', value: sentInvoices.filter(inv => inv.paymentStatus === 'Partial Paid').length },
            { label: 'Not Paid', value: sentInvoices.filter(inv => !inv.paymentStatus || inv.paymentStatus === 'Not Paid' || inv.paymentStatus === 'Awaiting Payment').length },
          ].map(({ label, value }, i) => (
            <div key={label} style={{ flex: 1, padding: '12px 16px', borderRight: i < 3 ? '1px solid #eee5da' : 'none', background: '#faf7f3' }}>
              <div style={{ fontSize: 11, textTransform: 'uppercase', color: '#b0a090', letterSpacing: '0.06em', marginBottom: 4 }}>{label}</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: '#1a1611' }}>{value}</div>
            </div>
          ))}
        </div>

        {/* Desktop table */}
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                {['Invoice', 'Customer', 'Store', 'Item', 'Amount', 'Payment', 'Accounts', 'Date'].map((col) => (
                  <th key={col} style={{ textAlign: 'left', padding: '11px 14px', fontSize: 11, textTransform: 'uppercase', color: '#8a7a6a', letterSpacing: '0.08em', background: '#faf7f3', borderBottom: '1px solid #eee5da', whiteSpace: 'nowrap' }}>{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleInvoices.length > 0 ? visibleInvoices.map((invoice) => (
                <tr key={invoice.invoiceNumber} style={{ borderBottom: '1px solid #f3ede5' }}
                  onMouseEnter={e => e.currentTarget.style.background = '#faf7f3'}
                  onMouseLeave={e => e.currentTarget.style.background = ''}>
                  <td style={{ padding: '12px 14px', fontSize: 13 }}><strong style={{ fontFamily: 'monospace', fontSize: 11, color: '#c97b08' }}>{invoice.invoiceNumber}</strong></td>
                  <td style={{ padding: '12px 14px', fontSize: 13 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ width: 28, height: 28, borderRadius: '50%', background: '#f3ede5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700, color: '#5a4e42', flexShrink: 0 }}>
                        {(invoice.customer || '').split(' ').map(p => p[0]).join('').slice(0, 2)}
                      </span>
                      <span style={{ fontWeight: 600, color: '#1a1611' }}>{invoice.customer}</span>
                    </div>
                  </td>
                  <td style={{ padding: '12px 14px', fontSize: 13, color: '#5a4e42' }}>{invoice.store}</td>
                  <td style={{ padding: '12px 14px', fontSize: 13, color: '#5a4e42', maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{invoice.item || '—'}</td>
                  <td style={{ padding: '12px 14px', fontSize: 13 }}><strong style={{ color: '#1a1611' }}>{money.format(invoice.total)}</strong></td>
                  <td style={{ padding: '12px 14px', fontSize: 13 }}><Status>{invoice.paymentStatus}</Status></td>
                  <td style={{ padding: '12px 14px', fontSize: 13 }}><Status>{invoiceDisplayApproval(invoice)}</Status></td>
                  <td style={{ padding: '12px 14px', fontSize: 13, color: '#8a7a6a', whiteSpace: 'nowrap' }}>
                    {invoice.createdAt ? new Date(invoice.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '40px 20px', color: '#8a7a6a', fontSize: 13 }}>
                    {sentInvoices.length ? 'No invoices match your search.' : 'Sent invoices will appear here after the Store Manager sends an invoice email.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile cards */}
        <div style={{ display: 'none' }} className="orders-mobile-list">
          {visibleInvoices.map((invoice) => (
            <div key={invoice.invoiceNumber} style={{ padding: '14px 16px', borderBottom: '1px solid #f3ede5' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                <div>
                  <div style={{ fontSize: 10, fontFamily: 'monospace', color: '#c97b08', marginBottom: 2 }}>{invoice.invoiceNumber}</div>
                  <div style={{ fontWeight: 700, fontSize: 14, color: '#1a1611' }}>{invoice.customer}</div>
                  <div style={{ fontSize: 12, color: '#8a7a6a' }}>{invoice.store}</div>
                </div>
                <Status>{invoice.paymentStatus}</Status>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, paddingTop: 8, borderTop: '1px solid #f3ede5' }}>
                <div><div style={{ fontSize: 11, textTransform: 'uppercase', color: '#b0a090', letterSpacing: '0.06em' }}>Amount</div><div style={{ fontWeight: 700, fontSize: 13 }}>{money.format(invoice.total)}</div></div>
                <div><div style={{ fontSize: 11, textTransform: 'uppercase', color: '#b0a090', letterSpacing: '0.06em' }}>Approval</div><Status>{invoiceDisplayApproval(invoice)}</Status></div>
              </div>
            </div>
          ))}
        </div>

        {/* Pagination */}
        {filteredInvoices.length > invoicePageSize && (
          <div style={{ padding: '12px 18px', borderTop: '1px solid #eee5da', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#faf7f3' }}>
            <span style={{ fontSize: 12, color: '#8a7a6a' }}>Showing {invoiceStart}–{invoiceEnd} of {filteredInvoices.length}</span>
            <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
              <button type="button" onClick={() => setInvoicePage(Math.max(1, currentInvoicePage - 1))} disabled={currentInvoicePage === 1}
                style={{ border: '1px solid #ddd5c8', borderRadius: 6, padding: '5px 12px', fontSize: 12, cursor: 'pointer', background: '#fff', color: '#5a4e42', opacity: currentInvoicePage === 1 ? 0.4 : 1 }}>
                Previous
              </button>
              <span style={{ fontSize: 12, color: '#5a4e42', padding: '0 8px', fontWeight: 600 }}>{currentInvoicePage} / {invoicePageCount}</span>
              <button type="button" onClick={() => setInvoicePage(Math.min(invoicePageCount, currentInvoicePage + 1))} disabled={currentInvoicePage === invoicePageCount}
                style={{ border: '1px solid #ddd5c8', borderRadius: 6, padding: '5px 12px', fontSize: 12, cursor: 'pointer', background: '#fff', color: '#5a4e42', opacity: currentInvoicePage === invoicePageCount ? 0.4 : 1 }}>
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Correcting an invoice after it has gone out: who it is for, when it is due,
// and the lines themselves — description, rate, quantity, discount, and the
// lines a customer was billed at all. The server recomputes the total from
// what is submitted here, so an edited invoice cannot disagree with the sum
// of its own items, and refuses to be cut below what has already been paid.
function EditInvoicePage({ invoice, onClose, onSaved, canCorrectPayment = false }) {
  const flaggedForClarification = invoiceApprovalStatus(invoice) === 'Flagged';
  const [items, setItems] = useState(() => (invoice.items?.length ? invoice.items : [{}]).map((item, index) => {
    const quantity = toNumber(item.quantity) || 1;
    const rate = toNumber(item.rate);
    const discountPercent = toNumber(item.discountPercent);
    // Reopens in the unit the line was first entered in, with the figure as it
    // was typed. Older invoices carry only a percentage.
    const inFigures = item.discountMode === 'amount';
    return {
      key: `line-${index}`,
      description: item.description || '',
      quantity,
      rate,
      discountMode: inFigures ? 'amount' : 'percent',
      discountPercent,
      discountAmount: inFigures ? toNumber(item.discountAmount) : (rate * quantity * discountPercent) / 100,
      note: item.note || '',
    };
  }));
  // The discount on the whole invoice, reopened in the unit it was entered in.
  const [invoiceDiscount, setInvoiceDiscount] = useState(() => ({
    discountMode: invoice.invoiceDiscountMode === 'amount' ? 'amount' : 'percent',
    discountPercent: toNumber(invoice.invoiceDiscountPercent),
    discountAmount: toNumber(invoice.invoiceDiscountAmount),
  }));
  const [customerName, setCustomerName] = useState(invoice.customer || '');
  const [customerPhone, setCustomerPhone] = useState(() => phoneDigits(invoice.customerPhone || invoice.phone || ''));
  const [customerEmail, setCustomerEmail] = useState(invoice.customerEmail || invoice.email || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [clarification, setClarification] = useState('');
  const [clarificationImages, setClarificationImages] = useState([]);
  const [paymentClarificationImages, setPaymentClarificationImages] = useState({});
  // Answers to payments Accounts flagged, one per payment, since each payment
  // is reviewed on its own and is answered on its own.
  const [paymentClarifications, setPaymentClarifications] = useState({});
  const [clarifyingPayment, setClarifyingPayment] = useState('');
  const [paymentClarifyError, setPaymentClarifyError] = useState('');
  // Which payment status the person editing wants this invoice to end up at.
  // It only steers the payment form below: the status itself still follows the
  // money recorded, so it cannot disagree with the books.
  // Correcting a payment recorded in error (Owner and Admin only).
  const [fixStatus, setFixStatus] = useState('unpaid');
  const [fixAmount, setFixAmount] = useState('');
  const [fixReason, setFixReason] = useState('');
  const [fixing, setFixing] = useState(false);
  const [fixMessage, setFixMessage] = useState({ text: '', error: false });
  const submitCorrection = async () => {
    setFixing(true);
    setFixMessage({ text: '', error: false });
    try {
      const response = await api.patch(`/oms/invoices/${encodeURIComponent(invoice.invoiceNumber)}/payment-correction`, {
        paymentStatus: fixStatus,
        ...(fixStatus === 'partial_paid' ? { amountPaid: Number(fixAmount) } : {}),
        reason: fixReason,
      });
      const updated = response.data?.data?.invoice;
      if (updated) { setInvoiceState(updated); onSaved?.(updated); }
      setFixReason('');
      setFixMessage({ text: 'Payment record corrected and logged.', error: false });
    } catch (caught) {
      setFixMessage({ text: caught?.response?.data?.message || 'The correction could not be saved.', error: true });
    } finally {
      setFixing(false);
    }
  };
  const [payChoice, setPayChoice] = useState(() => (isFullyPaid(invoice) ? 'fully_paid' : isAwaitingPayment(invoice) ? 'unpaid' : 'partial_paid'));
  // Recording a payment here updates this invoice's paid amount and evidence
  // immediately, without closing the modal — a store manager topping up a
  // partial payment may want to keep going, e.g. correcting a line item next.
  const [invoiceState, setInvoiceState] = useState(invoice);

  // Once Accounts have approved this invoice, the store it was raised for and
  // the evidence they approved against are part of the books — the same
  // reason an approved invoice can no longer be deleted.
  const isApproved = invoiceApprovalStatus(invoiceState) === 'Approved';

  // `invoice.store` only ever carries the short display name ("Lekki"), so
  // the select is seeded from the live store list and resolves that name
  // back to the key the server actually needs — sending the name itself
  // would silently fall back to the default store for anything not named
  // exactly "Lekki" or "Ikeja".
  const [storeOptions, setStoreOptions] = useState([]);
  const [storeKey, setStoreKey] = useState('');
  useEffect(() => {
    api.get('/oms/stores')
      .then((response) => {
        const list = response.data?.data?.stores;
        if (!Array.isArray(list)) return;
        const active = list.filter((store) => store.status === 'active')
          .map((store) => ({ key: store.key, label: store.name.replace(/\s+Store$/i, '').trim() || store.name }));
        setStoreOptions(active);
        const match = active.find((option) => option.label.toLowerCase() === String(invoice.store || '').toLowerCase());
        setStoreKey(match?.key || active[0]?.key || '');
      })
      .catch(() => {});
    // Only needs the invoice's store once, at open — not on every re-render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Existing evidence images, previewed the same way the read-only gallery
  // does, so a store manager can see what they're about to delete.
  const paymentEvidence = invoiceState.paymentEvidence || [];
  const { urls: existingEvidenceUrls } = usePaymentEvidence(invoice.invoiceNumber, paymentEvidence.length);
  const [removedEvidenceIndexes, setRemovedEvidenceIndexes] = useState([]);
  const [newEvidence, setNewEvidence] = useState([]);
  const toggleRemoveEvidence = (index) => setRemovedEvidenceIndexes((current) => (
    current.includes(index) ? current.filter((value) => value !== index) : [...current, index]
  ));
  const selectNewEvidence = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { setError('Payment evidence must be an image or screenshot.'); return; }
    if (file.size > 5 * 1024 * 1024) { setError('Payment evidence must be smaller than 5 MB.'); return; }
    setError('');
    compressedImageDataUrl(file, { maxEdge: 1800, quality: 0.85 })
      .then((dataUrl) => setNewEvidence((current) => [
        ...current, { name: file.name, type: file.type, size: file.size, dataUrl, uploadedAt: new Date().toISOString(), note: '' },
      ]))
      .catch(() => setError('That image could not be read. Try another one.'));
  };
  const removeNewEvidence = (index) => setNewEvidence((current) => current.filter((_, position) => position !== index));

  // The API stores discounts as percentages, but staff may know the agreed
  // naira figure instead. Keep both representations in sync so switching the
  // input never changes the discount and the saved payload remains compatible.
  const updateLine = (index, field, value) => setItems((current) => current.map((item, position) => {
    if (position !== index) return item;
    const next = { ...item, [field]: value };
    const gross = toNumber(next.rate) * toNumber(next.quantity);
    // Same rule as the new-invoice screen: the typed value stays as typed and
    // the other unit is derived from it for display.
    if (next.discountMode === 'amount') {
      next.discountPercent = gross > 0 ? Math.min((Math.max(toNumber(next.discountAmount), 0) / gross) * 100, 100) : 0;
    } else {
      next.discountAmount = (gross * Math.min(Math.max(toNumber(next.discountPercent), 0), 100)) / 100;
    }
    return next;
  }));
  const addLine = () => setItems((current) => [
    ...current, { key: `line-${current.length}-${Date.now()}`, description: '', quantity: 1, rate: 0, discountMode: 'percent', discountPercent: 0, discountAmount: 0, note: '' },
  ]);
  const removeLine = (index) => setItems((current) => current.filter((_, position) => position !== index));

  // Mirrors the server's recompute exactly, so the total shown here is the
  // total that will actually be saved rather than a promise about it.
  const subtotal = items.reduce((sum, item) => sum + (toNumber(item.rate) * toNumber(item.quantity)), 0);
  const itemDiscountTotal = items.reduce((sum, item) => sum + lineDiscountAmount(item), 0);
  const eliteDiscountAmount = toNumber(invoiceState.eliteDiscountAmount);
  const storeCreditApplied = toNumber(invoiceState.storeCreditApplied);
  // After the item discounts, and never more than what is left of them.
  const afterItemDiscounts = Math.max(0, subtotal - itemDiscountTotal);
  const invoiceDiscountValue = Math.round(lineDiscountAmount({ rate: afterItemDiscounts, quantity: 1, ...invoiceDiscount }) * 100) / 100;
  const updateInvoiceDiscount = (field, value) => setInvoiceDiscount((current) => {
    const next = { ...current, [field]: value };
    if (next.discountMode === 'amount') {
      next.discountPercent = afterItemDiscounts > 0 ? Math.min((Math.max(toNumber(next.discountAmount), 0) / afterItemDiscounts) * 100, 100) : 0;
    } else {
      next.discountAmount = (afterItemDiscounts * Math.min(Math.max(toNumber(next.discountPercent), 0), 100)) / 100;
    }
    return next;
  });
  const newTotal = Math.max(0, afterItemDiscounts - invoiceDiscountValue - eliteDiscountAmount - storeCreditApplied);
  const alreadyPaid = toNumber(invoiceState.paid);
  const balanceDue = Math.max(0, newTotal - alreadyPaid);
  const belowPaid = newTotal < alreadyPaid;

  const handlePaymentRecorded = (updated) => {
    if (!updated) return;
    setInvoiceState(updated);
    onSaved?.(updated);
  };

  // Previews the pending edits exactly as the customer would see them —
  // without saving — reusing the same html-preview endpoint and document
  // view the invoice-creation screen already previews with.
  const [previewHtml, setPreviewHtml] = useState('');
  const [previewing, setPreviewing] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const openPreview = async () => {
    setPreviewError('');
    try {
      const response = await api.post('/oms/invoices/html-preview', invoiceDocumentPayload({
        ...invoiceState,
        customer: customerName,
        phone: customerPhone,
        email: customerEmail,
        storeKey: storeKey || invoiceState.storeKey,
        items: items.map((item) => ({
          description: item.description,
          note: item.note,
          quantity: toNumber(item.quantity),
          rate: toNumber(item.rate),
          discountMode: item.discountMode === 'amount' ? 'amount' : 'percent',
          discountPercent: Math.min(Math.max(toNumber(item.discountPercent), 0), 100),
          discountAmount: Math.round(lineDiscountAmount(item) * 100) / 100,
          amount: Math.max((toNumber(item.rate) * toNumber(item.quantity)) - lineDiscountAmount(item), 0),
        })),
        subtotal,
        invoiceDiscountMode: invoiceDiscount.discountMode,
        invoiceDiscountPercent: invoiceDiscount.discountPercent,
        invoiceDiscountAmount: invoiceDiscountValue,
        total: newTotal,
        balanceDue,
      }), { responseType: 'text' });
      setPreviewHtml(response.data);
      setPreviewing(true);
    } catch (requestError) {
      setPreviewError(requestError.response?.data?.message || requestError.message || 'Unable to preview invoice');
    }
  };

  if (previewing) {
    return (
      <div className="store-invoice-edit">
        <div className="store-detail-toolbar">
          <button type="button" onClick={() => setPreviewing(false)}>← &nbsp; Back to editing</button>
        </div>
        <InvoiceDocumentPreview html={previewHtml} invoiceNumber={invoice.invoiceNumber} />
      </div>
    );
  }

  const save = async () => {
    setError('');
    if (flaggedForClarification && !clarification.trim()) { setError('Explain the clarification before returning this invoice to Accounts.'); return; }
    if (!isValidPhone(customerPhone)) { setError(PHONE_ERROR); return; }
    if (items.some((item) => !item.description.trim())) { setError('Every line needs a description.'); return; }
    if (belowPaid) { setError(`This invoice cannot be reduced below the ${money.format(alreadyPaid)} already recorded as paid against it.`); return; }
    setSaving(true);
    try {
      const response = await api.patch(`/oms/invoices/${invoice.invoiceNumber}`, {
        items: items.map((item) => ({
          description: item.description,
          note: item.note,
          quantity: toNumber(item.quantity),
          rate: toNumber(item.rate),
          discountMode: item.discountMode === 'amount' ? 'amount' : 'percent',
          discountPercent: Math.min(Math.max(toNumber(item.discountPercent), 0), 100),
          discountAmount: Math.round(lineDiscountAmount(item) * 100) / 100,
        })),
        invoiceDiscountMode: invoiceDiscount.discountMode,
        invoiceDiscountPercent: Math.min(Math.max(toNumber(invoiceDiscount.discountPercent), 0), 100),
        invoiceDiscountAmount: invoiceDiscount.discountMode === 'amount' ? Math.max(toNumber(invoiceDiscount.discountAmount), 0) : invoiceDiscountValue,
        customerName,
        customerPhone,
        customerEmail,
        ...(flaggedForClarification ? { clarification: clarification.trim(), ...(clarificationImages.length ? { clarificationImages } : {}) } : {}),
        ...(!isApproved && storeKey ? { store: storeKey } : {}),
        ...(!isApproved && removedEvidenceIndexes.length ? { removePaymentEvidenceAt: removedEvidenceIndexes } : {}),
        ...(!isApproved && newEvidence.length ? { addPaymentEvidence: newEvidence } : {}),
      });
      onSaved?.(response.data?.data?.invoice);
      onClose();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'That invoice could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="store-invoice-edit">
      <div className="store-detail-toolbar">
        <button type="button" onClick={onClose}>← &nbsp; Back to Invoices</button>
      </div>
      <div className="edit-invoice">
        <h3>Edit {invoice.invoiceNumber}</h3>
        <p className="edit-invoice-note">
          Correct the customer's details and the items on this invoice.
        </p>

        {flaggedForClarification ? (
          <div style={{ padding: '14px 16px', marginBottom: 16, border: '1px solid #f0ddb0', borderRadius: 10, background: '#fffbf0' }}>
            <strong style={{ display: 'block', color: '#7a6030', marginBottom: 5 }}>Accounts requested clarification</strong>
            <p style={{ margin: '0 0 12px', color: '#5a4e42', fontSize: 13 }}>{invoice.accountApprovalNote || 'Review the invoice and payment details, then explain the correction below.'}</p>
            <label className="os-field">
              <span>Your clarification *</span>
              <textarea rows={4} maxLength={2000} value={clarification} onChange={(event) => setClarification(event.target.value)} placeholder="Explain what was checked or corrected for Accounts…" />
            </label>
            <ClarificationImagePicker images={clarificationImages} onChange={setClarificationImages} label="Attach images (optional) — for example the correct payment photo" />
          </div>
        ) : null}

        {(Array.isArray(invoiceState.paymentHistory) ? invoiceState.paymentHistory : []).filter((entry) => entry?.id && entry.reviewStatus === 'Flagged').map((entry) => (
          <div key={entry.id} style={{ padding: '14px 16px', marginBottom: 16, border: '1px solid #f0ddb0', borderRadius: 10, background: '#fffbf0' }}>
            <strong style={{ display: 'block', color: '#7a6030', marginBottom: 5 }}>Accounts requested clarification on the {money.format(toNumber(entry.amount))} payment</strong>
            <p style={{ margin: '0 0 12px', color: '#5a4e42', fontSize: 13 }}>{entry.reviewNote || 'Check this payment and its receipt, then explain below.'}</p>
            <label className="os-field">
              <span>Your clarification *</span>
              <textarea rows={3} maxLength={2000} value={paymentClarifications[entry.id] || ''} onChange={(event) => setPaymentClarifications((current) => ({ ...current, [entry.id]: event.target.value }))} placeholder="Explain what was checked or corrected for Accounts…" />
            </label>
            <ClarificationImagePicker
              images={paymentClarificationImages[entry.id] || []}
              onChange={(next) => setPaymentClarificationImages((current) => ({ ...current, [entry.id]: next }))}
            />
            {paymentClarifyError && clarifyingPayment === entry.id ? <p style={{ color: '#8a3520', fontSize: 12 }}>{paymentClarifyError}</p> : null}
            <button
              type="button"
              disabled={clarifyingPayment === `sending:${entry.id}`}
              onClick={async () => {
                const text = String(paymentClarifications[entry.id] || '').trim();
                setPaymentClarifyError('');
                setClarifyingPayment(entry.id);
                if (!text) { setPaymentClarifyError('Explain the clarification before returning this payment to Accounts.'); return; }
                setClarifyingPayment(`sending:${entry.id}`);
                try {
                  const updated = await clarifyPayment(invoice.invoiceNumber, entry.id, text, paymentClarificationImages[entry.id] || []);
                  if (updated) { setInvoiceState(updated); onSaved?.(updated); }
                  setClarifyingPayment('');
                } catch (requestError) {
                  setPaymentClarifyError(requestError.response?.data?.message || 'The clarification could not be sent.');
                  setClarifyingPayment(entry.id);
                }
              }}
              style={{ padding: '8px 14px', border: 'none', borderRadius: 8, background: '#1a1611', color: '#fff', fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
            >
              {clarifyingPayment === `sending:${entry.id}` ? 'Sending…' : 'Send clarification to Accounts'}
            </button>
          </div>
        ))}

        <div className="edit-invoice-grid">
          <label className="os-field">
            <span>Customer</span>
            <input value={customerName} onChange={(event) => setCustomerName(event.target.value)} />
          </label>
          <label className="os-field">
            <span>Phone</span>
            <input type="tel" inputMode="tel" pattern={PHONE_PATTERN} maxLength={PHONE_MAX_LENGTH} value={customerPhone} onChange={(event) => setCustomerPhone(phoneDigits(event.target.value))} title={PHONE_ERROR} />
          </label>
          <label className="os-field">
            <span>Email</span>
            <input type="email" value={customerEmail} onChange={(event) => setCustomerEmail(event.target.value)} />
          </label>
          <label className="os-field">
            <span>Store</span>
            <select
              value={storeKey}
              onChange={(event) => setStoreKey(event.target.value)}
              disabled={isApproved}
              title={isApproved ? 'Accounts have approved this invoice, so its store can no longer be changed' : undefined}
            >
              {storeOptions.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}
            </select>
          </label>
        </div>

        <div className="edit-invoice-lines" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {items.map((item, index) => (
            <div key={item.key} className="invoice-item-row" style={{ border: '1px solid #eee5da', borderRadius: 10, padding: '14px 16px', background: '#faf7f3', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="invoice-item-fields">
                <label className="os-field">
                  <span>Description</span>
                  <input
                    value={item.description}
                    onChange={(event) => updateLine(index, 'description', event.target.value)}
                    placeholder="e.g. Three-piece suit"
                    aria-label={`Line ${index + 1} description`}
                  />
                </label>
                <label className="os-field">
                  <span>Rate (₦)</span>
                  <input type="number" min="0" value={item.rate} onChange={(event) => updateLine(index, 'rate', event.target.value)} />
                </label>
                <label className="os-field">
                  <span>Qty</span>
                  <input type="number" min="1" value={item.quantity} onChange={(event) => updateLine(index, 'quantity', event.target.value)} />
                </label>
                <DiscountField item={item} onChange={(field, value) => updateLine(index, field, value)} />
              </div>
              <div className="invoice-item-note-row">
                <label className="os-field">
                  <span>Item Note <em style={{ fontWeight: 400, fontSize: 10, textTransform: 'none' }}>(optional)</em></span>
                  <input value={item.note} onChange={(event) => updateLine(index, 'note', event.target.value)} placeholder="Delivery date, style details…" />
                </label>
                <button type="button" onClick={() => removeLine(index)} disabled={items.length === 1}
                  style={{ padding: '10px 14px', background: items.length === 1 ? '#faf7f3' : '#fff5f0', border: '1px solid', borderColor: items.length === 1 ? '#eee5da' : '#f3d5cc', borderRadius: 8, color: items.length === 1 ? '#b0a090' : '#8a3520', cursor: items.length === 1 ? 'default' : 'pointer', fontSize: 12, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                  <Trash2 size={13} /> Remove
                </button>
              </div>
            </div>
          ))}
          <button type="button" onClick={addLine}
            style={{ padding: '10px 16px', border: '1px dashed #ddd5c8', borderRadius: 8, background: '#fff', color: '#c97b08', cursor: 'pointer', fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6, width: '100%', justifyContent: 'center' }}>
            <Plus size={14} /> Add Item
          </button>
        </div>

        {/* A discount on the whole invoice, taken after the item discounts. */}
        <div className="os-card" style={{ marginTop: 4 }}>
          <div className="os-card-body">
            <DiscountField
              label="Invoice discount"
              item={{ rate: afterItemDiscounts, quantity: 1, ...invoiceDiscount }}
              onChange={updateInvoiceDiscount}
            />
          </div>
        </div>

        <dl className="edit-invoice-total">
          {invoiceDiscountValue > 0 && <><dt>Invoice discount</dt><dd style={{ color: '#2a7d4f' }}>-{money.format(invoiceDiscountValue)}</dd></>}
          <dt>New invoice total</dt><dd><strong style={{ color: belowPaid ? '#8a3520' : undefined }}>{money.format(newTotal)}</strong></dd>
          <dt>Recorded as paid</dt><dd>{money.format(alreadyPaid)}</dd>
          <dt>Balance due</dt><dd><strong>{money.format(balanceDue)}</strong></dd>
        </dl>

        {/* Recording what's come in since this invoice was raised, instead of
            raising a whole new invoice to reflect a top-up payment. Status
            (unpaid / partial / fully paid) follows the amount automatically,
            the same way it does everywhere else in the app. */}
        <div className="os-card" style={{ marginTop: 4 }}>
          <div className="os-card-head">
            <CreditCard size={16} style={{ color: '#c0a87a' }} />
            <div>
              <strong>Record a payment</strong>
              <p>Balance due {money.format(balanceDue)} · <Status>{invoiceState.paymentStatus}</Status></p>
            </div>
          </div>
          <div className="os-card-body">
            <label className="os-field" style={{ marginBottom: 12 }}>
              <span>Payment status</span>
              <select value={payChoice} onChange={(event) => setPayChoice(event.target.value)} aria-label="Payment status">
                <option value="unpaid">Unpaid</option>
                <option value="partial_paid">Partial Paid</option>
                <option value="fully_paid">Fully Paid</option>
              </select>
              <small style={{ fontSize: 11, fontWeight: 400, textTransform: 'none', letterSpacing: 0, color: '#9a8a7a' }}>
                Now: {invoiceState.paymentStatus}. {newTotal <= 0
                  ? 'This invoice comes to nothing, so there is nothing to pay.'
                  : alreadyPaid > 0 ? `${money.format(alreadyPaid)} has been recorded so far.` : 'No payment has been recorded yet.'}
              </small>
            </label>
            {newTotal <= 0 || balanceDue <= 0 ? (
              <p style={{ margin: '0 0 6px', fontSize: 13, color: '#2a7d4f', fontWeight: 600 }}>
                {newTotal <= 0 ? 'Fully paid — this invoice comes to nothing.' : 'Fully paid — there is no balance left to record.'}
              </p>
            ) : payChoice === 'unpaid' ? (
              <p style={{ margin: '0 0 6px', fontSize: 13, color: '#5a4e42' }}>
                {alreadyPaid > 0
                  ? `A payment of ${money.format(alreadyPaid)} is already on record, so this invoice cannot go back to Unpaid. Choose Partial Paid or Fully Paid to record more, or ask Accounts to review the payment.`
                  : 'The invoice stays unpaid. Nothing is recorded until a payment is made.'}
              </p>
            ) : (
              <>
                <p style={{ margin: '0 0 8px', fontSize: 13, color: '#5a4e42' }}>
                  {payChoice === 'fully_paid'
                    ? `Fully Paid records the whole balance of ${money.format(balanceDue)}. Attach the receipt for it.`
                    : 'Partial Paid records the amount received so far. Enter it and attach the receipt.'}
                </p>
                <RecordPaymentForm
                  key={payChoice}
                  invoiceNumber={invoice.invoiceNumber}
                  balance={balanceDue}
                  fixedAmount={payChoice === 'fully_paid' ? balanceDue : undefined}
                  defaultMethod={invoiceState.paymentMethodKey || 'transfer'}
                  onRecorded={handlePaymentRecorded}
                />
              </>
            )}
            <div style={{ marginTop: 14 }}>
              {isApproved ? (
                <PaymentEvidenceGallery
                  invoiceNumber={invoice.invoiceNumber}
                  evidence={paymentEvidence}
                  emptyMessage="No payment proof attached yet."
                />
              ) : (
                // Accounts hasn't signed off yet, so evidence attached at
                // creation can still be corrected — an outdated screenshot
                // removed, a better one added — right up until they do.
                <div>
                  {paymentEvidence.length ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
                      {paymentEvidence.map((item, index) => {
                        const pendingRemoval = removedEvidenceIndexes.includes(index);
                        return (
                          <div key={`${item.name}-${index}`} style={{ display: 'flex', alignItems: 'center', gap: 10, opacity: pendingRemoval ? 0.5 : 1 }}>
                            {existingEvidenceUrls[index] ? (
                              <img src={existingEvidenceUrls[index]} alt="Payment evidence preview" style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 6, border: '1px solid #eee5da' }} />
                            ) : (
                              <div style={{ width: 48, height: 48, borderRadius: 6, background: '#faf7f3', border: '1px solid #eee5da' }} />
                            )}
                            <span style={{ fontSize: 12, color: '#5a4e42', flex: 1, textDecoration: pendingRemoval ? 'line-through' : 'none' }}>
                              {item.name}{item.note ? ` — ${item.note}` : ''}
                            </span>
                            <button
                              type="button"
                              onClick={() => toggleRemoveEvidence(index)}
                              style={{ padding: '4px 10px', border: '1px solid', borderColor: pendingRemoval ? '#ddd5c8' : '#f3d5cc', borderRadius: 6, background: pendingRemoval ? '#fff' : '#fff5f0', color: pendingRemoval ? '#5a4e42' : '#8a3520', fontSize: 11, cursor: 'pointer' }}
                            >
                              {pendingRemoval ? 'Undo' : 'Delete'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p style={{ fontSize: 12, color: '#8a7a6a', marginTop: 0, marginBottom: 12 }}>No payment proof attached yet.</p>
                  )}

                  <div style={{ border: '1px dashed #ddd5c8', borderRadius: 8, padding: 14, background: '#faf7f3' }}>
                    <div className="evidence-picker">
                      <label>
                        <Camera size={14} strokeWidth={1.8} />
                        Take a photo
                        <input type="file" accept="image/*" capture="environment" onChange={selectNewEvidence} />
                      </label>
                      <label>
                        <Image size={14} strokeWidth={1.8} />
                        Choose a file
                        <input type="file" accept="image/*" onChange={selectNewEvidence} />
                      </label>
                    </div>
                    {newEvidence.length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
                        {newEvidence.map((item, index) => (
                          <div key={`${item.name}-${index}`} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <img src={item.dataUrl} alt="New payment evidence preview" style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 6, border: '1px solid #eee5da' }} />
                            <span style={{ fontSize: 12, color: '#5a4e42', flex: 1 }}>{item.name}</span>
                            <button type="button" onClick={() => removeNewEvidence(index)} style={{ padding: '4px 10px', border: '1px solid #f3d5cc', borderRadius: 6, background: '#fff5f0', color: '#8a3520', fontSize: 11, cursor: 'pointer' }}>Remove</button>
                          </div>
                        ))}
                      </div>
                    )}
                    <p style={{ fontSize: 12, color: '#8a7a6a', marginTop: newEvidence.length ? 8 : 6, marginBottom: 0 }}>
                      New evidence is added when you save this invoice.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {canCorrectPayment ? (
          <div className="os-card" style={{ marginTop: 4 }} data-testid="payment-correction">
            <div className="os-card-head">
              <CreditCard size={16} style={{ color: '#8a3520' }} />
              <div>
                <strong>Correct the payment record</strong>
                <p>Use this when a payment was recorded wrongly. Currently <Status>{invoiceState.paymentStatus}</Status> · {money.format(alreadyPaid)} recorded. Earlier payments stay in the history.</p>
              </div>
            </div>
            <div className="os-card-body">
              <label className="os-field" style={{ marginBottom: 12 }}>
                <span>It should read</span>
                <select value={fixStatus} onChange={(event) => setFixStatus(event.target.value)} aria-label="Corrected payment status">
                  <option value="unpaid">Unpaid</option>
                  <option value="partial_paid">Partially Paid</option>
                  <option value="fully_paid">Fully Paid</option>
                </select>
              </label>
              {fixStatus === 'partial_paid' ? (
                <label className="os-field" style={{ marginBottom: 12 }}>
                  <span>Amount actually received (₦)</span>
                  <input type="number" min="0" step="0.01" value={fixAmount} onChange={(event) => setFixAmount(event.target.value)} aria-label="Amount actually received" />
                </label>
              ) : null}
              <label className="os-field" style={{ marginBottom: 12 }}>
                <span>Reason (kept in the audit trail)</span>
                <textarea rows={2} value={fixReason} onChange={(event) => setFixReason(event.target.value)} aria-label="Reason for the correction" />
              </label>
              {fixMessage.text ? <p role="status" style={{ margin: '0 0 8px', fontSize: 13, color: fixMessage.error ? '#8a3520' : '#2a7d4f', fontWeight: 600 }}>{fixMessage.text}</p> : null}
              <button type="button" disabled={fixing || fixReason.trim().length < 5} onClick={submitCorrection} style={{ padding: '9px 16px', border: 'none', borderRadius: 8, background: fixing || fixReason.trim().length < 5 ? '#b9aea0' : '#1a1611', color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>{fixing ? 'Saving…' : 'Correct payment status'}</button>
              {(invoiceState.paymentCorrections || []).length ? (
                <ul style={{ margin: '12px 0 0', paddingLeft: 18, fontSize: 12, color: '#5a4e42' }} data-testid="payment-corrections-log">
                  {invoiceState.paymentCorrections.map((entry) => (
                    <li key={entry.id}>{new Date(entry.at).toLocaleString('en-GB')} · {entry.by} · {entry.previousStatus} → {entry.newStatus} ({money.format(entry.previousPaid)} → {money.format(entry.newPaid)}) · {entry.reason}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>
        ) : null}

        {error ? <p className="edit-invoice-error">{error}</p> : null}
        {previewError ? <p className="edit-invoice-error">{previewError}</p> : null}

        <div className="edit-invoice-actions">
          <button type="button" onClick={onClose}>Cancel</button>
          <button type="button" onClick={openPreview}>Preview</button>
          <button type="button" className="primary" onClick={save} disabled={saving || belowPaid}>
            {saving ? 'Saving…' : flaggedForClarification ? 'Submit clarification' : 'Save invoice'}
          </button>
        </div>
      </div>
    </div>
  );
}

function StoreInvoicesView({ sentInvoices: allInvoices = [], currentRole, onInvoiceSent, onApproveInvoice, onInvoiceChanged, onInvoiceDeleted, onOrderSheetArchived, releasePercent, onNavigate, onOverrideHold }) {
  const [editingInvoice, setEditingInvoice] = useState(null);
  // Owner and Admin can narrow the register to one store; everyone can narrow
  // it to a day or a stretch of days. Every figure on the page — the tiles and
  // the tab counts as well as the rows — reads over what is left. Lookups of a
  // single invoice (a notification link, a job's invoice) use `allInvoices`.
  const seesEveryStore = ['owner', 'admin'].includes(currentRole?.id);
  const knownStores = useStores();
  const [storeFilter, setStoreFilter] = useState('All');
  // A banner on an Overview opens this page on the period it was counted over.
  const carriedPeriod = periodFromParams(window.location.search, ['all', 'lastMonth', 'lastWeek', 'yesterday', 'today', 'week', 'month', 'year', 'custom'], 'today');
  const [invoicePeriod, setInvoicePeriod] = useState(carriedPeriod.period);
  const [invoiceSort, setInvoiceSort] = useState('Newest first');
  const [invoiceRange, setInvoiceRange] = useState(carriedPeriod.range);
  const sentInvoices = useMemo(() => {
    const inStore = seesEveryStore && storeFilter !== 'All'
      ? allInvoices.filter((invoice) => String(invoice.store || '').trim().toLowerCase() === storeFilter.toLowerCase())
      : allInvoices;
    return filterByPeriod(inStore, (invoice) => invoice.createdAt || invoice.invoiceDate, invoicePeriod, invoiceRange.from, invoiceRange.to);
  }, [allInvoices, seesEveryStore, storeFilter, invoicePeriod, invoiceRange]);
  const storeOptions = useMemo(() => {
    const names = new Map();
    (knownStores || []).filter((store) => store.status === 'active').forEach((store) => {
      const name = String(store.name || store.key || '').replace(/\s+Store$/i, '').trim();
      if (name) names.set(name.toLowerCase(), name);
    });
    allInvoices.forEach((invoice) => {
      const name = String(invoice.store || '').trim();
      if (name && !names.has(name.toLowerCase())) names.set(name.toLowerCase(), name);
    });
    return [...names.values()].sort((a, b) => a.localeCompare(b));
  }, [knownStores, allInvoices]);
  // An invoice belongs to whoever raised it and to the people who run the shop.
  // Removing one is the Owner's and Admin's alone — a store manager cannot
  // delete an invoice even if they raised it.
  const mayEdit = (invoice) => ['owner', 'admin'].includes(currentRole?.id)
    // Matched on the creator's id, as the server does — a display name is not
    // unique, so it is not proof that this is your invoice.
    || (Boolean(invoice.createdByStaffId) && invoice.createdByStaffId === currentRole?.staffId);
  // Once Accounts have approved an invoice it is part of the books, so it can
  // no longer be deleted by anyone — the server refuses it either way.
  const mayDelete = (invoice) => ['owner', 'admin'].includes(currentRole?.id)
    && invoiceApprovalStatus(invoice) !== 'Approved';
  // Archiving removes nothing, so unlike deleting it is still allowed once
  // Accounts have approved the invoice.
  const mayArchive = ['owner', 'admin'].includes(currentRole?.id);
  // Approving is Accounts', Owner's and Admin's decision — a store manager can
  // raise and edit their own invoices, but not sign off on their own payment.
  // The server already refuses this for anyone else; the button shouldn't
  // offer it in the first place.
  const mayApprove = ['owner', 'admin'].includes(currentRole?.id);

  // Held in one place so the phone offers exactly what the desktop does. The
  // three-dot menu existed only in the table, so on a phone there was no way to
  // download an invoice, resend it, edit it or delete it.
  const invoiceActions = (invoice) => [
    ['View Invoice', <Eye size={12} strokeWidth={2} />, () => { window.scrollTo(0, 0); setSelectedInvoice(invoice); }],
    [downloadingInvoiceNumber === invoice.invoiceNumber ? 'Preparing PDF…' : 'Download PDF', downloadingInvoiceNumber === invoice.invoiceNumber ? <LoaderCircle className="invoice-download-spinner" size={12} strokeWidth={2} /> : <Download size={12} strokeWidth={2} />, () => downloadInvoicePdf(invoice)],
    ['Resend Email', <RefreshCw size={12} strokeWidth={2} />, () => resendInvoiceEmail(invoice)],
    ...(currentRole?.id === 'store_manager' && (invoiceApprovalStatus(invoice) === 'Flagged' || hasFlaggedPayment(invoice))
      ? [['Review Flag', <AlertCircle size={12} strokeWidth={2} />, () => setEditingInvoice(invoice)]]
      : mayEdit(invoice) ? [['Edit Invoice', <Edit2 size={12} strokeWidth={2} />, () => setEditingInvoice(invoice)]] : []),
    // Approving normally needs the same payment threshold Production checks —
    // but an Owner or Admin may override that threshold (the server already
    // allows it, see the account-approval route, and ReviewInvoicePage grants
    // the same override to Accounts' queue), so a rejected or under-threshold
    // invoice can still be re-approved by them rather than being stuck.
    ...(mayApprove && onApproveInvoice && invoiceApprovalStatus(invoice) !== 'Approved'
      ? [['Approve', <CheckCircle size={12} strokeWidth={2} />, () => approveInvoice(invoice)]]
      : []),
    // Approving is a decision Accounts, Owner or Admin can make, but taking
    // it back is heavier — the same reason only an Owner or Admin can
    // approve a partial payment under the release threshold in the first
    // place. The server refuses this for anyone else regardless.
    ...(mayApprove && onApproveInvoice && invoiceApprovalStatus(invoice) === 'Approved'
      ? [['Undo Approval', <RefreshCw size={12} strokeWidth={2} />, () => undoApproval(invoice)]]
      : []),
    // Mirrors the Production board's own "Send to production anyway" button
    // (same guard: hidden when the hold is about missing measurements, since
    // overriding the payment threshold doesn't fix that) so an Owner or Admin
    // doesn't have to leave the invoice to release a held order.
    ...(() => {
      if (!mayApprove || !onOverrideHold) return [];
      const job = productionJobFromInvoice(invoice);
      if (!job) return [];
      const reason = productionBlockReason(job, allInvoices, releasePercent);
      if (!reason || /measurements/i.test(reason)) return [];
      return [['Send to Production Anyway', <ArrowRight size={12} strokeWidth={2} />, () => onOverrideHold(job, reason)]];
    })(),
    ...(mayArchive && invoice.orderSheet ? [['Archive Order Sheet', <ClipboardList size={12} strokeWidth={2} />, () => archiveOrderSheet(invoice)]] : []),
    ...(currentRole?.id === 'owner' && invoice.orderSheet?.status ? [['Delete Order Sheet', <Trash2 size={12} strokeWidth={2} />, () => deleteOrderSheet(invoice)]] : []),
    ...(mayArchive ? [['Archive Invoice', <Package size={12} strokeWidth={2} />, () => archiveInvoice(invoice)]] : []),
    ...(mayDelete(invoice) ? [['Delete Invoice', <Trash2 size={12} strokeWidth={2} />, () => removeInvoice(invoice)]] : []),
  ];

  const archiveInvoice = async (invoice) => {
    if (!window.confirm(`Archive invoice ${invoice.invoiceNumber} for ${invoice.customer}? It, and its order sheet, will be hidden from every list. Nothing is deleted.`)) return;
    try {
      await api.patch(`/oms/invoices/${invoice.invoiceNumber}/archive`, { archived: true });
      onInvoiceDeleted?.(invoice.invoiceNumber);
      setSelectedInvoice(null);
      setShowOrderSheet(false);
      setRowNotice(`${invoice.invoiceNumber} was archived.`);
    } catch (error) {
      setRowNotice(error.response?.data?.message || 'That invoice could not be archived.');
    }
  };

  const archiveOrderSheet = async (invoice) => {
    if (!window.confirm(`Archive the order sheet for ${invoice.invoiceNumber}? It will be hidden from Production and every list. Nothing is deleted.`)) return;
    try {
      const response = await api.patch(`/oms/invoices/${invoice.invoiceNumber}/order-sheet/archive`, { archived: true });
      const updated = response.data?.data?.invoice;
      if (updated) onInvoiceChanged?.(updated);
      onOrderSheetArchived?.(invoice.invoiceNumber);
      setShowOrderSheet(false);
      if (updated) setSelectedInvoice(updated);
      setRowNotice(`The order sheet for ${invoice.invoiceNumber} was archived.`);
    } catch (error) {
      setRowNotice(error.response?.data?.message || 'That order sheet could not be archived.');
    }
  };

  const deleteOrderSheet = async (invoice) => {
    if (!window.confirm(`Delete the order sheet for ${invoice.invoiceNumber}? This cannot be undone. The invoice stays and a new sheet can be raised.`)) return;
    try {
      const response = await api.delete(`/oms/invoices/${invoice.invoiceNumber}/order-sheet`);
      const data = response.data?.data || {};
      if (data.removedInvoice) {
        onInvoiceDeleted?.(invoice.invoiceNumber);
        setSelectedInvoice(null);
      } else if (data.invoice) {
        onInvoiceChanged?.(data.invoice);
        onOrderSheetArchived?.(invoice.invoiceNumber);
        setSelectedInvoice(data.invoice);
      }
      setShowOrderSheet(false);
      setRowNotice(`The order sheet for ${invoice.invoiceNumber} was deleted.`);
    } catch (error) {
      setRowNotice(error.response?.data?.message || 'That order sheet could not be deleted.');
    }
  };

  const removeInvoice = async (invoice) => {
    if (!window.confirm(`Delete invoice ${invoice.invoiceNumber} for ${invoice.customer}? This cannot be undone.`)) return;
    try {
      await api.delete(`/oms/invoices/${invoice.invoiceNumber}`);
      onInvoiceDeleted?.(invoice.invoiceNumber);
      setRowNotice(`${invoice.invoiceNumber} was deleted.`);
    } catch (error) {
      setRowNotice(error.response?.data?.message || 'That invoice could not be deleted.');
    }
  };

  const approveInvoice = async (invoice) => {
    // Shown at once, so a slow connection does not look like a button that did nothing.
    setRowNotice(`Approving ${invoice.invoiceNumber}…`);
    try {
      await onApproveInvoice(invoice.invoiceNumber, 'Approved');
      setRowNotice(`${invoice.invoiceNumber} was approved.`);
    } catch (error) {
      setRowNotice(error.response?.data?.message || 'That invoice could not be approved.');
    }
  };

  const undoApproval = async (invoice) => {
    if (!window.confirm(`Withdraw the approval on ${invoice.invoiceNumber}? It goes back to Pending Accounts, and any order already in production is held again until it's approved a second time.`)) return;
    setRowNotice(`Withdrawing the approval on ${invoice.invoiceNumber}…`);
    try {
      await onApproveInvoice(invoice.invoiceNumber, 'Pending Accounts');
      setRowNotice(`${invoice.invoiceNumber}'s approval was withdrawn.`);
    } catch (error) {
      setRowNotice(error.response?.data?.message || 'That approval could not be withdrawn.');
    }
  };

  const [searchParams, setSearchParams] = useSearchParams();
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || 'All');
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  // Swaps the invoice detail page for the order sheet's own — see the
  // "Order Sheet" document below — without losing which invoice was open.
  const [showOrderSheet, setShowOrderSheet] = useState(false);
  const [openMenu, setOpenMenu] = useState(null);
  const [invoiceMenuAnchor, setInvoiceMenuAnchor] = useState(null);
  const [rowNotice, setRowNotice] = useState('');
  // A confirmation clears itself; a problem stays until it is dismissed.
  useEffect(() => {
    if (!rowNotice || /could not|couldn't|cannot|can't|unable|failed|refus|no longer|only \d+%|is unpaid|not verified|already|…$/i.test(rowNotice)) return undefined;
    const timer = setTimeout(() => setRowNotice(''), 6000);
    return () => clearTimeout(timer);
  }, [rowNotice]);
  const [downloadingInvoiceNumber, setDownloadingInvoiceNumber] = useState(null);
  const invoiceKpiRef = useRef(null);
  const invoiceMenuHistoryActive = useRef(false);

  const openInvoiceMenu = (menuId, anchor = null) => {
    if (!invoiceMenuHistoryActive.current) {
      window.history.pushState({ ...window.history.state, invoiceMenuOpen: true }, '', window.location.href);
      invoiceMenuHistoryActive.current = true;
    }
    setInvoiceMenuAnchor(anchor);
    setOpenMenu(menuId);
  };

  // The menu opens below its button. Near the bottom of the page that would run
  // off the screen, so it opens upwards instead, and where neither side has
  // room it takes the larger one and scrolls, so every action stays reachable.
  const placeInvoiceMenu = (element, anchor) => {
    if (!element || !anchor) return;
    const margin = 8;
    element.style.top = `${anchor.top}px`;
    element.style.maxHeight = '';
    element.classList.remove('opens-up');
    const height = element.offsetHeight;
    const spaceBelow = window.innerHeight - anchor.top - margin;
    if (height <= spaceBelow) return;
    const spaceAbove = (anchor.triggerTop ?? anchor.top) - 6 - margin;
    if (height <= spaceAbove) {
      element.style.top = `${(anchor.triggerTop ?? anchor.top) - 6 - height}px`;
      element.classList.add('opens-up');
      return;
    }
    if (spaceAbove > spaceBelow) {
      const room = Math.max(120, spaceAbove);
      element.style.maxHeight = `${room}px`;
      element.style.top = `${(anchor.triggerTop ?? anchor.top) - 6 - room}px`;
      element.classList.add('opens-up');
    } else {
      element.style.maxHeight = `${Math.max(120, spaceBelow)}px`;
    }
  };

  const closeInvoiceMenu = ({ consumeHistory = true } = {}) => {
    setOpenMenu(null);
    setInvoiceMenuAnchor(null);
    if (consumeHistory && invoiceMenuHistoryActive.current) {
      invoiceMenuHistoryActive.current = false;
      window.history.back();
    }
  };

  useEffect(() => {
    const dismissOnBack = () => {
      if (!invoiceMenuHistoryActive.current) return;
      invoiceMenuHistoryActive.current = false;
      setOpenMenu(null);
      setInvoiceMenuAnchor(null);
    };
    const dismissOnEscape = (event) => {
      if (event.key === 'Escape' && invoiceMenuHistoryActive.current) closeInvoiceMenu();
    };
    window.addEventListener('popstate', dismissOnBack);
    window.addEventListener('keydown', dismissOnEscape);
    return () => {
      window.removeEventListener('popstate', dismissOnBack);
      window.removeEventListener('keydown', dismissOnEscape);
    };
  }, []);

  // A dashboard tile can arrive with ?status= to preset the tab, or ?invoice=
  // to open one invoice directly. The parameter is consumed so a later manual
  // tab change is not undone by a re-render.
  const requestedInvoice = searchParams.get('invoice');
  useEffect(() => {
    if (!requestedInvoice) return;
    const match = allInvoices.find((item) => item.invoiceNumber === requestedInvoice);
    if (match) {
      setSelectedInvoice(match);
      setSearchParams({}, { replace: true });
      return;
    }
    // Not among the most recent invoices this list loaded — fetch it
    // directly rather than treating "not on this page" as "doesn't exist".
    let cancelled = false;
    api.get(`/oms/invoices/sent/${requestedInvoice}`)
      .then((response) => {
        if (cancelled) return;
        const invoice = response.data?.data?.invoice;
        if (invoice) setSelectedInvoice(invoice);
      })
      .catch(() => {})
      .finally(() => { if (!cancelled) setSearchParams({}, { replace: true }); });
    return () => { cancelled = true; };
  }, [requestedInvoice, allInvoices, setSearchParams]);

  // Started from a customer profile: open the create screen with that
  // customer already filled in.
  const [prefillCustomer, setPrefillCustomer] = useState(null);
  const requestedNew = searchParams.get('new');
  useEffect(() => {
    if (!requestedNew) return;
    setPrefillCustomer({
      fullName: searchParams.get('customer') || '',
      phone: searchParams.get('phone') || '',
      email: searchParams.get('email') || '',
    });
    setCreating(true);
    setSearchParams({}, { replace: true });
  }, [requestedNew, searchParams, setSearchParams]);

  const downloadInvoicePdf = async (invoice) => {
    if (downloadingInvoiceNumber) return;
    setDownloadingInvoiceNumber(invoice.invoiceNumber);
    setRowNotice('');
    try {
      const response = await api.post('/oms/invoices/html-preview', invoiceDocumentPayload(invoice), { responseType: 'text' });
      await saveInvoicePdf(response.data, invoice.invoiceNumber);
    } catch (error) {
      setRowNotice(error.response?.data?.message || 'Could not prepare that invoice PDF.');
    } finally {
      setDownloadingInvoiceNumber(null);
    }
  };

  const resendInvoiceEmail = async (invoice) => {
    setRowNotice('');
    if (!invoice.email) { setRowNotice(`${invoice.invoiceNumber} has no customer email on record.`); return; }
    try {
      if (discountHoldsApproval(invoice)) { setRowNotice(PENDING_APPROVAL_MESSAGE); return; }
      const response = await api.post('/oms/invoices/send-email', { ...invoiceDocumentPayload(invoice), recipientEmail: invoice.email, createdByName: currentRole?.name });
      // The server holds back an email for a discount nobody has approved yet.
      setRowNotice(response.data?.data?.discountPending ? PENDING_APPROVAL_MESSAGE : `${invoice.invoiceNumber} was resent to ${invoice.email}.`);
    } catch (error) {
      setRowNotice(error.response?.data?.message || `Could not resend ${invoice.invoiceNumber}.`);
    }
  };

  const [activeInvoiceKpiDot, setActiveInvoiceKpiDot] = useState(0);
  const INVOICE_KPI_COUNT = 5;
  const handleInvoiceKpiScroll = () => {
    if (!invoiceKpiRef.current) return;
    const { scrollLeft, scrollWidth } = invoiceKpiRef.current;
    setActiveInvoiceKpiDot(Math.round(scrollLeft / (scrollWidth / INVOICE_KPI_COUNT)));
  };
  // "Newest" follows the last payment-related update (a payment recorded, reviewed,
  // flagged or cleared), the same as the Accountant's list. An order sheet or
  // production change on the invoice does not move it.
  const invoiceComparators = {
    'Newest first': byRecentUpdate,
    'Oldest first': (a, b) => -byRecentUpdate(a, b),
    'Highest amount': (a, b) => toNumber(b.total) - toNumber(a.total),
    'Lowest amount': (a, b) => toNumber(a.total) - toNumber(b.total),
  };
  const filteredInvoices = sentInvoices.filter((invoice) => {
    const matchesSearch = `${invoice.invoiceNumber} ${invoice.customer} ${invoice.store} ${invoice.paymentStatus}`.toLowerCase().includes(search.toLowerCase());
    return matchesSearch && matchesInvoiceStatus(invoice, statusFilter);
  }).sort(invoiceComparators[invoiceSort] || invoiceComparators['Newest first']);
  const total = sentInvoices.reduce((sum, invoice) => sum + toNumber(invoice.total), 0);
  const pending = sentInvoices.filter((invoice) => invoiceDisplayApproval(invoice) === 'Pending Accounts');
  const flagged = sentInvoices.filter((invoice) => invoiceApprovalStatus(invoice) === 'Flagged' || hasFlaggedPayment(invoice));
  const partial = sentInvoices.filter((invoice) => invoice.paymentStatus === 'Partial Paid');

  if (editingInvoice) {
    return (
      <EditInvoicePage
        invoice={editingInvoice}
        canCorrectPayment={['owner', 'admin'].includes(currentRole?.id)}
        onClose={() => setEditingInvoice(null)}
        onSaved={(updated) => {
          if (updated) onInvoiceChanged?.(updated);
          setRowNotice(`${editingInvoice.invoiceNumber} was updated.`);
        }}
      />
    );
  }

  if (creating) {
    return (
      <div className="store-invoice-create">
        <NewInvoiceView currentRole={currentRole} prefillCustomer={prefillCustomer} onCancel={() => setCreating(false)} onInvoiceSent={(invoice, extra) => {
          onInvoiceSent?.(invoice);
          setCreating(false);
          setPrefillCustomer(null);
          // The form is closing, so a problem it wants to report (the invoice
          // saved but its email did not go) is shown here, where it stays visible.
          if (extra?.notice) setRowNotice(extra.notice);
        }} />
      </div>
    );
  }

  if (selectedInvoice && showOrderSheet) {
    return (
      <OrderSheetDetailsPage
        order={selectedInvoice}
        backLabel="Back to Invoice"
        onBack={() => setShowOrderSheet(false)}
        onEdit={(invoiceNumber) => onNavigate?.('Order Sheet', { edit: invoiceNumber })}
        onArchive={mayArchive ? () => archiveOrderSheet(selectedInvoice) : undefined}
        onDelete={['owner', 'admin'].includes(currentRole?.id) && selectedInvoice.orderSheet?.status ? () => deleteOrderSheet(selectedInvoice) : undefined}
      />
    );
  }

  if (selectedInvoice) {
    const invoice = selectedInvoice;
    const job = invoice.orderSheet || {};
    // A part payment was shown as exactly half the invoice, which is a number
    // nobody entered. Nothing records how much was handed over, so it says so.
    const paidAmount = amountReceived(invoice);
    const balance = paidAmount === null ? null : Math.max(0, invoicePayable(invoice) - paidAmount);
    const asMoney = (value) => (value === null ? 'Not recorded' : money.format(value));
    // The delivery date is the one chosen on the order sheet, the same one the
    // Orders list shows. The invoice has no date of its own to compete with it.
    const deliveryDate = job.delivery || invoice.deliveryDate;
    // Every line on the invoice, not just the first. Older records without a
    // list of lines still show the one item they were stored with.
    const invoiceLines = Array.isArray(invoice.items) && invoice.items.length
      ? invoice.items
      : [{ description: invoice.item || 'Custom Order', quantity: invoice.pieces || 1 }];
    const invoiceLineNames = invoiceLines.map((line) => line.description || line.name).filter(Boolean);
    const invoicePieces = invoiceLines.reduce((sum, line) => sum + (toNumber(line.quantity) || 1), 0);
    return (
      <div className="store-order-detail">
        <div className="store-detail-toolbar"><button type="button" onClick={() => setSelectedInvoice(null)}>← &nbsp; Back to Invoices</button><div><button type="button" disabled={Boolean(downloadingInvoiceNumber)} aria-busy={downloadingInvoiceNumber === invoice.invoiceNumber} onClick={() => downloadInvoicePdf(invoice)}>{downloadingInvoiceNumber === invoice.invoiceNumber ? <><LoaderCircle className="invoice-download-spinner" size={14} /> &nbsp; Preparing…</> : <>▣ &nbsp; Print</>}</button></div></div>
        <section className="store-order-hero">
          <div><span>{invoice.invoiceNumber}</span><h2>{invoice.customer}</h2><p>{invoiceLineNames.join(', ') || invoice.item || 'Custom Order'} · {invoicePieces} {invoicePieces === 1 ? 'piece' : 'pieces'} · {invoice.store}</p></div>
          <Status>{invoice.paymentStatus}</Status>
          <dl><div><dt>▣ &nbsp; Invoice Date</dt><dd>{formatMoment(invoice.invoiceDate || invoice.createdAt)}</dd></div><div><dt>▣ &nbsp; Delivery Date</dt><dd>{deliveryDate ? formatMoment(deliveryDate) : 'Not set'}</dd></div><div><dt>▱ &nbsp; Store</dt><dd>{invoice.store} Store</dd></div></dl>
        </section>
        <DiscountApprovalPanel
          invoice={invoice}
          canDecide={['owner', 'admin'].includes(currentRole?.id)}
          onChanged={(next) => { if (!next) return; onInvoiceChanged?.(next); setSelectedInvoice((current) => (current ? { ...current, ...next } : current)); }}
        />
        {/* Payments and Notes & History were tabs that could be clicked and
            changed nothing — there was only ever one panel behind them. */}
        <div className="store-detail-grid">
          <div className="store-detail-main">
            <section className="store-detail-panel order-information"><h3>Invoice Information</h3><dl>
              <div><dt>Payment Status</dt><dd><Status>{invoice.paymentStatus}</Status></dd><dt>Payment Method</dt><dd>{invoice.paymentMethod || '—'}</dd><dt>Store</dt><dd>{invoice.store} Store</dd><dt>Customer Phone</dt><dd>{invoice.phone || job.phone || '—'}</dd></div>
              <div><dt>Invoice Number</dt><dd><strong>{invoice.invoiceNumber}</strong></dd><dt>Sales Person</dt><dd>{invoice.createdBy || '—'}</dd><dt>Customer Email</dt><dd>{invoice.email || '—'}</dd></div>
            </dl></section>
            <section className="store-detail-panel invoice-items" aria-label="Items on this invoice">
              <h3>Items ({invoiceLines.length})</h3>
              {/* Laid out in a grid that wraps long descriptions instead of
                  running past the screen, so nothing needs scrolling sideways. */}
              {(() => {
                const lineAmount = (line) => (line.amount !== undefined && line.amount !== null ? toNumber(line.amount) : toNumber(line.rate) * (toNumber(line.quantity) || 1));
                const itemsTotal = invoiceLines.reduce((sum, line) => sum + lineAmount(line), 0);
                const payable = invoicePayable(invoice);
                const differs = Math.abs(payable - itemsTotal) >= 0.5 && payable > 0;
                return (
                  <div className="invoice-lines" role="table" aria-label="Invoice items">
                    <div className="invoice-lines-head" role="row">
                      <span role="columnheader">Item</span><span role="columnheader">Qty</span><span role="columnheader">Rate</span><span role="columnheader">Amount</span>
                    </div>
                    {invoiceLines.map((line, index) => (
                      <div className="invoice-lines-row" role="row" key={line.id || index}>
                        <span className="il-item" role="cell">
                          <strong>{line.description || line.name || 'Custom Order'}</strong>
                          {line.note ? <small>{line.note}</small> : null}
                        </span>
                        <span className="il-qty" role="cell"><em>Qty</em>{toNumber(line.quantity) || 1}</span>
                        <span className="il-rate" role="cell"><em>Rate</em>{line.rate !== undefined && line.rate !== null ? money.format(toNumber(line.rate)) : '—'}</span>
                        <span className="il-amount" role="cell">{line.amount !== undefined && line.amount !== null ? money.format(toNumber(line.amount)) : '—'}</span>
                      </div>
                    ))}
                    <div className="invoice-lines-total" role="row" aria-label="Items total">
                      <span role="cell">Total</span>
                      <span role="cell">{money.format(itemsTotal)}</span>
                    </div>
                    {differs ? (
                      <div className="invoice-lines-note" role="row">
                        <span role="cell">Invoice total after discounts and credit</span>
                        <span role="cell">{money.format(payable)}</span>
                      </div>
                    ) : null}
                  </div>
                );
              })()}
            </section>
            <section className="store-detail-panel order-timeline"><h3>Timeline</h3><div><article className="done"><i>✓</i><span><strong>Invoice Created</strong><small>{invoice.createdBy ? `by ${invoice.createdBy}` : `${invoice.store} store`}</small></span><time>{formatMoment(invoice.createdAt)}</time></article>{isAwaitingPayment(invoice) ? null : <article className="paid"><i>●</i><span><strong>Payment Recorded ({invoice.paymentStatus})</strong><small>{paidAmount === null ? 'Amount not recorded' : `${money.format(paidAmount)} received`}{invoice.paymentMethod ? ` · ${invoice.paymentMethod}` : ''}</small></span><time>{invoice.paymentHistory?.length ? formatMoment(invoice.paymentHistory[invoice.paymentHistory.length - 1].recordedAt) : '—'}</time></article>}{/* This step was fixed at a hollow marker with a dash for the time, so
                  the timeline never moved on however the invoice stood. */}
              {(() => {
                const approval = invoiceDisplayApproval(invoice);
                const approved = approval === 'Approved';
                const refused = ['Flagged', 'Rejected', 'Payment Flagged'].includes(approval);
                return (
                  <article className={approved ? 'done' : refused ? 'flagged' : ''}>
                    <i>{approved ? '✓' : refused ? '!' : '○'}</i>
                    <span>
                      <strong>{approved ? 'Accounts Approved' : approval === 'Pending Clearance' ? 'Pending Clearance' : approval === 'Payment Flagged' ? 'Payment Flagged by Accounts' : refused ? `Accounts ${approval}` : 'Awaiting Approval'}</strong>
                      <small>
                        {approved
                          ? `Approved by ${invoice.accountApprovedBy || 'Accounts'}`
                          : approval === 'Pending Clearance'
                            ? 'Your clarification is with Accounts for review'
                          : approval === 'Payment Flagged'
                            ? (invoice.accountApprovalNote || 'A payment on this invoice needs your clarification')
                          : refused
                            ? invoice.accountApprovalNote || 'Sent back by Accounts'
                            : 'Waiting for accounts approval'}
                      </small>
                    </span>
                    <time>{invoice.accountApprovedAt ? formatMoment(invoice.accountApprovedAt) : '—'}</time>
                  </article>
                );
              })()}</div></section>
          </div>
          <aside className="store-detail-rail">
            <section className="store-detail-panel order-summary"><h3>Invoice Summary</h3><dl><div><dt>Invoice Total</dt><dd>{money.format(invoice.total)}</dd></div><div><dt>Amount Paid</dt><dd className={paidAmount === null ? '' : 'green'}>{asMoney(paidAmount)}</dd></div><div><dt>Balance Due</dt><dd className={balance === null ? '' : 'red'}>{asMoney(balance)}</dd></div></dl><div><span>Balance Due</span><strong>{asMoney(balance)}</strong></div></section>
            {/* Both rows here looked like downloads and neither was clickable. The
                invoice can be produced on demand; an order sheet only exists
                once production has raised one. */}
            <section className="store-detail-panel detail-documents"><h3>Documents</h3>
              <article role="button" tabIndex={downloadingInvoiceNumber ? -1 : 0} aria-disabled={Boolean(downloadingInvoiceNumber)} aria-busy={downloadingInvoiceNumber === invoice.invoiceNumber} style={{ cursor: downloadingInvoiceNumber ? 'wait' : 'pointer', opacity: downloadingInvoiceNumber && downloadingInvoiceNumber !== invoice.invoiceNumber ? 0.6 : 1 }} onClick={() => downloadInvoicePdf(invoice)} onKeyDown={(event) => { if (event.key === 'Enter') downloadInvoicePdf(invoice); }}><i>{downloadingInvoiceNumber === invoice.invoiceNumber ? <LoaderCircle className="invoice-download-spinner" size={15} /> : '▤'}</i><span><strong>{downloadingInvoiceNumber === invoice.invoiceNumber ? 'Preparing Invoice PDF…' : 'Invoice PDF'}</strong><small>{downloadingInvoiceNumber === invoice.invoiceNumber ? 'Please wait; your download will open shortly' : 'Open to print or save'}</small></span></article>
              {invoice.orderSheet
                ? <article role="button" tabIndex={0} style={{ cursor: 'pointer' }} onClick={() => setShowOrderSheet(true)} onKeyDown={(event) => { if (event.key === 'Enter') setShowOrderSheet(true); }}><i>▤</i><span><strong>Order Sheet</strong><small>View and download</small></span></article>
                : <article><i>▤</i><span><strong>Order Sheet</strong><small>Not raised yet</small></span></article>}
            </section>
          </aside>
        </div>
      </div>
    );
  }

  const fullyPaid = sentInvoices.filter(isFullyPaid);
  const awaitingPayment = sentInvoices.filter(isAwaitingPayment);

  const statusInvoices = sentInvoices.filter((invoice) => matchesInvoiceStatus(invoice, statusFilter));
  const statusInvoicesTotal = statusInvoices.reduce((sum, invoice) => sum + toNumber(invoice.total), 0);

  const tabs = [
    { key: 'All', label: 'All', count: sentInvoices.length },
    { key: 'Pending', label: 'Awaiting Approval', count: pending.length },
    { key: 'Flagged', label: 'Needs Clarification', count: flagged.length },
    { key: 'AwaitingPayment', label: 'Awaiting Payment', count: awaitingPayment.length },
    { key: 'Partial', label: 'Partial Paid', count: partial.length },
    { key: 'FullyPaid', label: 'Fully Paid', count: fullyPaid.length },
  ];
  // The Owner's Total Revenue banner opens both paid tabs together.
  const tabOn = (key) => statusFilter === key || (statusFilter === 'Revenue' && ['FullyPaid', 'Partial'].includes(key));
  const statusTabLabel = statusFilter === 'Revenue' ? 'Fully and Partially Paid' : tabs.find((tab) => tab.key === statusFilter)?.label || 'All';

  return (
    <div className="os-page">
      <div className="os-page-header">
        <div className="os-page-title">
          <FileText size={22} strokeWidth={1.5} style={{ color: '#c97b08', flexShrink: 0 }} />
          <div>
            <h2>Invoices</h2>
            <p>View and manage invoices you&apos;ve sent</p>
          </div>
        </div>
        <button
          className="os-release-btn"
          type="button"
          style={{ width: 'auto', padding: '10px 18px', fontSize: 13 }}
          onClick={() => setCreating(true)}
        >
          <Plus size={15} strokeWidth={2} />
          New Invoice
        </button>
      </div>

      <div className="kpi-carousel-wrap">
        <section className="store-invoice-kpis os-kpi-row" ref={invoiceKpiRef} onScroll={handleInvoiceKpiScroll}>
          {[
            // What the tab chosen below holds: how many invoices and what they
            // come to together. It follows the tab, the period and the store.
            { icon: <FileText size={18} strokeWidth={1.5} />, label: 'Total Invoice', value: statusInvoices.length, detail: `${money.format(statusInvoicesTotal)} · ${statusTabLabel}`, tone: 'gold', summary: true },
            { icon: <FileText size={18} strokeWidth={1.5} />, label: 'Total Sent', value: sentInvoices.length, detail: money.format(total), tone: 'gold' },
            { icon: <Clock size={18} strokeWidth={1.5} />, label: 'Awaiting Approval', value: pending.length, detail: 'Pending accounts review', tone: 'gold' },
            { icon: <CreditCard size={18} strokeWidth={1.5} />, label: 'Awaiting Payment', value: awaitingPayment.length, detail: 'Outstanding balances', tone: 'blue' },
            { icon: <CheckCircle size={18} strokeWidth={1.5} />, label: 'Fully Paid', value: fullyPaid.length, detail: 'Cleared invoices', tone: 'green' },
          ].map(({ icon, label, value, detail, tone, summary }) => (
            <article className={`store-order-kpi ${tone}${summary ? ' is-summary' : ''}`} key={label} aria-label={summary ? `Total Invoice: ${value} invoices, ${detail}` : undefined}>
              <i style={{ display: 'flex', alignItems: 'center' }}>{icon}</i>
              <span>{label}</span>
              <strong>{value}</strong>
              <small>{detail}</small>
            </article>
          ))}
        </section>
      </div>

      {rowNotice ? (
        <div className={`os-row-notice${/could not|couldn't|cannot|can't|unable|failed|refus|no longer|only \d+%|is unpaid|not verified|already/i.test(rowNotice) ? ' is-error' : ''}`} role="status">
          <span>{rowNotice}</span>
          <button type="button" onClick={() => setRowNotice('')} aria-label="Dismiss">×</button>
        </div>
      ) : null}

      <div className="os-card" style={{ overflow: 'visible' }}>
        <div className="os-card-head" style={{ flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <PeriodFilter
            period={invoicePeriod}
            onPeriod={setInvoicePeriod}
            from={invoiceRange.from}
            to={invoiceRange.to}
            onFrom={(from) => setInvoiceRange((current) => ({ ...current, from }))}
            onTo={(to) => setInvoiceRange((current) => ({ ...current, to }))}
            periods={INVOICE_PERIODS}
          />
          <label className="os-field" style={{ minWidth: 150 }}>
            <select value={invoiceSort} onChange={(event) => setInvoiceSort(event.target.value)} aria-label="Sort invoices">
              {Object.keys(invoiceComparators).map((name) => <option key={name}>{name}</option>)}
            </select>
          </label>
          {seesEveryStore ? (
            <label className="os-field" style={{ minWidth: 150 }}>
              <select value={storeFilter} onChange={(event) => setStoreFilter(event.target.value)} aria-label="Filter invoices by store">
                <option value="All">All stores</option>
                {storeOptions.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
            </label>
          ) : null}
        </div>
        <div className="os-card-head" style={{ flexWrap: 'wrap', gap: 10 }}>
          <nav className="os-filter-pills" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', flex: 1 }}>
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                aria-pressed={tabOn(tab.key)}
                onClick={() => setStatusFilter(tab.key)}
                style={{
                  padding: '7px 14px',
                  borderRadius: 20,
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: 12,
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  background: tabOn(tab.key) ? '#1a1611' : 'transparent',
                  color: tabOn(tab.key) ? '#ffffff' : '#5a4e42',
                  transition: 'all 0.15s',
                }}
              >
                {tab.label}
                <span style={{
                  background: tabOn(tab.key) ? 'rgba(255,255,255,0.2)' : '#eee5da',
                  color: tabOn(tab.key) ? '#fff' : '#8a7a6a',
                  borderRadius: 10,
                  padding: '1px 7px',
                  fontSize: 11,
                  fontWeight: 700,
                }}>
                  {tab.count}
                </span>
              </button>
            ))}
          </nav>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <Search size={14} strokeWidth={2} style={{ position: 'absolute', left: 10, color: '#b0a090', pointerEvents: 'none' }} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search invoice, customer..."
              style={{
                paddingLeft: 32,
                paddingRight: 12,
                paddingTop: 8,
                paddingBottom: 8,
                border: '1px solid #ddd5c8',
                borderRadius: 8,
                fontSize: 13,
                color: '#1a1611',
                background: '#fff',
                outline: 'none',
                width: 220,
              }}
            />
          </div>
        </div>

        <div className="os-card-body" style={{ padding: 0 }}>
          <div style={{ overflowX: 'auto' }} className="si-table-wrap os-desktop-table">
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {['Invoice #', 'Customer', 'Amount', 'Payment', 'Approval', 'Date', 'Actions'].map((th) => (
                    <th key={th} style={{
                      textTransform: 'uppercase',
                      fontSize: 10,
                      letterSpacing: '0.08em',
                      color: '#8a7a6a',
                      padding: '11px 14px',
                      background: '#faf7f3',
                      textAlign: 'left',
                      fontWeight: 700,
                      whiteSpace: 'nowrap',
                    }}>{th}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredInvoices.map((invoice) => (
                  <tr
                    key={invoice.invoiceNumber}
                    style={{ borderBottom: '1px solid #f3ede5', cursor: 'pointer' }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = '#faf7f3'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = ''; }}
                  >
                    <td style={{ padding: '12px 14px', fontSize: 13 }}>
                      <span style={{ fontWeight: 800, color: '#0f0b06', fontSize: 13, letterSpacing: '0.01em' }}>{invoice.invoiceNumber}</span>
                      {invoice.discountApproval && invoice.discountApproval.status !== 'Approved' ? <small data-testid="discount-pill" style={{ display: 'block', marginTop: 2, fontSize: 10, fontWeight: 700, color: invoice.discountApproval.status === 'Rejected' ? '#8a3520' : '#7a6030' }}>Discount {invoice.discountApproval.status === 'Rejected' ? 'rejected' : 'pending approval'}</small> : null}
                    </td>
                    <td style={{ padding: '12px 14px', fontSize: 13 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                        <div style={{
                          width: 30, height: 30, borderRadius: '50%',
                          background: '#1a1611', color: '#fff',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontSize: 11, fontWeight: 700, flexShrink: 0,
                        }}>
                          {invoice.customer?.split(' ').map((part) => part[0]).join('').slice(0, 2)}
                        </div>
                        <div>
                          <div style={{ fontWeight: 700, color: '#3d352c', fontSize: 13 }}>{invoice.customer}</div>
                          <div style={{ color: '#8a7a6a', fontSize: 11 }}>{invoice.store} Store</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '12px 14px', fontSize: 13 }}>
                      <strong style={{ color: '#1a1611' }}>{money.format(invoice.total)}</strong>
                    </td>
                    <td style={{ padding: '12px 14px', fontSize: 13 }}>
                      <Status>{invoice.paymentStatus}</Status>
                    </td>
                    <td style={{ padding: '12px 14px', fontSize: 13 }}>
                      <Status>{invoiceDisplayApproval(invoice)}</Status>
                    </td>
                    <td style={{ padding: '12px 14px', fontSize: 13, color: '#5a4e42', whiteSpace: 'nowrap' }}>
                      {invoice.createdAt ? new Date(invoice.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
                    </td>
                    <td style={{ padding: '12px 14px', fontSize: 13 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, position: 'relative' }}>
                        <button
                          type="button"
                          onClick={() => { window.scrollTo(0, 0); setSelectedInvoice(invoice); }}
                          style={{
                            border: '1px solid #ddd5c8', borderRadius: 6,
                            padding: '5px 10px', fontSize: 12, fontWeight: 600,
                            background: '#fff', color: '#5a4e42', cursor: 'pointer',
                            display: 'flex', alignItems: 'center', gap: 4,
                          }}
                        >
                          <Eye size={12} strokeWidth={2} />
                          View
                        </button>
                        <button
                          type="button"
                          aria-label={`Actions for ${invoice.invoiceNumber}`}
                          aria-expanded={openMenu === invoice.invoiceNumber}
                          onClick={(event) => {
                            event.stopPropagation();
                            if (openMenu === invoice.invoiceNumber) {
                              closeInvoiceMenu();
                              return;
                            }
                            const rect = event.currentTarget.getBoundingClientRect();
                            openInvoiceMenu(invoice.invoiceNumber, {
                              top: rect.bottom + 6,
                              triggerTop: rect.top,
                              left: Math.max(8, Math.min(window.innerWidth - 184, rect.right - 176)),
                            });
                          }}
                          style={{
                            border: '1px solid #ddd5c8', borderRadius: 6,
                            padding: '5px 8px', fontSize: 12,
                            background: '#fff', color: '#5a4e42', cursor: 'pointer',
                            display: 'flex', alignItems: 'center',
                          }}
                        >
                          <MoreHorizontal size={14} strokeWidth={2} />
                        </button>
                        {openMenu === invoice.invoiceNumber && (
                          <>
                            <button type="button" className="invoice-menu-backdrop" aria-label="Close invoice actions" onClick={(event) => { event.stopPropagation(); closeInvoiceMenu(); }} />
                            <div
                              className="customer-action-menu invoice-action-menu"
                              ref={(element) => placeInvoiceMenu(element, invoiceMenuAnchor)}
                              style={{
                                position: 'fixed',
                                top: invoiceMenuAnchor?.top ?? 0,
                                left: invoiceMenuAnchor?.left ?? 0,
                                right: 'auto',
                                zIndex: 3000,
                              }}
                            >
                              {invoiceActions(invoice).map(([label, icon, action]) => (
                                <button
                                  key={label}
                                  type="button"
                                  onClick={(event) => { event.stopPropagation(); closeInvoiceMenu(); action(); }}
                                >
                                  <i style={{ display: 'flex' }}>{icon}</i>
                                  {label}
                                </button>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!filteredInvoices.length && (
              <div className="accounts-empty" style={{ textAlign: 'center', padding: '40px 20px', color: '#8a7a6a', fontSize: 13 }}>
                {allInvoices.length ? 'No invoices match your search.' : 'No invoices have been sent yet.'}
              </div>
            )}
          </div>

          <div className="store-invoice-mobile-list os-customers-mobile-list" style={{ padding: '0 14px 14px' }}>
            {filteredInvoices.map((invoice) => (
              <div
                key={invoice.invoiceNumber}
                style={{
                  background: '#fff',
                  border: '1px solid #eee5da',
                  borderRadius: 10,
                  padding: 14,
                  marginBottom: 10,
                  cursor: 'pointer',
                }}
                onClick={() => { window.scrollTo(0, 0); setSelectedInvoice(invoice); }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8, gap: 8 }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 800, color: '#0f0b06', marginBottom: 2 }}>{invoice.invoiceNumber}{invoice.discountApproval && invoice.discountApproval.status !== 'Approved' ? <small style={{ marginLeft: 6, fontSize: 10, fontWeight: 700, color: '#7a6030' }}>Discount {invoice.discountApproval.status === 'Rejected' ? 'rejected' : 'pending'}</small> : null}</div>
                    <div style={{ fontWeight: 700, fontSize: 14, color: '#3d352c' }}>{invoice.customer}</div>
                    <div style={{ fontSize: 12, color: '#8a7a6a' }}>{invoice.store} Store</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                    <Status>{invoice.paymentStatus}</Status>
                    {/* The same actions the desktop row carries. Without this
                        an invoice could not be downloaded from a phone. */}
                    <div style={{ position: 'relative' }} onClick={(event) => event.stopPropagation()}>
                      <button
                        type="button"
                        aria-label={`Actions for ${invoice.invoiceNumber}`}
                        aria-expanded={openMenu === `m-${invoice.invoiceNumber}`}
                        onClick={() => { if (openMenu === `m-${invoice.invoiceNumber}`) closeInvoiceMenu(); else openInvoiceMenu(`m-${invoice.invoiceNumber}`); }}
                        style={{
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          width: 34, height: 34, border: '1px solid #ddd5c8', borderRadius: 8,
                          background: '#fff', color: '#5a4e42', cursor: 'pointer',
                        }}
                      >
                        <MoreHorizontal size={15} strokeWidth={2} />
                      </button>
                      {openMenu === `m-${invoice.invoiceNumber}` && (
                        <>
                          <button type="button" className="invoice-menu-backdrop" aria-label="Close invoice actions" onClick={(event) => { event.stopPropagation(); closeInvoiceMenu(); }} />
                          <div className="customer-action-menu" style={{ right: 0, left: 'auto' }}>
                            {invoiceActions(invoice).map(([label, icon, action]) => (
                              <button key={label} type="button" onClick={() => { closeInvoiceMenu(); action(); }}>
                                <i style={{ display: 'flex' }}>{icon}</i>
                                {label}
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, paddingTop: 10, borderTop: '1px solid #f3ede5' }}>
                  <div>
                    <div style={{ fontSize: 11, textTransform: 'uppercase', color: '#b0a090', letterSpacing: '0.06em', marginBottom: 2 }}>Amount</div>
                    <div style={{ fontWeight: 700, fontSize: 14, color: '#1a1611' }}>{money.format(invoice.total)}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: 11, textTransform: 'uppercase', color: '#b0a090', letterSpacing: '0.06em', marginBottom: 2 }}>Approval</div>
                    <Status>{invoiceDisplayApproval(invoice)}</Status>
                  </div>
                  <div>
                    <div style={{ fontSize: 11, textTransform: 'uppercase', color: '#b0a090', letterSpacing: '0.06em', marginBottom: 2 }}>Date</div>
                    <div style={{ fontSize: 12, color: '#5a4e42' }}>{invoice.createdAt ? new Date(invoice.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'flex-end' }}>
                    <span style={{ fontSize: 12, color: '#c97b08', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 3 }}>
                      View <ChevronRight size={12} strokeWidth={2.5} />
                    </span>
                  </div>
                </div>
                <div className="mobile-invoice-actions" onClick={(event) => event.stopPropagation()}>
                  <button type="button" disabled={Boolean(downloadingInvoiceNumber)} aria-busy={downloadingInvoiceNumber === invoice.invoiceNumber} onClick={() => downloadInvoicePdf(invoice)}>
                    {downloadingInvoiceNumber === invoice.invoiceNumber ? <LoaderCircle className="invoice-download-spinner" size={14} strokeWidth={2} /> : <Download size={14} strokeWidth={2} />} {downloadingInvoiceNumber === invoice.invoiceNumber ? 'Preparing…' : 'Download'}
                  </button>
                  {currentRole?.id === 'store_manager' && (invoiceApprovalStatus(invoice) === 'Flagged' || hasFlaggedPayment(invoice)) ? (
                    <button type="button" onClick={() => setEditingInvoice(invoice)}>
                      <AlertCircle size={14} strokeWidth={2} /> Review Flag
                    </button>
                  ) : mayEdit(invoice) ? (
                    <button type="button" onClick={() => setEditingInvoice(invoice)}>
                      <Edit2 size={14} strokeWidth={2} /> Edit
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
            {!filteredInvoices.length && (
              <div className="accounts-empty" style={{ textAlign: 'center', padding: '32px 16px', color: '#8a7a6a', fontSize: 13 }}>
                {allInvoices.length ? 'No invoices match your search.' : 'No invoices have been sent yet.'}
              </div>
            )}
          </div>
        </div>

        <div style={{
          padding: '12px 18px',
          borderTop: '1px solid #eee5da',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: '#faf7f3',
        }}>
          <span style={{ fontSize: 12, color: '#8a7a6a' }}>
            Showing {filteredInvoices.length ? 1 : 0}–{filteredInvoices.length} of {allInvoices.length} invoices
          </span>
          {/* A ‹ 1 › paginator stood here and did nothing when clicked. This
              list is not paged — every invoice that matches is on screen. */}
        </div>
      </div>
    </div>
  );
}

function CustomersView() {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  useEffect(() => {
    api.get('/oms/customers')
      .then((response) => setCustomers(response.data?.data?.customers || []))
      .catch((error) => setMessage(error.response?.data?.message || 'Unable to load customers.'))
      .finally(() => setLoading(false));
  }, []);

  const filteredCustomers = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return customers;
    return customers.filter((customer) => [
      customer.fullName,
      customer.phone,
      customer.email,
      customer.category,
      ...(customer.stores || []),
    ].some((value) => String(value || '').toLowerCase().includes(query)));
  }, [customers, search]);

  const totalSpend = customers.reduce((sum, customer) => sum + toNumber(customer.lifetimeSpend), 0);
  const repeatCustomers = customers.filter((customer) => customer.totalOrders > 1).length;
  const withMeasurements = customers.filter((customer) => customer.measurementsAdded).length;

  return (
    <div className="os-page">
      <div className="os-page-header">
        <div className="os-page-title">
          <Users size={22} strokeWidth={1.5} style={{ color: '#c97b08', flexShrink: 0 }} />
          <div>
            <h2>Customers</h2>
            <p>All customer profiles across stores</p>
          </div>
        </div>
      </div>

      {/* KPI stats row */}
      <div className="os-kpi-row" style={{ gap: 14 }}>
        {[
          { label: 'Total Customers', value: customers.length, detail: 'Live profiles', icon: <Users size={16} /> },
          { label: 'Returning', value: repeatCustomers, detail: 'More than one order', icon: <RefreshCw size={16} /> },
          { label: 'With Measurements', value: withMeasurements, detail: 'Profiles on file', icon: <CheckCircle size={16} /> },
          { label: 'Lifetime Invoiced', value: money.format(totalSpend), detail: 'Total revenue', icon: <CreditCard size={16} /> },
        ].map(({ label, value, detail, icon }) => (
          <div key={label} className="os-card" style={{ padding: '16px 18px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <span style={{ fontSize: 11, textTransform: 'uppercase', color: '#8a7a6a', letterSpacing: '0.06em', fontWeight: 700 }}>{label}</span>
              <span style={{ color: '#c0a87a' }}>{icon}</span>
            </div>
            <div style={{ fontSize: 20, fontWeight: 700, color: '#1a1611', marginBottom: 2 }}>{value}</div>
            <div style={{ fontSize: 11, color: '#8a7a6a' }}>{detail}</div>
          </div>
        ))}
      </div>

      <div className="os-card">
        <div className="os-card-head">
          <Users size={16} strokeWidth={1.5} style={{ color: '#c0a87a' }} />
          <div><strong>Customer Profiles</strong><p>{filteredCustomers.length} of {customers.length} customers</p></div>
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search size={14} style={{ position: 'absolute', left: 10, color: '#b0a090', pointerEvents: 'none' }} />
              <input
                style={{ paddingLeft: 32, paddingRight: 12, paddingTop: 8, paddingBottom: 8, border: '1px solid #ddd5c8', borderRadius: 8, fontSize: 13, width: 240, outline: 'none' }}
                placeholder="Search name, phone, email, store…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
          </div>
        </div>

        {message ? <div style={{ padding: '10px 18px', color: '#8a3520', background: '#fff5f0', borderBottom: '1px solid #eee5da', fontSize: 13 }}>{message}</div> : null}

        {/* Desktop table */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px 20px', color: '#8a7a6a', fontSize: 13 }}>Loading customers…</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {['Customer', 'Phone', 'Store(s)', 'Category', 'Orders', '12-Month Spend', 'Last Order'].map((col) => (
                    <th key={col} style={{ textAlign: 'left', padding: '11px 14px', fontSize: 11, textTransform: 'uppercase', color: '#8a7a6a', letterSpacing: '0.08em', background: '#faf7f3', borderBottom: '1px solid #eee5da', whiteSpace: 'nowrap' }}>{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredCustomers.length > 0 ? filteredCustomers.map((customer) => (
                  <tr key={customer.id} style={{ borderBottom: '1px solid #f3ede5' }}
                    onMouseEnter={e => e.currentTarget.style.background = '#faf7f3'}
                    onMouseLeave={e => e.currentTarget.style.background = ''}>
                    <td style={{ padding: '12px 14px', fontSize: 13 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span style={{ width: 32, height: 32, borderRadius: '50%', background: '#f3ede5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, color: '#5a4e42', flexShrink: 0 }}>
                          {customer.fullName.split(' ').map(p => p[0]).join('').slice(0, 2)}
                        </span>
                        <div>
                          <div style={{ fontWeight: 600, color: '#1a1611' }}>{customer.fullName}</div>
                          <div style={{ fontSize: 11, color: '#8a7a6a' }}>{customer.email || '—'}</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '12px 14px', fontSize: 13, color: '#5a4e42' }}>
                      {customer.phone ? (
                        <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Phone size={11} style={{ color: '#b0a090' }} />{customer.phone}</span>
                      ) : '—'}
                    </td>
                    <td style={{ padding: '12px 14px', fontSize: 13, color: '#5a4e42' }}>{customer.stores?.join(', ') || '—'}</td>
                    <td style={{ padding: '12px 14px', fontSize: 13 }}><Status>{customer.category}</Status></td>
                    <td style={{ padding: '12px 14px', fontSize: 13, color: '#1a1611', fontWeight: 600, textAlign: 'center' }}>{customer.totalOrders}</td>
                    <td style={{ padding: '12px 14px', fontSize: 13 }}><strong style={{ color: '#1a1611' }}>{money.format(customer.twelveMonthSpend)}</strong></td>
                    <td style={{ padding: '12px 14px', fontSize: 13, color: '#8a7a6a', whiteSpace: 'nowrap' }}>
                      {customer.lastOrderAt ? new Date(customer.lastOrderAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'No orders yet'}
                    </td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: '40px 20px', color: '#8a7a6a', fontSize: 13 }}>
                      {customers.length ? 'No customers match your search.' : 'No customer records are available yet.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Mobile card list */}
        <div className="customers-mobile-list" style={{ display: 'none' }}>
          {filteredCustomers.map((customer) => (
            <div key={customer.id} style={{ padding: '14px 16px', borderBottom: '1px solid #f3ede5' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ width: 36, height: 36, borderRadius: '50%', background: '#f3ede5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, color: '#5a4e42', flexShrink: 0 }}>
                    {customer.fullName.split(' ').map(p => p[0]).join('').slice(0, 2)}
                  </span>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14, color: '#1a1611' }}>{customer.fullName}</div>
                    <div style={{ fontSize: 12, color: '#8a7a6a' }}>{customer.phone || customer.email || 'No contact'}</div>
                  </div>
                </div>
                <Status>{customer.category}</Status>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6, paddingTop: 8, borderTop: '1px solid #f3ede5' }}>
                <div><div style={{ fontSize: 11, textTransform: 'uppercase', color: '#b0a090', letterSpacing: '0.06em' }}>Orders</div><div style={{ fontWeight: 700, fontSize: 13 }}>{customer.totalOrders}</div></div>
                <div><div style={{ fontSize: 11, textTransform: 'uppercase', color: '#b0a090', letterSpacing: '0.06em' }}>12M Spend</div><div style={{ fontWeight: 700, fontSize: 13 }}>{money.format(customer.twelveMonthSpend)}</div></div>
                <div><div style={{ fontSize: 11, textTransform: 'uppercase', color: '#b0a090', letterSpacing: '0.06em' }}>Store</div><div style={{ fontSize: 12, color: '#5a4e42' }}>{customer.stores?.[0] || '—'}</div></div>
              </div>
            </div>
          ))}
          {!filteredCustomers.length && (
            <div style={{ textAlign: 'center', padding: '32px 16px', color: '#8a7a6a', fontSize: 13 }}>
              {customers.length ? 'No customers match your search.' : 'No customer records are available yet.'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// The invoice document is laid out for email and print at a fixed 760px, so on
// a phone it ran off the side of the preview. It is scaled to the space
// available instead — the document itself is untouched, and the zoom controls,
// which previously did nothing at all, now drive that scale.
const INVOICE_DOCUMENT_WIDTH = 760;
const INVOICE_PREVIEW_HEIGHT = 690;

function InvoiceDocumentPreview({ html, invoiceNumber }) {
  const frameRef = useRef(null);
  const [available, setAvailable] = useState(INVOICE_DOCUMENT_WIDTH);
  const [zoom, setZoom] = useState(null);

  useEffect(() => {
    const element = frameRef.current;
    if (!element) return undefined;
    const measure = () => setAvailable(element.clientWidth || INVOICE_DOCUMENT_WIDTH);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Fit-width is the default: at 100% on a 390px screen only half the invoice
  // would be visible.
  const fitScale = Math.min(1, available / INVOICE_DOCUMENT_WIDTH);
  const scale = zoom ?? fitScale;
  const percentage = Math.round(scale * 100);

  if (!html) return <section className="invoice-preview-empty" aria-live="polite">Preparing invoice preview…</section>;

  return (
    <section className="invoice-document-preview">
      <div className="invoice-preview-tools">
        <button type="button" onClick={() => setZoom(Math.max(0.25, Number((scale - 0.1).toFixed(2))))} aria-label="Zoom out">−</button>
        <span>{percentage}%</span>
        <button type="button" onClick={() => setZoom(Math.min(2, Number((scale + 0.1).toFixed(2))))} aria-label="Zoom in">＋</button>
        <button type="button" onClick={() => setZoom(null)}>Fit Width</button>
        <span />
        {/* There were two icon buttons here that did exactly the same thing. */}
        {html.includes(PENDING_APPROVAL_MARK) ? (
          <span role="note" style={{ fontSize: 12, fontWeight: 600, color: '#8a3520' }}>Waiting for discount approval — cannot be downloaded or shared yet</span>
        ) : (
          <>
            <button type="button" onClick={() => saveInvoicePdf(html, invoiceNumber)}>⇩ Download</button>
            <button
              type="button"
              onClick={() => {
                const tab = openDocumentTab();
                presentInvoiceDocument(html, invoiceNumber, tab);
              }}
            >⎙ Print</button>
          </>
        )}
      </div>
      <div className="invoice-document-frame" ref={frameRef} style={{ height: INVOICE_PREVIEW_HEIGHT }}>
        <iframe
          title="Invoice preview"
          srcDoc={html}
          style={{
            width: INVOICE_DOCUMENT_WIDTH,
            height: INVOICE_PREVIEW_HEIGHT / scale,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
          }}
        />
      </div>
    </section>
  );
}

// 'pos' reads as "Pos" under a plain capitalize-first-letter, not the
// initialism store staff actually use.
const paymentMethodLabel = (method) => (method === 'pos' ? 'POS' : `${method.charAt(0).toUpperCase()}${method.slice(1)}`);

function NewInvoiceView({ currentRole, onInvoiceSent, prefillCustomer, onCancel }) {
  // Only the stores an Owner or Admin has created and left active — read from
  // the server each time this opens and whenever the tab regains focus, so a
  // store added in another tab shows up here without a reload. There is no
  // built-in list to fall back on.
  const [stores, setStores] = useState([]);
  const [storesLoaded, setStoresLoaded] = useState(false);
  useEffect(() => {
    let live = true;
    const load = () => api.get('/oms/stores')
      .then((response) => {
        if (!live) return;
        const list = response.data?.data?.stores;
        if (Array.isArray(list)) {
          const active = list.filter((store) => store.status === 'active');
          const allowed = currentRole?.id === 'store_manager' && currentRole.store !== 'all'
            ? active.filter((store) => store.key === currentRole.store)
            : active;
          setStores(allowed);
        }
        setStoresLoaded(true);
      })
      .catch(() => { if (live) setStoresLoaded(true); });
    load();
    window.addEventListener('focus', load);
    return () => { live = false; window.removeEventListener('focus', load); };
  }, [currentRole?.id, currentRole?.store]);
  const storeLabel = (key) => stores.find((store) => store.key === key)?.name || key;
  const [form, setForm] = useState({
    store: '',
    invoiceNumber: invoiceSeed(),
    trackingToken: trackingTokenSeed(),
    invoiceDate: todayIso(),
    // Arrives filled in when the invoice was started from a customer profile.
    customerName: prefillCustomer?.fullName || '',
    customerPhone: prefillCustomer?.phone || '',
    customerEmail: prefillCustomer?.email || '',
    paymentStatus: '',
    paymentMethod: '',
    // What the customer actually handed over, recorded as the invoice is
    // raised. Before this the status said "part paid" with no figure behind it.
    amountReceived: '',
    storeCreditApplied: 0,
    // A discount on the whole invoice, on top of any per-item ones. Percent or
    // a naira figure, kept as typed.
    invoiceDiscountMode: 'percent',
    invoiceDiscountPercent: 0,
    invoiceDiscountAmount: 0,
    trackingUrl: '',
    // Left empty: whatever is typed here is what the customer reads.
    notes: '',
  });
  const [customers, setCustomers] = useState([]);
  const [customerSearch, setCustomerSearch] = useState('');
  // The customer record behind the typed name, so the invoice knows which tier
  // they are on without the person raising it having to say.
  const [chosenCustomer, setChosenCustomer] = useState(prefillCustomer || null);
  const [elitePercent, setElitePercent] = useState(0);
  const customerSuggestionsRef = useRef(null);

  useEffect(() => {
    api.get('/oms/customers')
      .then((response) => setCustomers(response.data?.data?.customers || []))
      .catch(() => {});
  }, []);

  // The discount an elite member gets is whatever the Memberships screen says
  // it is, so changing it there changes it on every invoice raised afterwards.
  useEffect(() => {
    if (!isEliteCustomer(chosenCustomer)) { setElitePercent(0); return; }
    api.get('/oms/membership-tiers')
      .then((response) => {
        const tiers = response.data?.data?.tiers || [];
        const elite = tiers.find((tier) => /elite/i.test(tier.name || tier.id || ''));
        setElitePercent(Number(elite?.discountPercent || 0));
      })
      .catch(() => setElitePercent(0));
  }, [chosenCustomer]);

  const customerSuggestions = useMemo(() => {
    if (!customerSearch.trim()) return [];
    const q = customerSearch.toLowerCase();
    return customers.filter((c) =>
      c.fullName?.toLowerCase().includes(q) || c.phone?.includes(q)
    ).slice(0, 8);
  }, [customers, customerSearch]);

  const selectCustomer = (customer) => {
    setChosenCustomer(customer);
    setForm((current) => ({
      ...current,
      customerName: customer.fullName || '',
      customerPhone: customer.phone || '',
      customerEmail: customer.email || '',
      // Credit belongs to the selected customer, so a value entered for a
      // previous customer must never carry across to the next one.
      storeCreditApplied: 0,
    }));
    setCustomerSearch('');
  };
  const [items, setItems] = useState([
    { id: invoiceItemSeed(), description: '', rate: 0, quantity: 1, discountMode: 'percent', discountPercent: 0, discountAmount: 0, amount: 0, note: '' },
  ]);
  const [previewHtml, setPreviewHtml] = useState('');
  const [previewMode, setPreviewMode] = useState(false);
  const [previewTab, setPreviewTab] = useState('invoice');
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewKey, setPreviewKey] = useState('');
  const [paymentEvidence, setPaymentEvidence] = useState(null);
  // Kept separate from the evidence file itself so typing a clarification
  // note doesn't get wiped if the store manager swaps the photo afterward.
  const [evidenceNote, setEvidenceNote] = useState('');
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');
  // A failure is shown as one, rather than in the same notice as a success.
  const [messageIsError, setMessageIsError] = useState(false);

  // Only lines that reach the invoice count toward it. A row with a rate but no
  // description was adding to the total while never appearing on the document,
  // so the printed figures could not be reconciled by hand.
  const billableItems = items.filter((item) => item.description.trim());
  const subtotal = billableItems.reduce((sum, item) => sum + (toNumber(item.rate) * toNumber(item.quantity)), 0);
  const itemDiscountTotal = billableItems.reduce((sum, item) => sum + lineDiscountAmount(item), 0);
  // A discount on the whole invoice comes off what is left after the item
  // discounts, and can never be more than that, so the invoice cannot go
  // below nothing. Everything after it (elite, store credit) works from what
  // remains.
  const afterItemDiscounts = Math.max(0, subtotal - itemDiscountTotal);
  const invoiceDiscountAmount = Math.round(lineDiscountAmount({
    rate: afterItemDiscounts,
    quantity: 1,
    discountMode: form.invoiceDiscountMode,
    discountPercent: form.invoiceDiscountPercent,
    discountAmount: form.invoiceDiscountAmount,
  }) * 100) / 100;
  // The elite discount follows the customer's membership rather than being
  // typed in — see the tier the customer is on, resolved below.
  const eliteDiscountAmount = Math.round(((afterItemDiscounts - invoiceDiscountAmount) * elitePercent) / 100);
  const availableStoreCredit = Math.max(0, toNumber(chosenCustomer?.storeCreditBalance));
  const maximumStoreCredit = Math.min(availableStoreCredit, Math.max(0, afterItemDiscounts - invoiceDiscountAmount - eliteDiscountAmount));
  const balanceDue = Math.max(afterItemDiscounts - invoiceDiscountAmount - eliteDiscountAmount - toNumber(form.storeCreditApplied), 0);
  // `balanceDue` is what the invoice comes to — the server stores it as the
  // invoice total. What is still owed is that less whatever the customer has
  // just handed over, and nothing used to subtract it: a fully paid invoice
  // showed, and emailed, the whole sum as outstanding.
  const amountPaidNow = form.paymentStatus === 'fully_paid'
    ? balanceDue
    : Math.min(toNumber(form.amountReceived), balanceDue);
  const outstanding = Math.max(balanceDue - amountPaidNow, 0);
  // An invoice that comes to nothing (everything discounted away, or covered by
  // store credit) owes nothing, so it reads Fully Paid by itself and has no
  // payment method or receipt to ask for.
  const comesToNothing = billableItems.length > 0 && balanceDue <= 0;
  // A bigger discount can leave less for store credit to cover than was typed;
  // credit is only ever taken for what the invoice actually needs.
  useEffect(() => {
    if (toNumber(form.storeCreditApplied) > maximumStoreCredit) {
      setForm((current) => ({ ...current, storeCreditApplied: maximumStoreCredit }));
    }
  }, [maximumStoreCredit]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!comesToNothing) return;
    setForm((current) => (current.paymentStatus === 'fully_paid' && !current.paymentMethod && !toNumber(current.amountReceived)
      ? current
      : { ...current, paymentStatus: 'fully_paid', paymentMethod: '', amountReceived: '' }));
  }, [comesToNothing]);

  // Keeps the chosen store real: the first one is picked once the list
  // arrives, and a store that has since been deleted or deactivated is dropped.
  useEffect(() => {
    if (!storesLoaded) return;
    setForm((current) => (stores.some((store) => store.key === current.store)
      ? current
      : { ...current, store: stores[0]?.key || '' }));
  }, [stores, storesLoaded]);

  const updateForm = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  // The invoice-level discount follows the same rule as a line's: what is typed
  // is kept as typed and the other unit is worked out from it for display.
  const updateInvoiceDiscount = (field, value) => {
    setForm((current) => {
      const next = { ...current, [field === 'discountMode' ? 'invoiceDiscountMode' : field === 'discountPercent' ? 'invoiceDiscountPercent' : 'invoiceDiscountAmount']: value };
      const base = Math.max(0, subtotal - itemDiscountTotal);
      if (next.invoiceDiscountMode === 'amount') {
        next.invoiceDiscountPercent = base > 0 ? Math.min((Math.max(toNumber(next.invoiceDiscountAmount), 0) / base) * 100, 100) : 0;
      } else {
        next.invoiceDiscountAmount = (base * Math.min(Math.max(toNumber(next.invoiceDiscountPercent), 0), 100)) / 100;
      }
      return next;
    });
  };

  // A store manager may know the discount either as a percent or as the
  // naira figure they've agreed with a customer. Whichever one they type
  // into is kept as-is; the other is back-computed so they never have to
  // do that maths by hand, and the server still only ever sees discountPercent.
  const updateItem = (index, field, value) => {
    setItems((current) => current.map((item, itemIndex) => {
      if (itemIndex !== index) return item;
      const next = { ...item, [field]: value };
      const gross = toNumber(next.rate) * toNumber(next.quantity);

      // Whatever unit the line is in, what was typed is kept exactly as typed;
      // the other unit is worked out from it for display only. Typing a figure
      // used to be turned into a rounded percentage, and that percentage (not
      // the figure) is what the invoice then printed. A figure larger than the
      // line is not clamped here, so typing never snaps back while Rate is
      // still being filled in — the line total floors at nothing instead.
      if (next.discountMode === 'amount') {
        next.discountPercent = gross > 0 ? Math.min((Math.max(toNumber(next.discountAmount), 0) / gross) * 100, 100) : 0;
      } else {
        next.discountAmount = (gross * Math.min(Math.max(toNumber(next.discountPercent), 0), 100)) / 100;
      }

      return { ...next, amount: Math.max(gross - lineDiscountAmount(next), 0) };
    }));
  };

  const addItem = () => {
    setItems((current) => [
      ...current,
      { id: invoiceItemSeed(), description: '', rate: 0, quantity: 1, discountMode: 'percent', discountPercent: 0, discountAmount: 0, amount: 0, note: '' },
    ]);
  };

  const removeItem = (index) => {
    setItems((current) => current.filter((_, itemIndex) => itemIndex !== index));
  };

  const invoicePayload = () => ({
    store: form.store,
    invoiceNumber: form.invoiceNumber,
    invoiceDate: form.invoiceDate,
    recipientEmail: form.customerEmail,
    createdByName: currentRole?.name || 'Store Manager',
    // The key, not the label. Sending "Fully Paid" where the server expects
    // "fully_paid" fell through its default and stored the invoice as part
    // paid — on the record and on the emailed invoice both.
    paymentStatus: form.paymentStatus,
    paymentMethod: form.paymentMethod,
    trackingToken: form.trackingToken,
    customer: {
      name: form.customerName,
      phone: form.customerPhone,
      // Only a real Customer row id — a picked customer who only exists as a
      // past invoice (id prefixed 'sent-', synthesised client-side) isn't one.
      ...(chosenCustomer?.id && !String(chosenCustomer.id).startsWith('sent-') ? { id: chosenCustomer.id } : {}),
    },
    items: items
      .filter((item) => item.description.trim())
      .map((item) => ({
        description: item.description,
        note: item.note,
        rate: toNumber(item.rate),
        quantity: toNumber(item.quantity),
        // The unit the line was entered in goes with it, so the invoice shows a
        // figure as a figure and a percentage as a percentage.
        discountMode: item.discountMode === 'amount' ? 'amount' : 'percent',
        discountPercent: Math.round(Math.min(Math.max(toNumber(item.discountPercent), 0), 100) * 10000) / 10000,
        discountAmount: Math.round(lineDiscountAmount(item) * 100) / 100,
        amount: Math.max(toNumber(item.rate) * toNumber(item.quantity) - lineDiscountAmount(item), 0),
      })),
    subtotal,
    // The discount on the whole invoice: as entered, and the naira it comes to.
    invoiceDiscountMode: form.invoiceDiscountMode === 'amount' ? 'amount' : 'percent',
    invoiceDiscountPercent: Math.round(Math.min(Math.max(toNumber(form.invoiceDiscountPercent), 0), 100) * 10000) / 10000,
    invoiceDiscountAmount,
    eliteDiscountAmount,
    storeCreditApplied: toNumber(form.storeCreditApplied),
    // Fully paid means the whole balance unless a smaller figure was typed.
    amountReceived: amountPaidNow,
    // What the document lists as the initial payment, so the preview matches
    // what will be sent. The record itself is built on the server.
    payments: amountPaidNow > 0 ? [{ amount: amountPaidNow, recordedAt: new Date().toISOString() }] : [],
    balanceDue,
    trackingUrl: form.trackingUrl || trackingUrlForToken(form.trackingToken),
    notes: form.notes.split('\n').map((note) => note.trim()).filter(Boolean),
    paymentEvidence: paymentEvidence ? {
      name: paymentEvidence.name,
      type: paymentEvidence.type,
      size: paymentEvidence.size,
      dataUrl: paymentEvidence.dataUrl,
      uploadedAt: paymentEvidence.uploadedAt,
      note: evidenceNote.trim(),
    } : null,
  });

  const evidenceRequired = !comesToNothing && form.paymentStatus && form.paymentStatus !== 'unpaid';
  const selectEvidence = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { setMessage('Payment evidence must be an image or screenshot.'); return; }
    if (file.size > 5 * 1024 * 1024) { setMessage('Payment evidence must be smaller than 5 MB.'); return; }
    compressedImageDataUrl(file, { maxEdge: 1800, quality: 0.85 })
      .then((dataUrl) => setPaymentEvidence({ name: file.name, type: file.type, size: file.size, dataUrl, uploadedAt: new Date().toISOString() }))
      .catch(() => setMessage('That image could not be read. Try another one.'));
  };

  const validateInvoice = () => {
    if (!form.store) return 'Choose a sending store. An Admin or Owner needs to add one if the list is empty.';
    if (!form.customerName.trim()) return 'Select a customer.';
    if (!isValidPhone(form.customerPhone)) return PHONE_ERROR;
    if (!items.some((item) => item.description.trim())) return 'Add at least one invoice item.';
    if (!form.paymentStatus) return 'Select a payment status.';
    const requestedCredit = toNumber(form.storeCreditApplied);
    if (requestedCredit > 0 && !chosenCustomer?.id) return 'Select a registered customer before applying store credit.';
    if (requestedCredit > availableStoreCredit) return `This customer only has ${money.format(availableStoreCredit)} in store credit.`;
    if (!comesToNothing && form.paymentStatus !== 'unpaid' && !form.paymentMethod) return 'Select a payment method for this payment.';
    if (evidenceRequired && !paymentEvidence) return 'Upload payment evidence for a partially or fully paid invoice.';
    // A part paid invoice with no figure is what left Accounts unable to
    // reconcile and production unable to tell whether it may start.
    const received = toNumber(form.amountReceived);
    if (form.paymentStatus === 'partial_paid' && received <= 0) {
      return 'Enter how much the customer paid.';
    }
    if (received > balanceDue) {
      return `That is more than the ${money.format(balanceDue)} this invoice comes to.`;
    }
    return '';
  };

  const previewInvoice = async () => {
    setMessage('');
    const validationMessage = validateInvoice();
    if (validationMessage) { setMessage(validationMessage); return; }
    const payload = invoicePayload();
    // Payment evidence can be several megabytes and is not shown in the
    // invoice document, so it should not delay a preview request.
    const previewPayload = { ...payload, paymentEvidence: null };
    const nextPreviewKey = JSON.stringify(previewPayload);
    setPreviewMode(true);
    setPreviewTab('invoice');
    if (previewHtml && previewKey === nextPreviewKey) return;
    setPreviewHtml('');
    setPreviewLoading(true);
    try {
      const response = await api.post('/oms/invoices/html-preview', previewPayload, {
        responseType: 'text',
      });
      setPreviewHtml(response.data);
      setPreviewKey(nextPreviewKey);
    } catch (error) {
      setMessage(error.response?.data?.message || error.message || 'Unable to preview invoice');
    } finally {
      setPreviewLoading(false);
    }
  };

  // "Save" raises the same invoice record — visible to Accounts, Production,
  // the Invoices list, everywhere — without attempting to email it. A
  // customer with no email yet, or a mail provider that's down, used to mean
  // the invoice couldn't be created at all rather than just not delivered.
  const sendInvoice = async (skipEmail = false) => {
    setSending(true);
    setMessage('');
    setMessageIsError(false);
    const validationMessage = validateInvoice();
    if (validationMessage) { setMessage(validationMessage); setMessageIsError(true); setSending(false); return; }

    try {
      const payload = invoicePayload();
      const response = await api.post('/oms/invoices/send-email', { ...payload, skipEmail });
      const serverInvoice = response.data?.data?.sentInvoice;
      const firstItem = payload.items[0] || {};
      onInvoiceSent(serverInvoice || {
        invoiceNumber: payload.invoiceNumber,
        customer: payload.customer.name,
        store: storeLabel(payload.store).replace(/\s+Store$/i, ''),
        createdBy: currentRole?.name || 'Store Manager',
        createdAt: new Intl.DateTimeFormat('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }).format(new Date()),
        total: payload.balanceDue,
        emailStatus: 'Sent',
        paymentStatus: paymentStatusLabels[payload.paymentStatus],
        paymentMethod: paymentMethodLabel(payload.paymentMethod),
        orderStatus: paymentStatusLabels[payload.paymentStatus],
        item: firstItem.description || '',
        pieces: firstItem.quantity || 1,
        // Set later, on the order sheet.
        deliveryDate: '',
        itemNote: firstItem.note || payload.notes?.[0] || '',
        trackingToken: payload.trackingToken,
        trackingUrl: payload.trackingUrl,
      });
      setMessage(response.data.message || (skipEmail ? 'Invoice saved' : 'Invoice email sent'));
      if (response.data?.data?.discountPending && !skipEmail) setMessageIsError(true);
    } catch (error) {
      const failure = error.response?.data;
      setMessageIsError(true);
      // The invoice was saved and only the email failed: list it, and say
      // what actually went wrong and what to do next.
      if (error.response?.status === 502 && failure?.data?.sentInvoice) {
        const reason = typeof failure.error === 'string' && failure.error.trim() ? ` Reason: ${failure.error.trim().replace(/[.\s]+$/, '')}.` : '';
        const notice = `${failure.message}.${reason} Use Resend Email on ${failure.data.invoiceNumber || 'the invoice'} to try again.`;
        onInvoiceSent(failure.data.sentInvoice, { notice });
        setMessage(notice);
      } else {
        setMessage(failure?.message || failure?.error || error.message || (skipEmail ? 'Unable to save invoice' : 'Unable to send invoice email'));
      }
    } finally {
      setSending(false);
    }
  };

  // A quick PDF of what's been filled in so far, without saving or sending
  // anything — the same document `html-preview` already builds for the
  // Preview screen, just reachable without leaving the form first.
  const [downloading, setDownloading] = useState(false);
  const downloadInvoiceDraft = async () => {
    setMessage('');
    const validationMessage = validateInvoice();
    if (validationMessage) { setMessage(validationMessage); return; }
    setDownloading(true);
    try {
      const response = await api.post('/oms/invoices/html-preview', invoicePayload(), { responseType: 'text' });
      await saveInvoicePdf(response.data, form.invoiceNumber);
    } catch (error) {
      setMessage(error.response?.data?.message || error.message || 'Unable to download invoice');
    } finally {
      setDownloading(false);
    }
  };

  if (previewMode) {
    return <div className="invoice-preview-page-v2">
      <header><button type="button" onClick={() => setPreviewMode(false)}>← &nbsp; Back to Invoice</button><div><small>INVOICE</small><strong>{form.invoiceNumber}</strong><Status>{previewLoading ? 'Preparing…' : 'Not Sent Yet'}</Status></div></header>
      <section className="invoice-preview-title"><div><h2>{previewTab === 'invoice' ? 'Invoice Preview' : 'Email Preview'}</h2><p>This is how your {previewTab === 'invoice' ? 'invoice' : 'email'} will appear to the customer.</p></div><nav><button className={previewTab === 'invoice' ? 'active' : ''} onClick={() => setPreviewTab('invoice')}>Invoice Preview</button><button className={previewTab === 'email' ? 'active' : ''} onClick={() => setPreviewTab('email')}>Email Preview</button></nav></section>
      {previewTab === 'invoice' ? <InvoiceDocumentPreview html={previewHtml} invoiceNumber={form.invoiceNumber} /> : <section className="email-preview-layout"><main><dl><dt>From:</dt><dd>The Way It Fits &lt;info@twif.com&gt;</dd><dt>To:</dt><dd>{form.customerEmail}</dd><dt>Subject:</dt><dd>Your twif Invoice {form.invoiceNumber}</dd></dl><article><div className="email-logo">twif</div><h2>Your Invoice is Ready</h2><p>Hello {form.customerName.split(' ')[0] || 'Customer'},</p><p>Thank you for choosing The Way It Fits. Your invoice has been prepared and is attached below.</p><section>{[['Invoice Number', form.invoiceNumber], [outstanding > 0 ? 'Amount Due' : 'Paid In Full', money.format(outstanding > 0 ? outstanding : balanceDue)], ['Delivery Date', 'To be confirmed'], ['Status', paymentStatusLabels[form.paymentStatus]]].map(([label,value]) => <span key={label}><small>{label}</small><strong>{value}</strong></span>)}</section><div>{/* These two are part of the picture of the email, not controls on this screen — clicking them here did nothing. */}<span>Download Invoice PDF</span><span>Track Your Order</span></div><h3>Order Summary</h3>{items.filter((item) => item.description).map((item) => <p className="email-order-line" key={item.id}><span>{item.description} × {item.quantity}</span><strong>{money.format(item.amount)}</strong></p>)}<p className="email-balance"><span>{outstanding > 0 ? 'Balance Due' : 'Paid In Full'}</span><strong>{money.format(outstanding > 0 ? outstanding : balanceDue)}</strong></p></article></main><aside><h3>Email Details</h3><dl><dt>Recipient</dt><dd>{form.customerEmail}</dd><dt>Subject</dt><dd>Your twif Invoice {form.invoiceNumber}</dd><dt>Attachment</dt><dd>{form.invoiceNumber}.pdf</dd><dt>Tracking Link</dt><dd>✓ Will be included</dd><dt>Payment Evidence</dt><dd>{paymentEvidence?.name || 'Not required'}</dd></dl></aside></section>}
      {message ? <div className={`invoice-message${messageIsError ? ' invoice-message-error' : ''}`}>{message}</div> : null}
      <footer><button type="button" onClick={() => setPreviewMode(false)}>Back</button><div><button disabled={previewLoading || !previewHtml || previewHtml.includes(PENDING_APPROVAL_MARK)} onClick={() => saveInvoicePdf(previewHtml, form.invoiceNumber)}>⇩ &nbsp; Download PDF</button><button onClick={() => setPreviewTab('email')}>✉ &nbsp; Preview Email</button><button className="primary-action" onClick={() => sendInvoice(false)} disabled={sending}>{sending ? 'Sending…' : '➤  Send Invoice'}</button></div></footer>
    </div>;
  }

  return (
    <div className="os-page">
      <div className="store-detail-toolbar">
        <button type="button" onClick={onCancel}>← &nbsp; Back to Invoices</button>
      </div>
      <div className="os-page-header">
        <div className="os-page-title">
          <FileText size={22} strokeWidth={1.5} style={{ color: '#c97b08', flexShrink: 0 }} />
          <div>
            <h2>New Invoice</h2>
            <p>Create and send a customer invoice</p>
          </div>
        </div>
        {form.customerName && (
          <div className="os-linked-badge">
            <CheckCircle size={13} />
            Billing <strong>{form.customerName}</strong>
          </div>
        )}
      </div>

      <div className="os-layout">
        <form className="os-form" onSubmit={(e) => { e.preventDefault(); sendInvoice(); }}>

          {/* Step 1: Customer Info */}
          <div className="os-card">
            <div className="os-card-head">
              <span className="os-step-num">1</span>
              <div><strong>Customer Info</strong><p>Search or enter the customer details and sending store</p></div>
              <Users size={16} strokeWidth={1.5} className="os-card-icon" />
            </div>
            <div className="os-card-body os-grid-2">
              <label className="os-field">
                <span>Customer Name</span>
                <div className="customer-search-wrap" ref={customerSuggestionsRef} style={{ position: 'relative' }}>
                  <input
                    style={{ width: '100%', padding: '10px 12px', border: '1px solid #ddd5c8', borderRadius: 8, fontSize: 14, outline: 'none', boxSizing: 'border-box' }}
                    value={form.customerName}
                    onChange={(event) => {
                      updateForm('customerName', event.target.value);
                      setCustomerSearch(event.target.value);
                      if (chosenCustomer && event.target.value !== chosenCustomer.fullName) {
                        setChosenCustomer(null);
                        updateForm('storeCreditApplied', 0);
                      }
                    }}
                    onFocus={(event) => setCustomerSearch(event.target.value)}
                    placeholder="Search or type customer name…"
                    autoComplete="off"
                  />
                  {customerSearch.trim() && customerSuggestions.length > 0 && (
                    <div className="customer-suggestions">
                      {customerSuggestions.map((customer) => (
                        <button type="button" key={customer.id} onMouseDown={() => selectCustomer(customer)}>
                          <strong>{customer.fullName}</strong>
                          <small>{customer.phone || customer.email || ''}</small>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </label>
              <label className="os-field">
                <span>Customer Phone *</span>
                <input type="tel" inputMode="tel" pattern={PHONE_PATTERN} maxLength={PHONE_MAX_LENGTH} value={form.customerPhone} onChange={(event) => updateForm('customerPhone', phoneDigits(event.target.value))} placeholder="e.g. 08012345678 or +442071234567" title={PHONE_ERROR} required />
              </label>
              <label className="os-field os-field-full">
                <span>Customer Email</span>
                <input type="email" value={form.customerEmail} onChange={(event) => updateForm('customerEmail', event.target.value)} placeholder="customer@email.com" />
              </label>
              <label className="os-field">
                <span>Sending Store</span>
                <select value={form.store} onChange={(event) => updateForm('store', event.target.value)} disabled={!stores.length}>
                  {!stores.length ? <option value="">{storesLoaded ? 'No stores yet — an Admin or Owner must add one' : 'Loading stores…'}</option> : null}
                  {stores.map((store) => <option key={store.key} value={store.key}>{store.name}</option>)}
                </select>
              </label>
              <label className="os-field">
                <span>Invoice Number</span>
                <input value={form.invoiceNumber} readOnly style={{ background: '#faf7f3', color: '#8a7a6a', cursor: 'default' }} />
              </label>
            </div>
          </div>

          {/* Step 2: Invoice Items */}
          <div className="os-card">
            <div className="os-card-head">
              <span className="os-step-num">2</span>
              <div><strong>Invoice Items</strong><p>Add items, rates, quantities and optional notes</p></div>
              <Tag size={16} strokeWidth={1.5} className="os-card-icon" />
            </div>
            <div className="os-card-body" style={{ gap: 12 }}>
              {items.map((item, index) => (
                <div key={item.id} className="invoice-item-row" style={{ border: '1px solid #eee5da', borderRadius: 10, padding: '14px 16px', background: '#faf7f3', display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {/* Five columns fit a desktop and nothing else — on a phone the
                      description shrank to about six characters and the headings
                      ran into each other. The widths now live in the stylesheet. */}
                  <div className="invoice-item-fields">
                    <label className="os-field">
                      <span>Description</span>
                      <input value={item.description} onChange={(event) => updateItem(index, 'description', event.target.value)} placeholder="e.g. Three-piece suit" />
                    </label>
                    <label className="os-field">
                      <span>Rate (₦)</span>
                      <input type="number" value={item.rate} onChange={(event) => updateItem(index, 'rate', event.target.value)} />
                    </label>
                    <label className="os-field">
                      <span>Qty</span>
                      <input type="number" min="1" value={item.quantity} onChange={(event) => updateItem(index, 'quantity', event.target.value)} />
                    </label>
                    <DiscountField item={item} onChange={(field, value) => updateItem(index, field, value)} />
                    <label className="os-field">
                      <span>Amount</span>
                      <input readOnly value={money.format(toNumber(item.amount))} style={{ background: '#faf7f3', fontWeight: 700, color: '#1a1611', cursor: 'default' }} />
                    </label>
                  </div>
                  <div className="invoice-item-note-row">
                    <label className="os-field">
                      <span>Item Note <em style={{ fontWeight: 400, fontSize: 10, textTransform: 'none' }}>(optional)</em></span>
                      <input value={item.note} onChange={(event) => updateItem(index, 'note', event.target.value)} placeholder="Delivery date, style details…" />
                    </label>
                    <button type="button" onClick={() => removeItem(index)} disabled={items.length === 1}
                      style={{ padding: '10px 14px', background: items.length === 1 ? '#faf7f3' : '#fff5f0', border: '1px solid', borderColor: items.length === 1 ? '#eee5da' : '#f3d5cc', borderRadius: 8, color: items.length === 1 ? '#b0a090' : '#8a3520', cursor: items.length === 1 ? 'default' : 'pointer', fontSize: 12, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                      <Trash2 size={13} /> Remove
                    </button>
                  </div>
                </div>
              ))}
              <button type="button" onClick={addItem}
                style={{ padding: '10px 16px', border: '1px dashed #ddd5c8', borderRadius: 8, background: '#fff', color: '#c97b08', cursor: 'pointer', fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6, width: '100%', justifyContent: 'center' }}>
                <Plus size={14} /> Add Item
              </button>
            </div>
          </div>

          {/* Step 3: Pricing & Payment */}
          <div className="os-card">
            <div className="os-card-head">
              <span className="os-step-num">3</span>
              <div><strong>Pricing &amp; Payment</strong><p>Set payment status, method and apply any discounts</p></div>
              <CreditCard size={16} strokeWidth={1.5} className="os-card-icon" />
            </div>
            <div className="os-card-body os-grid-2">
              <label className="os-field">
                <span>Payment Status <span style={{ color: '#d62828' }}>*</span></span>
                <select
                  value={form.paymentStatus}
                  disabled={comesToNothing}
                  title={comesToNothing ? 'This invoice comes to nothing, so it is fully paid' : undefined}
                  onChange={(event) => {
                    const nextStatus = event.target.value;
                    updateForm('paymentStatus', nextStatus);
                    // An unpaid invoice has no settlement to speak of, so a method
                    // chosen before switching back to Unpaid must not linger and
                    // reach the server as if the invoice had been paid that way.
                    if (nextStatus === 'unpaid') updateForm('paymentMethod', '');
                  }}
                >
                  <option value="" disabled>— Select status —</option>
                  <option value="unpaid">Unpaid</option>
                  <option value="partial_paid">Partial Paid</option>
                  <option value="fully_paid">Fully Paid</option>
                </select>
                {comesToNothing ? <small style={{ fontSize: 11, fontWeight: 400, textTransform: 'none', letterSpacing: 0, color: '#2a7d4f' }}>The total is ₦0, so this invoice is fully paid and needs no payment method or receipt.</small> : null}
              </label>
              {/* Payment method describes how an invoice was settled, so it only
                  makes sense once the invoice is being raised as already paid
                  (in full or in part) — same rule as Amount Received below. */}
              {!comesToNothing && form.paymentStatus && form.paymentStatus !== 'unpaid' ? (
                <label className="os-field">
                  <span>Payment Method <span style={{ color: '#d62828' }}>*</span></span>
                  <select required value={form.paymentMethod} onChange={(event) => updateForm('paymentMethod', event.target.value)}>
                    <option value="" disabled>— Select method —</option>
                    <option value="transfer">Transfer</option>
                    <option value="card">Card</option>
                    <option value="pos">POS</option>
                    <option value="check">Check</option>
                    <option value="cash">Cash</option>
                  </select>
                </label>
              ) : null}
              {/* There was nowhere to write down what the customer paid, so an
                  invoice could say "part paid" with no figure behind it. An
                  unpaid invoice has no amount to record, so the field only
                  makes sense once some payment status is selected. */}
              {!comesToNothing && form.paymentStatus && form.paymentStatus !== 'unpaid' ? (
                <label className="os-field">
                  <span>Amount Received (₦){form.paymentStatus === 'partial_paid' ? <span style={{ color: '#d62828' }}> *</span> : null}</span>
                  {/* Fully paid means paid in full — the figure is the invoice
                      total, not something typed in that could disagree with it. */}
                  <input
                    type="number"
                    min="0"
                    max={balanceDue}
                    value={form.paymentStatus === 'fully_paid' ? balanceDue : form.amountReceived}
                    onChange={(event) => updateForm('amountReceived', event.target.value)}
                    disabled={form.paymentStatus === 'fully_paid'}
                    placeholder={form.paymentStatus === 'fully_paid' ? String(balanceDue) : '0'}
                  />
                </label>
              ) : null}
              <label className="os-field">
                <span>Store Credit Applied (₦)</span>
                <input
                  type="number"
                  min="0"
                  max={maximumStoreCredit}
                  value={form.storeCreditApplied}
                  disabled={!chosenCustomer || availableStoreCredit <= 0}
                  onChange={(event) => updateForm('storeCreditApplied', Math.min(Math.max(toNumber(event.target.value), 0), maximumStoreCredit))}
                />
                <small style={{ fontSize: 11, fontWeight: 400, textTransform: 'none', letterSpacing: 0, color: '#8a7a6a' }}>
                  {!chosenCustomer
                    ? 'Select a registered customer first.'
                    : availableStoreCredit > 0
                      ? `${money.format(availableStoreCredit)} available`
                      : 'This customer has no store credit.'}
                </small>
              </label>
              <label className="os-field">
                <span>Invoice Date</span>
                <input type="date" value={form.invoiceDate} onChange={(event) => updateForm('invoiceDate', event.target.value)} />
              </label>
              {evidenceRequired ? (
                <label className="os-field os-field-full">
                  <span>Payment Evidence <span style={{ color: '#d62828' }}>*</span></span>
                  <div style={{ border: '1px dashed #ddd5c8', borderRadius: 8, padding: 14, background: '#faf7f3' }}>
                    {/* iOS offers Take Photo alongside the library from a
                        single input; Android often shows only the library, so
                        the camera was unreachable at the counter. Two explicit
                        choices behave the same way on both. */}
                    <div className="evidence-picker">
                      <label>
                        <Camera size={14} strokeWidth={1.8} />
                        Take a photo
                        <input type="file" accept="image/*" capture="environment" onChange={selectEvidence} />
                      </label>
                      <label>
                        <Image size={14} strokeWidth={1.8} />
                        Choose a file
                        <input type="file" accept="image/*" onChange={selectEvidence} />
                      </label>
                    </div>
                    {paymentEvidence && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 10 }}>
                        <img src={paymentEvidence.dataUrl} alt="Payment evidence preview" style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 6, border: '1px solid #eee5da' }} />
                        <span style={{ fontSize: 12, color: '#5a4e42', flex: 1 }}>{paymentEvidence.name}</span>
                        <button type="button" onClick={() => { setPaymentEvidence(null); setEvidenceNote(''); }} style={{ padding: '4px 10px', border: '1px solid #f3d5cc', borderRadius: 6, background: '#fff5f0', color: '#8a3520', fontSize: 11, cursor: 'pointer' }}>Remove</button>
                      </div>
                    )}
                    {!paymentEvidence && <p style={{ fontSize: 12, color: '#8a7a6a', marginTop: 6, marginBottom: 0 }}>Upload a receipt screenshot or payment photo (max 5 MB)</p>}
                    {/* A photo alone can't say "this only covers the deposit"
                        or "the rest was paid in cash" — Accounts sees this
                        alongside the image when reviewing the evidence. */}
                    {paymentEvidence && (
                      <textarea
                        value={evidenceNote}
                        onChange={(event) => setEvidenceNote(event.target.value)}
                        placeholder="Optional note for Accounts about this evidence — e.g. covers a deposit only, split across two transfers…"
                        rows={2}
                        style={{ width: '100%', marginTop: 10, padding: '8px 10px', border: '1px solid #ddd5c8', borderRadius: 6, fontSize: 12, color: '#1a1611', fontFamily: 'inherit', resize: 'vertical', boxSizing: 'border-box' }}
                      />
                    )}
                  </div>
                </label>
              ) : (
                <div className="os-field-full" style={{ padding: '10px 14px', background: '#faf7f3', borderRadius: 8, fontSize: 12, color: '#8a7a6a', border: '1px solid #eee5da' }}>
                  No payment evidence required for an unpaid invoice.
                </div>
              )}
            </div>
          </div>

          {/* Step 4: Notes & Tracking */}
          <div className="os-card">
            <div className="os-card-head">
              <span className="os-step-num">4</span>
              <div><strong>Notes &amp; Tracking</strong><p>Additional notes included in the invoice email</p></div>
              <Edit2 size={16} strokeWidth={1.5} className="os-card-icon" />
            </div>
            <div className="os-card-body">
              <label className="os-field os-field-full invoice-notes-field">
                <span>Invoice Notes</span>
                <textarea value={form.notes} onChange={(event) => updateForm('notes', event.target.value)} rows={4} />
              </label>
              <label className="os-field os-field-full">
                <span>Tracking Link</span>
                <input readOnly value={trackingUrlForToken(form.trackingToken)} style={{ background: '#faf7f3', color: '#8a7a6a', cursor: 'default', fontSize: 12 }} />
              </label>
            </div>
          </div>

          {message ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 16px', borderRadius: 8, background: /sent|saved/i.test(message) ? '#f0faf4' : '#fff5f0', border: '1px solid', borderColor: /sent|saved/i.test(message) ? '#c3e8d4' : '#f3d5cc', fontSize: 13, color: /sent|saved/i.test(message) ? '#2a7d4f' : '#8a3520' }}>
              {/sent|saved/i.test(message) ? <CheckCircle size={15} /> : <AlertCircle size={15} />}
              <span>{message}</span>
            </div>
          ) : null}

          {/* Save keeps the invoice off the customer's inbox entirely — for
              when the email isn't known yet, or a receipt is being handed
              over in person instead. Download is a quick look at the
              document without saving or sending anything. */}
          <div className="invoice-create-actions">
            <button
              type="button"
              onClick={() => sendInvoice(true)}
              disabled={sending || downloading}
              style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '13px 16px', border: '1px solid #ddd5c8', borderRadius: 10, background: '#fff', color: '#1a1611', fontSize: 14, fontWeight: 700, cursor: sending || downloading ? 'not-allowed' : 'pointer', fontFamily: 'inherit' }}
            >
              <Save size={16} strokeWidth={2} />
              {sending ? 'Saving…' : 'Save'}
            </button>
            <button
              type="button"
              onClick={downloadInvoiceDraft}
              disabled={sending || downloading}
              style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '13px 16px', border: '1px solid #ddd5c8', borderRadius: 10, background: '#fff', color: '#1a1611', fontSize: 14, fontWeight: 700, cursor: sending || downloading ? 'not-allowed' : 'pointer', fontFamily: 'inherit' }}
            >
              <Download size={16} strokeWidth={2} />
              {downloading ? 'Preparing…' : 'Download'}
            </button>
            <button className="os-release-btn" type="submit" disabled={sending || downloading} style={{ flex: 1 }}>
              <CheckCircle size={17} strokeWidth={2} />
              {sending ? 'Sending…' : 'Send'}
            </button>
          </div>
        </form>

        {/* Sidebar */}
        <aside className="os-sidebar">
          <div className="os-summary-card">
            <header>
              <FileText size={14} strokeWidth={1.5} />
              <h3>Invoice Preview</h3>
            </header>
            {/* A discount on the whole invoice, taken after the item discounts.
                The per-item discounts above are unchanged. */}
            <div className="invoice-discount-block" style={{ marginBottom: 12, paddingBottom: 12, borderBottom: '1px solid #eee5da' }}>
              <DiscountField
                label="Invoice discount"
                item={{ rate: afterItemDiscounts, quantity: 1, discountMode: form.invoiceDiscountMode, discountPercent: form.invoiceDiscountPercent, discountAmount: form.invoiceDiscountAmount }}
                onChange={updateInvoiceDiscount}
              />
            </div>
            <dl>
              <dt>Invoice #</dt>
              <dd style={{ fontFamily: 'monospace', fontSize: 11 }}>{form.invoiceNumber}</dd>
              <dt>Store</dt>
              <dd>{storeLabel(form.store)}</dd>
              <dt>Bill To</dt>
              <dd>{form.customerName || <span className="os-empty">—</span>}</dd>
              <dt>Email</dt>
              <dd style={{ fontSize: 11 }}>{form.customerEmail || <span className="os-empty">Not set</span>}</dd>
              <dt>Payment</dt>
              <dd><Status>{paymentStatusLabels[form.paymentStatus] || '—'}</Status></dd>
              <dt>Method</dt>
              <dd>{form.paymentMethod ? paymentMethodLabel(form.paymentMethod) : <span className="os-empty">—</span>}</dd>
              <dt>Subtotal</dt>
              <dd>{money.format(subtotal)}</dd>
              {itemDiscountTotal > 0 && <><dt>Item discounts</dt><dd style={{ color: '#2a7d4f' }}>-{money.format(itemDiscountTotal)}</dd></>}
              {invoiceDiscountAmount > 0 && <><dt>Invoice discount{form.invoiceDiscountMode === 'percent' && toNumber(form.invoiceDiscountPercent) > 0 ? ` (${Number(toNumber(form.invoiceDiscountPercent).toFixed(2))}%)` : ''}</dt><dd style={{ color: '#2a7d4f' }}>-{money.format(invoiceDiscountAmount)}</dd></>}
              {eliteDiscountAmount > 0 && <><dt>Elite discount</dt><dd style={{ color: '#2a7d4f' }}>-{money.format(eliteDiscountAmount)}</dd></>}
              {toNumber(form.storeCreditApplied) > 0 && <><dt>Store credit</dt><dd style={{ color: '#2a7d4f' }}>-{money.format(toNumber(form.storeCreditApplied))}</dd></>}
              {amountPaidNow > 0 && <><dt>Invoice total</dt><dd>{money.format(balanceDue)}</dd></>}
              {amountPaidNow > 0 && <><dt>Amount paid</dt><dd style={{ color: '#2a7d4f' }}>-{money.format(amountPaidNow)}</dd></>}
            </dl>
            <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid #eee5da', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 11, textTransform: 'uppercase', color: '#8a7a6a', letterSpacing: '0.06em', fontWeight: 700 }}>{outstanding > 0 ? 'Balance Due' : 'Paid In Full'}</span>
              <strong style={{ fontSize: 18, color: '#1a1611' }}>{money.format(outstanding > 0 ? outstanding : balanceDue)}</strong>
            </div>
          </div>
          <button type="button" onClick={previewInvoice}
            style={{ width: '100%', padding: '10px 16px', border: '1px solid #ddd5c8', borderRadius: 10, background: '#fff', color: '#5a4e42', fontSize: 13, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
            <Eye size={14} /> Preview Invoice
          </button>
          {previewHtml && (
            <iframe className="invoice-preview-frame" title="Invoice email preview" srcDoc={previewHtml} style={{ width: '100%', height: 200, border: '1px solid #eee5da', borderRadius: 10, marginTop: 4 }} />
          )}
          <div className="os-sidebar-note">
            <AlertCircle size={13} strokeWidth={1.5} />
            <p>Customer will receive an email with the invoice PDF and order tracking link.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function PaymentsView({ sentInvoices = [], onApproveInvoice, releasePercent }) {
  const invoiceQueue = sentInvoices;
  const [approvalFilter, setApprovalFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [actionNotice, setActionNotice] = useState('');
  const approveWithFeedback = async (invoice) => {
    setActionNotice('');
    try {
      await onApproveInvoice?.(invoice.invoiceNumber, 'Approved');
    } catch (error) {
      setActionNotice(error.response?.data?.message || 'That invoice could not be approved.');
    }
  };
  const pendingCount = invoiceQueue.filter((invoice) => invoiceApprovalStatus(invoice) === 'Pending Accounts').length;
  const approvedCount = invoiceQueue.filter(isInvoiceApproved).length;
  const partialCount = invoiceQueue.filter((invoice) => invoice.paymentStatus === 'Partial Paid').length;
  const completedCount = invoiceQueue.filter((invoice) => invoice.paymentStatus === 'Fully Paid').length;
  const paymentKpiRef = useRef(null);
  const [activePaymentKpiDot, setActivePaymentKpiDot] = useState(0);
  const PAYMENT_KPI_COUNT = 4;
  const handlePaymentKpiScroll = () => {
    if (!paymentKpiRef.current) return;
    const { scrollLeft, scrollWidth } = paymentKpiRef.current;
    setActivePaymentKpiDot(Math.round(scrollLeft / (scrollWidth / PAYMENT_KPI_COUNT)));
  };
  const totalValue = invoiceQueue.reduce((sum, invoice) => sum + toNumber(invoice.total), 0);
  const paidValue = invoiceQueue.filter((invoice) => invoice.paymentStatus === 'Fully Paid').reduce((sum, invoice) => sum + toNumber(invoice.total), 0);
  const filteredQueue = invoiceQueue.filter((invoice) => {
    const approvalMatches = approvalFilter === 'all'
      || (approvalFilter === 'pending' && invoiceApprovalStatus(invoice) === 'Pending Accounts')
      || (approvalFilter === 'approved' && isInvoiceApproved(invoice));
    const paymentMatches = paymentFilter === 'all'
      || (paymentFilter === 'partial' && invoice.paymentStatus === 'Partial Paid')
      || (paymentFilter === 'completed' && invoice.paymentStatus === 'Fully Paid');
    return approvalMatches && paymentMatches;
  });

  const outstandingValue = invoiceQueue.reduce((sum, inv) => {
    if (inv.paymentStatus === 'Fully Paid') return sum;
    const paid = toNumber(inv.paid || inv.amountPaid || (inv.paymentStatus === 'Partial Paid' ? toNumber(inv.total) / 2 : 0));
    return sum + Math.max(toNumber(inv.total) - paid, 0);
  }, 0);

  return (
    <div className="os-page">
      <div className="os-page-header">
        <div className="os-page-title">
          <CreditCard size={22} strokeWidth={1.5} style={{ color: '#c97b08', flexShrink: 0 }} />
          <div>
            <h2>Payments</h2>
            <p>Invoice approval queue and payment tracking</p>
          </div>
        </div>
      </div>

      {actionNotice ? (
        <p style={{ margin: 0, fontSize: 13, color: '#8a3520', background: '#fff5f0', border: '1px solid #f0c8b8', borderRadius: 8, padding: '10px 14px' }}>
          {actionNotice}
        </p>
      ) : null}

      {/* KPI row */}
      <div className="os-kpi-row" style={{ gap: 14 }}>
        {[
          { label: 'Total Revenue', value: money.format(totalValue), detail: `${invoiceQueue.length} invoices`, icon: <TrendingUp size={16} />, color: '#c97b08' },
          { label: 'Fully Paid', value: money.format(paidValue), detail: `${completedCount} invoices`, icon: <CheckCircle size={16} />, color: '#2a7d4f' },
          { label: 'Partial Paid', value: String(partialCount), detail: 'Outstanding balances', icon: <Clock size={16} />, color: '#7a6030' },
          { label: 'Outstanding', value: money.format(outstandingValue), detail: 'Awaiting collection', icon: <AlertCircle size={16} />, color: '#8a3520' },
        ].map(({ label, value, detail, icon, color }) => (
          <div key={label} className="os-card" style={{ padding: '16px 18px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <span style={{ fontSize: 11, textTransform: 'uppercase', color: '#8a7a6a', letterSpacing: '0.06em', fontWeight: 700 }}>{label}</span>
              <span style={{ color }}>{icon}</span>
            </div>
            <div style={{ fontSize: 20, fontWeight: 700, color: '#1a1611', marginBottom: 2 }}>{value}</div>
            <div style={{ fontSize: 11, color: '#8a7a6a' }}>{detail}</div>
          </div>
        ))}
      </div>

      {/* Payment Queue Table */}
      <div className="os-card">
        <div className="os-card-head">
          <CreditCard size={16} strokeWidth={1.5} style={{ color: '#c0a87a' }} />
          <div><strong>Payment Approval Queue</strong><p>{filteredQueue.length} invoices shown</p></div>
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
            <select value={approvalFilter} onChange={(event) => setApprovalFilter(event.target.value)}
              style={{ padding: '7px 12px', border: '1px solid #ddd5c8', borderRadius: 8, fontSize: 12, color: '#5a4e42', background: '#fff', cursor: 'pointer', outline: 'none' }}>
              <option value="all">All approvals ({invoiceQueue.length})</option>
              <option value="pending">Pending ({pendingCount})</option>
              <option value="approved">Approved ({approvedCount})</option>
            </select>
            <select value={paymentFilter} onChange={(event) => setPaymentFilter(event.target.value)}
              style={{ padding: '7px 12px', border: '1px solid #ddd5c8', borderRadius: 8, fontSize: 12, color: '#5a4e42', background: '#fff', cursor: 'pointer', outline: 'none' }}>
              <option value="all">All payments ({invoiceQueue.length})</option>
              <option value="partial">Partial ({partialCount})</option>
              <option value="completed">Completed ({completedCount})</option>
            </select>
          </div>
        </div>

        {/* Approval tabs */}
        <div style={{ display: 'flex', gap: 0, borderBottom: '1px solid #eee5da', padding: '0 18px' }}>
          {[
            { key: 'all', label: `All (${invoiceQueue.length})` },
            { key: 'pending', label: `Pending (${pendingCount})` },
            { key: 'approved', label: `Approved (${approvedCount})` },
          ].map(({ key, label }) => (
            <button key={key} type="button" onClick={() => setApprovalFilter(key)}
              style={{ padding: '10px 14px', border: 'none', borderBottom: approvalFilter === key ? '2px solid #c97b08' : '2px solid transparent', background: 'none', fontSize: 13, fontWeight: approvalFilter === key ? 700 : 400, color: approvalFilter === key ? '#1a1611' : '#8a7a6a', cursor: 'pointer', marginBottom: -1 }}>
              {label}
            </button>
          ))}
        </div>

        {/* Desktop table */}
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                {['Invoice', 'Customer', 'Store', 'Total', 'Paid', 'Balance', 'Method', 'Date', 'Status', 'Actions'].map((col) => (
                  <th key={col} style={{ textAlign: 'left', padding: '11px 14px', fontSize: 11, textTransform: 'uppercase', color: '#8a7a6a', letterSpacing: '0.08em', background: '#faf7f3', borderBottom: '1px solid #eee5da', whiteSpace: 'nowrap' }}>{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredQueue.length > 0 ? filteredQueue.map((invoice) => {
                const paidAmt = toNumber(invoice.paid || invoice.amountPaid || (invoice.paymentStatus === 'Fully Paid' ? invoice.total : invoice.paymentStatus === 'Partial Paid' ? toNumber(invoice.total) / 2 : 0));
                const balance = Math.max(toNumber(invoice.total) - paidAmt, 0);
                return (
                  <tr key={invoice.invoiceNumber} style={{ borderBottom: '1px solid #f3ede5' }}
                    onMouseEnter={e => e.currentTarget.style.background = '#faf7f3'}
                    onMouseLeave={e => e.currentTarget.style.background = ''}>
                    <td style={{ padding: '12px 14px', fontSize: 13 }}>
                      <strong style={{ fontFamily: 'monospace', fontSize: 11, color: '#c97b08' }}>{invoice.invoiceNumber}</strong>
                    </td>
                    <td style={{ padding: '12px 14px', fontSize: 13 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ width: 28, height: 28, borderRadius: '50%', background: '#f3ede5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700, color: '#5a4e42', flexShrink: 0 }}>
                          {(invoice.customer || '').split(' ').map(p => p[0]).join('').slice(0, 2)}
                        </span>
                        <span style={{ fontWeight: 600, color: '#1a1611' }}>{invoice.customer}</span>
                      </div>
                    </td>
                    <td style={{ padding: '12px 14px', fontSize: 13, color: '#5a4e42' }}>{invoice.store}</td>
                    <td style={{ padding: '12px 14px', fontSize: 13 }}><strong>{money.format(invoice.total)}</strong></td>
                    <td style={{ padding: '12px 14px', fontSize: 13, color: '#2a7d4f', fontWeight: 600 }}>{money.format(paidAmt)}</td>
                    <td style={{ padding: '12px 14px', fontSize: 13, color: balance > 0 ? '#8a3520' : '#2a7d4f', fontWeight: 600 }}>{balance > 0 ? money.format(balance) : '—'}</td>
                    <td style={{ padding: '12px 14px', fontSize: 13, color: '#5a4e42' }}>{invoice.paymentMethod || '—'}</td>
                    <td style={{ padding: '12px 14px', fontSize: 13, color: '#8a7a6a', whiteSpace: 'nowrap' }}>
                      {invoice.createdAt ? new Date(invoice.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
                    </td>
                    <td style={{ padding: '12px 14px', fontSize: 13 }}><Status>{invoiceApprovalStatus(invoice)}</Status></td>
                    <td style={{ padding: '12px 14px', fontSize: 13 }}>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" onClick={() => onApproveInvoice?.(invoice.invoiceNumber, 'Flagged')}
                          style={{ padding: '5px 10px', border: '1px solid #ddd5c8', borderRadius: 6, background: '#fff', color: '#7a6030', fontSize: 12, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}>
                          <AlertCircle size={11} /> Flag
                        </button>
                        <button type="button" onClick={() => approveWithFeedback(invoice)} disabled={isInvoiceApproved(invoice) || !canApproveInvoice(invoice, releasePercent)}
                          title={!isInvoiceApproved(invoice) && !canApproveInvoice(invoice, releasePercent) ? (discountHoldsApproval(invoice) || `Needs ${releasePercent ?? DEFAULT_RELEASE_PERCENT}% paid before it can be approved`) : undefined}
                          style={{ padding: '5px 10px', border: '1px solid', borderColor: isInvoiceApproved(invoice) ? '#c3e8d4' : '#1a1611', borderRadius: 6, background: isInvoiceApproved(invoice) ? '#f0faf4' : '#1a1611', color: isInvoiceApproved(invoice) ? '#2a7d4f' : '#fff', fontSize: 12, fontWeight: 600, cursor: isInvoiceApproved(invoice) ? 'default' : 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}>
                          <CheckCircle size={11} /> {isInvoiceApproved(invoice) ? 'Approved' : 'Approve'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              }) : (
                <tr>
                  <td colSpan={10} style={{ textAlign: 'center', padding: '40px 20px', color: '#8a7a6a', fontSize: 13 }}>
                    No invoices match the selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile cards */}
        <div className="payments-mobile-list" style={{ display: 'none' }}>
          {filteredQueue.map((invoice) => {
            const paidAmt = toNumber(invoice.paid || invoice.amountPaid || (invoice.paymentStatus === 'Fully Paid' ? invoice.total : invoice.paymentStatus === 'Partial Paid' ? toNumber(invoice.total) / 2 : 0));
            const balance = Math.max(toNumber(invoice.total) - paidAmt, 0);
            return (
              <div key={invoice.invoiceNumber} style={{ padding: '14px 16px', borderBottom: '1px solid #f3ede5' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                  <div>
                    <div style={{ fontSize: 10, fontFamily: 'monospace', color: '#c97b08', marginBottom: 2 }}>{invoice.invoiceNumber}</div>
                    <div style={{ fontWeight: 700, fontSize: 14, color: '#1a1611' }}>{invoice.customer}</div>
                    <div style={{ fontSize: 12, color: '#8a7a6a' }}>{invoice.store}</div>
                  </div>
                  <Status>{invoiceApprovalStatus(invoice)}</Status>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, paddingTop: 8, borderTop: '1px solid #f3ede5', marginBottom: 10 }}>
                  <div><div style={{ fontSize: 11, textTransform: 'uppercase', color: '#b0a090', letterSpacing: '0.06em' }}>Total</div><div style={{ fontWeight: 700, fontSize: 13 }}>{money.format(invoice.total)}</div></div>
                  <div><div style={{ fontSize: 11, textTransform: 'uppercase', color: '#b0a090', letterSpacing: '0.06em' }}>Paid</div><div style={{ fontWeight: 700, fontSize: 13, color: '#2a7d4f' }}>{money.format(paidAmt)}</div></div>
                  <div><div style={{ fontSize: 11, textTransform: 'uppercase', color: '#b0a090', letterSpacing: '0.06em' }}>Balance</div><div style={{ fontWeight: 700, fontSize: 13, color: balance > 0 ? '#8a3520' : '#2a7d4f' }}>{balance > 0 ? money.format(balance) : '—'}</div></div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" onClick={() => onApproveInvoice?.(invoice.invoiceNumber, 'Flagged')}
                    style={{ flex: 1, padding: '8px', border: '1px solid #ddd5c8', borderRadius: 6, background: '#fff', color: '#7a6030', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
                    Flag
                  </button>
                  <button type="button" onClick={() => approveWithFeedback(invoice)} disabled={isInvoiceApproved(invoice) || !canApproveInvoice(invoice, releasePercent)}
                    style={{ flex: 2, padding: '8px', border: '1px solid', borderColor: isInvoiceApproved(invoice) ? '#c3e8d4' : '#1a1611', borderRadius: 6, background: isInvoiceApproved(invoice) ? '#f0faf4' : '#1a1611', color: isInvoiceApproved(invoice) ? '#2a7d4f' : '#fff', fontSize: 12, fontWeight: 600, cursor: isInvoiceApproved(invoice) ? 'default' : 'pointer' }}>
                    {isInvoiceApproved(invoice) ? 'Approved' : 'Approve Payment'}
                  </button>
                </div>
              </div>
            );
          })}
          {!filteredQueue.length && (
            <div style={{ textAlign: 'center', padding: '32px 16px', color: '#8a7a6a', fontSize: 13 }}>
              No invoices match the selected filters.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// One invoice can cover several garments, so the per-garment fields live in a
// list. The invoice, customer and store stay at the top level because they
// belong to the order as a whole.
const emptyOrderItem = () => ({
  key: `item-${Math.random().toString(36).slice(2, 9)}`,
  item: '',
  pieces: 1,
  delivery: todayIso(),
  // Fabric is chosen by Production or Inventory, not by the store raising the
  // sheet, so it starts at Nil and the sheet can be completed without it.
  // Several fabrics can go into one garment — a shell and a lining, say — so
  // each carries its own quantity. Empty is fine: choosing fabric is
  // Production's or Inventory's job, not the store's.
  fabrics: [],
  // When the store asks Inventory to provide the fabric: what is wanted, in the
  // store's own words. null while that option is not chosen.
  fabricRequirement: null,
  fabric: '',
  fabricId: '',
  fabricUnit: '',
  designNotes: '',
  styleImages: [null, null, null, null, null],
  // Up to 2 — a short reference clip, uploaded straight to Cloudinary rather
  // than embedded as a data URL the way images are (far too large for that).
  styleVideos: [],
  // A garment can combine work from more than one department — a native
  // outfit with embroidery, say — so this is a list, not a single choice.
  // departmentFields is keyed by department, since field keys like
  // "fabricColor" and "sleeveType" repeat across departments and would
  // otherwise overwrite each other when more than one is selected.
  departments: [],
  departmentFields: {},
});

const emptySheetForm = () => ({
  invoiceNumber: '',
  trackingToken: '',
  trackingUrl: '',
  customer: '',
  customerId: '',
  store: '',
  itemNote: '',
  // Free-text fit notes for this order only — never pre-filled from the
  // customer's profile, unlike measurementDetails below.
  measurements: '',
  measurementDetails: {},
  items: [emptyOrderItem()],
});

function OrderSheetView({ sentInvoices = [], onCreateJob, onOrderSheetUpdated, onInvoiceSent, onNavigate, currentRole, onLogout }) {
  // Arriving from an invoice — "raise an order sheet for this one" — rather
  // than from the menu, so the picker does not have to be searched again.
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedInvoice = searchParams.get('invoice');
  // Arriving from the Order Sheets table to correct one that has not been
  // picked up by Production yet — see the effect below.
  const editingInvoiceNumber = searchParams.get('edit');
  const assignedStoreFallback = currentRole?.id === 'store_manager' && currentRole.store && currentRole.store !== 'all'
    ? String(currentRole.store).split('-').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(' ')
    : '';
  const departments = useDepartments();
  const storeDirectory = useStores();
  const storeChoices = (storeDirectory || [])
    .filter((store) => store.status === 'active')
    .map((store) => ({ key: store.key, label: String(store.name || store.key).replace(/\s+Store$/i, '').trim() }));
  const [inventory, setInventory] = useState([]);
  const [inventoryLoading, setInventoryLoading] = useState(true);
  const [sheetForm, setSheetForm] = useState(() => ({ ...emptySheetForm(), ...(assignedStoreFallback ? { store: assignedStoreFallback } : {}) }));
  const [customers, setCustomers] = useState([]);
  const [message, setMessage] = useState('');
  // The Owner and Admin can start an order sheet from a customer, with no
  // invoice behind it. Nobody else can: a store manager's orders come from the
  // invoice, which is what Accounts approve.
  const mayStartWithoutInvoice = ['owner', 'admin'].includes(currentRole?.id);
  const [startMode, setStartMode] = useState('invoice');
  const [startCustomerId, setStartCustomerId] = useState('');
  const [startStore, setStartStore] = useState('');
  const [startingWithoutInvoice, setStartingWithoutInvoice] = useState(false);
  // Set once the order sheet named in `?edit=` has been loaded into the form.
  // Distinct from `editingInvoiceNumber` (the URL param, cleared once used) so
  // the rest of the form can keep asking "am I editing?" after that happens.
  const [editingSheet, setEditingSheet] = useState(null);
  const editLoading = useRef('');
  // Guards against a slow network turning one click into two order sheets,
  // and keeps the button disabled once a save lands — clicking it again with
  // nothing changed would just resend the same content. Any further edit to
  // the form (see the effect below) clears it and makes the button live again.
  const [submitting, setSubmitting] = useState(false);
  const [savedAndClean, setSavedAndClean] = useState(false);
  // What is typed is kept on this device until the sheet is saved.
  const draft = useSheetDraft({
    owner: draftOwnerOf(currentRole),
    form: sheetForm,
    setForm: setSheetForm,
    enabled: !editingInvoiceNumber && !editingSheet && !savedAndClean,
  });
  const [sessionEnded, setSessionEnded] = useState(false);
  useEffect(() => {
    setSavedAndClean(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(sheetForm)]);

  // Measurements come from the customer's own profile rather than being typed
  // in fresh for every order, so the figures a tailor works to are the figures
  // the shop took.
  useEffect(() => {
    api.get('/oms/customers')
      .then((response) => setCustomers(response.data?.data?.customers || []))
      .catch(() => {});
  }, []);

  // The Store list here was two hardcoded options, so a store an Owner or
  // Admin added on the Stores page was never selectable when raising an
  // order sheet for it. Read from the server instead, same as invoices do —
  // and strip " Store" the way the rest of this screen already names stores
  // ("Lekki", not "Lekki Store"), so a new store fits the existing values
  // rather than introducing a second naming convention for `store`.
  const [storeOptions, setStoreOptions] = useState(() => (assignedStoreFallback ? [assignedStoreFallback] : []));
  useEffect(() => {
    api.get('/oms/stores')
      .then((response) => {
        const list = response.data?.data?.stores;
        if (!Array.isArray(list) || !list.length) return;
        const activeStores = list.filter((store) => store.status === 'active');
        const allowedStores = currentRole?.id === 'store_manager' && currentRole.store && currentRole.store !== 'all'
          ? activeStores.filter((store) => store.key === currentRole.store)
          : activeStores;
        const names = allowedStores
          .map((store) => store.name.replace(/\s+Store$/i, '').trim())
          .filter(Boolean);
        if (names.length) {
          setStoreOptions(names);
          if (currentRole?.id === 'store_manager') {
            setSheetForm((current) => ({ ...current, store: names[0] }));
          }
        }
      })
      .catch(() => {});
  }, [currentRole?.id, currentRole?.store]);

  useEffect(() => {
    let active = true;
    api.get('/oms/fabrics')
      .then((response) => {
        if (!active) return;
        setInventory(response.data?.data?.fabrics || []);
      })
      .catch(() => setMessage('Unable to load fabrics from inventory.'))
      .finally(() => active && setInventoryLoading(false));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!requestedInvoice || sheetForm.invoiceNumber === requestedInvoice) return;
    // Both lists have to be in before the invoice can be matched to a customer
    // profile. Waiting for them rather than trying early matters because the
    // parameter is cleared once it has been used — an attempt made too soon
    // would clear it and lose the selection for good.
    if (!sentInvoices.length || !customers.length) return;
    if (selectInvoice(requestedInvoice)) setSearchParams({}, { replace: true });
    // selectInvoice is rebuilt on every render; the invoice number is what
    // decides whether this still has anything to do.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedInvoice, sentInvoices, customers]);

  // Loads an existing order sheet into the form for correcting, rather than
  // raising a new one. Refused once a tailor is on it — from that point on,
  // Production is working from what is there, and this form has no way to
  // tell a tailor what changed underneath them.
  useEffect(() => {
    if (!editingInvoiceNumber || editingSheet) return;
    if (!sentInvoices.length) return;
    const invoice = sentInvoices.find((item) => item.invoiceNumber === editingInvoiceNumber);
    if (!invoice?.orderSheet) {
      setMessage('That order sheet could not be found.');
      setSearchParams({}, { replace: true });
      return;
    }
    if (invoice.orderSheet.status !== 'Order Sheet Confirmed' && invoice.orderSheet.status !== 'Stopped') {
      setMessage('This order sheet already has a tailor assigned, so it can no longer be edited here.');
      setSearchParams({}, { replace: true });
      return;
    }

    if (editLoading.current === editingInvoiceNumber) return;
    editLoading.current = editingInvoiceNumber;
    // The list holds the pictures as markers; the form needs the pictures themselves
    // or saving it would drop them.
    const openForm = (sheet) => {
    const sheetItems = Array.isArray(sheet.items) && sheet.items.length ? sheet.items : [{
      item: sheet.item || '', pieces: sheet.pieces, delivery: sheet.delivery,
      fabrics: sheet.fabrics, fabric: sheet.fabric, fabricId: sheet.fabricId, fabricUnit: sheet.fabricUnit,
      designNotes: sheet.designNotes, styleImages: sheet.styleImages,
    }];

    setSheetForm({
      invoiceNumber: invoice.invoiceNumber,
      trackingToken: sheet.trackingToken || invoice.trackingToken,
      trackingUrl: sheet.trackingUrl || invoice.trackingUrl,
      customer: sheet.customer || invoice.customer || '',
      customerId: sheet.customerId || '',
      store: sheet.store || invoice.store || '',
      itemNote: orderNoteFromOrderSheet(sheet),
      measurements: fitNoteFromOrderSheet(sheet),
      measurementDetails: sheet.measurementDetails || {},
      items: sheetItems.map((item, index) => ({
        key: `edit-item-${index}`,
        // Which garment on the saved sheet this is, so the server can tell a garment taken off from one kept.
        sourceIndex: index,
        item: item.item || '',
        pieces: toNumber(item.pieces) || 1,
        delivery: item.delivery || todayIso(),
        fabrics: item.fabrics || [],
        fabric: item.fabric || '',
        fabricId: item.fabricId || '',
        fabricUnit: item.fabricUnit || '',
        designNotes: item.designNotes || '',
        styleImages: [0, 1, 2, 3, 4].map((slot) => (item.styleImages || [])[slot] || null),
        styleVideos: item.styleVideos || [],
        departments: item.departments || [],
        departmentFields: item.departmentFields || {},
      })),
    });
    setEditingSheet({ invoiceNumber: invoice.invoiceNumber, trackingToken: sheet.trackingToken || invoice.trackingToken, resubmit: wasStopped(sheet) });
    setSearchParams({}, { replace: true });
    editLoading.current = '';
    };
    fetchStyleImages(invoice.invoiceNumber)
      .then((pictures) => openForm(mergeStyleImages(invoice.orderSheet, pictures)))
      .catch(() => {
        editLoading.current = '';
        setMessage('The pictures on that order sheet could not be loaded, so it was not opened. Please try again.');
        setSearchParams({}, { replace: true });
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingInvoiceNumber, sentInvoices, editingSheet]);

  const updateSheetForm = (field, value) => {
    setSheetForm((current) => ({ ...current, [field]: value }));
  };

  const updateItem = (index, changes) => {
    setSheetForm((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) => (itemIndex === index ? { ...item, ...changes } : item)),
    }));
  };

  const updateDepartmentField = (index, departmentKey, fieldKey, value) => {
    setSheetForm((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) => (itemIndex === index
        ? {
          ...item,
          departmentFields: {
            ...item.departmentFields,
            [departmentKey]: { ...item.departmentFields?.[departmentKey], [fieldKey]: value },
          },
        }
        : item)),
    }));
  };

  const addDepartment = (index, departmentKey) => {
    if (!departmentKey) return;
    setSheetForm((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) => (itemIndex === index && !(item.departments || []).includes(departmentKey)
        ? { ...item, departments: [...(item.departments || []), departmentKey] }
        : item)),
    }));
  };

  const removeDepartment = (index, departmentKey) => {
    setSheetForm((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) => {
        if (itemIndex !== index) return item;
        const { [departmentKey]: _removed, ...restFields } = item.departmentFields || {};
        return {
          ...item,
          departments: (item.departments || []).filter((key) => key !== departmentKey),
          departmentFields: restFields,
        };
      }),
    }));
  };

  const addItem = () => setSheetForm((current) => ({ ...current, items: [...current.items, editingSheet?.resubmit ? { ...emptyOrderItem(), isNew: true } : emptyOrderItem()] }));

  const removeItem = (index) => setSheetForm((current) => ({
    ...current,
    items: current.items.length > 1 ? current.items.filter((_, itemIndex) => itemIndex !== index) : current.items,
  }));

  // Images are held as data URLs, matching how payment evidence is carried,
  // so they survive the invoice payload without a separate upload endpoint.
  const readStyleImage = (index, imageIndex, file) => {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setMessage('Style images need to be under 4 MB each.');
      return;
    }
    // Shrunk before it is attached — see utils/image.js. The order sheet carries
    // its pictures in the request itself, and full-size phone photos were
    // taking it past the server's limit.
    // A large order can carry dozens of these in one save, so they are kept
    // smaller than a receipt: still clear enough to sew from.
    compressedImageDataUrl(file, { maxEdge: 1280, quality: 0.75, skipBelowBytes: 150 * 1024 })
      .then((dataUrl) => updateStyleImage(index, imageIndex, {
        label: `Image ${imageIndex + 1}`,
        name: file.name,
        dataUrl,
      }))
      .catch(() => setMessage('That image could not be read. Try another one.'));
  };

  const updateStyleImage = (index, imageIndex, value) => {
    setSheetForm((current) => ({
      ...current,
      items: current.items.map((item, itemIdx) => (itemIdx === index
        ? { ...item, styleImages: item.styleImages.map((image, i) => (i === imageIndex ? value : image)) }
        : item)),
    }));
  };

  // Far too large to carry as a data URL the way images are, so this
  // uploads straight to Cloudinary and keeps only the URL on the item.
  const uploadStyleVideo = async (index, file) => {
    if (!file) return;
    if (!file.type.startsWith('video/')) { setMessage('Please choose a video file.'); return; }
    if (file.size > 25 * 1024 * 1024) { setMessage('Style videos need to be under 25 MB each.'); return; }
    if ((sheetForm.items[index]?.styleVideos || []).length >= 2) { setMessage('Up to 2 style videos per item.'); return; }
    setMessage('Uploading video…');
    try {
      const formData = new FormData();
      formData.append('video', file);
      const response = await api.post('/oms/order-sheets/style-video', formData);
      const { url, publicId } = response.data?.data || {};
      setSheetForm((current) => ({
        ...current,
        items: current.items.map((item, itemIdx) => (itemIdx === index
          ? { ...item, styleVideos: [...(item.styleVideos || []), { label: `Video ${(item.styleVideos || []).length + 1}`, name: file.name, url, publicId }] }
          : item)),
      }));
      setMessage('');
    } catch (error) {
      setMessage(error.response?.data?.message || 'That video could not be uploaded.');
    }
  };

  const removeStyleVideo = (index, videoIndex) => {
    setSheetForm((current) => ({
      ...current,
      items: current.items.map((item, itemIdx) => (itemIdx === index
        ? { ...item, styleVideos: (item.styleVideos || []).filter((_, i) => i !== videoIndex) }
        : item)),
    }));
  };

  // The board, the tracking page and the tailor's list were all built around a
  // single fabric name, so the first choice is mirrored onto the old fields and
  // they keep working unchanged.
  const withFabricSummary = (fabrics) => {
    const [first] = fabrics;
    return {
      fabrics,
      fabric: first?.name || '',
      fabricId: first?.fabricId || '',
      fabricUnit: first?.unit || '',
      // What the customer brings is recorded on its own line, not as stock to
      // be taken, so it is never mirrored as usage.
      fabricUsage: first?.clientSupplied ? '' : (first?.quantity || ''),
    };
  };

  const addFabric = (index, fabricId) => {
    if (!fabricId) return;
    // "Inventory Manager to provide" is not a fabric from stock: it is a
    // description of what is needed, written by the store, that Inventory reads
    // and picks the fabric from.
    if (fabricId === 'inventory-provides') {
      if (!sheetForm.items[index].fabricRequirement) updateItem(index, { fabricRequirement: { details: '' } });
      return;
    }
    const current = sheetForm.items[index].fabrics || [];
    // Client supplied and Private supplied each go on a garment once; stock
    // fabrics are told apart by their own id.
    if (current.some((entry) => fabricKeyOf(entry) === fabricId)) return;

    const chosen = fabricId === 'client-supplied'
      ? { fabricId: '', name: 'Client supplied', unit: 'yards', quantity: '', clientSupplied: true }
      : fabricId === 'private-supplied'
      // Sourced by the shop outside its inventory: nothing is taken from stock
      // and there is no quantity to record.
      ? { fabricId: '', name: 'Private supplied', unit: '', quantity: '', clientSupplied: true, privateSupplied: true }
      : (() => {
        const item = inventory.find((fabric) => fabric.id === fabricId);
        return item ? { fabricId: item.id, name: item.name, unit: item.unit, quantity: '' } : null;
      })();
    if (!chosen) return;

    updateItem(index, withFabricSummary([...current, chosen]));
  };

  // How much fabric the customer handed over, kept for the record.
  const updateClientSupplied = (index, patch) => {
    const next = (sheetForm.items[index].fabrics || []).map((entry) => (
      entry.clientSupplied && !entry.privateSupplied ? { ...entry, ...patch } : entry
    ));
    updateItem(index, withFabricSummary(next));
  };

  const updateFabricQuantity = (index, fabricId, quantity) => {
    const next = (sheetForm.items[index].fabrics || []).map((entry) => (
      entry.fabricId === fabricId ? { ...entry, quantity } : entry
    ));
    updateItem(index, withFabricSummary(next));
  };

  const removeFabric = (index, key) => {
    const next = (sheetForm.items[index].fabrics || []).filter((entry) => fabricKeyOf(entry) !== key);
    updateItem(index, withFabricSummary(next));
  };

  // Invoices with no order sheet yet — the ones this page exists to deal with.
  const awaitingSheet = sentInvoices.filter((invoice) => !invoice.orderSheet?.status);

  // A customer counts as having a profile when there is a real record for them,
  // rather than a name that only exists because an invoice was raised.
  const profileFor = (invoice) => customers.find((customer) => (
    !String(customer.id).startsWith('sent-')
    && (customer.fullName === invoice.customer
      || (invoice.customerEmail && customer.email === invoice.customerEmail))
  ));

  const selectInvoice = (invoiceNumber) => {
    const invoice = sentInvoices.find((item) => item.invoiceNumber === invoiceNumber);
    if (!invoice) {
      updateSheetForm('invoiceNumber', '');
      return false;
    }

    const profile = profileFor(invoice);
    if (!profile) {
      setSheetForm((current) => ({ ...current, invoiceNumber: '' }));
      setMessage(`${invoice.customer} has no customer profile yet. Create one — with their measurements — before raising an order sheet.`);
      return false;
    }
    setMessage('');

    // Whatever the shop measured, in the order the measurement sheet lists it.
    const stored = profile.measurements || {};
    const measurementDetails = Object.fromEntries(
      Object.entries(stored).filter(([key, value]) => key !== 'profile' && String(value ?? '').trim())
    );

    const resolvedToken = invoice.trackingToken || trackingTokenSeed();

    // Prefill one garment row per line on the invoice, so a five-item invoice
    // does not have to be re-typed by hand.
    const invoiceItems = Array.isArray(invoice.items) && invoice.items.length ? invoice.items : null;

    setSheetForm((current) => ({
      ...current,
      invoiceNumber,
      trackingToken: resolvedToken,
      trackingUrl: invoice.trackingUrl || trackingUrlForToken(resolvedToken),
      customer: invoice.customer || '',
      customerId: profile.id,
      store: invoice.store || current.store,
      itemNote: invoice.itemNote || current.itemNote,
      // Left as whatever the store manager has already typed — a note about
      // fit is written fresh for each order, not carried over from the
      // customer's stored measurement figures.
      measurementDetails,
      // designNotes is the Production team's instructions for this garment —
      // distinct from the invoice line's own note (delivery date, style
      // details typed while raising the invoice) — so it starts blank here
      // rather than carrying that invoice text over.
      items: invoiceItems
        ? invoiceItems.map((line) => ({
          ...emptyOrderItem(),
          item: line.description || line.name || '',
          pieces: toNumber(line.quantity) || 1,
          delivery: dateInputValue(invoice.deliveryDate),
        }))
        : current.items.map((item, index) => (index === 0 ? {
          ...item,
          item: invoice.item || item.item,
          pieces: invoice.pieces || item.pieces,
          delivery: dateInputValue(invoice.deliveryDate, item.delivery),
        } : item)),
    }));
    return true;
  };

  const submitOrderSheet = async (event) => {
    event.preventDefault();
    const items = sheetForm.items.map((item) => ({ ...item, item: item.item.trim() }));

    if (!sheetForm.invoiceNumber || !sheetForm.customer.trim()) {
      setMessage('Select an invoice and confirm the customer before releasing the order sheet.');
      return;
    }
    // Fabric is Production's and Inventory's to choose, so a sheet can be
    // released without one — this still demanded it, which made the Nil option
    // decorative: you could pick it and then not save.
    const incomplete = items.findIndex((item) => !item.item);
    if (incomplete !== -1) {
      setMessage(`Item ${incomplete + 1} needs a garment name before the order sheet can be released.`);
      return;
    }

    // Every department detail marked * has to be filled in before the sheet
    // is saved or sent — an incomplete one reaches Production with missing
    // measurements and style choices.
    const departmentProblem = missingDepartmentDetails(items, departments);
    if (departmentProblem) {
      setMessage(`Complete the required department details before saving: ${departmentProblem}.`);
      return;
    }

    // Fabric cannot be changed on a resubmission, so it is not asked about.
    const fabricItems = editingSheet?.resubmit ? [] : items;
    // Asking Inventory to provide the fabric means saying what is wanted, and the
    // fabric the customer brings is recorded with how much of it came.
    const missingDetails = fabricItems.findIndex((item) => item.fabricRequirement && !String(item.fabricRequirement.details || '').trim());
    if (missingDetails !== -1) {
      setMessage(`Item ${missingDetails + 1}: say what fabric the Inventory Manager should provide.`);
      return;
    }
    const missingClientQuantity = fabricItems.findIndex((item) => (item.fabrics || [])
      .some((entry) => entry.clientSupplied && !entry.privateSupplied && !(Number(entry.quantity) > 0)));
    if (missingClientQuantity !== -1) {
      setMessage(`Item ${missingClientQuantity + 1}: enter the quantity of fabric the client is supplying.`);
      return;
    }

    // A fabric chosen with no quantity against it tells Inventory nothing.
    const missingQuantity = fabricItems.findIndex((item) => (item.fabrics || [])
      .some((entry) => !entry.clientSupplied && !(Number(entry.quantity) > 0)));
    if (missingQuantity !== -1) {
      setMessage(`Item ${missingQuantity + 1} has a fabric with no quantity against it. Say how much is needed, or take it off.`);
      return;
    }

    const styleImagesFor = (item) => item.styleImages
      .map((image, index) => (image ? { ...image, label: image.label || `Image ${index + 1}` } : null))
      .filter(Boolean);

    const [firstItem] = items;
    const orderSheet = {
      id: `JOB-${Date.now().toString().slice(-6)}`,
      invoiceNumber: sheetForm.invoiceNumber,
      trackingToken: sheetForm.trackingToken,
      trackingUrl: sheetForm.trackingUrl,
      customer: sheetForm.customer.trim(),
      // Kept so the order can find its customer again later — two customers can
      // share a name, and measurements taken after the sheet was raised are
      // looked up against this.
      customerId: sheetForm.customerId || '',
      phone: '',
      store: sheetForm.store,
      amount: 0,
      paid: 0,
      status: 'Order Sheet Confirmed',
      requiresAccountApproval: true,
      payment: 'Fully Paid',
      tailor: 'Unassigned',
      productionNote: '',
      fabricConfirmed: false,
      // Every garment on the order, each with its own fabric and measurements.
      // The React list key is dropped — it is a rendering concern, not data.
      items: items.map((item) => {
        const { key: _listKey, ...rest } = item;
        return { ...rest, styleImages: styleImagesFor(item) };
      }),
      // The first garment is also mirrored onto the top level so the production
      // queue, tailor task list and customer tracking page keep working
      // unchanged for the common single-item order.
      item: firstItem.item,
      pieces: toNumber(firstItem.pieces) || 1,
      delivery: firstItem.delivery,
      fabric: firstItem.fabric,
      fabricId: firstItem.fabricId,
      fabricUnit: firstItem.fabricUnit,
      fabricUsage: firstItem.fabricUsage || '',
      // Every fabric across every garment, so Production and Inventory can see
      // what the order needs without walking the item list.
      fabrics: items.flatMap((item) => item.fabrics || []),
      measurements: sheetForm.measurements,
      fitNote: sheetForm.measurements,
      measurementDetails: sheetForm.measurementDetails,
      designNotes: firstItem.designNotes,
      images: styleImagesFor(firstItem).length,
      styleImages: styleImagesFor(firstItem),
      videos: (firstItem.styleVideos || []).length,
      styleVideos: firstItem.styleVideos || [],
      orderNote: sheetForm.itemNote.trim(),
      // Retained for older clients; it now mirrors only the actual order note,
      // never an item's design instructions or generated placeholder text.
      note: sheetForm.itemNote.trim(),
      assignedAt: new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date()),
    };

    // Correcting an order sheet already on file, rather than raising a new
    // one — only its content changes, so only that content is sent. The
    // invoice-owned fields (customer, store, payment, tailor, status) are left
    // alone: the server merges this into what is already saved.
    if (editingSheet?.resubmit) {
      setSubmitting(true);
      try {
        const response = await api.post(`/oms/jobs/${encodeURIComponent(editingSheet.invoiceNumber)}/resubmit`, {
          measurements: orderSheet.measurements,
          measurementDetails: orderSheet.measurementDetails,
          items: orderSheet.items.map((item) => ({
            ...(item.isNew
              ? { isNew: true, item: item.item, pieces: item.pieces, fabrics: item.fabrics, fabric: item.fabric, fabricId: item.fabricId, fabricUnit: item.fabricUnit, fabricRequirement: item.fabricRequirement }
              : { sourceIndex: item.sourceIndex }),
            departments: item.departments,
            departmentFields: item.departmentFields,
            designNotes: item.designNotes,
            delivery: item.delivery,
            styleImages: item.styleImages,
            styleVideos: item.styleVideos || [],
          })),
        });
        onOrderSheetUpdated?.(editingSheet.invoiceNumber, response.data?.data?.orderSheet);
      } catch (error) {
        setMessage(error.response?.data?.message || 'The order sheet could not be resubmitted.');
        setSubmitting(false);
        return;
      }
      setMessage('Order sheet saved and sent to Production as a new job, ready to assign.');
      setSubmitting(false);
      setSavedAndClean(true);
      return;
    }

    if (editingSheet) {
      setSubmitting(true);
      try {
        const response = await api.patch(`/oms/tracking/order-sheet/${editingSheet.trackingToken}`, {
          items: orderSheet.items,
          item: orderSheet.item,
          pieces: orderSheet.pieces,
          delivery: orderSheet.delivery,
          fabric: orderSheet.fabric,
          fabricId: orderSheet.fabricId,
          fabricUnit: orderSheet.fabricUnit,
          fabricUsage: orderSheet.fabricUsage,
          fabrics: orderSheet.fabrics,
          measurements: orderSheet.measurements,
          fitNote: orderSheet.fitNote,
          measurementDetails: orderSheet.measurementDetails,
          designNotes: orderSheet.designNotes,
          images: orderSheet.images,
          styleImages: orderSheet.styleImages,
          note: orderSheet.note,
          orderNote: orderSheet.orderNote,
        });
        onOrderSheetUpdated?.(editingSheet.invoiceNumber, response.data?.data?.orderSheet || orderSheet);
      } catch (error) {
        setMessage(error.response?.data?.message || 'The order sheet could not be updated.');
        setSubmitting(false);
        return;
      }
      setMessage(`Order sheet saved with ${items.length} item${items.length === 1 ? '' : 's'}. The change is visible to Production immediately.`);
      setSubmitting(false);
      setSavedAndClean(true);
      return;
    }

    // The save used to be fired and forgotten: if the server refused it, the
    // failure was swallowed and the screen still said the sheet was saved, so
    // the Store Manager would leave believing production had it.
    setSubmitting(true);
    setSessionEnded(false);
    await draft.keepNow();
    try {
      await api.post('/oms/tracking/order-sheet', {
        trackingToken: orderSheet.trackingToken,
        invoiceNumber: orderSheet.invoiceNumber,
        orderSheet,
      });
    } catch (error) {
      // The API layer drops the token once a session cannot be renewed.
      const ended = !getStoredAccessToken();
      setSessionEnded(ended);
      setMessage(ended
        ? 'Your session has ended. What you filled in is kept on this device. Sign in again, then continue it from the Order Sheet page.'
        : error.response?.data?.message || 'The order sheet could not be saved. Nothing has been sent to Production.');
      setSubmitting(false);
      return;
    }

    await draft.clear(orderSheet.invoiceNumber);
    onCreateJob(orderSheet);
    setMessage(`Order sheet saved with ${items.length} item${items.length === 1 ? '' : 's'}. It will become visible to Production after Accounts approves the invoice.`);
    setSheetForm({ ...emptySheetForm(), ...(assignedStoreFallback ? { store: assignedStoreFallback } : {}) });
    setSubmitting(false);
    setSavedAndClean(true);
  };

  // Opens a bare invoice record for the chosen customer and carries on exactly
  // as if that invoice had been picked, so the measurements, departments and
  // items below behave the same way.
  const startWithoutInvoice = async () => {
    if (!startCustomerId) { setMessage('Choose the customer this order sheet is for.'); return; }
    setStartingWithoutInvoice(true);
    setMessage('');
    try {
      const response = await api.post('/oms/order-sheets/without-invoice', {
        customerId: startCustomerId,
        ...(startStore ? { store: startStore } : {}),
      });
      const created = response.data?.data?.invoice;
      if (!created?.invoiceNumber) throw new Error('The order could not be started.');
      onInvoiceSent?.(created);
      // The effect that picks up ?invoice= finishes the job once the new record
      // has reached the list.
      setSearchParams({ invoice: created.invoiceNumber }, { replace: true });
    } catch (error) {
      setMessage(error.response?.data?.message || error.message || 'The order sheet could not be started.');
    } finally {
      setStartingWithoutInvoice(false);
    }
  };

  const linkedInvoice = sentInvoices.find((inv) => inv.invoiceNumber === sheetForm.invoiceNumber);
  // What the invoice already settled stays as the invoice has it: the garment and its
  // pieces are read-only while a sheet is made from an invoice that lists them.
  // Correcting a stopped order: the garment, quantity, fabric, delivery date and
  // order note stay as they are.
  const resubmitting = Boolean(editingSheet?.resubmit);
  const invoiceItemsLocked = resubmitting || (Boolean(linkedInvoice?.items?.length) && !editingSheet);
  // On a stopped order an Owner or Admin can still add garments or take them off; a Store Manager cannot.
  const canChangeGarments = currentRole?.id !== 'store_manager' && (!resubmitting || ['owner', 'admin'].includes(currentRole?.id));

  return (
    <div className="os-page">
      {editingSheet ? (
        <div className="store-detail-toolbar">
          <button type="button" onClick={() => onNavigate?.('Order Sheets')}>← &nbsp; Back to Order Sheets</button>
        </div>
      ) : null}
      <div className="os-page-header">
        <div className="os-page-title">
          <ClipboardList size={22} strokeWidth={1.5} />
          <div>
            <h2>{editingSheet ? 'Edit Order Sheet' : 'Order Sheet'}</h2>
            <p>{resubmitting
              ? (['owner', 'admin'].includes(currentRole?.id)
                ? 'Production was stopped on this order. Correct the measurements, fit note, departments, delivery date, design notes or style references, add garments or take them off, then resubmit.'
                : 'Production was stopped on this order. Correct the measurements, fit note, departments, delivery date, design notes or style references, then resubmit.')
              : editingSheet ? 'Correct the items and department details before Production assigns a tailor.' : 'Create the order sheets here.'}</p>
          </div>
        </div>
        {sheetForm.invoiceNumber && (
          <div className="os-linked-badge">
            <CheckCircle size={13} />
            Linked to <strong>{sheetForm.invoiceNumber}</strong>
          </div>
        )}
      </div>

      <div className="os-layout">
        <form className="os-form" onSubmit={submitOrderSheet}>

          <div className="os-card">
            <div className="os-card-head">
              <span className="os-step-num">1</span>
              <div><strong>Invoice</strong><p>{editingSheet ? 'Linked when this order sheet was raised' : 'Link to an approved invoice to auto-fill details'}</p></div>
              <FileText size={16} strokeWidth={1.5} className="os-card-icon" />
            </div>
            <div className="os-card-body">
              {mayStartWithoutInvoice && !editingSheet && !sheetForm.invoiceNumber ? (
                <div role="group" aria-label="How to start this order sheet" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {[['invoice', 'From an invoice'], ['customer', 'From a customer (no invoice)']].map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={startMode === mode}
                      onClick={() => { setStartMode(mode); setMessage(''); }}
                      style={{
                        padding: '7px 14px', borderRadius: 20, fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                        border: startMode === mode ? 'none' : '1px solid #ddd5c8',
                        background: startMode === mode ? '#1a1611' : 'transparent',
                        color: startMode === mode ? '#fff' : '#5a4e42',
                      }}
                    >{label}</button>
                  ))}
                </div>
              ) : null}
              {editingSheet ? (
                <label className="os-field os-field-full">
                  <span>Invoice Number</span>
                  <input value={sheetForm.invoiceNumber} disabled />
                </label>
              ) : startMode === 'customer' && mayStartWithoutInvoice ? (
                <div className="os-field os-field-full" style={{ display: 'grid', gap: 10 }}>
                  <label className="os-field os-field-full">
                    <span>Customer</span>
                    <select value={startCustomerId} onChange={(event) => setStartCustomerId(event.target.value)}>
                      <option value="">Choose an existing customer…</option>
                      {customers
                        .filter((customer) => !String(customer.id).startsWith('sent-') && String(customer.category || '').toLowerCase() !== 'archived')
                        .sort((a, b) => String(a.fullName).localeCompare(String(b.fullName)))
                        .map((customer) => <option key={customer.id} value={customer.id}>{customer.fullName}{customer.phone ? ` · ${customer.phone}` : ''}</option>)}
                    </select>
                  </label>
                  <label className="os-field os-field-full">
                    <span>Store</span>
                    <select value={startStore} onChange={(event) => setStartStore(event.target.value)}>
                      <option value="">The customer&apos;s usual store</option>
                      {storeChoices.map((store) => <option key={store.key} value={store.key}>{store.label}</option>)}
                    </select>
                  </label>
                  <button type="button" className="os-release-btn" style={{ width: 'auto', justifySelf: 'start' }} onClick={startWithoutInvoice} disabled={startingWithoutInvoice || !startCustomerId}>
                    {startingWithoutInvoice ? 'Starting…' : 'Start order sheet'}
                  </button>
                  <small style={{ color: '#8a7a6a' }}>No invoice is raised. The order is recorded as raised by you, needs no Accounts approval, and goes to Production once the measurements and departments are complete.</small>
                </div>
              ) : (
                <label className="os-field os-field-full">
                  <span>Invoice Number</span>
                  <select value={sheetForm.invoiceNumber} onChange={(event) => selectInvoice(event.target.value)}>
                    <option value="">Select invoice to auto-fill details...</option>
                    {/* One order sheet to an invoice: once it has one, it is no
                        longer offered here. */}
                    {sentInvoices.filter((invoice) => !invoice.orderSheet?.status).map((invoice) => (
                      <option key={invoice.invoiceNumber} value={invoice.invoiceNumber}>
                        {invoice.invoiceNumber} · {invoice.customer} · {invoice.store}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {linkedInvoice && (
                <div className="os-invoice-chip">
                  <span className="os-avatar">{linkedInvoice.customer?.split(' ').map((part) => part[0]).join('').slice(0, 2)}</span>
                  <div>
                    <strong>{linkedInvoice.customer}</strong>
                    <small>{linkedInvoice.store} · {linkedInvoice.item || 'Item not specified'}</small>
                  </div>
                  <Status>{linkedInvoice.paymentStatus}</Status>
                </div>
              )}
              {/* selectInvoice can refuse right here — no customer profile,
                  most often — and the only place this message used to show
                  was all the way past every item card, by the submit button.
                  Picking an invoice at the top of a long form produced a
                  refusal nobody could see without scrolling past everything
                  else, which read as the picker having silently stopped
                  working. It has not: the invoice just needs a profile
                  first, and that now says so right where the pick happened. */}
              {message ? (
                <div className={`os-message ${message.startsWith('Order sheet saved') ? 'os-msg-success' : 'os-msg-error'}`}>
                  {message.startsWith('Order sheet saved') ? <CheckCircle size={15} /> : <AlertTriangle size={15} />}
                  <span>{message}</span>
                </div>
              ) : null}
            </div>
          </div>

          <div className="os-card">
            <div className="os-card-head">
              <span className="os-step-num">2</span>
              <div><strong>Customer &amp; Store</strong><p>Confirm who this order is for</p></div>
              <Users size={16} strokeWidth={1.5} className="os-card-icon" />
            </div>
            <div className="os-card-body os-grid-2">
              <label className="os-field">
                <span>Customer Name</span>
                <input value={sheetForm.customer} onChange={(event) => updateSheetForm('customer', event.target.value)} placeholder="Full name" disabled={Boolean(editingSheet) || Boolean(sheetForm.invoiceNumber)} />
              </label>
              <label className="os-field">
                <span>Store</span>
                <select value={sheetForm.store} onChange={(event) => updateSheetForm('store', event.target.value)} disabled={Boolean(editingSheet) || Boolean(sheetForm.invoiceNumber) || currentRole?.id === 'store_manager'}>
                  {storeOptions.map((name) => <option key={name}>{name}</option>)}
                </select>
              </label>
            </div>
          </div>

          {draft.restored ? (
            <div className="os-message os-msg-success" role="status">
              <CheckCircle size={15} />
              <span>Your unsaved work on this order sheet was restored.</span>
              <button type="button" onClick={async () => { const number = sheetForm.invoiceNumber; await draft.clear(number); updateSheetForm('invoiceNumber', ''); setSheetForm((current) => ({ ...emptySheetForm(), store: current.store })); }}>Discard draft</button>
            </div>
          ) : null}

          {!editingSheet && !sheetForm.invoiceNumber ? draft.drafts
            // One that has since been given a sheet is finished with.
            .filter((entry) => sentInvoices.some((invoice) => invoice.invoiceNumber === entry.invoiceNumber && !invoice.orderSheet?.status))
            .map((entry) => (
              <div className="os-message os-msg-success" key={entry.invoiceNumber} data-testid="sheet-draft">
                <FileText size={15} />
                <span>Unsaved order sheet for {entry.customer} ({entry.invoiceNumber})</span>
                <button type="button" onClick={() => selectInvoice(entry.invoiceNumber)}>Continue</button>
                <button type="button" onClick={() => draft.clear(entry.invoiceNumber)}>Discard</button>
              </div>
            )) : null}

          {/* Arriving with nothing chosen, the useful thing is the list of
              invoices still waiting for a sheet — otherwise the page is a blank
              form and a dropdown to hunt through. */}
          {!editingSheet && !sheetForm.invoiceNumber && awaitingSheet.length ? (
            <div className="orders-awaiting">
              <div>
                <strong>{awaitingSheet.length} invoice{awaitingSheet.length === 1 ? '' : 's'} waiting for an order sheet</strong>
                <p>Pick one to fill this in, or choose any invoice from the list above.</p>
              </div>
              <div className="orders-awaiting-list">
                {awaitingSheet.slice(0, 8).map((invoice) => (
                  <button type="button" key={invoice.invoiceNumber} onClick={() => selectInvoice(invoice.invoiceNumber)}>
                    <span>{invoice.customer}</span>
                    <small>{invoice.invoiceNumber}</small>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {/* One set of measurements for the whole order, taken from the
              customer's profile. Adjusting them here is for this order only —
              the profile keeps the figures the shop measured. */}
          {sheetForm.invoiceNumber ? (
            <div className="os-card">
              <div className="os-card-head">
                <Ruler size={16} strokeWidth={1.5} style={{ color: '#c97b08' }} />
                <div>
                  <strong>Measurements</strong>
                  <p>From {sheetForm.customer}&apos;s profile — edit for this order only</p>
                </div>
              </div>
              <div className="os-card-body">
                {Object.keys(sheetForm.measurementDetails || {}).length ? (
                  <div className="sheet-measurements">
                    {orderedMeasurementEntries(sheetForm.measurementDetails).map(({ key, value, label }) => (
                      <label className="os-field" key={key}>
                        <span>{label}</span>
                        <input
                          value={value}
                          onChange={(event) => setSheetForm((current) => ({
                            ...current,
                            measurementDetails: { ...current.measurementDetails, [key]: event.target.value },
                          }))}
                        />
                      </label>
                    ))}
                  </div>
                ) : (
                  <p className="sheet-measurements-empty">
                    Nothing has been measured for {sheetForm.customer} yet. Take their measurements on
                    their customer profile first — a tailor cannot cut without them, and the order will
                    be held until they are there.
                  </p>
                )}
                <label className="os-field os-field-full">
                  <span>Anything else the tailor should know about the fit</span>
                  <textarea
                    value={sheetForm.measurements}
                    onChange={(event) => updateSheetForm('measurements', event.target.value)}
                    rows={2}
                  />
                </label>
              </div>
            </div>
          ) : null}

          {sheetForm.items.map((orderItem, index) => (
            <div className="os-card os-item-card" key={orderItem.key}>
              <div className="os-card-head">
                <span className="os-step-num">{index + 1}</span>
                <div>
                  <strong>Item {index + 1}</strong>
                  <p>Garment, quantity, delivery and design notes for this piece</p>
                </div>
                {sheetForm.items.length > 1 && canChangeGarments ? (
                  <button type="button" className="os-item-remove" onClick={() => removeItem(index)}>
                    <Trash2 size={13} strokeWidth={1.8} /> Remove
                  </button>
                ) : <Package size={16} strokeWidth={1.5} className="os-card-icon" />}
              </div>

              <div className="os-card-body os-grid-3">
                <label className="os-field">
                  <span>Item / Garment</span>
                  <input value={orderItem.item} onChange={(event) => updateItem(index, { item: event.target.value })} placeholder="e.g. Three-piece suit" readOnly={invoiceItemsLocked && !orderItem.isNew} aria-readonly={(invoiceItemsLocked && !orderItem.isNew) || undefined} />
                </label>
                <label className="os-field">
                  <span>No. of Pieces</span>
                  <input type="number" min="1" value={orderItem.pieces} onChange={(event) => updateItem(index, { pieces: event.target.value })} readOnly={invoiceItemsLocked && !orderItem.isNew} aria-readonly={(invoiceItemsLocked && !orderItem.isNew) || undefined} />
                </label>
                <label className="os-field">
                  <span>Delivery Date</span>
                  <input type="date" value={orderItem.delivery} onChange={(event) => updateItem(index, { delivery: event.target.value })} />
                </label>
              </div>

              <div className="os-card-body" style={{ paddingTop: 0 }}>
                {/* A garment can need more than one department's work — a
                    native outfit with embroidery, say — so departments are
                    added one at a time, same as fabrics above, rather than
                    picked from a single dropdown. */}
                <div className="os-field os-field-full department-picker">
                  <span>Department{(orderItem.departments || []).length > 1 ? 's' : ''}</span>

                  {(orderItem.departments || []).length ? (
                    <ul className="department-chosen">
                      {orderItem.departments.map((departmentKey) => (
                        <li key={departmentKey}>
                          <strong>{departments.find((department) => department.key === departmentKey)?.name || DEPARTMENT_FIELDS[departmentKey]?.label || departmentKey}</strong>
                          <button
                            type="button"
                            onClick={() => removeDepartment(index, departmentKey)}
                            aria-label={`Remove ${departmentKey}`}
                          >×</button>
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  <select
                    value=""
                    onChange={(event) => { addDepartment(index, event.target.value); event.target.value = ''; }}
                  >
                    <option value="">
                      {(orderItem.departments || []).length ? 'Add another department…' : 'Select a department to enter its details…'}
                    </option>
                    {departments
                      .filter((department) => department.status === 'active' && !(orderItem.departments || []).includes(department.key))
                      .map((department) => (
                        <option key={department.key} value={department.key}>{department.name}</option>
                      ))}
                  </select>
                </div>

                {(orderItem.departments || []).map((departmentKey) => {
                  const config = departmentConfig(departments, departmentKey);
                  return config ? (
                    <div className="os-department-fields" key={departmentKey}>
                      {(orderItem.departments || []).length > 1 ? (
                        <h4 className="os-department-fields-title">{config.label}</h4>
                      ) : null}
                      <div className="os-grid-3">
                        {config.fields.map((field) => (
                          <label className="os-field" key={field.key}>
                            <span>{field.label}{field.required ? <span style={{ color: '#d62828' }}> *</span> : null}</span>
                            <input
                              required={Boolean(field.required)}
                              aria-required={Boolean(field.required)}
                              value={orderItem.departmentFields?.[departmentKey]?.[field.key] || ''}
                              onChange={(event) => updateDepartmentField(index, departmentKey, field.key, event.target.value)}
                            />
                          </label>
                        ))}
                      </div>
                      {config.note ? (
                        <p className="os-department-note">{config.note}</p>
                      ) : null}
                    </div>
                  ) : null;
                })}
              </div>

              <div className="os-card-body os-grid-2" style={{ paddingTop: 0 }}>
                {/* One garment can take several fabrics — a shell and a lining,
                    or two colours — so they are chosen one at a time and each
                    carries how much of it this order needs. Leaving it empty is
                    still fine: the choice is Production's or Inventory's. */}
                <fieldset className="os-field os-field-full fabric-picker" disabled={resubmitting && !orderItem.isNew} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
                  <span>Fabric{resubmitting && !orderItem.isNew ? ' (Owner or Admin changes this on the Production page)' : ''}{inventoryLoading ? ' (loading…)' : ''}</span>

                  {(orderItem.fabrics || []).length ? (
                    <ul className="fabric-chosen">
                      {(orderItem.fabrics || []).map((entry) => {
                        const stock = inventory.find((fabric) => fabric.id === entry.fabricId);
                        const available = toNumber(stock?.quantity);
                        const wanted = toNumber(entry.quantity);
                        const short = Boolean(entry.fabricId) && wanted > available;
                        return (
                          <li key={fabricKeyOf(entry)}>
                            <div>
                              <strong>{entry.name}</strong>
                              <small>
                                {entry.privateSupplied
                                  ? 'Sourced privately, not from inventory'
                                  : entry.clientSupplied
                                    ? 'The customer is bringing this — enter how much'
                                    : `${available} ${stock?.unit || entry.unit} in stock`}
                              </small>
                            </div>
                            {entry.privateSupplied ? (
                              <span className="fabric-supplied">Private</span>
                            ) : entry.clientSupplied ? (
                              <label>
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  required
                                  value={entry.quantity ?? ''}
                                  onChange={(event) => updateClientSupplied(index, { quantity: event.target.value })}
                                  placeholder="Quantity"
                                  aria-label="Quantity of fabric the client is supplying"
                                />
                                <span>{entry.unit || 'yards'}</span>
                              </label>
                            ) : (
                              <label>
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={entry.quantity}
                                  onChange={(event) => updateFabricQuantity(index, entry.fabricId, event.target.value)}
                                  placeholder="0"
                                  aria-label={`How much ${entry.name} this order needs`}
                                />
                                <span>{entry.unit || 'units'}</span>
                              </label>
                            )}
                            <button
                              type="button"
                              onClick={() => removeFabric(index, fabricKeyOf(entry))}
                              aria-label={`Remove ${entry.name}`}
                            >×</button>
                            {short ? <p>Only {available} {stock?.unit} left — Inventory will refuse this when it is allocated.</p> : null}
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}

                  <select
                    value=""
                    onChange={(event) => { addFabric(index, event.target.value); event.target.value = ''; }}
                    disabled={inventoryLoading}
                  >
                    <option value="">
                      {inventoryLoading
                        ? 'Loading inventory...'
                        : (orderItem.fabrics || []).length ? 'Add another fabric…' : 'Nil — Production will choose'}
                    </option>
                    {/* Choosing fabric from stock is Production's and Inventory's
                        job. The store only says when the customer brings their own. */}
                    <option value="client-supplied">Client supplied</option>
                    <option value="private-supplied">Private supplied</option>
                    {!orderItem.fabricRequirement ? <option value="inventory-provides">Inventory Manager to provide</option> : null}
                  </select>

                  {orderItem.fabricRequirement ? (
                    <div className="fabric-requirement">
                      <label className="os-field os-field-full">
                        <span>Fabric details for the Inventory Manager <span style={{ color: '#d62828' }}>*</span></span>
                        <textarea
                          required
                          aria-required="true"
                          rows={3}
                          value={orderItem.fabricRequirement.details || ''}
                          onChange={(event) => updateItem(index, { fabricRequirement: { details: event.target.value } })}
                          placeholder="The fabric, colour, weight, composition or any other requirement the Inventory Manager should match…"
                          aria-label="Fabric details for the Inventory Manager"
                        />
                      </label>
                      <small>Add reference photos under Style Images below — the Inventory Manager sees them.</small>
                      <button type="button" onClick={() => updateItem(index, { fabricRequirement: null })}>Remove</button>
                    </div>
                  ) : null}

                  <span className="os-fabric-hint">
                    <Package size={11} />
                    {(orderItem.fabrics || []).length
                      ? `${orderItem.fabrics.length} fabric${orderItem.fabrics.length === 1 ? '' : 's'} on this garment`
                      : orderItem.fabricRequirement ? 'Inventory Manager to provide' : 'Left to Production or the Inventory Officer'}
                  </span>
                </fieldset>
                {/* Measurements used to sit here, once per garment. They are
                    one set for the whole order now, above the garment list. */}
                <label className="os-field os-field-full">
                  <span>Design Notes</span>
                  <textarea value={orderItem.designNotes} onChange={(event) => updateItem(index, { designNotes: event.target.value })} placeholder="Internal notes for the Production team — style, finishing, special instructions…" rows={3} />
                </label>
                <div className="os-field os-field-full">
                  {/* These were free-text boxes for a filename, so Production
                      and the Tailor received the name of a photo they could
                      not see. They take the photo itself. */}
                  <span className="os-field-label">Style Images <em>(up to 5 — the Tailor sees these on the job sheet)</em></span>
                  <div className="os-image-grid">
                    {orderItem.styleImages.map((image, imageIndex) => (
                      <label key={`style-image-${index}-${imageIndex}`} className={`os-image-slot ${image?.dataUrl || image?.url ? 'os-image-slot-filled' : ''}`}>
                        {image?.dataUrl || image?.url ? (
                          <>
                            <img src={image.dataUrl || image.url} alt={`Style reference ${imageIndex + 1}`} />
                            <button
                              type="button"
                              className="os-image-remove"
                              aria-label={`Remove image ${imageIndex + 1}`}
                              onClick={(event) => { event.preventDefault(); updateStyleImage(index, imageIndex, null); }}
                            >×</button>
                          </>
                        ) : (
                          <>
                            <Plus size={16} strokeWidth={1.5} />
                            <span>Image {imageIndex + 1}</span>
                          </>
                        )}
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(event) => readStyleImage(index, imageIndex, event.target.files?.[0])}
                        />
                      </label>
                    ))}
                  </div>
                </div>
                <div className="os-field os-field-full">
                  <span className="os-field-label">Style Videos <em>(up to 2, under 25 MB each — the Tailor sees these too)</em></span>
                  <div className="os-image-grid">
                    {(orderItem.styleVideos || []).map((video, videoIndex) => (
                      <div key={video.publicId || `${video.url}-${videoIndex}`} className="os-image-slot os-image-slot-filled">
                        <video src={video.url} muted />
                        <button
                          type="button"
                          className="os-image-remove"
                          aria-label={`Remove video ${videoIndex + 1}`}
                          onClick={(event) => { event.preventDefault(); removeStyleVideo(index, videoIndex); }}
                        >×</button>
                      </div>
                    ))}
                    {(orderItem.styleVideos || []).length < 2 ? (
                      <label className="os-image-slot">
                        <Plus size={16} strokeWidth={1.5} />
                        <span>Video {(orderItem.styleVideos || []).length + 1}</span>
                        <input
                          type="file"
                          accept="video/*"
                          onChange={(event) => { uploadStyleVideo(index, event.target.files?.[0]); event.target.value = ''; }}
                        />
                      </label>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          ))}

          {message ? (
            <div className={`os-message ${message.startsWith('Order sheet saved') ? 'os-msg-success' : 'os-msg-error'}`}>
              {message.startsWith('Order sheet saved') ? <CheckCircle size={15} /> : <AlertTriangle size={15} />}
              <span>{message}</span>
              {sessionEnded ? <button type="button" onClick={() => onLogout?.('Your session has ended. Please sign in again; your order sheet is kept.')}>Sign in again</button> : null}
            </div>
          ) : null}

          {/* A Store Manager writes the sheet for the items on the invoice and
              cannot add garments the invoice never had. */}
          {canChangeGarments ? (
            <button className="os-add-item-btn" type="button" onClick={addItem}>
              <Plus size={16} strokeWidth={2} />
              Add more items
            </button>
          ) : null}

          <button className="os-release-btn" type="submit" disabled={submitting || savedAndClean}>
            <CheckCircle size={17} strokeWidth={2} />
            {submitting
              ? 'Saving…'
              : savedAndClean
                ? 'Saved'
                : resubmitting ? 'Resubmit to Production' : editingSheet ? 'Save Changes' : 'Release Order Sheet to Production'}
          </button>
        </form>

        <aside className="os-sidebar">
          <div className="os-summary-card">
            <header>
              <ClipboardList size={14} strokeWidth={1.5} />
              <h3>Order Summary</h3>
            </header>
            <dl>
              <dt>Invoice</dt>
              <dd>{sheetForm.invoiceNumber || <span className="os-empty">Not linked</span>}</dd>
              <dt>Customer</dt>
              <dd>{sheetForm.customer || <span className="os-empty">—</span>}</dd>
              <dt>Store</dt>
              <dd>{sheetForm.store}</dd>
              <dt>Items</dt>
              <dd>{sheetForm.items.length}</dd>
              <dt>Total pieces</dt>
              <dd>{sheetForm.items.reduce((sum, item) => sum + (toNumber(item.pieces) || 1), 0)}</dd>
            </dl>
            <ol className="os-summary-items">
              {sheetForm.items.map((item, index) => (
                <li key={item.key}>
                  <strong>{item.item || <span className="os-empty">Item {index + 1} not named</span>}</strong>
                  <small>{(toNumber(item.pieces) || 1)} pc · {item.fabric || 'fabric not selected'} · {item.delivery || 'no date'}</small>
                </li>
              ))}
            </ol>
          </div>
          <div className="os-sidebar-note">
            <AlertTriangle size={13} strokeWidth={1.5} />
            <p>The order sheet will become visible to Production after Accounts approves the invoice.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}

// Assignment and scoring for one order, item by item. Reads and writes through
// the two endpoints that enforce the rules — at most four tailors on an item,
// and nothing scored before the work is marked ready — so the screen cannot
// promise something the server will refuse.
// `itemIndex` renders just that one item (used from inside each item's own
// card) rather than every item on the job; the index passed to every write
// below is offset to match so it still patches the right item on the server.
function TailorAssignmentPanel({ job, itemIndex, tailors, tailorsStatus = 'ready', onReloadTailors, departments, renderDepartmentDetails, renderDepartmentFabric, onSaved, onNotify, relatedSavePending = false, assignmentsLocked = false }) {
  // Older sheets kept fabric on the order itself. When the first assignment
  // creates item 0, carry that fabric into the item instead of replacing it
  // with an assignment-only object and making the selection disappear.
  const legacyFabrics = job.fabrics?.length
    ? job.fabrics
    : job.fabricId || job.fabric === 'Client supplied'
      ? [{
        fabricId: job.fabricId || '',
        name: job.fabric || '',
        unit: job.fabricUnit || '',
        quantity: job.fabricUsage || '',
        clientSupplied: job.fabric === 'Client supplied',
      }]
      : [];
  const allItems = (job.items || []).length ? job.items : [{
    item: job.item || 'Order',
    tailors: job.tailor && job.tailor !== 'Unassigned' ? [job.tailor] : [],
    tailorDueDate: job.tailorDueDate || '',
    delivery: job.delivery || '',
    fabrics: legacyFabrics,
    fabric: job.fabric || '',
    fabricId: job.fabricId || '',
    fabricUnit: job.fabricUnit || '',
    fabricUsage: job.fabricUsage || '',
  }];
  const items = itemIndex === undefined ? allItems : [allItems[itemIndex]];
  const indexOffset = itemIndex === undefined ? 0 : itemIndex;
  const [saving, setSaving] = useState(false);
  const ready = ['Ready', 'Ready for Collection'].includes(job.status);

  const write = async (path, body, successMessage) => {
    setSaving(true);
    try {
      const response = await api.patch(`/oms/jobs/${job.invoiceNumber}/${path}`, body);
      const sheet = response.data?.data?.orderSheet;
      if (sheet) onSaved?.(sheet);
      onNotify?.(successMessage, 'success');
    } catch (error) {
      onNotify?.(error.response?.data?.message || 'That could not be saved.', 'error');
    } finally {
      setSaving(false);
    }
  };

  // An item's pieces can be shared among tailors: each row here is one tailor in
  // one department, with the pieces they are making and a due date of their own.
  // What is typed is held here until it is saved, so a half-finished split is
  // never sent. An item assigned the older way (a tailor per department, with
  // department dates) is shown as the same rows.
  const [drafts, setDrafts] = useState({});
  const piecesOf = (item) => Math.max(1, Math.floor(Number(item?.pieces) || 1));
  const rowsFor = (item) => {
    const itemDepartments = Array.isArray(item.departments) ? item.departments : [];
    const saved = Array.isArray(item.tailorAssignments) ? item.tailorAssignments : null;
    return Object.fromEntries(itemDepartments.map((departmentKey) => {
      if (saved) {
        return [departmentKey, saved.filter((line) => line.department === departmentKey)
          .map((line) => ({ tailor: line.tailor, pieces: String(line.pieces ?? ''), dueDate: line.dueDate || '' }))];
      }
      const eligible = new Set(tailors.filter((person) => tailorDepartmentsOf(person).includes(departmentKey)).map((person) => person.displayName));
      return [departmentKey, (item.tailors || []).filter((name) => eligible.has(name)).slice(0, 1)
        .map((name) => ({ tailor: name, pieces: String(piecesOf(item)), dueDate: item.tailorDueDates?.[departmentKey] || item.tailorDueDate || '' }))];
    }));
  };
  const draftOf = (index) => drafts[index] || rowsFor(allItems[index]);
  const changeRows = (index, departmentKey, change) => setDrafts((current) => {
    const base = current[index] || rowsFor(allItems[index]);
    return { ...current, [index]: { ...base, [departmentKey]: change(base[departmentKey] || []) } };
  });
  const addRow = (index, departmentKey) => changeRows(index, departmentKey, (rows) => {
    const left = piecesOf(allItems[index]) - rows.reduce((sum, row) => sum + (Number(row.pieces) || 0), 0);
    return [...rows, { tailor: '', pieces: left > 0 ? String(left) : '', dueDate: '' }];
  });
  const setRow = (index, departmentKey, position, changes) => changeRows(index, departmentKey, (rows) => rows.map((row, at) => (at === position ? { ...row, ...changes } : row)));
  const removeRow = (index, departmentKey, position) => changeRows(index, departmentKey, (rows) => rows.filter((_, at) => at !== position));

  // What is wrong with the split, if anything, in plain words.
  const problemWith = (index) => {
    const item = allItems[index];
    const total = piecesOf(item);
    const draft = draftOf(index);
    for (const [departmentKey, rows] of Object.entries(draft)) {
      const chosen = rows.filter((row) => row.tailor);
      const name = departments.find((entry) => entry.key === departmentKey)?.name || departmentKey;
      if (new Set(chosen.map((row) => row.tailor)).size !== chosen.length) return `A tailor is chosen twice for ${name}.`;
      if (total > 1) {
        if (chosen.some((row) => !(Number.isInteger(Number(row.pieces)) && Number(row.pieces) >= 1))) return `Say how many pieces each ${name} tailor is making.`;
        const sum = chosen.reduce((acc, row) => acc + Number(row.pieces), 0);
        if (sum > total) return `${name}: ${sum} pieces assigned, but ${item.item || 'this item'} has only ${total}.`;
      }
    }
    return '';
  };
  const saveAssignment = (index) => {
    const item = allItems[index];
    const total = piecesOf(item);
    const problem = problemWith(index);
    if (problem) { onNotify?.(problem, 'error'); return; }
    const tailorAssignments = Object.entries(draftOf(index)).flatMap(([departmentKey, rows]) => rows.filter((row) => row.tailor)
      .map((row) => ({ tailor: row.tailor, department: departmentKey, ...(total > 1 ? { pieces: Number(row.pieces) } : {}), ...(row.dueDate ? { dueDate: row.dueDate } : {}) })));
    setDrafts((current) => { const { [index]: _saved, ...rest } = current; return rest; });
    write('assignments', { items: [{ index, tailorAssignments, fabrics: item.fabrics || [] }] },
      tailorAssignments.length ? `${item.item || 'Item'} assigned to ${[...new Set(tailorAssignments.map((line) => line.tailor))].join(', ')}` : 'Assignment removed');
  };

  const score = (index, name, value, department) => {
    write('scores', { scores: [{ itemIndex: index, tailor: name, score: Number(value), ...(department ? { department } : {}) }] },
      `${name} scored ${value} out of 10${department ? ` for ${departments.find((entry) => entry.key === department)?.name || department}` : ''}`);
  };

  return (
    <div className="tailor-assign">
      {items.map((item, localIndex) => {
        const index = indexOffset + localIndex;
        const itemDepartments = Array.isArray(item.departments) ? item.departments : [];
        return (
        <div className="tailor-assign-item" key={item.key || index}>
          <header>
            <strong>Tailor assignment</strong>
            <span>{(item.tailors || []).length ? `${item.tailors.length} tailor${item.tailors.length === 1 ? '' : 's'} assigned` : 'Nobody assigned yet'}</span>
          </header>
          {assignmentsLocked ? (
            <div className="production-assignment-lock">This job has been marked Ready, so its assignments can no longer be changed.</div>
          ) : null}
          {/* The customer's delivery date is the shop's business. Each tailor works to a
              date Production sets for them, which is not held to it and can fall
              before, on or after it. There is no date for the whole garment. */}
          <p className="tailor-assign-note">
            {(item.delivery || job.delivery)
              ? `Customer's delivery date for this item: ${new Date(`${item.delivery || job.delivery}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })} — separate from each tailor's due date, and the tailor does not see it.`
              : 'The tailor does not see the customer\'s delivery date.'}
            {piecesOf(item) > 1 ? ` This item has ${piecesOf(item)} pieces; share them among the tailors below.` : ''}
          </p>
          <div className="tailor-assign-departments">
            {itemDepartments.map((departmentKey) => {
              const department = departments.find((entry) => entry.key === departmentKey);
              const departmentName = department?.name || department?.label || DEPARTMENT_FIELDS[departmentKey]?.label || departmentKey;
              const eligibleTailors = tailors.filter((person) => tailorDepartmentsOf(person).includes(departmentKey));
              const rows = draftOf(index)[departmentKey] || [];
              const total = piecesOf(item);
              const assigned = rows.filter((row) => row.tailor).reduce((sum, row) => sum + (Number(row.pieces) || 0), 0);
              const locked = saving || relatedSavePending || assignmentsLocked;
              return (
                <div className="tailor-department-group" key={departmentKey}>
                  <strong>{departmentName}</strong>
                  {renderDepartmentDetails?.(departmentKey)}
                  {renderDepartmentFabric?.(departmentKey)}
                  {rows.map((row, position) => (
                    <div className="tailor-assign-row" key={position}>
                      <label>
                        <span>Tailor</span>
                        <select
                          value={row.tailor}
                          disabled={locked || !eligibleTailors.length}
                          onChange={(event) => setRow(index, departmentKey, position, { tailor: event.target.value })}
                          aria-label={`Tailor ${position + 1} for ${departmentName}`}
                        >
                          <option value="">{eligibleTailors.length
                            ? 'Select tailor…'
                            : tailorsStatus === 'loading' ? 'Loading tailors…'
                              : tailorsStatus === 'error' ? 'Could not load tailors'
                                : `No ${departmentName} tailor available`}</option>
                          {eligibleTailors
                            .filter((person) => person.displayName === row.tailor || !rows.some((other) => other.tailor === person.displayName))
                            .map((person) => (
                              <option key={person.id} value={person.displayName}>
                                {person.displayName}{person.tailorGrade ? ` · Grade ${person.tailorGrade}` : ''}
                              </option>
                            ))}
                        </select>
                      </label>
                      {total > 1 ? (
                        <label>
                          <span>Pieces</span>
                          <input
                            type="number" min="1" max={total} step="1" value={row.pieces}
                            disabled={locked}
                            onChange={(event) => setRow(index, departmentKey, position, { pieces: event.target.value })}
                            aria-label={`Pieces for tailor ${position + 1} on ${departmentName}`}
                          />
                        </label>
                      ) : null}
                      <div className="tailor-assign-due-stack">
                      <label className="tailor-assign-due">
                        <span>Due date</span>
                        <input
                          type="date" value={row.dueDate}
                          disabled={locked}
                          onChange={(event) => setRow(index, departmentKey, position, { dueDate: event.target.value })}
                          aria-label={`Due date for tailor ${position + 1} on ${departmentName}`}
                        />
                      </label>
                      {row.tailor && ready && (item.tailors || []).includes(row.tailor) ? (() => {
                        const mark = departmentScoreOf(item, row.tailor, departmentKey, tailorDepartmentsOf(tailors.find((person) => person.displayName === row.tailor) || {}));
                        return (
                          <label className="tailor-assign-score">
                            <span>Score{mark ? '' : ' · not scored'}</span>
                            <select value={mark?.score ?? ''} disabled={saving} aria-label={`Score ${row.tailor} for ${departmentName}`}
                              onChange={(event) => score(index, row.tailor, event.target.value, departmentKey)}>
                              <option value="" disabled>Score…</option>
                              {Array.from({ length: 11 }, (_, point) => <option key={point} value={point}>{point} / 10</option>)}
                            </select>
                          </label>
                        );
                      })() : null}
                      </div>
                      <button type="button" className="tailor-assign-remove" disabled={locked} onClick={() => removeRow(index, departmentKey, position)} aria-label={`Remove tailor ${position + 1} from ${departmentName}`}>Remove</button>
                    </div>
                  ))}
                  <div className="tailor-assign-actions">
                    <button
                      type="button"
                      disabled={locked || !eligibleTailors.length || rows.length >= total || rows.length >= 10}
                      onClick={() => addRow(index, departmentKey)}
                    >{rows.length ? 'Add another tailor' : 'Add tailor'}</button>
                    {total > 1 && rows.some((row) => row.tailor) ? (
                      <small className={assigned > total ? 'is-over' : ''}>Total assigned: {assigned} of {total} pieces</small>
                    ) : null}
                  </div>
                  {!eligibleTailors.length && tailorsStatus !== 'loading' && onReloadTailors ? (
                    <button type="button" onClick={onReloadTailors} style={{ marginTop: 6, padding: 0, border: 'none', background: 'none', color: '#c97b08', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                      Refresh tailor list
                    </button>
                  ) : null}
                </div>
              );
            })}
            {itemDepartments.length ? null : (
              <>
                {/* Fabric does not depend on a department, so Production can
                    still choose it for a garment that has none yet. */}
                {renderDepartmentFabric?.(undefined)}
                <span className="tailor-assign-empty">Assign a department before choosing a tailor.</span>
              </>
            )}
          </div>

          {itemDepartments.length ? (
            <div className="tailor-assign-save">
              {drafts[index] && problemWith(index) ? <span className="tailor-assign-problem" role="alert">{problemWith(index)}</span> : null}
              <button type="button" disabled={saving || relatedSavePending || assignmentsLocked || !drafts[index]} onClick={() => saveAssignment(index)}>
                {saving ? 'Saving…' : 'Save assignment'}
              </button>
            </div>
          ) : null}

          {/* Each tailor is scored beside their own allocation, in the department row above.
              Until the job is ready there is nothing to judge, so this says so. */}
          {(item.tailors || []).length && !ready ? (
            <div className="tailor-assign-scores">
              <strong className="tailor-assign-scores-title">Score tailors</strong>
              <p className="tailor-assign-note">
                Opens beside each tailor once this job is marked ready — it is {String(job.status || 'not started').toLowerCase()}.
              </p>
            </div>
          ) : null}
        </div>
        );
      })}
    </div>
  );
}

// Owner and Admin correcting fabric Inventory has already released: replace it
// with another fabric or take it off the garment, whoever released it. Stock
// goes back to where it was taken from and the allocation records follow; the
// server does both together, so a replacement that cannot be fulfilled leaves
// the original exactly as it was.
function AllocatedFabricActions({ job, item, itemIndex, itemLabel, inventory, departments, onChanged, onNotify }) {
  const [mode, setMode] = useState('idle');
  const [busy, setBusy] = useState(false);
  const [lines, setLines] = useState([]);
  const itemDepartments = Array.isArray(item.departments) ? item.departments : [];
  const allocations = Array.isArray(item.fabricAllocations) ? item.fabricAllocations : [];
  const wording = (line) => `${toNumber(line.quantity)} ${line.unit || ''} of ${line.name}`.replace(/\s+/g, ' ');

  const startChange = () => {
    const previous = (item.fabrics || []).filter((entry) => entry.fabricId && !entry.clientSupplied);
    setLines((previous.length ? previous : [{ fabricId: '', quantity: '' }]).map((entry) => ({
      fabricId: entry.fabricId || '',
      quantity: entry.quantity ?? '',
      departmentKey: entry.departmentKey || itemDepartments[0] || '',
    })));
    setMode('change');
  };
  const setLine = (position, patch) => setLines((current) => current.map((line, index) => (index === position ? { ...line, ...patch } : line)));
  const chosen = lines.filter((line) => line.fabricId);
  const canSave = chosen.length > 0 && chosen.every((line) => Number(line.quantity) > 0)
    && new Set(chosen.map((line) => line.fabricId)).size === chosen.length;

  const send = async (path, body, success) => {
    setBusy(true);
    try {
      const response = await api.post(path, { trackingToken: job.trackingToken, ...(itemIndex !== undefined ? { itemIndex, itemName: itemLabel } : {}), ...body });
      const data = response.data?.data || {};
      onChanged(data.orderSheet || {});
      onNotify(success(data), 'success');
      setMode('idle');
    } catch (error) {
      onNotify(error.response?.data?.message || 'The fabric could not be changed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const tailor = (item.tailors || [])[0] || job.tailor;
  return (
    <div className="fabric-correction" style={{ display: 'grid', gap: 8, padding: '10px 12px', borderRadius: 8, background: '#faf7f3', border: '1px solid #eee5da' }}>
      <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#8a7a6a', fontWeight: 700 }}>Allocated fabric</div>
      {allocations.length ? (
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: '#1a1611' }}>
          {allocations.map((line) => <li key={`${line.fabricId}-${line.store}`}>{wording(line)}{line.store ? ` · from ${line.store === 'storage' ? 'Storage' : line.store}` : ''}</li>)}
        </ul>
      ) : <p style={{ margin: 0, fontSize: 13, color: '#5a4e42' }}>{item.fabric || 'Fabric confirmed'}</p>}

      {mode === 'idle' ? (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" onClick={startChange} style={{ padding: '7px 14px', border: '1px solid #d8cbb8', borderRadius: 8, background: '#fff', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>Change fabric</button>
          <button type="button" onClick={() => setMode('remove')} style={{ padding: '7px 14px', border: '1px solid #f3d5cc', borderRadius: 8, background: '#fff5f0', color: '#8a3520', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>Remove fabric</button>
        </div>
      ) : null}

      {mode === 'remove' ? (
        <div role="alertdialog" aria-label="Remove allocated fabric" style={{ display: 'grid', gap: 8 }}>
          <p style={{ margin: 0, fontSize: 13, color: '#8a3520' }}>
            {allocations.length ? `${allocations.map(wording).join(', ')} will go back to stock. ` : ''}The garment will have no fabric chosen until one is picked again.
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" disabled={busy} onClick={() => send('/oms/fabrics/allocate/release', {}, (data) => `Fabric removed from ${itemLabel}${data.restored?.length ? `; ${data.restored.map(wording).join(', ')} returned to stock` : ''}`)} style={{ padding: '7px 14px', border: 'none', borderRadius: 8, background: '#8a3520', color: '#fff', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>{busy ? 'Removing…' : 'Confirm remove'}</button>
            <button type="button" disabled={busy} onClick={() => setMode('idle')} style={{ padding: '7px 14px', border: '1px solid #d8cbb8', borderRadius: 8, background: '#fff', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>Cancel</button>
          </div>
        </div>
      ) : null}

      {mode === 'change' ? (
        <div style={{ display: 'grid', gap: 8 }}>
          <p style={{ margin: 0, fontSize: 12.5, color: '#5a4e42' }}>The fabric above goes back to stock and the fabric below is taken instead. If the new fabric is short, nothing changes.</p>
          {lines.map((line, position) => (
            <div key={position} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <select aria-label="Replacement fabric" value={line.fabricId} onChange={(event) => setLine(position, { fabricId: event.target.value })} style={{ flex: '1 1 220px', width: 'auto' }}>
                <option value="">Select inventory fabric</option>
                {inventory.map((fabric) => <option key={fabric.id} value={fabric.id}>{fabric.sku ? `${fabric.sku} · ` : ''}{fabric.name} ({toNumber(fabric.quantity)} {fabric.unit})</option>)}
              </select>
              <input type="number" min="0" step="0.01" aria-label="Quantity of replacement fabric" placeholder="Qty" value={line.quantity} onChange={(event) => setLine(position, { quantity: event.target.value })} style={{ width: 90 }} />
              {itemDepartments.length > 1 ? (
                <select aria-label="Department this fabric is for" value={line.departmentKey} onChange={(event) => setLine(position, { departmentKey: event.target.value })} style={{ width: 'auto' }}>
                  {itemDepartments.map((key) => <option key={key} value={key}>{departmentConfig(departments, key)?.label || key}</option>)}
                </select>
              ) : null}
              {lines.length > 1 ? <button type="button" aria-label="Remove this fabric line" onClick={() => setLines((current) => current.filter((_, index) => index !== position))} style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: 16 }}>×</button> : null}
            </div>
          ))}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" disabled={busy} onClick={() => setLines((current) => [...current, { fabricId: '', quantity: '', departmentKey: itemDepartments[0] || '' }])} style={{ padding: '7px 14px', border: '1px solid #d8cbb8', borderRadius: 8, background: '#fff', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>Add another fabric</button>
            <button type="button" disabled={busy || !canSave} onClick={() => send('/oms/fabrics/allocate', { override: true, tailorName: tailor && tailor !== 'Unassigned' ? tailor : undefined, fabrics: chosen.map((line) => ({ fabricId: line.fabricId, quantity: Number(line.quantity), departmentKey: line.departmentKey || undefined })) }, (data) => `${(data.allocated || []).map(wording).join(', ')} allocated to ${itemLabel} instead`)} style={{ padding: '7px 14px', border: 'none', borderRadius: 8, background: '#1a1611', color: '#fff', fontSize: 12.5, fontWeight: 700, cursor: busy || !canSave ? 'not-allowed' : 'pointer', opacity: busy || !canSave ? 0.6 : 1, fontFamily: 'inherit' }}>{busy ? 'Changing…' : 'Replace fabric'}</button>
            <button type="button" disabled={busy} onClick={() => setMode('idle')} style={{ padding: '7px 14px', border: '1px solid #d8cbb8', borderRadius: 8, background: '#fff', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>Cancel</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

// What identifies a fabric line when the same list holds stock fabric, the
// customer's own and privately sourced fabric, the last two having no id.
const fabricKeyOf = (entry) => (entry.privateSupplied ? 'private-supplied' : entry.clientSupplied ? 'client-supplied' : entry.fabricId);

function DepartmentFabricPicker({ fabrics, inventory, allocated, readOnly = false, canRevoke = false, onRevoke, departmentLabel, storeKey, onQuantity, onRemove, onAdd }) {
  // Typing narrows the list by SKU, name or type, so a code like 0002 finds
  // its fabric without scrolling through everything held.
  const [search, setSearch] = useState('');
  // Shown as the total held across every store; Inventory check the store
  // itself when they approve it.
  const availableAtStore = (fabric) => toNumber(fabric?.quantity);
  return (
    <div className="os-field fabric-picker department-fabric-picker">
      <span>Fabric for {departmentLabel || 'this garment'}</span>
      {fabrics.length ? (
        <ul className="fabric-chosen">
          {fabrics.map((entry) => {
            const stock = inventory.find((fabric) => fabric.id === entry.fabricId);
            const available = availableAtStore(stock);
            const short = Boolean(entry.fabricId) && toNumber(entry.quantity) > available;
            return (
              <li key={fabricKeyOf(entry)}>
                <div><strong>{stock?.sku ? `${stock.sku} · ` : ''}{entry.name}</strong><small>{entry.privateSupplied ? 'Sourced privately, not from inventory' : entry.clientSupplied ? 'The customer is bringing this' : `${available} ${stock?.unit || entry.unit} in stock`}</small></div>
                {entry.clientSupplied ? <span className="fabric-supplied">{entry.privateSupplied ? 'Private' : 'Customer\'s own'}</span> : (
                  <label><input type="number" min="0" step="0.01" value={entry.quantity ?? ''} disabled={allocated || readOnly} onChange={(event) => onQuantity(entry.fabricId, event.target.value)} aria-label={`How much ${entry.name} this department needs`} /><span>{entry.unit || 'units'}</span></label>
                )}
                {/* Once fabric has been released it can only be taken back by the Owner or
                    Admin, and the button works for them. Everyone else is not shown a
                    button that would do nothing. */}
                {allocated && !readOnly ? (canRevoke ? (
                  <button type="button" onClick={() => onRevoke?.(fabricKeyOf(entry), entry.name)} aria-label={`Revoke ${entry.name}`} title="Take this fabric off the job">×</button>
                ) : null) : (
                  <button type="button" disabled={readOnly} onClick={() => onRemove(fabricKeyOf(entry))} aria-label={`Remove ${entry.name}`}>×</button>
                )}
                {short ? <p>Only {available} {stock?.unit} left.</p> : null}
              </li>
            );
          })}
        </ul>
      ) : null}
      <input
        type="search"
        value={search}
        disabled={allocated || readOnly}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Search fabric by SKU or name…"
        aria-label={`Search fabric for ${departmentLabel || 'this garment'}`}
      />
      <select value="" disabled={allocated || readOnly} onChange={(event) => { onAdd(event.target.value); event.target.value = ''; setSearch(''); }}>
        <option value="">{fabrics.length ? 'Add another fabric…' : 'Select inventory fabric'}</option>
        <option value="client-supplied">Client supplied</option>
        <option value="private-supplied">Private supplied</option>
        {/* Choosing is a request to Inventory, who confirm what is on the
            shelf when they approve it, so nothing is greyed out here. */}
        {inventory
          .filter((fabric) => !fabrics.some((entry) => entry.fabricId === fabric.id))
          .filter((fabric) => !search.trim() || `${fabric.sku || ''} ${fabric.name} ${fabric.type || ''}`.toLowerCase().includes(search.trim().toLowerCase()))
          .map((fabric) => {
            const available = availableAtStore(fabric);
            return <option key={fabric.id} value={fabric.id}>{fabric.sku ? `${fabric.sku} · ` : ''}{fabric.name} ({available} {fabric.unit})</option>;
          })}
      </select>
      {allocated ? <span className="os-fabric-hint">Already allocated — stock has been taken for this item.</span> : null}
      {!allocated && readOnly ? <span className="os-fabric-hint">Locked because this order is completed.</span> : null}
    </div>
  );
}

// Ready work with a tailor on it that nobody has marked yet.
const unscoredCount = (job) => (job.items || []).reduce((total, item) => (
  total + (item.tailors || []).reduce((count, name) => {
    const units = scoreDepartmentsOf(item, name);
    return count + (units.length
      ? units.filter((department) => departmentScoreOf(item, name, department)?.score === undefined).length
      : (item.scores?.[name]?.score === undefined ? 1 : 0));
  }, 0)
), 0);

// The Inventory Manager's view of production: what is due and who has it, to see
// what fabric will be wanted. It is read-only on purpose — fabric supply is this
// role's job, running production is the Production Manager's — so there is no
// button here that assigns, edits or moves a job along. The one action offered
// is the hand-off to the Assign Fabric tab.
function InventoryProductionView({ productionJobs = [], onNavigate }) {
  const departments = useDepartments();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [openJobBase, setOpenJob] = useState(null);
  const openJob = useWithStyleImages(openJobBase);
  // A data: URL cannot be opened in a new tab, so a reference image opens here.
  const [viewingImage, setViewingImage] = useState(null);
  const PAGE_SIZE = 10;
  const tabs = ['All', 'Order Sheet Confirmed', 'Assigned', 'In Progress'];
  const tabLabel = (tab) => (tab === 'Order Sheet Confirmed' ? 'Ready to Assign' : tab);
  const activeJobs = productionJobs.filter((job) => !isFinishedStatus(job.status));
  const filtered = activeJobs
    .filter((job) => (statusFilter === 'All' || job.status === statusFilter)
      && `${job.customer} ${job.invoiceNumber} ${job.item}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => {
      const first = new Date(a.delivery).getTime();
      const second = new Date(b.delivery).getTime();
      if (Number.isNaN(first)) return 1;
      if (Number.isNaN(second)) return -1;
      return first - second;
    });
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const departmentName = (key) => departments.find((entry) => entry.key === key)?.name || key;
  const th = { padding: '11px 14px', background: '#faf7f3', fontSize: 11, fontWeight: 700, color: '#8a7a6a', letterSpacing: '0.08em', textTransform: 'uppercase', textAlign: 'left', borderBottom: '1px solid #eee5da' };

  return (
    <div className="os-page">
      <PriorityProductionQueue productionJobs={productionJobs} onOpenJob={setOpenJob} />

      <div className="os-card" style={{ marginTop: 16 }}>
        <div className="os-card-head">
          <Factory size={15} style={{ color: '#c0a87a' }} />
          <div>
            <strong>Production Job List</strong>
            <p>Every active job. View only — assigning and managing jobs is done by Production.</p>
          </div>
        </div>
        <div style={{ padding: '0 14px 12px' }}>
          <div style={{ position: 'relative', marginBottom: 12, maxWidth: 420 }}>
            <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#b0a090', pointerEvents: 'none' }} />
            <input
              value={query}
              onChange={(event) => { setQuery(event.target.value); setPage(1); }}
              placeholder="Search by customer, invoice or item…"
              style={{ width: '100%', padding: '9px 12px 9px 32px', border: '1px solid #ddd5c8', borderRadius: 8, fontSize: 13, outline: 'none', boxSizing: 'border-box', color: '#1a1611' }}
            />
          </div>
          <nav style={{ display: 'flex', gap: 6, overflowX: 'auto' }}>
            {tabs.map((tab) => {
              const count = tab === 'All' ? activeJobs.length : activeJobs.filter((job) => job.status === tab).length;
              const on = statusFilter === tab;
              return (
                <button key={tab} type="button" onClick={() => { setStatusFilter(tab); setPage(1); }}
                  style={{ padding: '7px 14px', borderRadius: 20, border: '1px solid', borderColor: on ? '#1a1611' : '#ddd5c8', background: on ? '#1a1611' : '#fff', color: on ? '#fff' : '#5a4e42', fontSize: 12, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: 6, fontFamily: 'inherit' }}>
                  {tabLabel(tab)}
                  <span style={{ background: on ? 'rgba(255,255,255,0.2)' : '#eee5da', color: on ? '#fff' : '#8a7a6a', borderRadius: 10, padding: '1px 7px', fontSize: 11 }}>{count}</span>
                </button>
              );
            })}
          </nav>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 760 }}>
            <thead>
              <tr>{['Customer', 'Item', 'Delivery', 'Tailor', 'Fabric', 'Status', ''].map((heading) => <th key={heading} style={th}>{heading}</th>)}</tr>
            </thead>
            <tbody>
              {visible.length ? visible.map((job) => (
                <tr key={job.id} style={{ borderBottom: '1px solid #f3ede5' }}>
                  <td style={{ padding: '12px 14px' }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#1a1611' }}>{job.customer}</div>
                    <div style={{ fontSize: 11, color: '#8a7a6a' }}>{job.invoiceNumber}</div>
                  </td>
                  <td style={{ padding: '12px 14px', fontSize: 13, color: '#1a1611' }}>
                    <div style={{ fontWeight: 600 }}>{job.item}</div>
                    <div style={{ fontSize: 11, color: '#8a7a6a' }}>{jobPieceTotal(job)} {jobPieceTotal(job) === 1 ? 'piece' : 'pieces'}</div>
                  </td>
                  <td style={{ padding: '12px 14px', fontSize: 13, color: '#5a4e42', whiteSpace: 'nowrap' }}>
                    <div>{job.delivery ? new Date(`${job.delivery}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'No date'}</div>
                    {job.delivery ? <div style={{ marginTop: 2, fontSize: 11, fontWeight: 600, color: daysUntilDue(job.delivery) < 0 ? '#8a3520' : '#2a7d4f' }}>{dueDateLabel(job.delivery, job.status)}</div> : null}
                  </td>
                  <td style={{ padding: '12px 14px' }}><JobTailorNames job={job} /></td>
                  <td style={{ padding: '12px 14px', fontSize: 12, color: job.fabricConfirmed ? '#2a7d4f' : '#7a6030' }}>
                    <div style={{ fontWeight: 600 }}>{job.fabric || 'Not selected'}</div>
                    <div style={{ fontSize: 11 }}>{job.fabricConfirmed ? 'Confirmed' : 'Pending'}</div>
                  </td>
                  <td style={{ padding: '12px 14px' }}><Status>{job.status === 'Order Sheet Confirmed' ? 'Ready to Assign' : job.status}</Status></td>
                  <td style={{ padding: '12px 14px' }}>
                    <button type="button" onClick={() => setOpenJob(job)} style={{ padding: '5px 12px', border: '1px solid #ddd5c8', borderRadius: 6, background: '#fff', color: '#5a4e42', fontSize: 12, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5, fontFamily: 'inherit' }}>
                      <Eye size={12} /> View
                    </button>
                  </td>
                </tr>
              )) : (
                <tr><td colSpan={7} style={{ padding: '32px 18px', textAlign: 'center', color: '#8a7a6a', fontSize: 13 }}>No active production jobs{query || statusFilter !== 'All' ? ' match this search' : ''}.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {filtered.length > PAGE_SIZE ? (
          <div style={{ padding: '0 14px' }}>
            <Pagination page={currentPage} pageSize={PAGE_SIZE} total={filtered.length} onPage={setPage} noun="jobs" />
          </div>
        ) : null}
      </div>

      {openJob ? (() => {
        const garments = Array.isArray(openJob.items) ? openJob.items : [];
        const needsFabric = garments.some((item) => !item.fabricAllocated);
        return (
          <div role="dialog" aria-label="Production job details" onClick={() => setOpenJob(null)}
            style={{ position: 'fixed', inset: 0, background: 'rgba(26,22,17,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 200, padding: 16 }}>
            <div onClick={(event) => event.stopPropagation()} style={{ background: '#fff', borderRadius: 14, width: '100%', maxWidth: 560, maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.3)' }}>
              <div style={{ background: '#1a1611', color: '#fff', padding: '16px 20px', borderRadius: '14px 14px 0 0' }}>
                <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{openJob.invoiceNumber}</div>
                <div style={{ fontSize: 17, fontWeight: 800 }}>{openJob.customer}</div>
                <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.6)' }}>{openJob.store ? `${openJob.store} · ` : ''}{jobPieceTotal(openJob)} {jobPieceTotal(openJob) === 1 ? 'piece' : 'pieces'}</div>
              </div>
              <div style={{ padding: 20, display: 'grid', gap: 14 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, fontSize: 13 }}>
                  <div><small style={{ display: 'block', color: '#8a7a6a', textTransform: 'uppercase', fontSize: 10, letterSpacing: '0.08em' }}>Status</small><Status>{openJob.status === 'Order Sheet Confirmed' ? 'Ready to Assign' : openJob.status}</Status></div>
                  <div><small style={{ display: 'block', color: '#8a7a6a', textTransform: 'uppercase', fontSize: 10, letterSpacing: '0.08em' }}>Delivery</small>{openJob.delivery ? new Date(`${openJob.delivery}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'No date'}</div>
                  <div style={{ gridColumn: '1 / -1' }}><small style={{ display: 'block', color: '#8a7a6a', textTransform: 'uppercase', fontSize: 10, letterSpacing: '0.08em', marginBottom: 3 }}>{jobTailors(openJob).length > 1 ? 'Tailors' : 'Tailor'}</small><JobTailorNames job={openJob} />{jobTailors(openJob).map((name) => <div key={name} style={{ marginTop: 4, fontSize: 12, color: '#5a4e42' }}>{name}: {tailorPiecesOnJob(openJob, name)} {tailorPiecesOnJob(openJob, name) === 1 ? 'piece' : 'pieces'}</div>)}</div>
                </div>
                {(garments.length ? garments : [{ item: openJob.item }]).map((garment, index) => {
                  const lines = Array.isArray(garment.fabrics) ? garment.fabrics.filter((line) => line.fabricId || line.clientSupplied || line.name) : [];
                  const keys = Array.isArray(garment.departments) ? garment.departments : [];
                  // An older single-garment order keeps its photos on the job itself.
                  const jobImages = index === 0 ? (openJob.styleImages || []) : [];
                  const jobVideos = index === 0 ? (openJob.styleVideos || []) : [];
                  const images = Array.isArray(garment.styleImages) && garment.styleImages.length ? garment.styleImages : jobImages;
                  const videos = Array.isArray(garment.styleVideos) && garment.styleVideos.length ? garment.styleVideos : jobVideos;
                  return (
                    <div key={index} style={{ border: '1px solid #eee5da', borderRadius: 10, padding: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontWeight: 700, color: '#1a1611', fontSize: 14 }}>
                        <span>{garment.item || openJob.item}{garment.pieces > 1 ? ` × ${garment.pieces}` : ''}</span>
                        {garment.fabricAllocated ? <span style={{ fontSize: 11, color: '#2a7d4f' }}>Fabric released</span> : <span style={{ fontSize: 11, color: '#7a6030' }}>Fabric not released</span>}
                      </div>
                      {keys.length ? <div style={{ marginTop: 6, fontSize: 12, color: '#5a4e42' }}>Department: {keys.map(departmentName).join(', ')}</div> : null}
                      <div style={{ marginTop: 6, fontSize: 12, color: '#5a4e42' }}>
                        Fabric: {lines.length ? lines.map((line) => (line.clientSupplied ? fabricEntryLabel(line) : `${line.name || 'Fabric'}${Number(line.quantity) > 0 ? ` — ${line.quantity} ${line.unit || ''}`.trimEnd() : ''}`)).join('; ') : (garment.fabric || openJob.fabric || 'Not selected yet')}
                      </div>
                      {(garment.designNotes || (index === 0 ? openJob.designNotes : '')) ? <div style={{ marginTop: 6, fontSize: 12, color: '#8a7a6a' }}>Notes: {garment.designNotes || openJob.designNotes}</div> : null}
                      <div style={{ marginTop: 10 }}>
                        <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#8a7a6a', fontWeight: 700, marginBottom: 4 }}>Reference Images ({images.length})</div>
                        {images.length ? (
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                            {images.map((image, imageIndex) => (
                              image.dataUrl || image.url ? (
                                <button key={`${image.label}-${imageIndex}`} type="button" className="tailor-style-image" title={image.label}
                                  onClick={() => setViewingImage({ ...image, dataUrl: image.dataUrl || image.url })}>
                                  <img src={image.dataUrl || image.url} alt={image.label || `Reference ${imageIndex + 1}`} />
                                  <span>{image.label || `Image ${imageIndex + 1}`}</span>
                                </button>
                              ) : (
                                <span key={`${image.label}-${imageIndex}`} className="tailor-style-ref">
                                  <strong>{image.label || `Image ${imageIndex + 1}`}</strong>
                                  <small>{image.name}</small>
                                </span>
                              )
                            ))}
                          </div>
                        ) : (
                          <p style={{ margin: 0, fontSize: 13, color: '#b0a090' }}>No reference images uploaded</p>
                        )}
                      </div>
                      {videos.length ? (
                        <div style={{ marginTop: 10 }}>
                          <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#8a7a6a', fontWeight: 700, marginBottom: 4 }}>Reference Videos ({videos.length})</div>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
                            {videos.map((video, videoIndex) => (
                              <div key={video.publicId || `${video.name}-${videoIndex}`}>
                                <video src={video.url} controls preload="metadata" style={{ width: '100%', borderRadius: 8, background: '#000', display: 'block' }} />
                                <small style={{ display: 'block', marginTop: 2, color: '#8a7a6a' }}>{video.label || video.name || `Video ${videoIndex + 1}`}</small>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
                <p style={{ margin: 0, fontSize: 12, color: '#8a7a6a' }}>View only. Jobs are assigned and managed by the Production Manager.</p>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, padding: '0 20px 20px' }}>
                {needsFabric ? (
                  <button type="button" onClick={() => onNavigate?.('Assign Fabric', { invoice: openJob.invoiceNumber })}
                    style={{ padding: '9px 16px', border: 'none', borderRadius: 8, background: '#c97b08', color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                    Assign Fabric
                  </button>
                ) : null}
                <button type="button" onClick={() => setOpenJob(null)} style={{ padding: '9px 16px', border: '1px solid #ddd5c8', borderRadius: 8, background: '#fff', color: '#5a4e42', fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>Close</button>
              </div>
            </div>
          </div>
        );
      })() : null}

      {viewingImage ? (
        <div role="dialog" aria-label={viewingImage.label || 'Reference image'} onClick={() => setViewingImage(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(26,22,17,0.75)', zIndex: 1100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <div style={{ maxWidth: '90vw', maxHeight: '90vh', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }} onClick={(event) => event.stopPropagation()}>
            <img src={viewingImage.dataUrl} alt={viewingImage.label || 'Reference image'} style={{ maxWidth: '100%', maxHeight: '80vh', borderRadius: 8, boxShadow: '0 24px 60px rgba(0,0,0,0.4)' }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: '#fff' }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>{viewingImage.label || 'Reference image'}</span>
              <button type="button" onClick={() => setViewingImage(null)} style={{ padding: '6px 14px', border: '1px solid rgba(255,255,255,0.3)', borderRadius: 6, background: 'transparent', color: '#fff', fontSize: 12, cursor: 'pointer' }}>Close</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

// The filters on the Production board. Awaiting Fabrics Allocation is the work
// the Production Manager has to do for jobs that have not had every garment's
// fabric allocated yet; finished jobs have nothing left to allocate.
const AWAITING_FABRIC = 'Awaiting Fabrics Allocation';
// Not a tab of its own: what the In Progress figure counts, shown when it is clicked.
const WITH_TAILORS = 'With tailors';
// Set from the Production Manager's Overview cards, and shown as a chip rather than a tab.
const ACTIVE_JOBS = 'Active jobs';
const DUE_SOON = 'Due in 7 days';
const ACTIVE_STATUSES = ['Order Sheet Confirmed', 'Assigned', 'In Progress'];
// In Progress work whose delivery date falls from today to seven days ahead.
const dueWithinSevenDays = (job) => {
  if (job.status !== 'In Progress' || !job.delivery) return false;
  const day = String(job.delivery).slice(0, 10);
  const today = todayIso();
  return day >= today && day <= addDaysIso(today, 7);
};
const PRODUCTION_FILTERS = ['All', 'Order Sheet Confirmed', 'Assigned', 'In Progress', 'Ready', AWAITING_FABRIC, 'Stopped'];
const awaitingFabricAllocation = (job) => {
  if (['Ready', 'Ready for Collection', 'Completed'].includes(job.status)) return false;
  const garments = Array.isArray(job.items) && job.items.length ? job.items : [job];
  return garments.some((item) => !item.fabricAllocated);
};

function ProductionView({ productionJobs, blockedJobs = [], onUpdateJob, currentRole, onOverrideHold, onApproveInvoice, onOrderSheetUpdated }) {
  const departments = useDepartments();
  const canOverrideHold = ['owner', 'admin'].includes(currentRole?.id);
  // Stop Production: asked for twice (choose it, then confirm) so it cannot be done by a slip.
  const [stopping, setStopping] = useState(false);
  const [stopReason, setStopReason] = useState('');
  const [stopBusy, setStopBusy] = useState(false);
  const [stopError, setStopError] = useState('');
  const [pendingReject, setPendingReject] = useState(null);
  const [heldPage, setHeldPage] = useState(1);
  const HELD_PAGE_SIZE = 5;
  const [statusFilter, setStatusFilter] = useState('All');
  const [query, setQuery] = useState('');
  const [jobModalBase, setJobModal] = useState(null);
  const jobModal = useWithStyleImages(jobModalBase);
  useEffect(() => { setStopping(false); setStopReason(''); setStopError(''); }, [jobModal?.invoiceNumber]);
  const [toast, setToast] = useState(null);
  const [inventory, setInventory] = useState([]);
  const [tailors, setTailors] = useState([]);
  const [tailorsStatus, setTailorsStatus] = useState('loading');
  const [pendingFabricSaves, setPendingFabricSaves] = useState(0);
  const [sendingFabricFor, setSendingFabricFor] = useState(null);
  const [fabricSendFailed, setFabricSendFailed] = useState(null);
  const autoSentRef = useRef('');
  const [allocatingJobId, setAllocatingJobId] = useState(null);
  const [settingInProgress, setSettingInProgress] = useState(false);
  const [confirmReady, setConfirmReady] = useState(null);
  // Chrome refuses to open a data: URL in a new tab (blank page, no error),
  // so a reference image is shown full-size in place instead.
  const [viewingImage, setViewingImage] = useState(null);
  const [page, setPage] = useState(1);
  const toastTimerRef = useRef(null);

  // A notification (or any other deep link) names a job by invoice number;
  // without this, landing on 'Production' always meant the generic list —
  // opening the matching job's modal is otherwise only ever triggered by
  // clicking "View" in the table/cards below.
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedInvoice = searchParams.get('invoice');
  useEffect(() => {
    if (!requestedInvoice) return;
    const match = productionJobs.find((job) => job.invoiceNumber === requestedInvoice)
      || blockedJobs.find(({ job }) => job.invoiceNumber === requestedInvoice)?.job;
    if (!match) return;
    setJobModal(match);
    setSearchParams({}, { replace: true });
  }, [requestedInvoice, productionJobs, blockedJobs, setSearchParams]);

  // The sidebar shortcuts open this board already filtered (?filter=In Progress,
  // Order Sheet Confirmed or Awaiting Fabrics Allocation). It also works when
  // the board is already open, and the parameter is dropped once applied so the
  // same shortcut can be used again.
  const requestedFilter = searchParams.get('filter');
  useEffect(() => {
    if (!requestedFilter) return;
    if ([...PRODUCTION_FILTERS, ACTIVE_JOBS, DUE_SOON].includes(requestedFilter)) {
      setStatusFilter(requestedFilter);
      setPage(1);
    }
    setSearchParams({}, { replace: true });
  }, [requestedFilter, setSearchParams]);

  const filteredJobs = productionJobs.filter((job) => (
    (statusFilter === 'All' ? true : statusFilter === AWAITING_FABRIC ? awaitingFabricAllocation(job) : statusFilter === WITH_TAILORS ? ['Assigned', 'In Progress'].includes(job.status) : statusFilter === ACTIVE_JOBS ? ACTIVE_STATUSES.includes(job.status) : statusFilter === DUE_SOON ? dueWithinSevenDays(job) : job.status === statusFilter)
    && `${job.customer} ${job.invoiceNumber} ${job.item}`.toLowerCase().includes(query.toLowerCase())
  ));
  // Every job the company has ever raised, rendered in full — in both a
  // desktop table and a duplicate mobile card list — with nothing to limit
  // it, is what made this board slower to open the longer the business ran.
  // The footer already claimed to show a page of it; now it actually is one.
  const JOBS_PAGE_SIZE = 10;
  const jobPageCount = Math.max(1, Math.ceil(filteredJobs.length / JOBS_PAGE_SIZE));
  const currentJobPage = Math.min(page, jobPageCount);
  const visibleJobs = filteredJobs.slice((currentJobPage - 1) * JOBS_PAGE_SIZE, currentJobPage * JOBS_PAGE_SIZE);
  const productionTabs = PRODUCTION_FILTERS;
  const readyToAssign = productionJobs.filter((job) => job.status === 'Order Sheet Confirmed').length;
  const inProgress = productionJobs.filter((job) => ['Assigned', 'In Progress'].includes(job.status)).length;
  const readyForCollection = productionJobs.filter((job) => job.status === 'Ready').length;
  // Held jobs, grouped by what is holding them. A job that cannot be worked is
  // now kept out of the queue rather than counted on a card while sitting in
  // it, so this is the one place to look for what is stuck.
  const blockedByReason = blockedJobs.reduce((groups, entry) => {
    groups[entry.reason] = [...(groups[entry.reason] || []), entry.job];
    return groups;
  }, {});

  const exceptionCards = [
    ...Object.entries(blockedByReason).map(([reason, jobs]) => [
      reason === 'Invoice unpaid' ? '₦' : reason === 'Measurements missing' ? '✂' : '⏳',
      reason,
      jobs.length,
      reason === 'Awaiting Accounts approval' ? 'With Accounts' : 'Cannot start',
      reason === 'Awaiting Accounts approval' ? 'Waiting' : 'Blocked',
    ]),
    // Fabric is a warning rather than a block: the job can be assigned and the
    // cloth confirmed before cutting.
    ['⚠', 'Fabric not confirmed', productionJobs.filter((job) => job.fabric && !job.fabricConfirmed && job.fabric !== 'Client supplied').length, 'Stock to confirm', 'Warning'],
    ['◇', 'Awaiting client fabric', productionJobs.filter((job) => job.fabric === 'Client supplied' && !job.fabricConfirmed).length, 'Not yet received', 'Warning'],
  ].filter((card) => card[2] > 0);
  const exceptionTotal = exceptionCards.reduce((total, card) => total + card[2], 0);
  const [showExceptions, setShowExceptions] = useState(false);
  const boardListRef = useRef(null);
  // Each figure on the board opens the jobs it counts: the first three filter the
  // list below, Exceptions lists what is stuck and why.
  const openBoardFilter = (filter) => {
    setShowExceptions(false);
    setStatusFilter(filter);
    setPage(1);
    setTimeout(() => boardListRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }), 0);
  };

  useEffect(() => {
    api.get('/oms/fabrics')
      .then((response) => setInventory(response.data?.data?.fabrics || []))
      .catch(() => notify('Unable to load current inventory'));
    loadTailors();
  }, []);

  // The tailor list used to be read once, when the board opened. A load that
  // failed or went stale left every dropdown on "No tailor available" with no
  // way back short of reloading the page, so it is read again whenever a job
  // is opened, and can be refreshed from the dropdown itself.
  const loadTailors = () => {
    setTailorsStatus((current) => (current === 'ready' ? current : 'loading'));
    return api.get('/oms/staff')
      .then((response) => {
        setTailors((response.data?.data?.staffUsers || []).filter((person) => person.role === 'tailor'));
        setTailorsStatus('ready');
      })
      .catch(() => { setTailorsStatus('error'); });
  };
  useEffect(() => {
    if (jobModal?.invoiceNumber) loadTailors();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobModal?.invoiceNumber]);

  const notify = (message, type = 'success') => {
    setToast({ message, type });
    window.clearTimeout(toastTimerRef.current);
    // "Set In Progress" also allocates fabric as part of starting the job, so
    // a missing fabric or quantity fails that click with only this toast to
    // say why — a success toast can disappear quickly, but an error needs
    // long enough to actually be read before it's gone.
    toastTimerRef.current = window.setTimeout(() => setToast(null), type === 'error' ? 7000 : 3500);
  };

  const updateJobWithToast = (job, changes, message) => {
    Promise.resolve(onUpdateJob(job.id, changes))
      .then(() => notify(message))
      .catch((error) => notify(error.response?.data?.message || 'Unable to update this job', 'error'));
  };

  // Everything this garment needs, from the list the order sheet carries. An
  // older order that named a single fabric arrives here as a list of one.
  const fabricLinesFor = (order) => {
    const chosen = (order.items || []).flatMap((item) => item.fabrics || []);
    const lines = chosen.length ? chosen : (order.fabrics || []);
    if (lines.length) {
      return lines
        .filter((line) => line.fabricId && Number(line.quantity) > 0)
        .map((line) => ({ fabricId: line.fabricId, quantity: Number(line.quantity), name: line.name, unit: line.unit }));
    }
    const single = inventory.find((fabric) => fabric.id === order.fabricId)
      || inventory.find((fabric) => fabric.name === order.fabric);
    const usage = Number(order.fabricUsage);
    return single && Number.isFinite(usage) && usage > 0
      ? [{ fabricId: single.id, quantity: usage, name: single.name, unit: single.unit }]
      : [];
  };

  const allocateFabric = async (order) => {
    if (order.fabric === 'Client supplied') {
      updateJobWithToast(order, { fabricConfirmed: true, fabricAllocated: true }, 'Client-supplied fabric confirmed');
      return;
    }
    const lines = fabricLinesFor(order);
    if (!lines.length) {
      notify('Select inventory fabric and enter the quantity used');
      return;
    }
    if (!order.tailor || order.tailor === 'Unassigned') {
      notify('Assign a tailor before allocating fabric');
      return;
    }
    if (!order.trackingToken) {
      notify('This job has no saved order sheet and cannot allocate stock');
      return;
    }

    setAllocatingJobId(order.id);
    try {
      const response = await api.post('/oms/fabrics/allocate', {
        fabrics: lines.map((line) => ({ fabricId: line.fabricId, quantity: line.quantity })),
        trackingToken: order.trackingToken,
        tailorName: order.tailor,
      });
      const allocated = response.data?.data?.allocated || [];
      // Stock moved for each of them, so the list on screen is read again
      // rather than patched one item at a time.
      api.get('/oms/fabrics')
        .then((fresh) => setInventory(fresh.data?.data?.fabrics || []))
        .catch(() => {});
      onUpdateJob(order.id, {
        fabricConfirmed: true,
        fabricAllocated: true,
        fabricAllocations: allocated,
      });
      notify(`${allocated.map((line) => `${line.quantity} ${line.unit} of ${line.name}`).join(', ')} allocated to ${order.invoiceNumber}`);
    } catch (error) {
      notify(error.response?.data?.message || 'Unable to allocate fabric');
    } finally {
      setAllocatingJobId(null);
    }
  };

  // The fabrics on the job being looked at. An order sheet raised with fabrics
  // arrives with them; an older one that named a single fabric is read as a
  // list of one, so nothing is lost.
  // Fabric is chosen (and, here in Production, allocated from stock) per
  // garment, not once for the whole order — a jacket and its lining are
  // rarely the same material. `itemIndex` is undefined only for a legacy
  // sheet with no real `items` array, where the modal itself stands in for
  // item 0 and the old whole-job fields are read/written directly, same
  // fallback used everywhere else in this component.
  const itemFabricsFor = (itemIndex, departmentKey) => {
    if (!jobModal) return [];
    let fabrics;
    if (itemIndex !== undefined) fabrics = jobModal.items?.[itemIndex]?.fabrics || [];
    else if (jobModal.fabrics?.length) fabrics = jobModal.fabrics;
    else if (jobModal.fabric === 'Client supplied') {
      fabrics = [{ fabricId: '', name: 'Client supplied', unit: '', quantity: '', clientSupplied: true }];
    } else {
      fabrics = jobModal.fabricId
        ? [{ fabricId: jobModal.fabricId, name: jobModal.fabric, unit: jobModal.fabricUnit, quantity: jobModal.fabricUsage || '' }]
        : [];
    }
    if (!departmentKey) return fabrics;
    const item = itemIndex !== undefined ? jobModal.items?.[itemIndex] : jobModal;
    const firstDepartment = item?.departments?.[0];
    return fabrics.filter((entry) => entry.departmentKey === departmentKey
      || (!entry.departmentKey && departmentKey === firstDepartment));
  };

  // Owner or Admin taking one released fabric off a garment: the server puts a
  // stock fabric back where it came from, and leaves client and private
  // supplied fabric out of the stock records altogether.
  const revokeFabric = async (itemIndex, fabricKey, fabricName) => {
    if (!jobModal?.trackingToken) return;
    const label = itemIndex !== undefined ? (jobModal.items?.[itemIndex]?.item || `Item ${itemIndex + 1}`) : jobModal.item;
    if (!window.confirm(`Take ${fabricName || 'this fabric'} off ${label}? ${['client-supplied', 'private-supplied'].includes(fabricKey) ? 'Nothing goes back to stock.' : 'It goes back to stock.'}`)) return;
    try {
      const response = await api.post('/oms/fabrics/allocate/release', {
        trackingToken: jobModal.trackingToken,
        fabricKey,
        ...(itemIndex !== undefined ? { itemIndex, itemName: label } : {}),
      });
      const data = response.data?.data || {};
      const sheet = data.orderSheet || {};
      const changes = Object.fromEntries(['items', 'fabrics', 'fabricAllocated', 'fabricAllocations', 'fabric', 'fabricId', 'fabricUsage', 'fabricUnit']
        .filter((key) => sheet[key] !== undefined).map((key) => [key, sheet[key]]));
      setJobModal((current) => ({ ...current, ...changes }));
      onUpdateJob(jobModal.id, changes);
      api.get('/oms/fabrics').then((fresh) => setInventory(fresh.data?.data?.fabrics || [])).catch(() => {});
      notify(`${fabricName || 'The fabric'} was taken off ${label}${data.restored?.length ? `; ${data.restored.map((line) => `${line.quantity} ${line.unit || ''} of ${line.name}`.replace(/\s+/g, ' ')).join(', ')} returned to stock` : ''}`, 'success');
    } catch (error) {
      notify(error.response?.data?.message || 'The fabric could not be taken off', 'error');
    }
  };

  const itemFabricAllocated = (itemIndex) => (
    itemIndex !== undefined ? Boolean(jobModal.items?.[itemIndex]?.fabricAllocated) : Boolean(jobModal.fabricAllocated)
  );

  // Written back to the specific item's own list (or, for a legacy sheet,
  // mirrored onto the single whole-job fields the board and tracking page
  // still read).
  const saveItemFabrics = (itemIndex, fabrics) => {
    if (['Ready', 'Ready for Collection'].includes(jobModal?.status) && !canOverrideHold) {
      notify('Fabric selections are locked once the order is completed', 'error');
      return;
    }
    if (itemIndex !== undefined) {
      const nextItems = jobModal.items.map((item, index) => (
        index === itemIndex ? { ...item, fabrics } : item
      ));
      setJobModal((current) => ({ ...current, items: nextItems }));
      setPendingFabricSaves((count) => count + 1);
      Promise.resolve(onUpdateJob(jobModal.id, { items: nextItems }))
        .catch((error) => notify(error.response?.data?.message || 'Unable to save the fabric selection', 'error'))
        .finally(() => setPendingFabricSaves((count) => Math.max(0, count - 1)));
      return;
    }
    const [first] = fabrics;
    const changes = {
      fabrics,
      fabric: first?.clientSupplied ? (first.privateSupplied ? 'Private supplied' : 'Client supplied') : first?.name || '',
      fabricId: first?.fabricId || '',
      fabricUnit: first?.unit || '',
      fabricUsage: first?.quantity || '',
      fabricConfirmed: false,
    };
    setJobModal((current) => ({ ...current, ...changes }));
    setPendingFabricSaves((count) => count + 1);
    Promise.resolve(onUpdateJob(jobModal.id, changes))
      .catch((error) => notify(error.response?.data?.message || 'Unable to save the fabric selection', 'error'))
      .finally(() => setPendingFabricSaves((count) => Math.max(0, count - 1)));
  };

  const addItemFabric = (itemIndex, departmentKey, fabricId) => {
    const all = itemFabricsFor(itemIndex);
    const current = itemFabricsFor(itemIndex, departmentKey);
    if (!fabricId || current.some((entry) => fabricKeyOf(entry) === fabricId)) return;
    const chosen = fabricId === 'client-supplied'
      ? { fabricId: '', name: 'Client supplied', unit: '', quantity: '', clientSupplied: true, departmentKey }
      : fabricId === 'private-supplied'
      ? { fabricId: '', name: 'Private supplied', unit: '', quantity: '', clientSupplied: true, privateSupplied: true, departmentKey }
      : (() => {
        const item = inventory.find((fabric) => fabric.id === fabricId);
        return item ? { fabricId: item.id, name: item.name, unit: item.unit, quantity: '', departmentKey } : null;
      })();
    if (chosen) saveItemFabrics(itemIndex, [...all, chosen]);
  };

  const setItemFabricQuantity = (itemIndex, departmentKey, fabricId, quantity) => saveItemFabrics(
    itemIndex, itemFabricsFor(itemIndex).map((entry) => (
      entry.fabricId === fabricId && (entry.departmentKey === departmentKey || (!entry.departmentKey && departmentKey === (itemIndex !== undefined ? jobModal.items?.[itemIndex] : jobModal)?.departments?.[0]))
        ? { ...entry, quantity, departmentKey } : entry
    ))
  );

  const removeItemFabric = (itemIndex, departmentKey, fabricId) => saveItemFabrics(
    itemIndex, itemFabricsFor(itemIndex).filter((entry) => !(
      fabricKeyOf(entry) === fabricId && (entry.departmentKey === departmentKey || (!entry.departmentKey && departmentKey === (itemIndex !== undefined ? jobModal.items?.[itemIndex] : jobModal)?.departments?.[0]))
    ))
  );

  // Fabric edits and tailor assignments are saved through different routes.
  // If a due-date request returns while the fabric save is still in flight,
  // its order-sheet snapshot can be older and must not replace the fabric the
  // manager just selected. Merge the assignment-owned fields into the live
  // modal items while retaining each item's latest fabric selection.
  const mergeAssignmentSheet = (current, sheet) => {
    if (!current || !sheet) return current || sheet;
    const currentItems = Array.isArray(current.items) ? current.items : [];
    const returnedItems = Array.isArray(sheet.items) ? sheet.items : [];
    if (!returnedItems.length) return { ...current, ...sheet };
    if (!currentItems.length) {
      const legacy = itemFabricsFor(undefined);
      return {
        ...current,
        ...sheet,
        items: returnedItems.map((item, index) => ({
          ...item,
          fabrics: index === 0 && legacy.length ? legacy : item.fabrics || [],
        })),
      };
    }
    return {
      ...current,
      ...sheet,
      items: returnedItems.map((item, index) => ({
        ...currentItems[index],
        ...item,
        fabrics: currentItems[index]?.fabrics ?? item.fabrics ?? [],
      })),
    };
  };

  // A single note for the whole order left one department reading
  // instructions meant for another — this keeps the note with the garment and
  // the department actually doing that work. Older, single-item order sheets
  // have no `items` array; the modal itself stands in for item 0 then, same
  // as everywhere else this fallback is used.
  const updateItemDepartmentNote = (itemIndex, departmentKey, value) => {
    if (jobModal.items?.length) {
      const nextItems = jobModal.items.map((item, index) => (
        index === itemIndex
          ? { ...item, departmentNotes: { ...item.departmentNotes, [departmentKey]: value } }
          : item
      ));
      setJobModal((current) => ({ ...current, items: nextItems }));
      onUpdateJob(jobModal.id, { items: nextItems });
    } else {
      const nextNotes = { ...jobModal.departmentNotes, [departmentKey]: value };
      setJobModal((current) => ({ ...current, departmentNotes: nextNotes }));
      onUpdateJob(jobModal.id, { departmentNotes: nextNotes });
    }
  };

  // Production chooses the fabric; Inventory approves it by releasing it. What
  // a garment's fabric is waiting on, for the line shown under its picker.
  const stockLinesOf = (itemIndex) => itemFabricsFor(itemIndex).filter((entry) => entry.fabricId && !entry.clientSupplied);
  const fabricSnapshot = (lines) => JSON.stringify([...lines]
    .map((line) => [String(line.fabricId), Number(line.quantity) || 0])
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)));
  const fabricApprovalFor = (itemIndex) => {
    const item = jobModal?.items?.[itemIndex];
    const lines = stockLinesOf(itemIndex);
    if (item?.fabricAllocated) {
      const by = item.fabricRequest?.approvedBy;
      return { state: 'approved', text: `Fabric approved and released by Inventory${by ? ` (${by})` : ''}.`, canSend: false };
    }
    if (!lines.length) return null;
    const request = item?.fabricRequest;
    const ready = lines.every((line) => Number(line.quantity) > 0);
    if (request?.status === 'Declined' && fabricSnapshot(request.fabrics || []) === fabricSnapshot(lines)) {
      return { state: 'declined', text: `Declined by ${request.declinedBy || 'Inventory'}${request.declineReason ? `: ${request.declineReason}` : '.'} Choose another fabric or quantity and it will be sent again.`, canSend: false };
    }
    if (request?.status === 'Pending' && fabricSnapshot(request.fabrics || []) === fabricSnapshot(lines)) {
      return { state: 'pending', text: `Sent to Inventory${request.requestedBy ? ` by ${request.requestedBy}` : ''} — waiting for their approval.`, canSend: false };
    }
    if (request?.status === 'Pending') {
      return { state: 'changed', ready, text: ready ? 'Sending your updated choice to Inventory…' : 'Say how much of each fabric is needed. It goes to Inventory for approval by itself.', canSend: true };
    }
    return { state: 'draft', ready, text: ready ? 'Sending to Inventory for approval…' : 'Say how much of each fabric is needed. It goes to Inventory for approval by itself.', canSend: true };
  };

  const sendFabricForApproval = async (itemIndex) => {
    const lines = itemFabricsFor(itemIndex).map((entry) => (entry.clientSupplied
      ? { clientSupplied: true, ...(entry.privateSupplied ? { privateSupplied: true } : {}), ...(entry.departmentKey ? { departmentKey: entry.departmentKey } : {}) }
      : { fabricId: entry.fabricId, quantity: Number(entry.quantity), ...(entry.departmentKey ? { departmentKey: entry.departmentKey } : {}) }));
    setSendingFabricFor(itemIndex);
    setFabricSendFailed(null);
    try {
      const response = await api.patch(`/oms/jobs/${jobModal.invoiceNumber}/fabrics`, { submit: true, items: [{ index: itemIndex, fabrics: lines }] });
      const sheet = response.data?.data?.orderSheet;
      if (sheet) {
        const merged = mergeAssignmentSheet(jobModal, sheet);
        setJobModal(merged);
        onUpdateJob(jobModal.id, merged);
      }
      notify('Sent to Inventory for approval', 'success');
    } catch (error) {
      setFabricSendFailed(itemIndex);
      notify(error.response?.data?.message || 'Unable to send the fabric to Inventory', 'error');
    } finally {
      setSendingFabricFor(null);
    }
  };

  // Nobody should have to remember to send it. Once the fabric and its
  // quantity are saved and sit still for a moment, it goes to Inventory. Each
  // choice is tried once automatically; a failure leaves a button to retry.
  useEffect(() => {
    if (!jobModal?.items?.length || pendingFabricSaves > 0 || sendingFabricFor !== null) return undefined;
    if (['Ready', 'Ready for Collection'].includes(jobModal.status)) return undefined;
    const index = jobModal.items.findIndex((_, at) => {
      const status = fabricApprovalFor(at);
      return status?.canSend && status.ready;
    });
    if (index < 0) return undefined;
    const key = `${jobModal.invoiceNumber}:${index}:${fabricSnapshot(stockLinesOf(index))}`;
    if (autoSentRef.current === key) return undefined;
    const timer = window.setTimeout(() => {
      autoSentRef.current = key;
      sendFabricForApproval(index);
    }, 1200);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobModal, pendingFabricSaves, sendingFabricFor]);

  // Allocates stock for one garment — `item`/`itemIndex` undefined for a
  // legacy sheet with no real items array, same fallback as elsewhere. Pure:
  // makes the API call and returns what changed, rather than touching state
  // itself, so a caller allocating several items in a row can commit them
  // all in one update instead of each write racing the next against a stale
  // closure of `jobModal`.
  const allocateFabricForItem = async (item, itemIndex, itemLabel) => {
    const itemFabrics = item.fabrics?.length ? item.fabrics : itemFabricsFor(undefined);
    const hasClientSupplied = itemFabrics.some((entry) => entry.clientSupplied)
      || (!itemFabrics.length && item.fabric === 'Client supplied');
    const stockFabrics = itemFabrics.filter((entry) => !entry.clientSupplied);
    if (hasClientSupplied && !stockFabrics.length) {
      notify(`Client-supplied fabric confirmed for ${itemLabel}`, 'success');
      return { success: true, changes: { fabricConfirmed: true, fabricAllocated: true } };
    }
    const lines = stockFabrics
      .filter((entry) => entry.fabricId && Number(entry.quantity) > 0)
      .map((entry) => ({ fabricId: entry.fabricId, quantity: Number(entry.quantity), name: entry.name, unit: entry.unit }));
    if (!lines.length) { notify(`Add a fabric and say how much ${itemLabel} needs`, 'error'); return { success: false }; }
    const itemTailor = (item.tailors || [])[0] || jobModal.tailor;
    if (!itemTailor || itemTailor === 'Unassigned') { notify(`Assign a tailor to ${itemLabel} before allocating fabric`, 'error'); return { success: false }; }
    try {
      const response = await api.post('/oms/fabrics/allocate', {
        fabrics: lines.map((line) => ({ fabricId: line.fabricId, quantity: line.quantity })),
        trackingToken: jobModal.trackingToken,
        tailorName: itemTailor,
        ...(itemIndex !== undefined ? { itemIndex, itemName: item.item || itemLabel } : {}),
      });
      const allocated = response.data?.data?.allocated || [];
      notify(`${allocated.map((line) => `${line.quantity} ${line.unit} of ${line.name}`).join(', ')} allocated to ${itemLabel}`, 'success');
      return { success: true, changes: { fabricConfirmed: true, fabricAllocated: true, fabricAllocations: allocated } };
    } catch (error) {
      notify(error.response?.data?.message || `Unable to allocate fabric for ${itemLabel}`, 'error');
      return { success: false };
    }
  };

  // Every garment on the job that hasn't already had its fabric taken from
  // stock — not just the first — committed in a single sheet update once
  // all of them have either succeeded or the whole thing is abandoned.
  const allocateAllFabrics = async () => {
    if (!jobModal) return false;
    if (!jobModal.trackingToken) { notify('This job has no saved order sheet', 'error'); return false; }
    setAllocatingJobId(jobModal.id);
    try {
      if (!jobModal.items?.length) {
        if (jobModal.fabricAllocated) return true;
        const result = await allocateFabricForItem(jobModal, undefined, jobModal.invoiceNumber);
        if (!result.success) return false;
        setJobModal((current) => ({ ...current, ...result.changes }));
        onUpdateJob(jobModal.id, result.changes);
        return true;
      }
      const items = [...jobModal.items];
      for (let index = 0; index < items.length; index += 1) {
        if (items[index].fabricAllocated) continue;
        // Nothing chosen for this item at all — "Nil, Production will
        // choose" is a real, supported state (same as before this session,
        // when fabric was pooled across every item rather than required on
        // each one), not an error. Starting the job must not be blocked by
        // a garment nobody has picked fabric for yet.
        const needsFabric = (items[index].fabrics || []).some((entry) => entry.fabricId || entry.clientSupplied);
        if (!needsFabric) continue;
        const itemLabel = items[index].item || `Item ${index + 1}`;
        // Fabric from stock is released by Inventory, not taken here. Customer
        // fabric needs no approval and is still confirmed as the job starts.
        if ((items[index].fabrics || []).some((entry) => entry.fabricId && !entry.clientSupplied)) {
          notify(items[index].fabricRequest?.status === 'Pending'
            ? `Inventory have not approved the fabric for ${itemLabel} yet.`
            : items[index].fabricRequest?.status === 'Declined'
            ? `Inventory declined the fabric for ${itemLabel}. Choose another.`
            : `Send the fabric for ${itemLabel} to Inventory for approval first.`, 'error');
          setJobModal((current) => ({ ...current, items }));
          onUpdateJob(jobModal.id, { items });
          return false;
        }
        // Each item is allocated in turn — a shortfall partway through must
        // not be masked by allocating the rest anyway.
        const result = await allocateFabricForItem(items[index], index, itemLabel);
        if (!result.success) {
          setJobModal((current) => ({ ...current, items }));
          onUpdateJob(jobModal.id, { items });
          return false;
        }
        items[index] = { ...items[index], ...result.changes };
      }
      setJobModal((current) => ({ ...current, items }));
      onUpdateJob(jobModal.id, { items });
      return true;
    } finally {
      api.get('/oms/fabrics').then((fresh) => setInventory(fresh.data?.data?.fabrics || [])).catch(() => {});
      setAllocatingJobId(null);
    }
  };

  const hasTailor = Boolean(jobModal?.tailor) && jobModal.tailor !== 'Unassigned';
  const startedJob = ['In Progress', 'Ready', 'Ready for Collection'].includes(jobModal?.status);
  const completedJob = ['Ready', 'Ready for Collection'].includes(jobModal?.status);
  // A finished job is the record of what was made. Only an Owner or Admin may
  // correct it; the server refuses the Production Manager too.
  const closedToMe = completedJob && !canOverrideHold;
  const notReadyBecause = jobModal && !completedJob
    ? readyBlockReason(jobModal, (key) => departmentConfig(departments, key)?.label || key)
    : '';
  const mayMarkReady = jobModal?.status === 'In Progress' && !notReadyBecause;

  return (
    <div className="os-page">
      {/* Toast */}
      {toast ? (
        <div style={{ position: 'fixed', bottom: 24, right: 24, zIndex: 9999, display: 'flex', alignItems: 'center', gap: 10, padding: '12px 18px', borderRadius: 10, background: toast.type === 'success' ? '#f0faf4' : toast.type === 'error' ? '#fff5f0' : '#fffbf0', border: '1px solid', borderColor: toast.type === 'success' ? '#c3e8d4' : toast.type === 'error' ? '#f3d5cc' : '#e8d9a0', color: toast.type === 'success' ? '#2a7d4f' : toast.type === 'error' ? '#8a3520' : '#7a6030', fontSize: 13, fontWeight: 600, boxShadow: '0 4px 16px rgba(0,0,0,0.10)' }}>
          {toast.type === 'success' ? <CheckCircle size={15} /> : <AlertCircle size={15} />}
          <span>{toast.message}</span>
        </div>
      ) : null}

      {pendingReject && (
        <InvoiceActionConfirmModal
          invoice={pendingReject.job}
          status="Rejected"
          onCancel={() => setPendingReject(null)}
          onConfirm={async () => {
            const { job } = pendingReject;
            setPendingReject(null);
            try {
              await onApproveInvoice?.(job.invoiceNumber, 'Rejected');
              notify(`${job.invoiceNumber} was rejected and returned to the Store Manager`);
            } catch (error) {
              notify(error.response?.data?.message || 'Unable to reject this invoice', 'error');
            }
          }}
        />
      )}

      {/* Page Header */}
      <div className="os-page-header">
        <div className="os-page-title">
          <Factory size={22} strokeWidth={1.5} style={{ color: '#c97b08', flexShrink: 0 }} />
          <div>
            <h2>Production Board</h2>
            <p>Manage job assignments, fabric allocation and production progress</p>
          </div>
        </div>
      </div>

      {/* KPI Stats Row */}
      <div className="os-kpi-row" style={{ gap: 12 }}>
        {[
          { icon: <ClipboardList size={18} strokeWidth={1.5} />, label: 'Ready to Assign', value: readyToAssign, detail: 'Awaiting tailor', color: '#c97b08', bg: '#fffbf0', open: () => openBoardFilter('Order Sheet Confirmed') },
          { icon: <Scissors size={18} strokeWidth={1.5} />, label: 'In Progress', value: inProgress, detail: 'Currently with tailors', color: '#4a6fa5', bg: '#f0f4ff', open: () => openBoardFilter(WITH_TAILORS) },
          { icon: <CheckCircle size={18} strokeWidth={1.5} />, label: 'Ready for Collection', value: readyForCollection, detail: 'Awaiting store pickup', color: '#2a7d4f', bg: '#f0faf4', open: () => openBoardFilter('Ready') },
          { icon: <AlertCircle size={18} strokeWidth={1.5} />, label: 'Exceptions', value: exceptionTotal, detail: 'Need attention', color: '#8a3520', bg: '#fff5f0', open: () => setShowExceptions((shown) => !shown) },
        ].map(({ icon, label, value, detail, color, bg, open }) => (
          <button key={label} type="button" className="os-kpi-link" aria-label={`${label}: ${value}. Open`} onClick={open} style={{ textAlign: 'left', cursor: 'pointer', font: 'inherit', background: '#fff', border: '1px solid #eee5da', borderRadius: 12, padding: '16px 18px', display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ width: 40, height: 40, borderRadius: 10, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color, flexShrink: 0 }}>{icon}</div>
            <div>
              <div style={{ fontSize: 22, fontWeight: 800, color: '#1a1611', lineHeight: 1 }}>{value}</div>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#5a4e42', marginTop: 2 }}>{label}</div>
              <div style={{ fontSize: 11, color: '#8a7a6a' }}>{detail}</div>
            </div>
          </button>
        ))}
      </div>

      {showExceptions ? (
        <div className="os-card" role="region" aria-label="Exceptions" style={{ borderColor: '#f0c8b8' }}>
          <div className="os-card-head" style={{ background: '#fff7f3' }}>
            <AlertCircle size={16} strokeWidth={1.5} style={{ color: '#8a3520' }} />
            <div><strong>Exceptions</strong><p>{exceptionTotal ? 'Orders that need attention, and why' : 'Nothing needs attention right now'}</p></div>
          </div>
          <div className="os-card-body" style={{ gap: 10 }}>
            {[
              ...Object.entries(blockedByReason).map(([reason, jobs]) => [reason, jobs]),
              ['Fabric not confirmed', productionJobs.filter((job) => job.fabric && !job.fabricConfirmed && job.fabric !== 'Client supplied')],
              ['Awaiting client fabric', productionJobs.filter((job) => job.fabric === 'Client supplied' && !job.fabricConfirmed)],
            ].filter(([, jobs]) => jobs.length).map(([reason, jobs]) => (
              <div key={reason}>
                <strong style={{ fontSize: 12 }}>{reason} ({jobs.length})</strong>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                  {jobs.map((job) => (
                    <button key={job.invoiceNumber} type="button" className="btn-ghost" onClick={() => setJobModal(job)} style={{ fontSize: 12 }}>{job.invoiceNumber} · {job.customer}</button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* The same queue the Production Manager has on their overview, so the
          Owner and Admin can watch the urgent jobs without that account.
          Clicking a job opens it here, as View does in the list below. */}
      {canOverrideHold ? (
        <PriorityProductionQueue productionJobs={productionJobs} onOpenJob={(job) => setJobModal(job)} />
      ) : null}

      {/* Columns come from .os-layout so the sidebar can stack on a phone; an
          inline grid-template-columns here left the job list 86px wide. */}
      <div className="os-layout os-layout-board" ref={boardListRef}>
        {/* Main: Active Jobs */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Held jobs. The Exceptions figure used to be a count with nothing
              behind it — no list, nothing to click. These are the orders that
              cannot be worked, each saying what is holding it.
              Shown only to whoever can actually act on it — releasing a held
              order is the Owner's and Admin's call, so a Production Manager
              saw this card with a reason and no button, which is exactly what
              made it read as clutter rather than useful information. */}
          {canOverrideHold && blockedJobs.length ? (
            // Active Jobs is the board's main job — an Owner or Admin opening
            // Production to check on work in progress had to scroll past a
            // list of held orders to reach it first. Flex `order` puts this
            // card visually after Active Jobs without reshuffling the huge
            // table markup that follows it.
            <div className="os-card" style={{ borderColor: '#f0c8b8', order: 2 }}>
              <div className="os-card-head" style={{ background: '#fff7f3' }}>
                <AlertCircle size={16} strokeWidth={1.5} style={{ color: '#8a3520' }} />
                <div>
                  <strong>Held — cannot start</strong>
                  <p>{blockedJobs.length} order{blockedJobs.length === 1 ? '' : 's'} waiting on something before production can begin</p>
                </div>
              </div>
              <div className="os-card-body" style={{ gap: 8 }}>
                {blockedJobs.slice((heldPage - 1) * HELD_PAGE_SIZE, heldPage * HELD_PAGE_SIZE).map(({ job, reason }) => (
                  <div
                    key={job.id || job.invoiceNumber}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
                      padding: '10px 12px', border: '1px solid #f3ede5', borderRadius: 9, background: '#fffdfb',
                    }}
                  >
                    <span style={{ fontFamily: 'monospace', fontSize: 12, color: '#5a4e42' }}>{job.invoiceNumber}</span>
                    <strong style={{ fontSize: 13, color: '#1a1611', flex: '1 1 10rem' }}>{job.customer}</strong>
                    <span style={{ fontSize: 12, color: '#8a7a6a' }}>{job.item || 'Order'}</span>
                    <span style={{
                      fontSize: 11.5, fontWeight: 700, color: '#8a3520', background: '#fff5f0',
                      border: '1px solid #f0c8b8', borderRadius: 999, padding: '3px 10px', whiteSpace: 'nowrap',
                    }}>{reason}</span>
                    {/* Releasing a held order is the Owner's and Admin's call.
                        Accounts approve the invoice; that is a separate thing. */}
                    {canOverrideHold && !/measurements/i.test(reason) ? (
                      <button
                        type="button"
                        onClick={() => onOverrideHold?.(job, reason)}
                        style={{
                          border: '1px solid #ddd5c8', borderRadius: 8, background: '#fff', color: '#1a1611',
                          fontSize: 12, fontWeight: 600, padding: '6px 12px', cursor: 'pointer', whiteSpace: 'nowrap',
                        }}
                      >Send to production anyway</button>
                    ) : null}
                    {/* The alternative to overriding the hold — decline the
                        invoice outright. It goes back to the Store Manager
                        and drops off this board rather than sitting held. */}
                    {canOverrideHold && !/measurements/i.test(reason) ? (
                      <button
                        type="button"
                        onClick={() => setPendingReject({ job, reason })}
                        style={{
                          border: '1px solid #f0c8b8', borderRadius: 8, background: '#fff', color: '#8a3520',
                          fontSize: 12, fontWeight: 600, padding: '6px 12px', cursor: 'pointer', whiteSpace: 'nowrap',
                        }}
                      >Reject</button>
                    ) : null}
                  </div>
                ))}
              </div>
              <div className="os-card-body" style={{ paddingTop: 0 }}>
                <Pagination
                  page={Math.min(heldPage, Math.max(1, Math.ceil(blockedJobs.length / HELD_PAGE_SIZE)))}
                  pageSize={HELD_PAGE_SIZE}
                  total={blockedJobs.length}
                  onPage={setHeldPage}
                  noun="held orders"
                />
              </div>
            </div>
          ) : null}

          <div className="os-card" style={{ order: 1 }}>
            <div className="os-card-head">
              <ClipboardList size={16} strokeWidth={1.5} style={{ color: '#c97b08' }} />
              <div><strong>Active Jobs</strong><p>All production orders currently in the system</p></div>
            </div>
            <div style={{ padding: '14px 18px 0', borderBottom: '1px solid #eee5da' }}>
              {/* Search */}
              <div style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap', alignItems: 'center' }}>
                <div style={{ position: 'relative', flex: 1, minWidth: 200 }}>
                  <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#b0a090', pointerEvents: 'none' }} />
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search by customer, invoice or item…"
                    style={{ width: '100%', padding: '9px 12px 9px 32px', border: '1px solid #ddd5c8', borderRadius: 8, fontSize: 13, outline: 'none', boxSizing: 'border-box', color: '#1a1611' }}
                  />
                </div>
              </div>
              {[ACTIVE_JOBS, DUE_SOON, WITH_TAILORS].includes(statusFilter) ? (
                <div data-testid="board-filter-chip" style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12, fontWeight: 700, color: '#5a4e42' }}>
                  Showing: {statusFilter === ACTIVE_JOBS ? 'Ready to Assign, Assigned and In Progress' : statusFilter === DUE_SOON ? 'In Progress, due in the next 7 days' : 'Assigned and In Progress'}
                  <button type="button" onClick={() => setStatusFilter('All')} style={{ border: '1px solid #ddd5c8', background: '#fff', borderRadius: 14, padding: '3px 10px', cursor: 'pointer', fontSize: 11 }}>Clear ✕</button>
                </div>
              ) : null}
              {/* Status tabs */}
              <nav style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 0 }}>
                {productionTabs.map((tab) => {
                  const count = tab === 'All' ? productionJobs.length : tab === AWAITING_FABRIC ? productionJobs.filter(awaitingFabricAllocation).length : productionJobs.filter((job) => job.status === tab).length;
                  const label = tab === 'Order Sheet Confirmed' ? 'Ready to Assign' : tab === 'Ready' ? 'Ready for Collection' : tab;
                  return (
                    <button
                      key={tab}
                      aria-pressed={statusFilter === tab}
                      onClick={() => setStatusFilter(tab)}
                      style={{ padding: '7px 14px', borderRadius: 20, border: '1px solid', borderColor: statusFilter === tab ? '#1a1611' : '#ddd5c8', background: statusFilter === tab ? '#1a1611' : '#fff', color: statusFilter === tab ? '#fff' : '#5a4e42', fontSize: 12, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}
                    >
                      {label}
                      <span style={{ background: statusFilter === tab ? 'rgba(255,255,255,0.2)' : '#eee5da', color: statusFilter === tab ? '#fff' : '#8a7a6a', borderRadius: 10, padding: '1px 7px', fontSize: 11 }}>{count}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Job Table — Desktop */}
            <div className="os-desktop-table" style={{ overflowX: 'auto' }}>
              <table className="prod-board-table" style={{ width: '100%', borderCollapse: 'collapse', display: 'table' }}>
                <thead>
                  <tr>
                    {['Customer', 'Item', 'Delivery', 'Tailor', 'Fabric', 'Status', ''].map((h) => (
                      <th key={h} style={{ padding: '11px 14px', background: '#faf7f3', fontSize: 11, fontWeight: 700, color: '#8a7a6a', letterSpacing: '0.08em', textTransform: 'uppercase', textAlign: 'left', borderBottom: '1px solid #eee5da', whiteSpace: 'nowrap' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visibleJobs.length ? visibleJobs.map((order, idx) => (
                    <tr key={order.id} style={{ borderBottom: idx < visibleJobs.length - 1 ? '1px solid #f3ede5' : 'none', background: 'white' }}
                      onMouseEnter={(e) => { e.currentTarget.style.background = '#faf7f3'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = 'white'; }}>
                      <td data-label="Customer" style={{ padding: '12px 14px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div style={{ width: 32, height: 32, borderRadius: '50%', background: '#1a1611', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, flexShrink: 0 }}>
                            {order.customer.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div style={{ fontSize: 13, fontWeight: 700, color: '#1a1611' }}>{order.customer}</div>
                            <div style={{ fontSize: 11, color: '#8a7a6a' }}>{order.invoiceNumber}</div>
                          </div>
                        </div>
                      </td>
                      <td data-label="Item" style={{ padding: '12px 14px', fontSize: 13, color: '#1a1611' }}>
                        <div style={{ fontWeight: 600 }}>{order.item}</div>
                        <div style={{ fontSize: 11, color: '#8a7a6a' }}>{jobPieceTotal(order)} {jobPieceTotal(order) === 1 ? 'piece' : 'pieces'}</div>
                      </td>
                      <td data-label="Delivery" style={{ padding: '12px 14px', fontSize: 13, color: '#5a4e42', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <Calendar size={12} style={{ color: '#b0a090' }} />
                          {order.delivery ? new Date(`${order.delivery}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'No date'}
                        </div>
                        {/* Nothing left to count down once the work is done. */}
                        {order.delivery && !isFinishedStatus(order.status) ? (
                          <div style={{ marginTop: 2, fontSize: 11, fontWeight: 600, color: daysUntilDue(order.delivery) < 0 ? '#8a3520' : '#2a7d4f' }}>{dueDateLabel(order.delivery, order.status)}</div>
                        ) : null}
                      </td>
                      <td data-label="Tailor" style={{ padding: '12px 14px' }}>
                        <JobTailorNames job={order} />
                      </td>
                      <td data-label="Fabric" style={{ padding: '12px 14px', fontSize: 12, color: order.fabricConfirmed ? '#2a7d4f' : '#7a6030' }}>
                        <div style={{ fontWeight: 600 }}>{order.fabric || 'Not selected'}</div>
                        <div style={{ fontSize: 11 }}>{order.fabricConfirmed ? 'Confirmed' : 'Pending'}</div>
                      </td>
                      <td data-label="Status" style={{ padding: '12px 14px' }}>
                        <Status>{order.status === 'Order Sheet Confirmed' ? 'Ready to Assign' : order.status === 'Ready' ? 'Ready for Collection' : order.status}</Status>
                        {order.status === 'Ready' && unscoredCount(order) ? <div style={{ marginTop: 4, fontSize: 11, fontWeight: 700, color: '#a76900' }}>★ Needs scoring</div> : null}
                      </td>
                      <td data-label="Actions" style={{ padding: '12px 14px' }}>
                        <button
                          type="button"
                          onClick={() => setJobModal(order)}
                          style={{ padding: '5px 12px', border: '1px solid #ddd5c8', borderRadius: 6, background: '#fff', color: '#5a4e42', fontSize: 12, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap' }}
                        >
                          <Eye size={12} /> {order.status === 'Ready' && unscoredCount(order) ? 'View & score' : 'View'}
                        </button>
                      </td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan={7} style={{ padding: '32px 18px', textAlign: 'center', color: '#8a7a6a', fontSize: 13 }}>
                        <ListsEmpty className="">No approved job sheets visible yet. Accounts must approve the invoice before Production can see the order sheet.</ListsEmpty>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobile job cards */}
            <div style={{ flexDirection: 'column', gap: 10, padding: '14px 14px' }} className="prod-mobile-cards">
              {visibleJobs.map((order) => (
                <div key={order.id} style={{ border: '1px solid #eee5da', borderRadius: 10, padding: '14px', background: '#fff', borderLeft: '3px solid #c97b08' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14, color: '#1a1611' }}>{order.customer}</div>
                      <div style={{ fontSize: 12, color: '#8a7a6a' }}>{order.invoiceNumber} · {order.item}</div>
                    </div>
                    <Status>{order.status === 'Order Sheet Confirmed' ? 'Ready to Assign' : order.status === 'Ready' ? 'Ready for Collection' : order.status}</Status>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                    <span style={{ fontSize: 12, color: '#5a4e42' }}>{jobTailors(order).length > 1 ? 'Tailors' : 'Tailor'}: <strong><JobTailorNames job={order} plain /></strong></span>
                    <span style={{ fontSize: 12, color: '#5a4e42' }}>Fabric: <strong>{order.fabric || '—'}</strong></span>
                  </div>
                  <button type="button" onClick={() => setJobModal(order)} style={{ width: '100%', padding: '8px', border: '1px solid #ddd5c8', borderRadius: 8, background: '#faf7f3', color: '#5a4e42', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
                    View Job Details
                  </button>
                </div>
              ))}
            </div>

            {filteredJobs.length > 0 && (
              <div style={{ padding: '4px 18px 12px' }}>
                <Pagination page={currentJobPage} pageSize={JOBS_PAGE_SIZE} total={filteredJobs.length} onPage={setPage} noun="jobs" />
              </div>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <aside className="os-sidebar">
          {/* Tailor availability */}
          <div className="os-card">
            <div className="os-card-head" style={{ padding: '12px 16px' }}>
              <Users size={14} strokeWidth={1.5} style={{ color: '#c97b08', flexShrink: 0 }} />
              <div><strong style={{ fontSize: 13 }}>Tailor Availability</strong></div>
            </div>
            <div style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
              {(tailors.length ? tailors : [
                { id: 'p1', displayName: 'Peter Okon', tailorGrade: 'Senior', tailorDepartment: 'Bespoke' },
                { id: 'p2', displayName: 'Segun Adeyemi', tailorGrade: 'Intermediate', tailorDepartment: 'Native' },
                { id: 'p3', displayName: 'Musa Ibrahim', tailorGrade: 'Senior', tailorDepartment: 'Suits' },
                { id: 'p4', displayName: 'Daniel Chinedu', tailorGrade: 'Junior', tailorDepartment: 'General' },
              ]).slice(0, 4).map((tailor) => {
                const load = productionJobs.filter((job) => job.tailor === tailor.displayName && job.status !== 'Ready').length;
                const pct = Math.min(load * 20, 100);
                return (
                  <div key={tailor.id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ width: 34, height: 34, borderRadius: '50%', background: '#1a1611', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, flexShrink: 0 }}>
                      {tailor.displayName.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase()}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#1a1611', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{tailor.displayName}</div>
                      <div style={{ fontSize: 10, color: '#8a7a6a' }}>{tailor.tailorDepartment || 'General'}</div>
                      <div style={{ height: 4, background: '#eee5da', borderRadius: 4, marginTop: 4, overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${pct}%`, background: pct >= 80 ? '#8a3520' : pct >= 60 ? '#c97b08' : '#2a7d4f', borderRadius: 4, transition: 'width 0.3s' }} />
                      </div>
                    </div>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#5a4e42', flexShrink: 0 }}>{load}/5</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Inventory Alerts */}
          <div className="os-card">
            <div className="os-card-head" style={{ padding: '12px 16px' }}>
              <AlertCircle size={14} strokeWidth={1.5} style={{ color: '#8a3520', flexShrink: 0 }} />
              <div><strong style={{ fontSize: 13 }}>Inventory Alerts</strong></div>
            </div>
            <div style={{ padding: '10px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {(inventory.filter((fabric) => toNumber(fabric.quantity) <= toNumber(fabric.lowStockThreshold || 5)).slice(0, 3).length
                ? inventory.filter((fabric) => toNumber(fabric.quantity) <= toNumber(fabric.lowStockThreshold || 5)).slice(0, 3)
                : [{ id: 'f1', name: 'Black Jacquard Wool', quantity: 1.5, unit: 'm' }, { id: 'f2', name: 'Shiffon (Green)', quantity: 3.2, unit: 'm' }]
              ).map((fabric) => (
                <div key={fabric.id} style={{ padding: '8px 10px', borderRadius: 8, background: '#fff5f0', border: '1px solid #f3d5cc', display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#8a3520' }}>{fabric.name}</div>
                  <div style={{ fontSize: 11, color: '#5a4e42' }}>Low stock: {fabric.quantity}{fabric.unit} remaining</div>
                </div>
              ))}
              {!inventory.filter((fabric) => toNumber(fabric.quantity) <= toNumber(fabric.lowStockThreshold || 5)).length && (
                <div style={{ fontSize: 12, color: '#2a7d4f', padding: '8px 0' }}>All inventory levels are healthy.</div>
              )}
            </div>
          </div>

          {/* Recent Activity */}
          <div className="os-card">
            <div className="os-card-head" style={{ padding: '12px 16px' }}>
              <Clock size={14} strokeWidth={1.5} style={{ color: '#c97b08', flexShrink: 0 }} />
              <div><strong style={{ fontSize: 13 }}>Recent Activity</strong></div>
            </div>
            <div style={{ padding: '10px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[...productionJobs].slice(0, 4).map((job) => (
                <div key={job.id} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                  <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#c97b08', marginTop: 5, flexShrink: 0 }} />
                  <div style={{ fontSize: 12, color: '#5a4e42', flex: 1 }}>
                    <strong style={{ color: '#1a1611' }}>{job.customer}</strong> {job.status === 'Ready' ? 'marked as ready' : job.tailor && job.tailor !== 'Unassigned' ? `assigned to ${job.tailor}` : 'job sheet released'}
                  </div>
                </div>
              ))}
              {!productionJobs.length && <div style={{ fontSize: 12, color: '#8a7a6a' }}>No recent production activity.</div>}
            </div>
          </div>
        </aside>
      </div>

      {/* Job Detail Modal */}
      {jobModal && (
        <div className="receive-stock-backdrop" onClick={(e) => e.target === e.currentTarget && setJobModal(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(26,22,17,0.55)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 560, maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 24px 60px rgba(0,0,0,0.22)' }}>
            {/* Modal Header */}
            <div className="job-modal-header" style={{ background: '#1a1611', borderRadius: '16px 16px 0 0', padding: '20px 22px', display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{ width: 44, height: 44, borderRadius: '50%', background: '#c97b08', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 800, flexShrink: 0 }}>
                {jobModal.customer.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase()}
              </div>
              <div className="job-modal-header-main" style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{jobModal.invoiceNumber}</div>
                <div style={{ fontSize: 16, fontWeight: 800, color: '#fff' }}>{jobModal.customer}</div>
                <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.6)' }}>{jobModal.item} · {jobPieceTotal(jobModal)} {jobPieceTotal(jobModal) === 1 ? 'piece' : 'pieces'}</div>
              </div>
              <div className="job-modal-header-actions" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Status>{jobModal.status === 'Order Sheet Confirmed' ? 'Ready to Assign' : jobModal.status === 'Ready' ? 'Ready for Collection' : jobModal.status}</Status>
                <button type="button" onClick={() => setJobModal(null)} style={{ width: 32, height: 32, borderRadius: '50%', border: '1px solid rgba(255,255,255,0.2)', background: 'transparent', color: 'rgba(255,255,255,0.7)', cursor: 'pointer', fontSize: 18, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>×</button>
              </div>
            </div>

            <div style={{ padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Info Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                {[
                  ['Style Images', `${jobModal.images || 0} references`],
                  ['Measurements', jobModal.measurements ? 'Included' : 'Not added'],
                  ['Store', jobModal.store || '—'],
                  ['Fabric Status', `${jobModal.fabric || 'Not selected'} · ${jobModal.fabricConfirmed ? 'Confirmed' : 'Pending'}`],
                  ['Delivery Date', jobModal.delivery ? new Date(`${jobModal.delivery}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }) : 'Not set'],
                ].map(([label, value]) => (
                  <div key={label} style={{ padding: '10px 12px', background: '#faf7f3', borderRadius: 8, border: '1px solid #eee5da' }}>
                    <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#8a7a6a', fontWeight: 700, marginBottom: 3 }}>{label}</div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#1a1611' }}>{value}</div>
                  </div>
                ))}
              </div>
              {Array.isArray(jobModal.fabricConfirmLog) && jobModal.fabricConfirmLog.length ? (
                <div data-testid="fabric-confirm-log" style={{ padding: '10px 12px', background: '#faf7f3', borderRadius: 8, border: '1px solid #eee5da' }}>
                  <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#8a7a6a', fontWeight: 700, marginBottom: 6 }}>Fabric confirmation log</div>
                  {jobModal.fabricConfirmLog.map((entry, index) => (
                    <div key={`${entry.at}-${index}`} style={{ fontSize: 12, color: '#1a1611' }}>
                      {entry.action} · {entry.by} ({String(entry.role || '').replace(/_/g, ' ')}) · {formatMoment(entry.at)}
                    </div>
                  ))}
                </div>
              ) : null}

              {/* An invoice can cover several garments; list them all so nothing
                  beyond the first item is missed on the floor. */}
              {jobModal.items?.length > 1 ? (
                <div className="job-item-list">
                  <div className="job-item-list-label">{jobModal.items.length} items on this order</div>
                  {jobModal.items.map((line, index) => (
                    <div key={`${line.item}-${index}`} className="job-item-row">
                      <span className="job-item-index">{index + 1}</span>
                      <div>
                        <strong>{line.item || 'Unnamed item'}</strong>
                        <small>
                          {toNumber(line.pieces) || 1} {(toNumber(line.pieces) || 1) === 1 ? 'piece' : 'pieces'}
                          {line.fabric ? ` · ${line.fabric}` : ''}
                          {line.delivery ? ` · due ${new Date(`${line.delivery}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}` : ''}
                        </small>
                        {line.designNotes ? <small className="job-item-note">{line.designNotes}</small> : null}
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}

              {/* `note` mirrors item 1's own design note from when the sheet
                  was raised, so showing it here as well as in that item's own
                  Design Notes box below just repeated the same text twice.
                  productionNote is the one field genuinely written at the
                  order level (Production's own textarea further down), so
                  only that belongs in a box separate from any one item. */}
              {jobModal.productionNote ? (
                <div style={{ padding: '12px 14px', background: '#fffbf0', border: '1px solid #e8d9a0', borderRadius: 8, fontSize: 13, color: '#5a4e42', whiteSpace: 'pre-line', overflowWrap: 'break-word' }}>
                  <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#8a7a6a', fontWeight: 700, marginBottom: 4 }}>Production Note</div>
                  {jobModal.productionNote}
                </div>
              ) : null}

              {/* "Anything else the tailor should know about the fit" — the
                  store manager's free-text note from raising the order
                  sheet. Distinct from the structured measurements below. */}
              {jobModal.fitNote ? (
                <div style={{ padding: '12px 14px', background: '#f0f4ff', border: '1px solid #c7d2f0', borderRadius: 8, fontSize: 13, color: '#5a4e42', whiteSpace: 'pre-line', overflowWrap: 'break-word' }}>
                  <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#8a7a6a', fontWeight: 700, marginBottom: 4 }}>Fit Notes</div>
                  {jobModal.fitNote}
                </div>
              ) : null}

              {/* Full production detail per garment — design notes, the
                  fabric this item needs (chosen when the sheet was raised,
                  and where Production allocates it from stock — one list,
                  not a separate whole-job step), reference images, and who
                  is assigned to make it. Measurements are the same for
                  every item, so they're shown once below rather than
                  repeated per item. Every item gets a card even with nothing
                  filled in yet — that's exactly when assigning a tailor and
                  a due date is most needed. */}
              {(() => {
                const hasRealItems = Boolean(jobModal.items?.length);
                return (hasRealItems ? jobModal.items : [jobModal]).map((item, index, list) => {
                const itemIndex = hasRealItems ? index : undefined;
                const itemAllocated = itemFabricAllocated(itemIndex);
                const itemImages = displayPictures(item.styleImages);
                return (
                  <div key={`${item.item}-${index}`} style={{ border: '1px solid #eee5da', borderRadius: 8, padding: '12px 14px', display: 'grid', gap: 10 }}>
                    {list.length > 1 ? (
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#1a1611' }}>Item {index + 1}: {item.item || 'Unnamed item'}</div>
                    ) : null}
                    {item.designNotes ? (
                      <div>
                        <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#8a7a6a', fontWeight: 700, marginBottom: 4 }}>Design Notes</div>
                        <div style={{ fontSize: 13, color: '#5a4e42' }}>{item.designNotes}</div>
                      </div>
                    ) : null}
                    {fabricRequirementOf(item) ? (
                      <div className="fabric-details-card">
                        <strong>Fabric details from the Store Manager — Inventory Manager to provide:</strong>{' '}
                        <span style={{ whiteSpace: 'pre-wrap' }}>{fabricRequirementOf(item)}</span>
                      </div>
                    ) : null}
                    {/* One loop now owns each department's details, fabric and
                        tailor. Keeping them inside the same card prevents an
                        allocation from looking as though it belongs to the
                        next department on a multi-department garment. */}
                    <TailorAssignmentPanel
                      job={jobModal}
                      itemIndex={itemIndex}
                      tailors={tailors}
                      tailorsStatus={tailorsStatus}
                      onReloadTailors={loadTailors}
                      departments={departments}
                      assignmentsLocked={closedToMe}
                      // Fabric remains selectable while production is under
                      // way and locks only after completion. A fabric already
                      // allocated from stock is independently protected.
                      renderDepartmentDetails={(departmentKey) => {
                        const config = departmentConfig(departments, departmentKey);
                        const values = item.departmentFields?.[departmentKey] || {};
                        return (
                          <div className="production-department-details">
                            {/* Each department's own readiness, set by its tailor
                                and by no one else. The order is not ready
                                until it is confirmed below. */}
                            {(() => {
                              const departmentIsReady = Boolean(item.departmentReady?.[departmentKey]);
                              const readyAt = item.departmentReadyAt?.[departmentKey];
                              // Where this department's pieces are shared, every tailor who has finished their share is
                              // named, not only the last one (the one who completed the department).
                              const shareLines = (item.tailorAssignments || []).filter((line) => line.department === departmentKey);
                              const finishedTailors = [...new Set(shareLines.filter((line) => item.tailorReadyAt?.[line.tailor]).map((line) => line.tailor))];
                              const readyBy = finishedTailors.length ? finishedTailors.join(', ') : item.departmentReadyBy?.[departmentKey];
                              return (
                                <div className="department-status" style={{ marginBottom: 8 }}>
                                  <div style={{ fontSize: 11, fontWeight: 700, color: '#8a7a6a', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Status</div>
                                  <div style={{ fontSize: 13, fontWeight: 700, marginTop: 3, color: departmentIsReady ? '#2a7d4f' : '#b0a090' }}>
                                    {departmentIsReady
                                      ? `Ready${readyBy ? ` · ${readyBy}` : ''}${readyAt ? ` · ${new Date(readyAt).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}`
                                      : `Not ready yet${finishedTailors.length ? ` · ${finishedTailors.join(', ')} finished their share` : ''}`}
                                  </div>
                                </div>
                              );
                            })()}
                            {config?.fields?.length ? (
                              <div className="os-grid-3" style={{ marginBottom: 8 }}>
                                {config.fields.map((field) => (
                                  <div key={field.key}>
                                    <div style={{ fontSize: 11, fontWeight: 700, color: '#8a7a6a', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{field.label}</div>
                                    <div style={{ fontSize: 13, color: values[field.key] ? '#1a1611' : '#b0a090', fontWeight: 600, marginTop: 3 }}>
                                      {values[field.key] || 'Not filled in'}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p style={{ margin: '0 0 8px', fontSize: 13, color: '#b0a090' }}>No fields configured for this department.</p>
                            )}
                            <label className="os-field">
                              <span style={{ fontSize: 10.5 }}>Instructions for {config?.label || departmentKey}</span>
                              <textarea
                                readOnly={closedToMe}
                                value={item.departmentNotes?.[departmentKey] || ''}
                                onChange={(event) => updateItemDepartmentNote(index, departmentKey, event.target.value)}
                                placeholder="Instructions for the tailor working this department..."
                                rows={2}
                              />
                            </label>
                          </div>
                        );
                      }}
                      renderDepartmentFabric={(departmentKey) => {
                        const config = departmentConfig(departments, departmentKey);
                        return (
                          <DepartmentFabricPicker
                            fabrics={itemFabricsFor(itemIndex, departmentKey)}
                            inventory={inventory}
                            allocated={itemAllocated}
                            readOnly={closedToMe}
                            canRevoke={canOverrideHold && Boolean(jobModal.trackingToken)}
                            onRevoke={(fabricKey, fabricName) => revokeFabric(itemIndex, fabricKey, fabricName)}
                            departmentLabel={config?.label || departmentKey}
                            storeKey={String(jobModal.storeKey || jobModal.store || '').trim().toLowerCase().replace(/\s+store$/i, '').replace(/[^a-z0-9]+/g, '-')}
                            onQuantity={(fabricId, quantity) => setItemFabricQuantity(itemIndex, departmentKey, fabricId, quantity)}
                            onRemove={(fabricId) => removeItemFabric(itemIndex, departmentKey, fabricId)}
                            onAdd={(fabricId) => addItemFabric(itemIndex, departmentKey, fabricId)}
                          />
                        );
                      }}
                      relatedSavePending={pendingFabricSaves > 0}
                      onSaved={(sheet) => {
                        const mergedSheet = mergeAssignmentSheet(jobModal, sheet);
                        setJobModal(mergedSheet);
                        onUpdateJob(jobModal.id, mergedSheet);
                      }}
                      onNotify={notify}
                    />

                    {itemIndex !== undefined ? (() => {
                      const status = fabricApprovalFor(itemIndex);
                      if (!status) return null;
                      const tone = status.state === 'approved' ? ['#f0faf4', '#c3e8d4', '#2a7d4f'] : status.state === 'declined' ? ['#fff5f0', '#f3d5cc', '#8a3520'] : ['#fffbf0', '#e8d9a0', '#7a6030'];
                      return (
                        <div className="fabric-approval" style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', padding: '10px 12px', borderRadius: 8, background: tone[0], border: `1px solid ${tone[1]}`, color: tone[2], fontSize: 13, fontWeight: 600 }}>
                          <span style={{ flex: 1, minWidth: 200 }}>{status.text}</span>
                          {status.canSend && status.ready && fabricSendFailed === itemIndex ? (
                            <button
                              type="button"
                              disabled={pendingFabricSaves > 0 || sendingFabricFor === itemIndex}
                              onClick={() => sendFabricForApproval(itemIndex)}
                              style={{ padding: '7px 14px', border: 'none', borderRadius: 8, background: '#1a1611', color: '#fff', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}
                            >Try sending again</button>
                          ) : null}
                        </div>
                      );
                    })() : null}

                    {canOverrideHold && itemAllocated && jobModal.trackingToken ? (
                      <AllocatedFabricActions
                        job={jobModal}
                        item={item}
                        itemIndex={itemIndex}
                        itemLabel={item.item || `Item ${index + 1}`}
                        inventory={inventory}
                        departments={departments}
                        onNotify={notify}
                        onChanged={(sheet) => {
                          const changes = Object.fromEntries(['items', 'fabrics', 'fabricAllocated', 'fabricAllocations', 'fabric', 'fabricId', 'fabricUsage', 'fabricUnit']
                            .filter((key) => sheet[key] !== undefined).map((key) => [key, sheet[key]]));
                          setJobModal((current) => ({ ...current, ...changes }));
                          onUpdateJob(jobModal.id, changes);
                        }}
                      />
                    ) : null}

                    <div>
                      <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#8a7a6a', fontWeight: 700, marginBottom: 4 }}>Reference Images ({itemImages.length})</div>
                      {itemImages.length ? (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                          {itemImages.map((image, imageIndex) => (
                            image.dataUrl ? (
                              <button
                                key={`${image.label}-${imageIndex}`}
                                type="button"
                                className="tailor-style-image"
                                onClick={() => setViewingImage(image)}
                                title={image.label}
                              >
                                <img src={image.dataUrl} alt={image.label || `Reference ${imageIndex + 1}`} />
                                <span>{image.label || `Image ${imageIndex + 1}`}</span>
                              </button>
                            ) : (
                              <span key={`${image.label}-${imageIndex}`} className="tailor-style-ref">
                                <strong>{image.label || `Image ${imageIndex + 1}`}</strong>
                                <small>{image.name}</small>
                              </span>
                            )
                          ))}
                        </div>
                      ) : (
                        <p style={{ margin: 0, fontSize: 13, color: '#b0a090' }}>No reference images uploaded</p>
                      )}
                    </div>

                    {Array.isArray(item.styleVideos) && item.styleVideos.length ? (
                      <div>
                        <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#8a7a6a', fontWeight: 700, marginBottom: 4 }}>Reference Videos ({item.styleVideos.length})</div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
                          {item.styleVideos.map((video, videoIndex) => (
                            <div key={video.publicId || `${video.name}-${videoIndex}`}>
                              <video src={video.url} controls preload="metadata" style={{ width: '100%', borderRadius: 8, background: '#000', display: 'block' }} />
                              <small style={{ display: 'block', marginTop: 2, color: '#8a7a6a' }}>{video.label || video.name || `Video ${videoIndex + 1}`}</small>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}

                  </div>
                );
                });
              })()}

              {/* One set of measurements for the whole order, not per item —
                  the figures themselves, not just whether they exist. */}
              <div style={{ border: '1px solid #eee5da', borderRadius: 8, padding: '12px 14px' }}>
                <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#8a7a6a', fontWeight: 700, marginBottom: 6 }}>Measurements</div>
                {/* An empty {} still counts as "present" to a plain truthy
                    check, which hid the free-text figures below whenever the
                    order sheet was raised before the customer was measured —
                    same distinction hasMeasurements() already makes. */}
                {(() => {
                  // Same label/value grid the Store Manager's customer profile
                  // uses for measurements, rather than a bulleted list — one
                  // figure per cell, in two columns, so a tailor can scan it
                  // the way it already reads everywhere else in the app.
                  const detailEntries = jobModal.measurementDetails ? orderedMeasurementEntries(jobModal.measurementDetails) : [];
                  const rows = detailEntries.length
                    ? detailEntries.map(({ label, value }) => [label, value])
                    : String(jobModal.measurements || '').split(/[\n,]/).map((line) => line.trim()).filter(Boolean).map((line) => {
                      const [label, ...rest] = line.split(':');
                      return rest.length ? [label.trim(), rest.join(':').trim()] : [line, ''];
                    });
                  if (!rows.length) return <p style={{ margin: 0, fontSize: 13, color: '#b0a090' }}>No measurements attached</p>;
                  return (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 0, margin: '0 -14px -12px', borderTop: '1px solid #f3ede5' }}>
                      {rows.map(([label, value], index) => (
                        <div key={`${label}-${index}`} style={{ padding: '8px 14px', borderBottom: '1px solid #f3ede5' }}>
                          <div style={{ fontSize: 11, fontWeight: 700, color: '#8a7a6a', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</div>
                          <div style={{ fontSize: 13, fontWeight: 600, color: '#1a1611', marginTop: 2 }}>{value || '—'}</div>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>

              {/* The scope calls for a comment thread on the job sheet, so a
                  question about a garment stays with the garment rather than in
                  somebody's phone. */}
              <JobCommentThread
                invoiceNumber={jobModal.invoiceNumber}
                currentRole={currentRole}
                role={currentRole?.id || 'production_manager'}
                compact
              />

              {/* Action buttons */}
              {canOverrideHold && ['Assigned', 'In Progress'].includes(jobModal.status) ? (
                <div data-testid="stop-production" style={{ border: '1px solid #f0c8b8', background: '#fff7f3', borderRadius: 10, padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {stopping ? (
                    <>
                      <strong style={{ fontSize: 13, color: '#8a3520' }}>Stop production on {jobModal.invoiceNumber}?</strong>
                      <p style={{ margin: 0, fontSize: 12, color: '#5a4e42' }}>The order stops progressing and no longer counts as active work. It can then be deleted. This is recorded against your name.</p>
                      <textarea aria-label="Reason for stopping production" value={stopReason} maxLength={500} rows={2} onChange={(event) => setStopReason(event.target.value)} placeholder="Reason (optional)" style={{ fontFamily: 'inherit', fontSize: 13, padding: 8, borderRadius: 6, border: '1px solid #ddd5c8' }} />
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button type="button" disabled={stopBusy} onClick={async () => {
                          setStopBusy(true); setStopError('');
                          try {
                            const response = await api.post(`/oms/jobs/${encodeURIComponent(jobModal.invoiceNumber)}/stop-production`, { reason: stopReason });
                            const next = response.data?.data?.orderSheet;
                            if (next) onOrderSheetUpdated?.(jobModal.invoiceNumber, next);
                            notify(response.data?.message || 'Production stopped', 'success');
                            setStopping(false); setStopReason(''); setJobModal(null);
                          } catch (error) {
                            setStopError(error.response?.data?.message || 'Production could not be stopped');
                          } finally { setStopBusy(false); }
                        }} style={{ padding: '8px 14px', border: 'none', borderRadius: 8, background: '#8a3520', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>{stopBusy ? 'Stopping…' : 'Yes, stop production'}</button>
                        <button type="button" disabled={stopBusy} onClick={() => { setStopping(false); setStopError(''); }} style={{ padding: '8px 14px', border: '1px solid #ddd5c8', borderRadius: 8, background: '#fff', cursor: 'pointer' }}>Cancel</button>
                      </div>
                      {stopError ? <p role="alert" style={{ margin: 0, fontSize: 12, color: '#8a3520' }}>{stopError}</p> : null}
                    </>
                  ) : (
                    <button type="button" onClick={() => setStopping(true)} style={{ alignSelf: 'flex-start', padding: '8px 14px', border: '1px solid #8a3520', borderRadius: 8, background: '#fff', color: '#8a3520', fontWeight: 700, cursor: 'pointer' }}>Stop Production</button>
                  )}
                </div>
              ) : null}
              {Array.isArray(jobModal.productionLog) && jobModal.productionLog.length ? (
                <div data-testid="production-log" style={{ fontSize: 12, color: '#5a4e42', background: '#faf7f3', border: '1px solid #eee5da', borderRadius: 8, padding: '8px 12px' }}>
                  {jobModal.productionLog.map((entry, index) => (
                    <div key={`${entry.at}-${index}`}>{entry.action} · {entry.by} · {formatMoment(entry.at)}{entry.from ? ` · was ${entry.from}` : ''}{entry.reason ? ` — ${entry.reason}` : ''}</div>
                  ))}
                </div>
              ) : null}
              {notReadyBecause && jobModal.status === 'In Progress' ? (
                <p data-testid="not-ready-reason" style={{ margin: 0, padding: '8px 12px', fontSize: 12.5, color: '#7a6030', background: '#fffbf0', border: '1px solid #e8d9a0', borderRadius: 8 }}>
                  Not ready yet. {notReadyBecause}.
                </p>
              ) : null}
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                {/* Starting work needs a tailor, and starting it allocates the
                    fabric — Production shouldn't have to do that as a separate
                    step first. */}
                <button
                  type="button"
                  disabled={startedJob || settingInProgress || allocatingJobId === jobModal.id || !hasTailor}
                  title={!hasTailor ? 'Assign a tailor first' : undefined}
                  onClick={async () => {
                    const before = jobModal;
                    setSettingInProgress(true);
                    try {
                      if (!(await allocateAllFabrics())) return;
                      setJobModal((current) => ({ ...current, status: 'In Progress' }));
                      await onUpdateJob(before.id, { status: 'In Progress' });
                      notify('Fabric allocated and job set to In Progress', 'success');
                    } catch (error) {
                      setJobModal((current) => ({ ...current, status: before.status }));
                      notify(error.response?.data?.message || 'Unable to update this job', 'error');
                    } finally {
                      setSettingInProgress(false);
                    }
                  }}
                  style={{ flex: 1, padding: '10px 14px', border: '1px solid', borderColor: startedJob ? '#c3e8d4' : '#ddd5c8', borderRadius: 8, background: startedJob ? '#f0faf4' : '#fff', color: startedJob ? '#2a7d4f' : '#5a4e42', opacity: !startedJob && !hasTailor ? 0.5 : 1, fontSize: 13, fontWeight: 700, cursor: startedJob ? 'default' : hasTailor ? 'pointer' : 'not-allowed', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                >
                  {startedJob ? <><CheckCircle size={14} /> In Progress</> : settingInProgress ? 'Starting…' : 'Set In Progress'}
                </button>
                {/* Marking a job Ready notifies the store that the customer can
                    collect, so it asks first rather than firing on one tap. */}
                <button
                  type="button"
                  disabled={!mayMarkReady}
                  title={jobModal.status !== 'In Progress' && !completedJob ? 'Set the job In Progress first' : notReadyBecause || undefined}
                  onClick={() => setConfirmReady(jobModal)}
                  style={{ flex: 1, padding: '10px 14px', border: 'none', borderRadius: 8, background: jobModal.status === 'Ready' ? '#f0faf4' : mayMarkReady ? '#1a1611' : '#e6e1d9', color: jobModal.status === 'Ready' ? '#2a7d4f' : mayMarkReady ? '#fff' : '#a39a8c', fontSize: 13, fontWeight: 700, cursor: mayMarkReady ? 'pointer' : 'not-allowed', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                >
                  {jobModal.status === 'Ready' ? <><CheckCircle size={14} /> Ready for Collection</> : 'Mark Order as Ready'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Chrome refuses to navigate a new tab to a data: URL — it just opens
          blank with no error — so the reference image is shown full-size
          here instead. */}
      {viewingImage ? (
        <div
          className="receive-stock-backdrop"
          onClick={() => setViewingImage(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(26,22,17,0.75)', zIndex: 1100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}
        >
          <div style={{ maxWidth: '90vw', maxHeight: '90vh', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }} onClick={(event) => event.stopPropagation()}>
            <img src={viewingImage.dataUrl} alt={viewingImage.label || 'Reference image'} style={{ maxWidth: '100%', maxHeight: '80vh', borderRadius: 8, boxShadow: '0 24px 60px rgba(0,0,0,0.4)' }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: '#fff' }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>{viewingImage.label || 'Reference image'}</span>
              <button type="button" onClick={() => setViewingImage(null)} style={{ padding: '6px 14px', border: '1px solid rgba(255,255,255,0.3)', borderRadius: 6, background: 'transparent', color: '#fff', fontSize: 12, cursor: 'pointer' }}>Close</button>
            </div>
          </div>
        </div>
      ) : null}

      {confirmReady ? (
        <div className="confirm-backdrop" role="dialog" aria-modal="true" aria-labelledby="confirm-ready-title">
          <div className="confirm-sheet">
            <i className="confirm-sheet-icon"><CheckCircle size={22} strokeWidth={1.8} /></i>
            <h2 id="confirm-ready-title">Mark this order as ready?</h2>
            <p>
              {confirmReady.customer}&apos;s {confirmReady.item || 'order'} ({confirmReady.invoiceNumber}) will be
              marked ready for collection, and the store will be notified to contact the customer.
            </p>
            <footer>
              <button type="button" className="confirm-cancel" onClick={() => setConfirmReady(null)}>No, go back</button>
              <button
                type="button"
                className="confirm-submit"
                onClick={() => {
                  const job = confirmReady;
                  setJobModal((current) => (current && current.id === job.id ? { ...current, status: 'Ready' } : current));
                  Promise.resolve(onUpdateJob(job.id, { status: 'Ready' }))
                    .then(() => notify('Job marked Ready for Collection', 'success'))
                    .catch((error) => {
                      setJobModal((current) => (current && current.id === job.id ? { ...current, status: job.status } : current));
                      notify(error.response?.data?.message || 'Unable to mark this job ready', 'error');
                    });
                  setConfirmReady(null);
                }}
              >
                Yes, mark order as ready
              </button>
            </footer>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function InventoryView() {
  const emptyForm = { name: '', type: '', quantity: '', unit: 'm', supplier: '', lowStockThreshold: '' };
  const [inventory, setInventory] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [formOpen, setFormOpen] = useState(false);
  const [allocations, setAllocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [invSearch, setInvSearch] = useState('');
  const [invCategory, setInvCategory] = useState('');

  const loadInventory = () => {
    setLoading(true);
    Promise.all([api.get('/oms/fabrics'), api.get('/oms/fabrics/allocations')])
      .then(([inventoryResponse, allocationResponse]) => {
        setInventory(inventoryResponse.data?.data?.fabrics || []);
        setAllocations(allocationResponse.data?.data?.allocations || []);
      })
      .catch((error) => setMessage(error.response?.data?.message || 'Unable to load inventory.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadInventory(); }, []);

  const openCreate = () => {
    setForm(emptyForm);
    setMessage('');
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setForm(emptyForm);
  };

  const updateForm = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  const saveInventory = async (event) => {
    event.preventDefault();
    if (!form.name.trim() || !form.type.trim() || !form.unit.trim()) {
      setMessage('Item name, category, and unit are required.');
      return;
    }

    const payload = {
      ...form,
      name: form.name.trim(),
      type: form.type.trim(),
      unit: form.unit.trim(),
      supplier: form.supplier.trim(),
      quantity: toNumber(form.quantity),
      lowStockThreshold: toNumber(form.lowStockThreshold),
    };

    setSaving(true);
    setMessage('');
    try {
      const response = await api.post('/oms/fabrics', payload);
      const saved = response.data?.data?.fabric;
      setInventory((current) => [...current, saved].sort((a, b) => a.name.localeCompare(b.name)));
      closeForm();
      setMessage('Inventory item created and Accounts notified.');
    } catch (error) {
      setMessage(error.response?.data?.message || error.response?.data?.error || 'Unable to save inventory item.');
    } finally {
      setSaving(false);
    }
  };

  const totalFabrics = inventory.length;
  const lowStock = inventory.filter((f) => { const q = toNumber(f.quantity); const t = toNumber(f.lowStockThreshold); return q > 0 && q <= t; }).length;
  const outOfStock = inventory.filter((f) => toNumber(f.quantity) <= 0).length;
  const inStock = inventory.filter((f) => { const q = toNumber(f.quantity); const t = toNumber(f.lowStockThreshold); return q > t; }).length;
  const filteredInv = inventory.filter((f) => {
    const matchSearch = !invSearch || f.name.toLowerCase().includes(invSearch.toLowerCase()) || (f.type || '').toLowerCase().includes(invSearch.toLowerCase());
    const matchCat = !invCategory || f.type === invCategory;
    return matchSearch && matchCat;
  });

  return (
    <div className="os-page">
      {/* Page Header */}
      <div className="os-page-header">
        <div className="os-page-title">
          <Boxes size={22} strokeWidth={1.5} style={{ color: '#c97b08', flexShrink: 0 }} />
          <div>
            <h2>Inventory</h2>
            <p>Fabric ledger, stock levels and allocation history</p>
          </div>
        </div>
        <button type="button" onClick={openCreate} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '9px 16px', background: '#1a1611', color: '#fff', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
          <Plus size={14} /> Add Fabric
        </button>
      </div>

      {/* KPI Row */}
      <div className="os-kpi-row" style={{ gap: 12 }}>
        {[
          { label: 'Total Fabrics', value: totalFabrics, color: '#c97b08', bg: '#fffbf0', icon: <Boxes size={17} strokeWidth={1.5} /> },
          { label: 'In Stock', value: inStock, color: '#2a7d4f', bg: '#f0faf4', icon: <CheckCircle size={17} strokeWidth={1.5} /> },
          { label: 'Low Stock', value: lowStock, color: '#7a6030', bg: '#fffbf0', icon: <AlertCircle size={17} strokeWidth={1.5} /> },
          { label: 'Out of Stock', value: outOfStock, color: '#8a3520', bg: '#fff5f0', icon: <AlertCircle size={17} strokeWidth={1.5} /> },
        ].map(({ label, value, color, bg, icon }) => (
          <div key={label} style={{ background: '#fff', border: '1px solid #eee5da', borderRadius: 12, padding: '16px 18px', display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ width: 38, height: 38, borderRadius: 10, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color, flexShrink: 0 }}>{icon}</div>
            <div>
              <div style={{ fontSize: 22, fontWeight: 800, color: '#1a1611', lineHeight: 1 }}>{value}</div>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#5a4e42', marginTop: 2 }}>{label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Message banner */}
      {message ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 16px', borderRadius: 8, background: message.toLowerCase().includes('error') || message.toLowerCase().includes('unable') ? '#fff5f0' : '#f0faf4', border: '1px solid', borderColor: message.toLowerCase().includes('error') || message.toLowerCase().includes('unable') ? '#f3d5cc' : '#c3e8d4', fontSize: 13, color: message.toLowerCase().includes('error') || message.toLowerCase().includes('unable') ? '#8a3520' : '#2a7d4f' }} role="status">
          {message.toLowerCase().includes('error') || message.toLowerCase().includes('unable') ? <AlertCircle size={14} /> : <CheckCircle size={14} />}
          <span>{message}</span>
        </div>
      ) : null}

      {/* Add Fabric Form */}
      {formOpen ? (
        <div className="os-card">
          <div className="os-card-head">
            <span className="os-step-num">+</span>
            <div><strong>Add Inventory Item</strong><p>Create a new fabric or material stock record</p></div>
            <button type="button" onClick={closeForm} style={{ marginLeft: 'auto', padding: '5px 12px', border: '1px solid #ddd5c8', borderRadius: 6, background: '#fff', color: '#5a4e42', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>Cancel</button>
          </div>
          <form onSubmit={saveInventory} className="os-card-body os-grid-2">
            <label className="os-field">
              <span>Item Name</span>
              <input value={form.name} onChange={(event) => updateForm('name', event.target.value)} placeholder="e.g. Black jacquard wool" required />
            </label>
            <label className="os-field">
              <span>Category / Type</span>
              <select value={form.type} onChange={(event) => updateForm('type', event.target.value)} required>
                <option value="">Select a category</option>
                {inventoryCategories.map((category) => <option key={category} value={category}>{category}</option>)}
              </select>
            </label>
            <label className="os-field">
              <span>Quantity</span>
              <input type="number" min="0" step="0.01" value={form.quantity} onChange={(event) => updateForm('quantity', event.target.value)} required />
            </label>
            <label className="os-field">
              <span>Unit</span>
              <input value={form.unit} onChange={(event) => updateForm('unit', event.target.value)} placeholder="m, rolls, pieces" required />
            </label>
            <label className="os-field">
              <span>Supplier <em style={{ fontWeight: 400, textTransform: 'none', fontSize: 10 }}>(optional)</em></span>
              <input value={form.supplier} onChange={(event) => updateForm('supplier', event.target.value)} placeholder="Supplier name" />
            </label>
            <label className="os-field">
              <span>Low-stock Threshold</span>
              <input type="number" min="0" step="0.01" value={form.lowStockThreshold} onChange={(event) => updateForm('lowStockThreshold', event.target.value)} required />
            </label>
            <div style={{ gridColumn: '1 / -1' }}>
              <button className="os-release-btn" type="submit" disabled={saving} style={{ maxWidth: 240 }}>
                <Plus size={16} strokeWidth={2} />
                {saving ? 'Saving…' : 'Create Item'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Fabric Inventory Table */}
      <div className="os-card">
        <div className="os-card-head">
          <Boxes size={16} strokeWidth={1.5} style={{ color: '#c97b08' }} />
          <div><strong>Fabric Ledger</strong><p>All fabric and material stock records</p></div>
        </div>
        {/* Filter bar */}
        <div style={{ padding: '14px 18px', borderBottom: '1px solid #eee5da', display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 180 }}>
            <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#b0a090', pointerEvents: 'none' }} />
            <input value={invSearch} onChange={(e) => setInvSearch(e.target.value)} placeholder="Search fabrics…" style={{ width: '100%', padding: '9px 12px 9px 32px', border: '1px solid #ddd5c8', borderRadius: 8, fontSize: 13, outline: 'none', boxSizing: 'border-box', color: '#1a1611' }} />
          </div>
          <select value={invCategory} onChange={(e) => setInvCategory(e.target.value)} style={{ padding: '9px 12px', border: '1px solid #ddd5c8', borderRadius: 8, fontSize: 13, color: invCategory ? '#1a1611' : '#b0a090', background: '#fff', cursor: 'pointer' }}>
            <option value="">All Categories</option>
            {inventoryCategories.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
          </select>
        </div>

        {loading ? (
          <div style={{ padding: '32px 18px', textAlign: 'center', color: '#8a7a6a', fontSize: 13 }}>Loading inventory…</div>
        ) : filteredInv.length ? (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {['Fabric', 'Category', 'Stock', 'Unit', 'Threshold', 'Supplier', 'Status'].map((h) => (
                    <th key={h} style={{ padding: '11px 14px', background: '#faf7f3', fontSize: 11, fontWeight: 700, color: '#8a7a6a', letterSpacing: '0.08em', textTransform: 'uppercase', textAlign: 'left', borderBottom: '1px solid #eee5da', whiteSpace: 'nowrap' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredInv.map((fabric, idx) => {
                  const quantity = toNumber(fabric.quantity);
                  const threshold = toNumber(fabric.lowStockThreshold);
                  const stockStatus = quantity <= 0 ? 'Out of Stock' : quantity <= threshold ? 'Low' : 'Healthy';
                  return (
                    <tr key={fabric.id} style={{ borderBottom: idx < filteredInv.length - 1 ? '1px solid #f3ede5' : 'none', background: 'white' }}
                      onMouseEnter={(e) => { e.currentTarget.style.background = '#faf7f3'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = 'white'; }}>
                      <td style={{ padding: '12px 14px' }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: '#1a1611' }}>{fabric.name}</div>
                      </td>
                      <td style={{ padding: '12px 14px', fontSize: 13, color: '#5a4e42' }}>{fabric.type || '—'}</td>
                      <td style={{ padding: '12px 14px', fontSize: 13, fontWeight: 700, color: quantity <= 0 ? '#8a3520' : quantity <= threshold ? '#7a6030' : '#1a1611' }}>{quantity.toLocaleString()}</td>
                      <td style={{ padding: '12px 14px', fontSize: 13, color: '#5a4e42' }}>{fabric.unit}</td>
                      <td style={{ padding: '12px 14px', fontSize: 13, color: '#8a7a6a' }}>{threshold.toLocaleString()} {fabric.unit}</td>
                      <td style={{ padding: '12px 14px', fontSize: 13, color: '#5a4e42' }}>{fabric.supplier || '—'}</td>
                      <td style={{ padding: '12px 14px' }}>
                        <Status>{stockStatus}</Status>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div style={{ padding: '32px 18px', textAlign: 'center', color: '#8a7a6a', fontSize: 13 }}>
            {inventory.length ? 'No fabrics match your search.' : 'No inventory items yet. Add your first stock record.'}
          </div>
        )}

        {/* Mobile cards */}
        {filteredInv.length > 0 && (
          <div style={{ display: 'none', flexDirection: 'column', gap: 10, padding: 14 }} className="inv-mobile-cards">
            {filteredInv.map((fabric) => {
              const quantity = toNumber(fabric.quantity);
              const threshold = toNumber(fabric.lowStockThreshold);
              const stockStatus = quantity <= 0 ? 'Out of Stock' : quantity <= threshold ? 'Low' : 'Healthy';
              return (
                <div key={fabric.id} style={{ border: '1px solid #eee5da', borderRadius: 10, padding: 14, background: '#fff' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <div style={{ fontWeight: 700, fontSize: 14, color: '#1a1611' }}>{fabric.name}</div>
                    <Status>{stockStatus}</Status>
                  </div>
                  <div style={{ fontSize: 12, color: '#5a4e42' }}>{fabric.type}{fabric.supplier ? ` · ${fabric.supplier}` : ''}</div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#1a1611', marginTop: 6 }}>{quantity.toLocaleString()} {fabric.unit}</div>
                  <div style={{ fontSize: 11, color: '#8a7a6a' }}>Low-stock threshold: {threshold.toLocaleString()} {fabric.unit}</div>
                </div>
              );
            })}
          </div>
        )}

        {filteredInv.length > 0 && (
          <div style={{ padding: '12px 18px', borderTop: '1px solid #eee5da', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, color: '#8a7a6a' }}>Showing {filteredInv.length} of {inventory.length} items</span>
            <div style={{ fontSize: 11, color: '#8a7a6a', padding: '5px 10px', background: '#faf7f3', borderRadius: 6, border: '1px solid #eee5da' }}>Read only · Stock changes through Production allocation</div>
          </div>
        )}
      </div>

      {/* Allocation Log */}
      <div className="os-card">
        <div className="os-card-head">
          <ClipboardList size={16} strokeWidth={1.5} style={{ color: '#c97b08' }} />
          <div><strong>Usage &amp; Allocation Log</strong><p>Audit trail of all fabric allocations to production jobs</p></div>
        </div>
        {allocations.length ? (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {['Date', 'Fabric / Item', 'Quantity', 'Order', 'Customer', 'Tailor'].map((h) => (
                    <th key={h} style={{ padding: '11px 14px', background: '#faf7f3', fontSize: 11, fontWeight: 700, color: '#8a7a6a', letterSpacing: '0.08em', textTransform: 'uppercase', textAlign: 'left', borderBottom: '1px solid #eee5da', whiteSpace: 'nowrap' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {allocations.map((allocation, idx) => (
                  <tr key={allocation.id} style={{ borderBottom: idx < allocations.length - 1 ? '1px solid #f3ede5' : 'none', background: 'white' }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = '#faf7f3'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'white'; }}>
                    <td style={{ padding: '12px 14px', fontSize: 13, color: '#5a4e42', whiteSpace: 'nowrap' }}>{new Date(allocation.createdAt).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                    <td style={{ padding: '12px 14px', fontSize: 13, fontWeight: 700, color: '#1a1611' }}>{allocation.fabricName}</td>
                    <td style={{ padding: '12px 14px', fontSize: 13, color: '#1a1611' }}>{toNumber(allocation.quantity)} {allocation.unit}</td>
                    <td style={{ padding: '12px 14px', fontSize: 12, fontFamily: 'monospace', color: '#5a4e42' }}>{allocation.invoiceNumber}</td>
                    <td style={{ padding: '12px 14px', fontSize: 13, color: '#5a4e42' }}>{allocation.customerName}</td>
                    <td style={{ padding: '12px 14px', fontSize: 13, color: '#5a4e42' }}>{allocation.tailorName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div style={{ padding: '32px 18px', textAlign: 'center', color: '#8a7a6a', fontSize: 13 }}>Production allocations will appear here.</div>
        )}
      </div>
    </div>
  );
}

function StaffView({ role, currentRole }) {
  const stores = useStores();
  const departments = useDepartments();
  const emptyForm = { displayName: '', phone: '', pin: '', role: 'store_manager', store: 'all', status: 'active', dateOfBirth: '', tailorDepartment: '', tailorGrade: '' };
  const [staffUsers, setStaffUsers] = useState([]);
  const [message, setMessage] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/oms/staff')
      .then((response) => setStaffUsers(response.data?.data?.staffUsers || []))
      .catch((error) => setMessage(error.response?.data?.message || 'Unable to load staff.'));
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setMessage('');
    setFormOpen(true);
  };

  const openEdit = (person) => {
    setEditingId(person.id);
    setForm({
      displayName: person.displayName || '',
      phone: person.phone || '',
      pin: '',
      role: person.role,
      store: person.store,
      status: person.status,
      dateOfBirth: person.dateOfBirth || '',
      tailorDepartment: person.tailorDepartment || '',
      tailorGrade: person.tailorGrade || '',
    });
    setMessage('');
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setForm(emptyForm);
  };

  const updateForm = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  const saveStaff = async (event) => {
    event.preventDefault();
    if (!isValidPhone(form.phone)) {
      setMessage(PHONE_ERROR);
      return;
    }
    if (form.role === 'tailor' && !form.tailorDepartment) {
      setMessage('Select a department for the tailor.');
      return;
    }
    if (!editingId && !form.pin) {
      setMessage('A login PIN is required for a new staff account.');
      return;
    }
    setSaving(true);
    setMessage('');
    const payload = {
      ...form,
      tailorDepartment: form.role === 'tailor' ? form.tailorDepartment : null,
      tailorGrade: form.role === 'tailor' && form.tailorGrade ? Number(form.tailorGrade) : null,
    };
    if (editingId && !payload.pin) delete payload.pin;
    try {
      const response = editingId
        ? await api.patch(`/oms/staff/${editingId}`, payload)
        : await api.post('/oms/staff', payload);
      const saved = response.data?.data?.staffUser;
      setStaffUsers((current) => editingId
        ? current.map((person) => person.id === editingId ? { ...person, ...saved } : person)
        : [saved, ...current]);
      closeForm();
      setMessage(editingId ? 'Staff account updated.' : 'Staff account created.');
    } catch (error) {
      setMessage(error.response?.data?.message || 'Unable to save staff account.');
    } finally {
      setSaving(false);
    }
  };

  const deleteStaff = async (person) => {
    if (!window.confirm(`Delete ${person.displayName}'s staff account? This cannot be undone.`)) return;
    setMessage('');
    try {
      await api.delete(`/oms/staff/${person.id}`);
      setStaffUsers((current) => current.filter((item) => item.id !== person.id));
      if (editingId === person.id) closeForm();
      setMessage('Staff account deleted.');
    } catch (error) {
      setMessage(error.response?.data?.message || 'Unable to delete staff account.');
    }
  };

  const updateTailorGrade = async (tailor, grade) => {
    setMessage('');
    try {
      const response = await api.patch(`/oms/staff/${tailor.id}/tailor-grade`, {
        grade,
      });
      const updated = response.data?.data?.staffUser;
      setStaffUsers((current) => current.map((person) => person.id === tailor.id
        ? { ...person, tailorGrade: updated.tailorGrade }
        : person));
      setMessage(`${tailor.displayName}'s grade was updated.`);
    } catch (error) {
      setMessage(error.response?.data?.message || 'Unable to update tailor grade.');
    }
  };

  const activeCount = staffUsers.filter((p) => p.status === 'active').length;
  const tailorCount = staffUsers.filter((p) => p.role === 'tailor').length;

  return (
    <div className="os-page">
      {/* Page Header */}
      <div className="os-page-header">
        <div className="os-page-title">
          <Users2 size={22} strokeWidth={1.5} style={{ color: '#c97b08', flexShrink: 0 }} />
          <div>
            <h2>Tailors &amp; Staff</h2>
            <p>Manage staff accounts, roles, departments and tailor grades</p>
          </div>
        </div>
        {role === 'owner' ? (
          <button type="button" onClick={openCreate} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '9px 16px', background: '#1a1611', color: '#fff', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
            <Plus size={14} /> Add Staff
          </button>
        ) : null}
      </div>

      {/* Quick stats */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        {[
          { label: 'Total Staff', value: staffUsers.length, color: '#c97b08', bg: '#fffbf0' },
          { label: 'Active', value: activeCount, color: '#2a7d4f', bg: '#f0faf4' },
          { label: 'Tailors', value: tailorCount, color: '#4a6fa5', bg: '#f0f4ff' },
          { label: 'Other Roles', value: staffUsers.length - tailorCount, color: '#5a4e42', bg: '#faf7f3' },
        ].map(({ label, value, color, bg }) => (
          <div key={label} style={{ background: '#fff', border: '1px solid #eee5da', borderRadius: 12, padding: '14px 18px', display: 'flex', gap: 12, alignItems: 'center', flex: '1 1 140px' }}>
            <div style={{ width: 36, height: 36, borderRadius: 9, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color, flexShrink: 0 }}>
              <Users size={16} strokeWidth={1.5} />
            </div>
            <div>
              <div style={{ fontSize: 20, fontWeight: 800, color: '#1a1611', lineHeight: 1 }}>{value}</div>
              <div style={{ fontSize: 12, color: '#5a4e42', marginTop: 2 }}>{label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Message */}
      {message ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 16px', borderRadius: 8, background: message.toLowerCase().includes('error') || message.toLowerCase().includes('unable') ? '#fff5f0' : '#f0faf4', border: '1px solid', borderColor: message.toLowerCase().includes('error') || message.toLowerCase().includes('unable') ? '#f3d5cc' : '#c3e8d4', fontSize: 13, color: message.toLowerCase().includes('error') || message.toLowerCase().includes('unable') ? '#8a3520' : '#2a7d4f' }} role="status">
          {message.toLowerCase().includes('error') || message.toLowerCase().includes('unable') ? <AlertCircle size={14} /> : <CheckCircle size={14} />}
          <span>{message}</span>
        </div>
      ) : null}

      {/* Create/Edit Form */}
      {role === 'owner' && formOpen ? (
        <div className="os-card">
          <div className="os-card-head">
            <span className="os-step-num">{editingId ? <Edit2 size={13} /> : '+'}</span>
            <div>
              <strong>{editingId ? 'Edit Staff Account' : 'Create Staff Account'}</strong>
              <p>{editingId ? 'Update the employee details below' : 'Add a new team member to the system'}</p>
            </div>
            <button type="button" onClick={closeForm} style={{ marginLeft: 'auto', padding: '5px 12px', border: '1px solid #ddd5c8', borderRadius: 6, background: '#fff', color: '#5a4e42', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>Cancel</button>
          </div>
          <form onSubmit={saveStaff} className="os-card-body os-grid-2">
            <label className="os-field">
              <span>Full Name</span>
              <input value={form.displayName} onChange={(event) => updateForm('displayName', event.target.value)} placeholder="e.g. Segun Adeyemi" required />
            </label>
            <label className="os-field">
              <span>Phone Number</span>
              <input type="tel" inputMode="tel" pattern={PHONE_PATTERN} maxLength={PHONE_MAX_LENGTH} value={form.phone} onChange={(event) => updateForm('phone', phoneDigits(event.target.value))} placeholder="08012345678 or +12025550123" title={PHONE_ERROR} required />
            </label>
            <label className="os-field">
              <span>{editingId ? 'New PIN (optional)' : 'Login PIN'}</span>
              <input type="password" value={form.pin} onChange={(event) => updateForm('pin', event.target.value)} placeholder="4–6 digit PIN" required={!editingId} />
            </label>
            <label className="os-field">
              <span>Role</span>
              <select value={form.role} onChange={(event) => updateForm('role', event.target.value)}>
                {roles.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </label>
            <label className="os-field">
              <span>Store</span>
              <select value={form.store} onChange={(event) => updateForm('store', event.target.value)}>
                <option value="all">All Stores</option>
                {stores.map((store) => <option key={store.key} value={store.key}>{store.name.replace(/\s+Store$/i, '')}</option>)}
                <option value="production">Production</option>
              </select>
            </label>
            <label className="os-field">
              <span>Status</span>
              <select value={form.status} onChange={(event) => updateForm('status', event.target.value)}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="deactivated">Deactivated</option>
              </select>
            </label>
            <label className="os-field">
              <span>Date of Birth <em style={{ fontWeight: 400, textTransform: 'none', fontSize: 10 }}>(optional)</em></span>
              <input type="date" value={form.dateOfBirth} onChange={(event) => updateForm('dateOfBirth', event.target.value)} />
            </label>
            {form.role === 'tailor' ? (
              <>
                <label className="os-field">
                  <span>Tailor Department</span>
                  <select value={form.tailorDepartment} onChange={(event) => updateForm('tailorDepartment', event.target.value)} required>
                    <option value="">Select department</option>
                    {departments.filter((department) => department.status === 'active' || department.key === form.tailorDepartment).map((department) => (
                      <option key={department.id || department.key} value={department.key}>{department.name}</option>
                    ))}
                  </select>
                </label>
                <label className="os-field">
                  <span>Initial Grade</span>
                  <select value={form.tailorGrade} onChange={(event) => updateForm('tailorGrade', event.target.value)}>
                    <option value="">Not graded</option>
                    {[1, 2, 3, 4, 5].map((grade) => <option key={grade} value={grade}>Grade {grade}</option>)}
                  </select>
                </label>
              </>
            ) : null}
            <div style={{ gridColumn: '1 / -1' }}>
              <button className="os-release-btn" type="submit" disabled={saving} style={{ maxWidth: 260 }}>
                <CheckCircle size={16} strokeWidth={2} />
                {saving ? 'Saving…' : editingId ? 'Save Changes' : 'Create Account'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Staff Table */}
      <div className="os-card">
        <div className="os-card-head">
          <Users size={16} strokeWidth={1.5} style={{ color: '#c97b08' }} />
          <div><strong>Staff Directory</strong><p>All active and inactive team members</p></div>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                {['Name', 'Role', 'Store', 'Status', 'Last Login', 'Department', 'Grade', ...(role === 'owner' ? ['Actions'] : [])].map((h) => (
                  <th key={h} style={{ padding: '11px 14px', background: '#faf7f3', fontSize: 11, fontWeight: 700, color: '#8a7a6a', letterSpacing: '0.08em', textTransform: 'uppercase', textAlign: 'left', borderBottom: '1px solid #eee5da', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {staffUsers.map((person, idx) => (
                <tr key={person.id} style={{ borderBottom: idx < staffUsers.length - 1 ? '1px solid #f3ede5' : 'none', background: 'white' }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = '#faf7f3'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = 'white'; }}>
                  <td style={{ padding: '12px 14px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{ width: 32, height: 32, borderRadius: '50%', background: '#1a1611', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, flexShrink: 0 }}>
                        {person.displayName.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase()}
                      </div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: '#1a1611' }}>{person.displayName}</div>
                    </div>
                  </td>
                  <td style={{ padding: '12px 14px', fontSize: 13, color: '#5a4e42', textTransform: 'capitalize' }}>{person.role.replaceAll('_', ' ')}</td>
                  <td style={{ padding: '12px 14px', fontSize: 13, color: '#5a4e42', textTransform: 'capitalize' }}>{person.store}</td>
                  <td style={{ padding: '12px 14px' }}><Status>{person.status}</Status></td>
                  <td style={{ padding: '12px 14px', fontSize: 12, color: '#8a7a6a', whiteSpace: 'nowrap' }}>{person.lastLoginAt ? new Date(person.lastLoginAt).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Never'}</td>
                  <td style={{ padding: '12px 14px', fontSize: 13, color: '#5a4e42', textTransform: 'capitalize' }}>{person.role === 'tailor' ? person.tailorDepartment || 'Not set' : '—'}</td>
                  <td style={{ padding: '12px 14px' }}>
                    {person.role === 'tailor' ? (
                      role === 'owner' ? (
                        <select
                          value={person.tailorGrade || ''}
                          onChange={(event) => updateTailorGrade(person, event.target.value)}
                          aria-label={`Grade for ${person.displayName}`}
                          style={{ padding: '5px 10px', border: '1px solid #ddd5c8', borderRadius: 6, fontSize: 12, color: '#1a1611', background: '#fff', cursor: 'pointer' }}
                        >
                          <option value="" disabled>Not graded</option>
                          {[1, 2, 3, 4, 5].map((grade) => <option key={grade} value={grade}>Grade {grade}</option>)}
                        </select>
                      ) : (
                        <span style={{ fontSize: 12, padding: '4px 10px', borderRadius: 20, background: person.tailorGrade ? '#faf7f3' : '#fff5f0', color: person.tailorGrade ? '#5a4e42' : '#8a7a6a', border: '1px solid #eee5da' }}>
                          {person.tailorGrade ? `Grade ${person.tailorGrade}` : 'Not graded'}
                        </span>
                      )
                    ) : <span style={{ color: '#b0a090', fontSize: 13 }}>—</span>}
                  </td>
                  {role === 'owner' ? (
                    <td style={{ padding: '12px 14px' }}>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" onClick={() => openEdit(person)} style={{ padding: '5px 10px', border: '1px solid #ddd5c8', borderRadius: 6, background: '#fff', color: '#5a4e42', fontSize: 12, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}>
                          <Edit2 size={11} /> Edit
                        </button>
                        <button type="button" onClick={() => deleteStaff(person)} style={{ padding: '5px 10px', border: '1px solid #f3d5cc', borderRadius: 6, background: '#fff5f0', color: '#8a3520', fontSize: 12, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}>
                          <Trash2 size={11} /> Delete
                        </button>
                      </div>
                    </td>
                  ) : null}
                </tr>
              ))}
              {!staffUsers.length && (
                <tr>
                  <td colSpan={role === 'owner' ? 8 : 7} style={{ padding: '32px 18px', textAlign: 'center', color: '#8a7a6a', fontSize: 13 }}>No staff accounts yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile staff cards */}
        {staffUsers.length > 0 && (
          <div style={{ display: 'none', flexDirection: 'column', gap: 10, padding: 14 }} className="staff-mobile-cards">
            {staffUsers.map((person) => (
              <div key={person.id} style={{ border: '1px solid #eee5da', borderRadius: 10, padding: 14, background: '#fff' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ width: 36, height: 36, borderRadius: '50%', background: '#1a1611', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, flexShrink: 0 }}>
                      {person.displayName.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14, color: '#1a1611' }}>{person.displayName}</div>
                      <div style={{ fontSize: 12, color: '#8a7a6a', textTransform: 'capitalize' }}>{person.role.replaceAll('_', ' ')} · {person.store}</div>
                    </div>
                  </div>
                  <Status>{person.status}</Status>
                </div>
                {role === 'owner' && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                    <button type="button" onClick={() => openEdit(person)} style={{ flex: 1, padding: '7px', border: '1px solid #ddd5c8', borderRadius: 8, background: '#fff', color: '#5a4e42', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>Edit</button>
                    <button type="button" onClick={() => deleteStaff(person)} style={{ flex: 1, padding: '7px', border: '1px solid #f3d5cc', borderRadius: 8, background: '#fff5f0', color: '#8a3520', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>Delete</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function AccountsReportsDashboard({ role, report, loading, periodFilter, from, to, setFrom, setTo, exportFormat, setExportFormat, exportReport, message }) {
  const [activeTab, setActiveTab] = useState('Commercial Activity');
  const summary = report.summary;
  // Ranked on what customers have paid; an invoice nobody has paid on leaves its
  // customer off the list.
  const reportTopCustomers = useMemo(() => {
    const byCustomer = new Map();
    report.invoices.forEach((invoice) => {
      const paid = toNumber(invoice.paid);
      if (!(paid > 0)) return;
      const name = invoice.customer || 'Unnamed';
      const entry = byCustomer.get(name) || { name, paid: 0, orders: 0 };
      entry.paid += paid;
      entry.orders += 1;
      byCustomer.set(name, entry);
    });
    return [...byCustomer.values()].sort((a, b) => b.paid - a.paid);
  }, [report.invoices]);
  // Five to a page; the list used to stop at five with no way to see the rest.
  const [topCustomerPage, setTopCustomerPage] = useState(1);
  const TOP_CUSTOMER_PAGE_SIZE = 5;
  const topCustomerPageNow = Math.min(topCustomerPage, Math.max(1, Math.ceil(reportTopCustomers.length / TOP_CUSTOMER_PAGE_SIZE)));
  const paidTotal = report.invoices.filter((invoice) => invoice.paymentStatus === 'Fully Paid').reduce((sum, invoice) => sum + toNumber(invoice.total), 0);
  const pending = report.invoices.filter((invoice) => invoice.approvalStatus === 'Pending Accounts');
  const flagged = report.invoices.filter((invoice) => ['Flagged', 'Rejected'].includes(invoice.approvalStatus));
  const partial = report.invoices.filter((invoice) => invoice.paymentStatus === 'Partial Paid');
  const thStyle = { padding: '11px 14px', background: '#faf7f3', fontSize: 11, fontWeight: 700, color: '#8a7a6a', letterSpacing: '0.08em', textTransform: 'uppercase', textAlign: 'left', borderBottom: '1px solid #eee5da', whiteSpace: 'nowrap' };
  const tdStyle = { padding: '12px 14px', fontSize: 13, color: '#5a4e42', borderBottom: '1px solid #f3ede5' };
  const trHover = { onMouseEnter: (e) => { e.currentTarget.style.background = '#faf7f3'; }, onMouseLeave: (e) => { e.currentTarget.style.background = 'white'; } };
  const kpiCards = [
    // Two different figures: what was invoiced in the period, whether or not
    // it has been paid, and what customers actually paid in it.
    { label: 'Total Revenue', value: money.format(summary.totalRevenue ?? 0), detail: 'Approved payments received, part or full', color: '#2a7d4f', bg: '#f0faf4', icon: <TrendingUp size={17} strokeWidth={1.5} />, trending: true },
    { label: 'Total Invoice', value: money.format(summary.totalInvoiced), detail: `${summary.invoiceCount} invoices`, color: '#c97b08', bg: '#fffbf0', icon: <FileText size={17} strokeWidth={1.5} />, trending: true },
    { label: 'Paid Invoices', value: summary.fullyPaidCount, detail: money.format(paidTotal), color: '#2a7d4f', bg: '#f0faf4', icon: <CheckCircle size={17} strokeWidth={1.5} />, trending: true },
    { label: 'Pending Approval', value: pending.length, detail: money.format(pending.reduce((s, i) => s + toNumber(i.total), 0)), color: pending.length ? '#7a6030' : '#2a7d4f', bg: pending.length ? '#fffbf0' : '#f0faf4', icon: <Clock size={17} strokeWidth={1.5} />, trending: false },
    { label: 'Rejected / Flagged', value: flagged.length, detail: money.format(flagged.reduce((s, i) => s + toNumber(i.total), 0)), color: flagged.length ? '#8a3520' : '#2a7d4f', bg: flagged.length ? '#fff5f0' : '#f0faf4', icon: <AlertCircle size={17} strokeWidth={1.5} />, trending: false },
    { label: 'Partial Paid', value: partial.length, detail: `of ${summary.invoiceCount} invoices`, color: '#7a5230', bg: '#fdf6ee', icon: <CreditCard size={17} strokeWidth={1.5} />, trending: false },
    { label: 'Inventory Alerts', value: summary.lowStockCount, detail: 'Low or out of stock', color: summary.lowStockCount ? '#8a3520' : '#2a7d4f', bg: summary.lowStockCount ? '#fff5f0' : '#f0faf4', icon: <Boxes size={17} strokeWidth={1.5} />, trending: false },
  ];
  return (
    <div className="os-page" aria-busy={loading || undefined} style={loading ? { opacity: 0.55, transition: 'opacity .15s' } : undefined}>
      {/* Page Header */}
      <div className="os-page-header">
        <div className="os-page-title">
          <BarChart2 size={22} strokeWidth={1.5} style={{ color: '#c97b08', flexShrink: 0 }} />
          <div>
            <h2>Reports &amp; Analytics</h2>
            <p>End-of-period summaries, approvals queue and export tools</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <select
            value={exportFormat}
            onChange={(event) => setExportFormat(event.target.value)}
            aria-label="Export format"
            style={{ padding: '8px 12px', border: '1px solid #ddd5c8', borderRadius: 8, fontSize: 13, color: '#1a1611', background: '#fff', cursor: 'pointer' }}
          >
            <option value="csv">CSV / Excel</option>
            <option value="pdf">PDF</option>
          </select>
          <button
            type="button"
            onClick={exportReport}
            style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '9px 16px', background: '#1a1611', color: '#fff', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
          >
            <Download size={14} /> Export Report
          </button>
        </div>
      </div>

      {/* Report Builder Card */}
      <div className="os-card">
        <div className="os-card-head">
          <Filter size={16} strokeWidth={1.5} style={{ color: '#c97b08' }} />
          <div><strong>Report Builder</strong><p>Filter by date range and export format</p></div>
        </div>
        <div className={periodFilter ? 'os-card-body' : 'os-card-body os-grid-2'} style={{ paddingBottom: 18 }}>
          {periodFilter || (<>
          <label className="os-field">
            <span>From</span>
            <input type="date" value={from} max={to} onChange={(event) => setFrom(event.target.value)} />
          </label>
          <label className="os-field">
            <span>To</span>
            <input type="date" value={to} min={from} max={todayIso()} onChange={(event) => setTo(event.target.value)} />
          </label></>)}
          {/* Payment Status and Approval Status selects stood here with no
              handler behind them: choosing "Unpaid" left the report, and the
              file it exports, showing everything. The date range and the tabs
              below are what actually narrow this report. */}
        </div>
        {message ? (
          <div style={{ margin: '0 18px 18px', display: 'flex', alignItems: 'center', gap: 8, padding: '12px 16px', borderRadius: 8, background: '#fff5f0', border: '1px solid #f3d5cc', fontSize: 13, color: '#8a3520' }} role="status">
            <AlertCircle size={14} /><span>{message}</span>
          </div>
        ) : null}
      </div>

      {/* KPI Cards */}
      <div className="os-kpi-row os-kpi-row-3" style={{ gap: 12 }}>
        {kpiCards.map(({ label, value, detail, color, bg, icon, trending }) => (
          <div key={label} style={{ background: '#fff', border: '1px solid #eee5da', borderRadius: 12, padding: '16px 18px', display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ width: 42, height: 42, borderRadius: 10, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color, flexShrink: 0 }}>{icon}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 22, fontWeight: 800, color: '#1a1611', lineHeight: 1 }}>{value}</div>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#5a4e42', marginTop: 2 }}>{label}</div>
              <div style={{ fontSize: 11, color: '#8a7a6a', display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                {trending ? <TrendingUp size={10} style={{ color: '#2a7d4f' }} /> : <TrendingDown size={10} style={{ color: '#8a3520' }} />}
                {detail}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Charts row: Payment Breakdown + Approval Status */}
      <div className="report-charts-row">
        {/* Payment Breakdown */}
        <div className="os-card">
          <div className="os-card-head">
            <CreditCard size={16} strokeWidth={1.5} style={{ color: '#c97b08' }} />
            <div><strong>Payment Breakdown</strong><p>Distribution across payment states</p></div>
          </div>
          <div style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {/* Every invoice is in exactly one payment state, counted straight from
                the invoices, so the rows always add up to the total. Flagged /
                Rejected is an approval state, not a payment one — it is in the
                Approval Status card — and listing it here counted an invoice twice
                whenever it was both flagged and part paid. */}
            {[
              { label: 'Paid in Full', value: report.invoices.filter((invoice) => invoice.paymentStatus === 'Fully Paid').length, color: '#2a7d4f', bg: '#f0faf4' },
              { label: 'Partial Paid', value: partial.length, color: '#7a6030', bg: '#fffbf0' },
              { label: 'Unpaid', value: report.invoices.filter((invoice) => invoice.paymentStatus === 'Unpaid').length, color: '#4a6fa5', bg: '#f0f4ff' },
            ].map(({ label, value, color, bg }) => {
              const pct = summary.invoiceCount > 0 ? Math.round((value / summary.invoiceCount) * 100) : 0;
              return (
                <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 10, height: 10, borderRadius: '50%', background: color, flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12, color: '#5a4e42', marginBottom: 4 }}>
                      <span>{label}</span>
                      <strong style={{ color: '#1a1611', whiteSpace: 'nowrap' }}>{value} <span style={{ fontWeight: 400, color: '#8a7a6a' }}>({pct}%)</span></strong>
                    </div>
                    <div style={{ height: 6, background: '#f3ede5', borderRadius: 4, overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${pct}%`, background: color, borderRadius: 4, transition: 'width 0.4s' }} />
                    </div>
                  </div>
                </div>
              );
            })}
            <div style={{ marginTop: 6, paddingTop: 10, borderTop: '1px solid #eee5da', display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#8a7a6a' }}>
              <span>Total invoices</span>
              <strong style={{ color: '#1a1611' }}>{summary.invoiceCount}</strong>
            </div>
          </div>
        </div>

        {/* Approval Status */}
        <div className="os-card">
          <div className="os-card-head">
            <CheckCircle size={16} strokeWidth={1.5} style={{ color: '#c97b08' }} />
            <div><strong>Approval Status</strong><p>Accounts approval pipeline</p></div>
          </div>
          <div style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[
              // summary.pendingApprovalCount is "everything not approved", which
              // includes the flagged and rejected ones shown on the next row, so
              // using it counted those invoices twice.
              { label: 'Approved', value: summary.approvedCount, color: '#2a7d4f', bg: '#f0faf4' },
              { label: 'Pending Accounts', value: pending.length, color: '#7a6030', bg: '#fffbf0' },
              { label: 'Flagged / Rejected', value: flagged.length, color: '#8a3520', bg: '#fff5f0' },
            ].map(({ label, value, color }) => {
              const pct = summary.invoiceCount > 0 ? Math.round((value / summary.invoiceCount) * 100) : 0;
              return (
                <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 10, height: 10, borderRadius: '50%', background: color, flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12, color: '#5a4e42', marginBottom: 4 }}>
                      <span>{label}</span>
                      <strong style={{ color: '#1a1611', whiteSpace: 'nowrap' }}>{value} <span style={{ fontWeight: 400, color: '#8a7a6a' }}>({pct}%)</span></strong>
                    </div>
                    <div style={{ height: 6, background: '#f3ede5', borderRadius: 4, overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${pct}%`, background: color, borderRadius: 4, transition: 'width 0.4s' }} />
                    </div>
                  </div>
                </div>
              );
            })}
            {/* Quick Insights */}
            <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid #eee5da', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[
                { text: `${pending.length} invoice${pending.length !== 1 ? 's' : ''} awaiting approval.`, Icon: Clock, color: pending.length ? '#7a6030' : '#2a7d4f' },
                { text: `${flagged.length} invoice${flagged.length !== 1 ? 's' : ''} flagged or rejected.`, Icon: AlertTriangle, color: flagged.length ? '#8a3520' : '#2a7d4f' },
                { text: `${report.allocations.length} fabric allocation${report.allocations.length !== 1 ? 's' : ''} recorded.`, Icon: Boxes, color: '#7a5230' },
              ].map(({ text, Icon, color }, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 12, color: '#5a4e42' }}>
                  <Icon size={13} style={{ color, marginTop: 1, flexShrink: 0 }} />
                  <span>{text}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Pending Approval table */}
      {pending.length > 0 && (
        <div className="os-card">
          <div className="os-card-head">
            <Clock size={16} strokeWidth={1.5} style={{ color: '#7a6030' }} />
            <div><strong>Awaiting Approval</strong><p>{pending.length} invoice{pending.length !== 1 ? 's' : ''} pending accounts review</p></div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {['Invoice', 'Customer', 'Store', 'Total', 'Payment'].map((h) => (
                    <th key={h} style={thStyle}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pending.slice(0, 8).map((invoice) => (
                  <tr key={invoice.invoiceNumber} style={{ background: 'white' }} {...trHover}>
                    <td style={{ ...tdStyle, fontFamily: 'monospace', fontWeight: 700, color: '#1a1611' }}>{invoice.invoiceNumber}</td>
                    <td style={tdStyle}>{invoice.customer}</td>
                    <td style={{ ...tdStyle, textTransform: 'capitalize' }}>{invoice.store}</td>
                    <td style={{ ...tdStyle, fontWeight: 700, color: '#1a1611' }}>{money.format(invoice.total)}</td>
                    <td style={tdStyle}><Status>{invoice.paymentStatus}</Status></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Commercial Activity Tabs */}
      <div className="os-card">
        <div className="os-card-head">
          <FileText size={16} strokeWidth={1.5} style={{ color: '#c97b08' }} />
          <div><strong>Commercial Activity</strong><p>All transactions in the selected period</p></div>
          <button type="button" onClick={exportReport} style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6, padding: '6px 14px', border: '1px solid #ddd5c8', borderRadius: 8, background: '#fff', color: '#5a4e42', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
            <Download size={13} /> Export
          </button>
        </div>
        {/* How each store keeps the delivery date its Store Manager chose, for the
            Owner. It follows the report's own date filters above, and is separate
            from the production lead time on the Lead Time tab. */}
        {role === 'owner' ? (
          <div style={{ padding: '18px 18px 0' }}><LeadTimePerformance mode="stores" from={from} to={to} /></div>
        ) : null}
        {/* Tab bar */}
        <div style={{ padding: '0 18px', borderBottom: '1px solid #eee5da' }}>
          <nav style={{ display: 'flex', gap: 4, overflowX: 'auto' }}>
            {['Commercial Activity', 'Payments', 'Lead Time', 'Inventory Reconciliation', 'Store Performance', 'Exports'].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                style={{ padding: '10px 14px', borderRadius: 0, border: 'none', background: 'none', color: activeTab === tab ? '#1a1611' : '#8a7a6a', fontSize: 13, fontWeight: activeTab === tab ? 700 : 500, cursor: 'pointer', whiteSpace: 'nowrap', borderBottom: activeTab === tab ? '2px solid #1a1611' : '2px solid transparent', transition: 'all 0.15s' }}
              >
                {tab}
              </button>
            ))}
          </nav>
        </div>

        {/* How long an order actually takes, from the day the order sheet was
            raised to the day production marked it ready. Only finished orders
            count — one still in the shop has no lead time yet. */}
        {activeTab === 'Lead Time' && (() => {
          const lead = report.leadTime;
          if (!lead || !lead.completedCount) {
            return (
              <div style={{ padding: '40px 24px', textAlign: 'center', color: '#8a7a6a', fontSize: 14 }}>
                No orders were completed in this period, so there is no lead time to report.
              </div>
            );
          }
          return (
            <div style={{ padding: 18, display: 'grid', gap: 16 }}>
              <div className="tailor-figures">
                <div className="tailor-figure green">
                  <small>Within the {lead.targetDays / 7}-week standard</small>
                  <strong>{lead.withinTargetPercent}%</strong>
                  <span>{lead.completedCount} order{lead.completedCount === 1 ? '' : 's'} completed</span>
                </div>
                <div className="tailor-figure blue">
                  <small>Delivered by the promised date</small>
                  <strong>{lead.onPromisePercent === null ? '—' : `${lead.onPromisePercent}%`}</strong>
                  <span>{lead.promisedCount} carried a delivery date</span>
                </div>
                <div className="tailor-figure gold">
                  <small>Average lead time</small>
                  <strong>{lead.averageDays} days</strong>
                  <span>Against a {lead.targetDays}-day standard</span>
                </div>
                <div className="tailor-figure purple">
                  <small>Longest in the period</small>
                  <strong>{lead.slowest[0] ? `${lead.slowest[0].days} days` : '—'}</strong>
                  <span>{lead.slowest[0]?.customer || 'Nothing to show'}</span>
                </div>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>{['Order', 'Customer', 'Days taken', 'Within standard', 'Promised date'].map((heading) => (
                      <th key={heading} style={thStyle}>{heading}</th>
                    ))}</tr>
                  </thead>
                  <tbody>
                    {lead.slowest.map((order) => (
                      <tr key={order.invoiceNumber} style={{ background: 'white' }} {...trHover}>
                        <td style={{ ...tdStyle, fontFamily: 'monospace', fontSize: 12 }}>{order.invoiceNumber}</td>
                        <td style={tdStyle}>{order.customer}</td>
                        <td style={tdStyle}>{order.days}</td>
                        <td style={tdStyle}>
                          <span style={{ color: order.withinTarget ? '#2a7d4f' : '#8a3520', fontWeight: 700 }}>
                            {order.withinTarget ? 'Yes' : 'No'}
                          </span>
                        </td>
                        <td style={tdStyle}>
                          {order.promised
                            ? `${new Date(`${order.promised}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}${order.onPromise ? '' : ' · late'}`
                            : 'None given'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p style={{ margin: 0, fontSize: 12, color: '#8a7a6a', lineHeight: 1.55 }}>
                The standard comes from Settings — Production, standard lead time. Change it there and
                this percentage is measured against the new figure.
              </p>
            </div>
          );
        })()}

        {/* Tab: Commercial Activity */}
        {activeTab === 'Commercial Activity' && (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {['Date', 'Invoice', 'Customer', 'Store', 'Total', 'Payment', 'Approval', 'Order Status'].map((h) => (
                    <th key={h} style={thStyle}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {report.invoices.length ? report.invoices.slice(0, 12).map((invoice) => (
                  <tr key={invoice.invoiceNumber} style={{ background: 'white' }} {...trHover}>
                    <td style={{ ...tdStyle, whiteSpace: 'nowrap', color: '#8a7a6a', fontSize: 12 }}>{new Date(invoice.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                    <td style={{ ...tdStyle, fontFamily: 'monospace', fontWeight: 700, color: '#1a1611', fontSize: 12 }}>{invoice.invoiceNumber}</td>
                    <td style={tdStyle}>{invoice.customer}</td>
                    <td style={{ ...tdStyle, textTransform: 'capitalize' }}>{invoice.store}</td>
                    <td style={{ ...tdStyle, fontWeight: 700, color: '#1a1611' }}>{money.format(invoice.total)}</td>
                    <td style={tdStyle}><Status>{invoice.paymentStatus}</Status></td>
                    <td style={tdStyle}><Status>{invoice.approvalStatus}</Status></td>
                    <td style={tdStyle}><Status>{invoice.orderStatus}</Status></td>
                  </tr>
                )) : (
                  <tr><td colSpan={8} style={{ padding: '32px 18px', textAlign: 'center', color: '#8a7a6a', fontSize: 13 }}>No invoices in this period.</td></tr>
                )}
              </tbody>
            </table>
            {report.invoices.length > 0 && (
              <div style={{ padding: '12px 18px', borderTop: '1px solid #eee5da', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12, color: '#8a7a6a' }}>Showing {Math.min(12, report.invoices.length)} of {report.invoices.length} invoices</span>
              </div>
            )}
          </div>
        )}

        {/* Tab: Payments */}
        {activeTab === 'Payments' && (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {['Invoice', 'Customer', 'Store', 'Total', 'Payment Status'].map((h) => (
                    <th key={h} style={thStyle}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {report.invoices.map((invoice) => (
                  <tr key={invoice.invoiceNumber} style={{ background: 'white' }} {...trHover}>
                    <td style={{ ...tdStyle, fontFamily: 'monospace', fontWeight: 700, color: '#1a1611', fontSize: 12 }}>{invoice.invoiceNumber}</td>
                    <td style={tdStyle}>{invoice.customer}</td>
                    <td style={{ ...tdStyle, textTransform: 'capitalize' }}>{invoice.store}</td>
                    <td style={{ ...tdStyle, fontWeight: 700, color: '#1a1611' }}>{money.format(invoice.total)}</td>
                    <td style={tdStyle}><Status>{invoice.paymentStatus}</Status></td>
                  </tr>
                ))}
                {!report.invoices.length && (
                  <tr><td colSpan={5} style={{ padding: '32px 18px', textAlign: 'center', color: '#8a7a6a', fontSize: 13 }}>No payment data in this period.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab: Inventory Reconciliation */}
        {activeTab === 'Inventory Reconciliation' && (
          <div>
            <div style={{ display: 'flex', gap: 12, padding: '14px 18px', borderBottom: '1px solid #eee5da', flexWrap: 'wrap' }}>
              {[
                { label: 'Total Items', value: summary.inventoryItemCount },
                { label: 'Allocated', value: summary.allocationCount },
                { label: 'Allocation Records', value: report.allocations.length },
                { label: 'Low Stock', value: summary.lowStockCount },
              ].map(({ label, value }) => (
                <div key={label} style={{ padding: '10px 16px', background: '#faf7f3', border: '1px solid #eee5da', borderRadius: 8, display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <div style={{ fontSize: 18, fontWeight: 800, color: '#1a1611', lineHeight: 1 }}>{value}</div>
                  <div style={{ fontSize: 11, color: '#8a7a6a' }}>{label}</div>
                </div>
              ))}
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    {['Date', 'Fabric', 'Quantity', 'Order', 'Customer', 'Tailor'].map((h) => (
                      <th key={h} style={thStyle}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {report.allocations.length ? report.allocations.map((item, i) => (
                    <tr key={i} style={{ background: 'white' }} {...trHover}>
                      <td style={{ ...tdStyle, whiteSpace: 'nowrap', color: '#8a7a6a', fontSize: 12 }}>{item.date ? new Date(item.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</td>
                      <td style={{ ...tdStyle, fontWeight: 700, color: '#1a1611' }}>{item.fabricName}</td>
                      <td style={tdStyle}>{item.quantity} {item.unit}</td>
                      <td style={{ ...tdStyle, fontFamily: 'monospace', fontSize: 12, color: '#5a4e42' }}>{item.invoiceNumber}</td>
                      <td style={tdStyle}>{item.customerName}</td>
                      <td style={tdStyle}>{item.tailorName}</td>
                    </tr>
                  )) : (
                    <tr><td colSpan={6} style={{ padding: '32px 18px', textAlign: 'center', color: '#8a7a6a', fontSize: 13 }}>No allocations in this period.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab: Store Performance */}
        {activeTab === 'Store Performance' && (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {['Store', 'Invoices', 'Total Invoice', 'Trend'].map((h) => (
                    <th key={h} style={thStyle}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {report.storeBreakdown.length ? report.storeBreakdown.map((store, i) => (
                  <tr key={store.store} style={{ background: 'white' }} {...trHover}>
                    <td style={{ ...tdStyle, fontWeight: 700, color: '#1a1611', textTransform: 'capitalize' }}>{store.store}</td>
                    <td style={tdStyle}>{store.invoices}</td>
                    <td style={{ ...tdStyle, fontWeight: 700, color: '#1a1611' }}>{money.format(store.total)}</td>
                    <td style={tdStyle}>{i % 2 === 0 ? <TrendingUp size={14} style={{ color: '#2a7d4f' }} /> : <TrendingDown size={14} style={{ color: '#8a3520' }} />}</td>
                  </tr>
                )) : (
                  <tr><td colSpan={4} style={{ padding: '32px 18px', textAlign: 'center', color: '#8a7a6a', fontSize: 13 }}>No store data in this period.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab: Exports */}
        {activeTab === 'Exports' && (
          <div>
            <div style={{ padding: '18px', borderBottom: '1px solid #eee5da', display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
              <label className="os-field" style={{ flex: 1, minWidth: 160 }}>
                <span>Format</span>
                <select value={exportFormat} onChange={(event) => setExportFormat(event.target.value)} style={{ padding: '10px 12px', border: '1px solid #ddd5c8', borderRadius: 8, fontSize: 14 }}>
                  <option value="csv">CSV / Excel (.xlsx)</option>
                  <option value="pdf">PDF</option>
                </select>
              </label>
              <button
                type="button"
                onClick={exportReport}
                style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '10px 18px', background: '#1a1611', color: '#fff', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
              >
                <Download size={14} /> Generate &amp; Download
              </button>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    {['Report Name', 'Type', 'Date Generated', 'Date Range', 'Format', 'Action'].map((h) => (
                      <th key={h} style={thStyle}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {['Invoices & Orders', 'Inventory Reconciliation', 'Payment Summary'].map((name) => (
                    <tr key={name} style={{ background: 'white' }} {...trHover}>
                      <td style={{ ...tdStyle, fontWeight: 700, color: '#1a1611' }}>{name}</td>
                      <td style={tdStyle}>Commercial Activity</td>
                      <td style={{ ...tdStyle, whiteSpace: 'nowrap', fontSize: 12 }}>{new Date().toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                      <td style={{ ...tdStyle, whiteSpace: 'nowrap', fontSize: 12 }}>{from} – {to}</td>
                      <td style={tdStyle}>Excel</td>
                      <td style={tdStyle}>
                        <button type="button" onClick={exportReport} style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '5px 10px', border: '1px solid #ddd5c8', borderRadius: 6, background: '#fff', color: '#5a4e42', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
                          <Download size={12} /> Download
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Bottom row: Inventory Summary + Store Performance + Top Customers */}
      <div className="os-kpi-row os-kpi-row-3" style={{ gap: 16 }}>
        {/* Inventory Reconciliation Summary */}
        <div className="os-card">
          <div className="os-card-head" style={{ padding: '12px 16px' }}>
            <Boxes size={14} strokeWidth={1.5} style={{ color: '#c97b08' }} />
            <div><strong style={{ fontSize: 13 }}>Inventory Summary</strong></div>
          </div>
          <div style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {[['Total Items', summary.inventoryItemCount], ['Allocated', summary.allocationCount], ['Allocations logged', report.allocations.length], ['Low / Out of stock', summary.lowStockCount]].map(([label, value]) => (
              <div key={label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: '1px solid #f3ede5' }}>
                <span style={{ fontSize: 12, color: '#5a4e42' }}>{label}</span>
                <strong style={{ fontSize: 13, color: '#1a1611' }}>{value}</strong>
              </div>
            ))}
          </div>
        </div>

        {/* Store Performance */}
        <div className="os-card">
          <div className="os-card-head" style={{ padding: '12px 16px' }}>
            <BarChart2 size={14} strokeWidth={1.5} style={{ color: '#c97b08' }} />
            <div><strong style={{ fontSize: 13 }}>Store Performance</strong></div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {['Store', 'Revenue', 'Inv.'].map((h) => (
                    <th key={h} style={{ ...thStyle, padding: '9px 12px' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {report.storeBreakdown.map((store, i) => (
                  <tr key={store.store} style={{ background: 'white' }} {...trHover}>
                    <td style={{ padding: '10px 12px', fontSize: 12, fontWeight: 700, color: '#1a1611', textTransform: 'capitalize' }}>{store.store}</td>
                    <td style={{ padding: '10px 12px', fontSize: 12, color: '#5a4e42' }}>{money.format(store.total)}</td>
                    <td style={{ padding: '10px 12px', fontSize: 12, color: '#5a4e42' }}>{store.invoices}</td>
                  </tr>
                ))}
                {!report.storeBreakdown.length && (
                  <tr><td colSpan={3} style={{ padding: '20px 12px', textAlign: 'center', color: '#8a7a6a', fontSize: 12 }}>No data.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Top Customers */}
        <div className="os-card">
          <div className="os-card-head" style={{ padding: '12px 16px' }}>
            <Users size={14} strokeWidth={1.5} style={{ color: '#c97b08' }} />
            <div><strong style={{ fontSize: 13 }}>Top Customers</strong></div>
          </div>
          <div style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {reportTopCustomers.slice((topCustomerPageNow - 1) * TOP_CUSTOMER_PAGE_SIZE, topCustomerPageNow * TOP_CUSTOMER_PAGE_SIZE).map((customer) => (
              <div key={customer.name} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 28, height: 28, borderRadius: '50%', background: '#1a1611', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700, flexShrink: 0 }}>
                  {customer.name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase()}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#1a1611', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{customer.name}</div>
                  <div style={{ fontSize: 11, color: '#8a7a6a' }}>{money.format(customer.paid)} paid · {customer.orders} invoice{customer.orders === 1 ? '' : 's'}</div>
                </div>
              </div>
            ))}
            {!reportTopCustomers.length && <div style={{ fontSize: 12, color: '#8a7a6a', padding: '8px 0' }}>No paid invoices in this period.</div>}
          </div>
          {reportTopCustomers.length > TOP_CUSTOMER_PAGE_SIZE ? (
            <div style={{ padding: '0 16px 12px' }}>
              <Pagination page={topCustomerPageNow} pageSize={TOP_CUSTOMER_PAGE_SIZE} total={reportTopCustomers.length} onPage={setTopCustomerPage} noun="customers" />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function ReportsView({ role }) {
  const now = new Date();
  // The Owner and Admin pick a period as they do on the Overview, and it opens
  // on Today; the Accountant keeps choosing two dates.
  const usesPeriods = ['owner', 'admin', 'accounts'].includes(role);
  const [period, setPeriod] = useState('today');
  const [customFrom, setCustomFrom] = useState(`${todayIso().slice(0, 7)}-01`);
  const [customTo, setCustomTo] = useState(todayIso());
  const [datesFrom, setFrom] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`);
  const [datesTo, setTo] = useState(todayIso());
  const { from, to } = usesPeriods ? reportRange(period, customFrom, customTo) : { from: datesFrom, to: datesTo };
  const periodFilter = usesPeriods ? (
    <ReportPeriodFilter period={period} onPeriod={setPeriod} from={customFrom} to={customTo} onFrom={setCustomFrom} onTo={setCustomTo} />
  ) : null;
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [exportFormat, setExportFormat] = useState('csv');

  // Only the newest request may fill the page, so quickly switching periods can
  // never leave figures from an earlier one on screen.
  const requestId = useRef(0);
  const loadReport = () => {
    requestId.current += 1;
    const mine = requestId.current;
    setLoading(true);
    setMessage('');
    api.get('/oms/reports/end-of-period', { params: { from, to } })
      .then((response) => { if (mine === requestId.current) setReport(response.data?.data?.report || null); })
      .catch((error) => { if (mine === requestId.current) setMessage(error.response?.data?.message || 'Unable to load report.'); })
      .finally(() => { if (mine === requestId.current) setLoading(false); });
  };

  useEffect(() => { loadReport(); }, [from, to]);

  const downloadCsv = () => {
    const rows = [
      ['End-of-Period Report', `${from} to ${to}`],
      [],
      ['Metric', 'Value'],
      ...Object.entries(report.summary).map(([key, value]) => [key, value]),
      [],
      ['Invoice', 'Date', 'Customer', 'Store', 'Total', 'Payment', 'Approval', 'Order Status'],
      ...report.invoices.map((invoice) => [invoice.invoiceNumber, invoice.date, invoice.customer, invoice.store, invoice.total, invoice.paymentStatus, invoice.approvalStatus, invoice.orderStatus]),
      [],
      ['Allocation Date', 'Fabric', 'Quantity', 'Unit', 'Invoice', 'Customer', 'Tailor'],
      ...report.allocations.map((allocation) => [allocation.date, allocation.fabricName, allocation.quantity, allocation.unit, allocation.invoiceNumber, allocation.customerName, allocation.tailorName]),
    ];
    const csv = rows.map((row) => row.map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `twif-report-${from}-to-${to}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const printPdf = () => {
    const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[character]));
    const popup = window.open('', '_blank', 'width=1100,height=800');
    if (!popup) {
      setMessage('Allow popups to export the PDF report.');
      return;
    }
    const summaryRows = Object.entries(report.summary).map(([key, value]) => `<tr><td>${escape(key.replace(/([A-Z])/g, ' $1'))}</td><td>${escape(value)}</td></tr>`).join('');
    const storeRows = report.storeBreakdown.map((store) => `<tr><td>${escape(store.store)}</td><td>${escape(store.invoices)}</td><td>${escape(money.format(store.total))}</td></tr>`).join('');
    const invoiceRows = report.invoices.map((invoice) => `<tr><td>${escape(invoice.invoiceNumber)}</td><td>${escape(new Date(invoice.date).toLocaleDateString('en-GB'))}</td><td>${escape(invoice.customer)}</td><td>${escape(invoice.store)}</td><td>${escape(money.format(invoice.total))}</td><td>${escape(invoice.paymentStatus)}</td><td>${escape(invoice.orderStatus)}</td></tr>`).join('');
    const allocationRows = report.allocations.map((allocation) => `<tr><td>${escape(new Date(allocation.date).toLocaleDateString('en-GB'))}</td><td>${escape(allocation.fabricName)}</td><td>${escape(`${allocation.quantity} ${allocation.unit}`)}</td><td>${escape(allocation.invoiceNumber)}</td><td>${escape(allocation.customerName)}</td><td>${escape(allocation.tailorName)}</td></tr>`).join('');
    popup.document.write(`<!doctype html><html><head><title>twif End-of-Period Report</title><style>body{font-family:Arial,sans-serif;color:#171717;padding:32px}h1{margin-bottom:4px}p{color:#666}table{width:100%;border-collapse:collapse;margin:22px 0}th,td{border:1px solid #ddd;padding:8px;text-align:left;font-size:12px}th{background:#171717;color:#fff}@media print{body{padding:0}}</style></head><body><h1>twif End-of-Period Report</h1><p>${escape(from)} to ${escape(to)}</p><h2>Summary</h2><table><tbody>${summaryRows}</tbody></table><h2>Store Performance</h2><table><thead><tr><th>Store</th><th>Invoices</th><th>Total Invoiced</th></tr></thead><tbody>${storeRows}</tbody></table><h2>Invoices and Orders</h2><table><thead><tr><th>Invoice</th><th>Date</th><th>Customer</th><th>Store</th><th>Total</th><th>Payment</th><th>Order</th></tr></thead><tbody>${invoiceRows}</tbody></table><h2>Inventory Allocations</h2><table><thead><tr><th>Date</th><th>Fabric</th><th>Quantity</th><th>Order</th><th>Customer</th><th>Tailor</th></tr></thead><tbody>${allocationRows}</tbody></table><script>window.onload=()=>window.print()<\/script></body></html>`);
    popup.document.close();
  };

  const exportReport = () => {
    if (!report) return;
    if (exportFormat === 'pdf') printPdf();
    else downloadCsv();
  };

  if (loading && !report) return (
    <div className="os-page">
      <div className="os-page-header">
        <div className="os-page-title">
          <BarChart2 size={22} strokeWidth={1.5} style={{ color: '#c97b08', flexShrink: 0 }} />
          <div><h2>Reports &amp; Analytics</h2><p>End-of-period summaries and export tools</p></div>
        </div>
      </div>
      <div style={{ padding: '32px 18px', textAlign: 'center', color: '#8a7a6a', fontSize: 13 }}>Loading report…</div>
    </div>
  );
  if ((role === 'accounts' || role === 'owner') && report) return <AccountsReportsDashboard role={role} report={report} loading={loading} periodFilter={periodFilter} from={from} to={to} setFrom={setFrom} setTo={setTo} exportFormat={exportFormat} setExportFormat={setExportFormat} exportReport={exportReport} message={message} />;

  return (
    <div className="os-page" aria-busy={loading || undefined} style={loading ? { opacity: 0.55, transition: 'opacity .15s' } : undefined}>
      {/* Page Header */}
      <div className="os-page-header">
        <div className="os-page-title">
          <BarChart2 size={22} strokeWidth={1.5} style={{ color: '#c97b08', flexShrink: 0 }} />
          <div>
            <h2>Reports &amp; Analytics</h2>
            <p>End-of-period summaries and export tools</p>
          </div>
        </div>
      </div>

      {/* Report Builder Card */}
      <div className="os-card">
        <div className="os-card-head">
          <Filter size={16} strokeWidth={1.5} style={{ color: '#c97b08' }} />
          <div><strong>Report Builder</strong><p>Select a date range and export format</p></div>
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
            <select
              value={exportFormat}
              onChange={(event) => setExportFormat(event.target.value)}
              aria-label="Export format"
              style={{ padding: '8px 12px', border: '1px solid #ddd5c8', borderRadius: 8, fontSize: 13, color: '#1a1611', background: '#fff', cursor: 'pointer' }}
            >
              <option value="csv">CSV / Excel</option>
              <option value="pdf">PDF</option>
            </select>
            <button
              type="button"
              onClick={exportReport}
              disabled={!report}
              style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '8px 16px', background: report ? '#1a1611' : '#f3ede5', color: report ? '#fff' : '#b0a090', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: report ? 'pointer' : 'default' }}
            >
              <Download size={14} /> Export Report
            </button>
          </div>
        </div>
        <div className={periodFilter ? 'os-card-body' : 'os-card-body os-grid-2'}>
          {periodFilter || (<>
          <label className="os-field">
            <span>From</span>
            <input type="date" value={from} max={to} onChange={(event) => setFrom(event.target.value)} />
          </label>
          <label className="os-field">
            <span>To</span>
            <input type="date" value={to} min={from} max={todayIso()} onChange={(event) => setTo(event.target.value)} />
          </label></>)}
        </div>
        {message ? (
          <div style={{ margin: '0 18px 18px', display: 'flex', alignItems: 'center', gap: 8, padding: '12px 16px', borderRadius: 8, background: '#fff5f0', border: '1px solid #f3d5cc', fontSize: 13, color: '#8a3520' }} role="status">
            <AlertCircle size={14} /><span>{message}</span>
          </div>
        ) : null}
      </div>

      {report ? (
        <>
          {role === 'admin' ? <LeadTimePerformance mode="stores" from={from} to={to} /> : null}

          {/* KPI Stats Row 1 */}
          <div className="os-kpi-row os-kpi-row-five" style={{ gap: 12 }}>
            {[
              { label: 'Total Revenue', value: money.format(report.summary.totalRevenue ?? 0), detail: 'Approved payments received, part or full', color: '#2a7d4f', bg: '#f0faf4', icon: <TrendingUp size={17} strokeWidth={1.5} /> },
              { label: 'Total Invoice', value: money.format(report.summary.totalInvoiced), detail: `${report.summary.invoiceCount} invoices`, color: '#c97b08', bg: '#fffbf0', icon: <FileText size={17} strokeWidth={1.5} /> },
              { label: 'Customers', value: String(report.summary.customerCount), detail: 'Unique in period', color: '#4a6fa5', bg: '#f0f4ff', icon: <Users size={17} strokeWidth={1.5} /> },
              { label: 'Active Orders', value: String(report.summary.activeOrderCount), detail: `${report.summary.readyOrderCount} ready`, color: '#2a7d4f', bg: '#f0faf4', icon: <Package size={17} strokeWidth={1.5} /> },
              { label: 'Pending Approval', value: String(report.summary.pendingApprovalCount), detail: `${report.summary.approvedCount} approved`, color: report.summary.pendingApprovalCount ? '#8a3520' : '#2a7d4f', bg: report.summary.pendingApprovalCount ? '#fff5f0' : '#f0faf4', icon: <Clock size={17} strokeWidth={1.5} /> },
            ].map(({ label, value, detail, color, bg, icon }) => (
              <div key={label} style={{ background: '#fff', border: '1px solid #eee5da', borderRadius: 12, padding: '16px 18px', display: 'flex', alignItems: 'center', gap: 14 }}>
                <div style={{ width: 40, height: 40, borderRadius: 10, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color, flexShrink: 0 }}>{icon}</div>
                <div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: '#1a1611', lineHeight: 1 }}>{value}</div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#5a4e42', marginTop: 2 }}>{label}</div>
                  <div style={{ fontSize: 11, color: '#8a7a6a' }}>{detail}</div>
                </div>
              </div>
            ))}
          </div>

          {/* KPI Stats Row 2 */}
          <div className="os-kpi-row" style={{ gap: 12 }}>
            {[
              { label: 'Fully Paid', value: String(report.summary.fullyPaidCount), detail: `${report.summary.partiallyPaidCount} partial`, color: '#2a7d4f', bg: '#f0faf4', icon: <CheckCircle size={17} strokeWidth={1.5} /> },
              { label: 'Allocations', value: String(report.summary.allocationCount), detail: 'Production usage', color: '#7a5230', bg: '#fdf6ee', icon: <Boxes size={17} strokeWidth={1.5} /> },
              { label: 'Low Stock', value: String(report.summary.lowStockCount), detail: `of ${report.summary.inventoryItemCount} items`, color: report.summary.lowStockCount ? '#8a3520' : '#2a7d4f', bg: report.summary.lowStockCount ? '#fff5f0' : '#f0faf4', icon: <AlertCircle size={17} strokeWidth={1.5} /> },
              { label: 'Active Staff', value: String(report.summary.activeStaffCount), detail: `${report.summary.staffAddedCount} added`, color: '#4a6fa5', bg: '#f0f4ff', icon: <Users size={17} strokeWidth={1.5} /> },
            ].map(({ label, value, detail, color, bg, icon }) => (
              <div key={label} style={{ background: '#fff', border: '1px solid #eee5da', borderRadius: 12, padding: '16px 18px', display: 'flex', alignItems: 'center', gap: 14 }}>
                <div style={{ width: 40, height: 40, borderRadius: 10, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color, flexShrink: 0 }}>{icon}</div>
                <div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: '#1a1611', lineHeight: 1 }}>{value}</div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#5a4e42', marginTop: 2 }}>{label}</div>
                  <div style={{ fontSize: 11, color: '#8a7a6a' }}>{detail}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Store Performance */}
          <div className="os-card">
            <div className="os-card-head">
              <BarChart2 size={16} strokeWidth={1.5} style={{ color: '#c97b08' }} />
              <div><strong>Store Performance</strong><p>Revenue and invoice count by location</p></div>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    {['Store', 'Invoices', 'Total Invoiced'].map((h) => (
                      <th key={h} style={{ padding: '11px 14px', background: '#faf7f3', fontSize: 11, fontWeight: 700, color: '#8a7a6a', letterSpacing: '0.08em', textTransform: 'uppercase', textAlign: 'left', borderBottom: '1px solid #eee5da' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {report.storeBreakdown.map((store, idx) => (
                    <tr key={store.store} style={{ borderBottom: idx < report.storeBreakdown.length - 1 ? '1px solid #f3ede5' : 'none', background: 'white' }}
                      onMouseEnter={(e) => { e.currentTarget.style.background = '#faf7f3'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = 'white'; }}>
                      <td style={{ padding: '12px 14px', fontSize: 13, fontWeight: 700, color: '#1a1611', textTransform: 'capitalize' }}>{store.store}</td>
                      <td style={{ padding: '12px 14px', fontSize: 13, color: '#5a4e42' }}>{store.invoices}</td>
                      <td style={{ padding: '12px 14px', fontSize: 13, fontWeight: 700, color: '#1a1611' }}>{money.format(store.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Invoices and Orders */}
          <div className="os-card">
            <div className="os-card-head">
              <FileText size={16} strokeWidth={1.5} style={{ color: '#c97b08' }} />
              <div><strong>Invoices &amp; Orders</strong><p>All commercial activity in the selected period</p></div>
            </div>
            {report.invoices.length ? (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      {['Date', 'Invoice', 'Customer', 'Store', 'Total', 'Payment', 'Approval', 'Order'].map((h) => (
                        <th key={h} style={{ padding: '11px 14px', background: '#faf7f3', fontSize: 11, fontWeight: 700, color: '#8a7a6a', letterSpacing: '0.08em', textTransform: 'uppercase', textAlign: 'left', borderBottom: '1px solid #eee5da', whiteSpace: 'nowrap' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {report.invoices.map((invoice, idx) => (
                      <tr key={invoice.invoiceNumber} style={{ borderBottom: idx < report.invoices.length - 1 ? '1px solid #f3ede5' : 'none', background: 'white' }}
                        onMouseEnter={(e) => { e.currentTarget.style.background = '#faf7f3'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.background = 'white'; }}>
                        <td style={{ padding: '12px 14px', fontSize: 12, color: '#8a7a6a', whiteSpace: 'nowrap' }}>{new Date(invoice.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                        <td style={{ padding: '12px 14px', fontSize: 12, fontFamily: 'monospace', fontWeight: 700, color: '#1a1611' }}>{invoice.invoiceNumber}</td>
                        <td style={{ padding: '12px 14px', fontSize: 13, color: '#1a1611' }}>{invoice.customer}</td>
                        <td style={{ padding: '12px 14px', fontSize: 13, color: '#5a4e42', textTransform: 'capitalize' }}>{invoice.store}</td>
                        <td style={{ padding: '12px 14px', fontSize: 13, fontWeight: 700, color: '#1a1611' }}>{money.format(invoice.total)}</td>
                        <td style={{ padding: '12px 14px' }}><Status>{invoice.paymentStatus}</Status></td>
                        <td style={{ padding: '12px 14px' }}><Status>{invoice.approvalStatus}</Status></td>
                        <td style={{ padding: '12px 14px' }}><Status>{invoice.orderStatus}</Status></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div style={{ padding: '32px 18px', textAlign: 'center', color: '#8a7a6a', fontSize: 13 }}>No invoices in this period.</div>
            )}
          </div>

          {/* Inventory Allocations */}
          <div className="os-card">
            <div className="os-card-head">
              <Boxes size={16} strokeWidth={1.5} style={{ color: '#c97b08' }} />
              <div><strong>Inventory Allocations</strong><p>Fabric usage recorded by production in this period</p></div>
            </div>
            {report.allocations.length ? (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      {['Date', 'Fabric', 'Quantity', 'Order', 'Customer', 'Tailor'].map((h) => (
                        <th key={h} style={{ padding: '11px 14px', background: '#faf7f3', fontSize: 11, fontWeight: 700, color: '#8a7a6a', letterSpacing: '0.08em', textTransform: 'uppercase', textAlign: 'left', borderBottom: '1px solid #eee5da', whiteSpace: 'nowrap' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {report.allocations.map((allocation, index) => (
                      <tr key={`${allocation.invoiceNumber}-${allocation.date}-${index}`} style={{ borderBottom: index < report.allocations.length - 1 ? '1px solid #f3ede5' : 'none', background: 'white' }}
                        onMouseEnter={(e) => { e.currentTarget.style.background = '#faf7f3'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.background = 'white'; }}>
                        <td style={{ padding: '12px 14px', fontSize: 12, color: '#8a7a6a', whiteSpace: 'nowrap' }}>{new Date(allocation.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                        <td style={{ padding: '12px 14px', fontSize: 13, fontWeight: 700, color: '#1a1611' }}>{allocation.fabricName}</td>
                        <td style={{ padding: '12px 14px', fontSize: 13, color: '#1a1611' }}>{allocation.quantity} {allocation.unit}</td>
                        <td style={{ padding: '12px 14px', fontSize: 12, fontFamily: 'monospace', color: '#5a4e42' }}>{allocation.invoiceNumber}</td>
                        <td style={{ padding: '12px 14px', fontSize: 13, color: '#5a4e42' }}>{allocation.customerName}</td>
                        <td style={{ padding: '12px 14px', fontSize: 13, color: '#5a4e42' }}>{allocation.tailorName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div style={{ padding: '32px 18px', textAlign: 'center', color: '#8a7a6a', fontSize: 13 }}>No inventory allocations in this period.</div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}

// Where each notification takes you when tapped. The metadata written by the
// API carries the event name and, where relevant, the invoice it refers to.
const notificationDestination = (item, role) => {
  const { event, invoiceNumber, fabricId } = item?.metadata || {};
  // Accounts' Invoices view reads a different query-param key than the
  // Owner/Admin/Store-Manager one does — each view is its own component.
  const invoiceParams = invoiceNumber ? { [role === 'accounts' ? 'review' : 'invoice']: invoiceNumber } : undefined;

  switch (event) {
    case 'invoice_created':
    case 'account_approval':
      return { view: 'Invoices', params: invoiceParams };
    case 'payment_review':
      return { view: 'Invoices', params: invoiceParams };
    case 'payment_clarified':
      return { view: 'Invoices', params: invoiceParams };
    case 'payment_recorded':
      // Accounts review each new payment from the invoice's own review page,
      // where it is listed with its receipt and its Approve / Flag buttons.
      if (role === 'accounts') return { view: 'Invoices', params: invoiceParams };
      // Owner and Admin keep the payment screens; a store manager
      // lands on the invoice itself — 'Orders' never reads this param at
      // all, which made this a dead end for them.
      return {
        view: ['accounts', 'owner', 'admin'].includes(role) ? 'Payments' : 'Invoices',
        // Every Payments implementation reads `invoice`; `review` is only
        // understood by Accounts' invoice-approval screen.
        params: invoiceNumber ? { invoice: invoiceNumber } : undefined,
      };
    case 'production_override':
      return { view: ['production_manager', 'owner', 'admin'].includes(role) ? 'Production' : 'Orders', params: invoiceParams };
    // A pending-approval event, not a production one — the order sheet hasn't
    // been released to Production yet, so it belongs with the other
    // invoice/approval events rather than sharing a destination with them.
    case 'order_sheet_created':
      return { view: 'Invoices', params: invoiceParams };
    case 'order_sheet_released':
    case 'production_ready':
      return { view: role === 'store_manager' ? 'Orders' : 'Production', params: invoiceParams };
    case 'tailor_assigned':
      return { view: role === 'tailor' ? 'My Tasks' : 'Production', params: invoiceParams };
    case 'due_date_changed':
      return { view: role === 'tailor' ? 'My Tasks' : role === 'store_manager' ? 'Orders' : 'Production', params: invoiceParams };
    case 'fabric_confirmed':
      return { view: role === 'inventory_manager' ? 'Overview' : 'Production', params: invoiceParams };
    case 'ready_for_collection':
    case 'order_collected':
      return { view: role === 'store_manager' ? 'Orders' : 'Production', params: invoiceParams };
    case 'order_ready':
    case 'department_ready':
      return { view: role === 'store_manager' ? 'Orders' : 'Production', params: invoiceParams };
    case 'job_comment':
      return {
        view: role === 'tailor' ? 'My Tasks' : role === 'store_manager' ? 'Orders' : 'Production',
        params: invoiceParams,
      };
    // Owner/Admin land straight on the approvals queue rather than the
    // generic item list — that's the only place these three actually mean
    // anything to them.
    case 'inventory_edit_recalled':
    case 'inventory_edit_requested':
      return { view: 'Inventory', params: ['owner', 'admin'].includes(role) ? { tab: 'approvals' } : (fabricId ? { item: fabricId } : undefined) };
    case 'inventory_edit_approved':
    case 'inventory_edit_rejected':
      return { view: 'Inventory', params: ['owner', 'admin'].includes(role) ? { tab: 'approvals' } : (fabricId ? { item: fabricId } : undefined) };
    case 'inventory_created':
    case 'low_stock':
    case 'stock_out':
      return { view: 'Inventory', params: fabricId ? { item: fabricId } : undefined };
    case 'fabric_allocated':
      return { view: role === 'inventory_manager' ? 'Overview' : 'Inventory', params: invoiceNumber ? { allocation: invoiceNumber } : undefined };
    case 'staff_account_created':
    case 'staff_account_status':
    case 'staff_account_changed':
      return { view: 'User Management' };
    case 'customer_updated':
    case 'customer_archived':
      return { view: 'Customers', params: item?.metadata?.customerId ? { customer: item.metadata.customerId } : undefined };
    default:
      return invoiceNumber ? { view: 'Invoices', params: invoiceParams } : null;
  }
};

// Older rows predate server-side titles, and slicing the message at its first
// full stop just reproduced the message, so fall back to the channel instead.
const notificationTitle = (item, category) => item.metadata?.title
  || item.title
  || item.subject
  // Rows written before the API sent titles fall back to the category shown on
  // the row, so the headline and the chip never contradict each other.
  || (category ? `${category} update` : 'Notification');

const notificationTimestamp = (value) => {
  const when = new Date(value);
  if (Number.isNaN(when.getTime())) return '';
  return when.toLocaleString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }).replace(',', ' ·');
};

function NotificationPanel({ role, currentRole, onNavigate }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('All');
  const [sortOrder, setSortOrder] = useState('Newest first');
  const [error, setError] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);
  const displayName = currentRole?.name?.split(' (')[0] || '';
  const visibleNavForRole = navByRole[role] || [];

  useEffect(() => {
    setLoadFailed(false);
    api.get('/oms/notifications', { params: { role, name: displayName } })
      .then((response) => setItems(response.data?.data?.notifications || []))
      // A failed request must not look like an empty inbox — reading "0
      // notifications" when the server is unreachable is worse than an error.
      .catch(() => { setItems([]); setLoadFailed(true); })
      .finally(() => setLoading(false));
  }, [role, displayName]);

  const markAllRead = async () => {
    setError('');
    try {
      await api.patch('/oms/notifications/read-all', { role, name: displayName });
      setItems((current) => current.map((item) => ({ ...item, isRead: true })));
      window.dispatchEvent(new Event('oms-notifications-read'));
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not mark these as read. Try again.');
    }
  };

  // Where the notification's own destination is a screen this role does not
  // have, it falls back to one they do — a row that names an order should not
  // be dead just because the reader cannot reach Production.
  const reachable = (item) => {
    const destination = notificationDestination(item, role);
    if (destination && visibleNavForRole.includes(destination.view)) return destination;
    const { invoiceNumber } = item?.metadata || {};
    if (!invoiceNumber) return null;
    const fallback = ['Orders', 'Invoices', 'Production'].find((view) => visibleNavForRole.includes(view));
    return fallback ? { view: fallback, params: { invoice: invoiceNumber } } : null;
  };

  const openNotification = (item) => {
    const destination = reachable(item);
    if (!destination) return;
    onNavigate?.(destination.view, destination.params, { message: item.message });
  };

  const isActionable = (item) => Boolean(reachable(item));

  // A tapped push notification arrives here as ?open=<id>: open the record it names, once.
  const openedFromPush = useRef(false);
  useEffect(() => {
    if (openedFromPush.current || loading) return;
    const wanted = new URLSearchParams(window.location.search).get('open');
    if (!wanted) return;
    openedFromPush.current = true;
    const item = items.find((candidate) => String(candidate.id) === wanted);
    const url = new URL(window.location.href);
    url.searchParams.delete('open');
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
    if (item) openNotification(item);
  }, [loading, items]);

  if (role === 'store_manager' || role === 'accounts' || role === 'production_manager') {
    const notificationCategory = (item) => {
      const text = `${item.channel || ''} ${item.metadata?.title || ''} ${item.message || ''}`.toLowerCase();
      if (role === 'accounts' && (text.includes('inventory') || text.includes('stock') || text.includes('reconcil'))) return 'Inventory';
      if (role === 'production_manager') {
        if (text.includes('inventory') || text.includes('stock') || text.includes('fabric') || text.includes('allocation')) return 'Inventory';
        if (text.includes('tailor') || text.includes('assigned')) return 'Tailors';
        if (text.includes('system') || text.includes('maintenance')) return 'System';
        return 'Production';
      }
      if (text.includes('invoice')) return 'Invoices';
      if (text.includes('payment') || text.includes('paid')) return 'Payments';
      if (text.includes('system') || text.includes('customer') || text.includes('maintenance')) return 'System';
      return role === 'accounts' ? 'Invoices' : 'Orders';
    };
    const categories = role === 'accounts'
      ? ['All', 'Unread', 'Invoices', 'Payments', 'Inventory', 'System']
      : role === 'production_manager'
        ? ['All', 'Unread', 'Production', 'Inventory', 'Tailors', 'System']
        : ['All', 'Unread', 'Orders', 'Invoices', 'Payments', 'System'];
    const counts = Object.fromEntries(categories.map((name) => [name, name === 'All'
      ? items.length
      : name === 'Unread'
        ? items.filter((item) => !item.isRead).length
        : items.filter((item) => notificationCategory(item) === name).length]));
    const visibleItems = items
      .filter((item) => category === 'All' || (category === 'Unread' ? !item.isRead : notificationCategory(item) === category))
      .sort((a, b) => sortOrder === 'Newest first' ? new Date(b.createdAt) - new Date(a.createdAt) : new Date(a.createdAt) - new Date(b.createdAt));
    const iconFor = (name) => ({ Orders: '✓', Invoices: '▤', Payments: '▣', Production: '▧', Inventory: '◇', Tailors: '♙', System: '⚙' }[name] || '♧');

    return (
      <section className="store-notifications">
        <header><div><span>Inbox</span><h2>{loadFailed ? 'Notifications unavailable' : `You have ${counts.Unread} unread notifications`}</h2></div><button type="button" onClick={markAllRead}>✓ &nbsp; Mark all as read</button></header>
        <PushToggle />
        {error ? <div className="os-row-notice" role="status"><span>{error}</span></div> : null}
        <div className="store-notification-filters">
          <nav>{categories.map((name) => <button type="button" className={category === name ? 'active' : ''} onClick={() => setCategory(name)} key={name}>{name} <span>{counts[name]}</span></button>)}</nav>
          <select value={sortOrder} onChange={(event) => setSortOrder(event.target.value)}><option>Newest first</option><option>Oldest first</option></select>
        </div>
        <div className="store-notification-list">
          {loading ? <div className="invoice-preview-empty">Loading notifications...</div> : visibleItems.length ? visibleItems.map((item) => {
            const itemCategory = notificationCategory(item);
            const actionable = isActionable(item);
            return <article
              className={classNames(item.isRead ? 'read' : 'unread', actionable && 'notification-actionable')}
              key={item.id}
              role={actionable ? 'button' : undefined}
              tabIndex={actionable ? 0 : undefined}
              onClick={actionable ? () => openNotification(item) : undefined}
              onKeyDown={actionable ? (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openNotification(item); } } : undefined}
            >
              <i className="unread-dot"/><span className={`notification-type-icon type-${itemCategory.toLowerCase()}`}>{iconFor(itemCategory)}</span>
              <div>
                <strong>{notificationTitle(item, itemCategory)}</strong>
                <p>{item.message}</p>
                <time dateTime={item.createdAt}>{notificationTimestamp(item.createdAt)}</time>
              </div>
              <b className={`notification-category type-${itemCategory.toLowerCase()}`}>{itemCategory === 'Orders' ? 'Order' : itemCategory === 'Payments' ? 'Payment' : itemCategory === 'Invoices' ? 'Invoice' : itemCategory}</b>
            </article>;
          }) : (
            <div className="invoice-preview-empty">
              {loadFailed ? 'Notifications could not be loaded. Check your connection and refresh.' : 'No notifications in this category.'}
            </div>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="panel">
      <SectionHeader eyebrow="Inbox" title="Notifications">
        {items.some((item) => !item.isRead) ? <button type="button" onClick={markAllRead}>Mark all read</button> : null}
      </SectionHeader>
      <PushToggle />
      {error ? <div className="os-row-notice" role="status"><span>{error}</span></div> : null}
      <div className="notification-list">
        {loading ? <div className="invoice-preview-empty">Loading notifications...</div> : items.length ? items.map((item) => {
          const actionable = isActionable(item);
          return (
            <article
              className={classNames(item.isRead ? 'notification-read' : 'notification-unread', actionable && 'notification-actionable')}
              key={item.id}
              role={actionable ? 'button' : undefined}
              tabIndex={actionable ? 0 : undefined}
              onClick={actionable ? () => openNotification(item) : undefined}
              onKeyDown={actionable ? (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openNotification(item); } } : undefined}
            >
              <span>{item.channel}</span>
              <strong>{notificationTitle(item, item.channel)}</strong>
              <p>{item.message}</p>
              <small>{notificationTimestamp(item.createdAt)}</small>
            </article>
          );
        }) : (
          <div className="invoice-preview-empty">
            {loadFailed ? 'Notifications could not be loaded. Check your connection and refresh.' : 'No notifications for this account yet.'}
          </div>
        )}
      </div>
    </section>
  );
}

function NotificationBell({ role, currentRole, onOpen }) {
  const [unreadCount, setUnreadCount] = useState(0);
  const displayName = currentRole?.name?.split(' (')[0] || '';

  useEffect(() => {
    let cancelled = false;
    const loadUnread = () => {
      api.get('/oms/notifications', { params: { role, name: displayName } })
        .then((response) => {
          if (!cancelled) setUnreadCount(response.data?.data?.unreadCount || 0);
        })
        .catch(() => {});
    };
    loadUnread();
    const stopPolling = startVisiblePolling(loadUnread, 20000);
    window.addEventListener('oms-notifications-read', loadUnread);
    return () => {
      cancelled = true;
      stopPolling();
      window.removeEventListener('oms-notifications-read', loadUnread);
    };
  }, [role, displayName]);

  return (
    <button type="button" className="notification-bell" aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`} onClick={onOpen}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></svg>
      {unreadCount ? <span>{unreadCount > 99 ? '99+' : unreadCount}</span> : null}
    </button>
  );
}

function ProfilePhotoControl({ account, onProfileImageChange }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');
  const initials = (account?.name || account?.label || 'Staff')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const uploadImage = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setMessage('Please select an image file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setMessage('Profile photos must be 5 MB or smaller.');
      return;
    }

    const formData = new FormData();
    formData.append('image', file);
    formData.append('pin', account.pin);
    setUploading(true);
    setMessage('');
    try {
      const response = await api.post(`/oms/staff/${encodeURIComponent(account.phone)}/profile-image`, formData);
      onProfileImageChange(response.data?.data?.profileImageUrl || '');
      setMessage('Profile photo updated.');
    } catch (error) {
      setMessage(error.response?.data?.message || 'Unable to upload profile photo.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="profile-photo-control">
      <input ref={inputRef} type="file" accept="image/*" onChange={uploadImage} hidden />
      <button type="button" className="profile-photo-button" disabled={uploading} onClick={() => inputRef.current?.click()} aria-label="Upload profile photo">
        {account.profileImageUrl ? <img src={account.profileImageUrl} alt="" /> : <span>{initials}</span>}
        {uploading ? <i>...</i> : null}
      </button>
      {message ? <div className="profile-photo-message" role="status">{message}</div> : null}
    </div>
  );
}


function CustomerTrackingPage({ token, productionJobs = [], sentInvoices = [] }) {
  const [tracking, setTracking] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const loadTracking = () => {
      api.get(`/oms/track/${encodeURIComponent(token)}`)
        .then((response) => {
          if (!cancelled) setTracking(response.data?.data?.tracking || null);
        })
        .catch(() => {
          const job = productionJobs.find((item) => item.trackingToken === token);
          const invoice = sentInvoices.find((item) => item.trackingToken === token);
          if (!cancelled) {
            setTracking(job ? {
              invoiceNumber: job.invoiceNumber,
              customer: job.customer,
              store: job.store,
              item: job.item,
              pieces: job.pieces,
              deliveryDate: job.delivery,
              status: customerStatus(job.status),
              fabric: job.fabric,
              measurementsAdded: Boolean(job.measurements),
              designNotesAdded: Boolean(job.designNotes),
              styleImagesCount: job.images || 0,
              lastUpdatedAt: job.updatedAt || job.assignedAt,
            } : invoice ? {
              invoiceNumber: invoice.invoiceNumber,
              customer: invoice.customer,
              store: invoice.store,
              item: invoice.item,
              pieces: invoice.pieces,
              deliveryDate: invoice.deliveryDate,
              // No order sheet means production has not picked it up yet.
              status: 'Order Received',
              styleImagesCount: 0,
            } : null);
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    };

    loadTracking();
    // Every 30 seconds while the page is on screen is plenty for an order status
    // that changes a few times in a week; every 5 seconds was a request each time
    // for no visible gain.
    const stopPolling = startVisiblePolling(loadTracking, 30000);

    return () => {
      cancelled = true;
      stopPolling();
    };
  }, [token, productionJobs, sentInvoices]);

  const normalizedStatus = customerStatus(tracking?.status);
  const steps = CUSTOMER_TRACKING_STEPS;
  const currentStep = Math.max(0, steps.indexOf(normalizedStatus));
  // The last step has nothing after it to be "less than", so under a plain
  // index < currentStep check it could only ever show as the highlighted
  // current step — never the green tick every earlier step gets once passed.
  // Reaching Ready for Collection at all means the order is actually done,
  // so it earns the tick too, not just the highlight.
  const isFinalStep = currentStep === steps.length - 1;

  if (loading) {
    return (
      <main className="tracking-page">
        <section className="tracking-card">
          <div className="brand-lockup tracking-brand"><img className="mark" src="/logo.jpeg" alt="twif" /><strong>twif</strong></div>
          <p>Loading order status...</p>
        </section>
      </main>
    );
  }

  if (!tracking) {
    return (
      <main className="tracking-page">
        <section className="tracking-card">
          <div className="brand-lockup tracking-brand"><img className="mark" src="/logo.jpeg" alt="twif" /><strong>twif</strong></div>
          <h1>Tracking Link Not Found</h1>
          <p>Please confirm the invoice link with The Way It Fits.</p>
        </section>
      </main>
    );
  }

  return (
    <main className="tracking-page">
      <section className="tracking-card">
        <div className="tracking-top">
          <div className="brand-lockup tracking-brand">
            <img className="mark" src="/logo.jpeg" alt="twif" />
            <div>
              <strong>twif</strong>
              <span>The Way It Fits</span>
            </div>
          </div>
          <Status>{normalizedStatus}</Status>
        </div>

        <div className="tracking-hero">
          <span>{tracking.invoiceNumber}</span>
          <h1>{(tracking.items?.length ? tracking.items.map((item) => item.description).join(', ') : tracking.item) || 'Your order'}</h1>
          <p>{tracking.customer} · {tracking.store} Store</p>
        </div>

        {tracking.items?.length > 1 ? (
          <ul className="tracking-item-list">
            {tracking.items.map((item, index) => (
              <li key={`${item.description}-${index}`}>
                <span>{item.description}</span>
                <span>{item.quantity} {item.quantity === 1 ? 'piece' : 'pieces'}</span>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="tracking-steps">
          {steps.map((step, index) => {
            const done = index < currentStep || (isFinalStep && index === currentStep);
            return (
              <div
                className={classNames('tracking-step', index === currentStep && !done && 'active', done && 'done')}
                key={step}
              >
                <span>{done ? '✓' : index + 1}</span>
                <strong>{step}</strong>
              </div>
            );
          })}
        </div>

        <dl className="tracking-details">
          <div><dt>Delivery date</dt><dd>{tracking.deliveryDate ? formatMoment(tracking.deliveryDate) : 'To be confirmed'}</dd></div>
          <div><dt>Pieces</dt><dd>{tracking.pieces || 1}</dd></div>
          <div><dt>Fabric</dt><dd>{tracking.fabric || 'To be confirmed'}</dd></div>
          <div><dt>Style images</dt><dd>{tracking.styleImagesCount || 0} uploaded</dd></div>
        </dl>

        <p className="tracking-note">
          This page updates from the order sheet and production status managed by twif.
        </p>

        {/* "Back to tracking" sat on the tracking page itself and went nowhere. */}
        <div className="tracking-actions">
          <a className="tracking-profile-button" href={`/c/${encodeURIComponent(token)}/profile`}>
            Go to my profile
            <span aria-hidden="true">→</span>
          </a>
        </div>
      </section>
    </main>
  );
}

function CustomerPortalPage({ token, sentInvoices = [] }) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  // The menu item for the part of the page the customer chose, kept in step with the
  // address (#order-history and so on) so a link or the back button lands on it too.
  const [section, setSection] = useState(() => (window.location.hash || '#portal-top').slice(1));
  useEffect(() => {
    const follow = () => setSection((window.location.hash || '#portal-top').slice(1));
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, []);
  // Scroll the chosen section into view even when the browser would not move (it is
  // already on screen), and flash it so the customer can see which one it is.
  useEffect(() => {
    if (loading || !section || section === 'portal-top') return undefined;
    const target = document.getElementById(section);
    if (!target) return undefined;
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    target.classList.add('portal-section-flash');
    const timer = setTimeout(() => target.classList.remove('portal-section-flash'), 1800);
    return () => { clearTimeout(timer); target.classList.remove('portal-section-flash'); };
  }, [section, loading]);

  useEffect(() => {
    let cancelled = false;
    api.get(`/oms/track/${encodeURIComponent(token)}/profile`)
      .then((response) => {
        if (!cancelled) setProfile(response.data?.data?.profile || null);
      })
      .catch(() => {
        const source = sentInvoices.find((invoice) => invoice.trackingToken === token);
        if (!cancelled && source) {
          const invoices = sentInvoices.filter((invoice) => invoice.customer === source.customer);
          setProfile({
            name: source.customer,
            phone: '',
            email: '',
            totalOrders: invoices.length,
            totalSpend: invoices.reduce((sum, invoice) => sum + toNumber(invoice.total), 0),
            invoices: invoices.map((invoice) => ({
              ...invoice,
              invoiceDate: invoice.createdAt,
              balanceDue: 0,
              items: [{ description: invoice.item || 'Custom order', quantity: invoice.pieces || 1 }],
            })),
          });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [token, sentInvoices]);

  if (loading || !profile) {
    return (
      <main className="tracking-page">
        <section className="tracking-card">
          <div className="brand-lockup tracking-brand"><img className="mark" src="/logo.jpeg" alt="twif" /><strong>twif</strong></div>
          <h1>{loading ? 'Loading your profile...' : 'Customer Profile Not Found'}</h1>
          {!loading && <a className="tracking-profile-link portal-back-link" href={`/c/${encodeURIComponent(token)}`}>Back to tracking</a>}
        </section>
      </main>
    );
  }

  // The order the customer came from (their tracking link) is the one shown as current; the
  // newest is only the fallback, e.g. when the profile is opened without an order.
  const currentOrder = (profile.invoices || []).find((invoice) => invoice.invoiceNumber === profile.viewedInvoiceNumber) || profile.invoices?.[0] || null;
  const measurements = profile.measurements || {};
  const details = profile.customerDetails || {};
  const savedStyles = (profile.invoices || []).flatMap((invoice) => invoice.styleImages || []).slice(0, 3);

  return (
    <main className="client-portal-shell">
      <aside className="client-portal-nav"><div className="brand-lockup tracking-brand"><img className="mark" src="/logo.jpeg" alt="twif" /><div><strong>twif</strong><span>The Way It Fits</span></div></div>{/* Nine links pointed at anchors that did not exist, so only the first
              one did anything. These are the sections the page actually has,
              and each now scrolls to it. */}
          <nav>{[['⌂','Dashboard','portal-top'],['▣','Order History','order-history'],['♙','Contact Details','contact-details'],['♧','Membership','membership'],['♡','Saved Styles','saved-styles']].map(([icon,label,anchor])=><a className={section===anchor?'active':''} aria-current={section===anchor?'page':undefined} href={`#${anchor}`} onClick={()=>{ if (window.location.hash === `#${anchor}`) setSection(anchor); }} key={label}><i>{icon}</i>{label}</a>)}</nav><section><strong>Need help?</strong><small>Chat with us on WhatsApp</small><a href="https://wa.me/2347056336710">◉ &nbsp; Chat Now</a></section><a className="portal-logout" href={`/c/${encodeURIComponent(token)}`}>← &nbsp; Back to tracking</a></aside>
      <section className="client-portal-workspace" id="portal-top"><header><div><span>Client Portal</span><strong>{profile.name}</strong></div><a className="client-portal-back" href={`/c/${encodeURIComponent(token)}`}>← &nbsp;Back to tracking</a></header><div className="client-portal-welcome"><p>Welcome back,</p><h1>{profile.name}</h1><span>⌕ &nbsp; {profile.phone || 'Phone not added'} &nbsp;&nbsp;·&nbsp;&nbsp; ✉ &nbsp; {profile.email}</span></div>
        <div className="client-portal-dashboard">
          <main>
            <article className="client-current-order"><header><div><h2>Your Current Order</h2><strong>{currentOrder?.items?.map((item)=>item.description).join(', ') || 'No active order'}</strong><p>Order No. {currentOrder?.invoiceNumber || '—'} &nbsp; • &nbsp; {(() => { const qty = currentOrder?.items?.reduce((sum,item)=>sum+toNumber(item.quantity),0)||0; return <>{qty} {qty === 1 ? 'piece' : 'pieces'}</>; })()} &nbsp; • &nbsp; {currentOrder?.store || '—'} Store</p></div><Status>{currentOrder?.orderStatus || 'No order'}</Status></header><div className="client-portal-steps">{CUSTOMER_TRACKING_STEPS.map((step,index)=>{const current=Math.max(0,CUSTOMER_TRACKING_STEPS.indexOf(customerStatus(currentOrder?.orderStatus)));const isFinal=current===CUSTOMER_TRACKING_STEPS.length-1;const done=index<current||(isFinal&&index===current);return <div className={classNames('tracking-step',index===current&&!done&&'active',done&&'done')} key={step}><span>{done?'✓':index+1}</span><strong>{step}</strong></div>;})}</div><dl><div><dt>Delivery Date</dt><dd>{currentOrder?.deliveryDate ? new Date(`${String(currentOrder.deliveryDate).slice(0,10)}T00:00:00`).toLocaleDateString('en-GB') : 'To be confirmed'}</dd></div><div><dt>Tailor</dt><dd>{currentOrder?.tailor || 'To be assigned'}</dd></div><div><dt>Fabric</dt><dd>{currentOrder?.fabric || 'To be confirmed'}</dd></div><div><dt>Style Images</dt><dd>{currentOrder?.styleImages?.length || 0} uploaded</dd></div></dl><a href="#order-history">View Order Details &nbsp;›</a></article>
            <section className="client-portal-triple" id="order-history"><article><header><h2>Order History</h2></header><div className="client-history-scroll" data-testid="order-history-list">{profile.invoices.map((invoice)=><div className={classNames('client-list-row', invoice.invoiceNumber===currentOrder?.invoiceNumber && 'is-current')} key={invoice.invoiceNumber}><span><small>{invoice.invoiceNumber}{invoice.invoiceNumber===currentOrder?.invoiceNumber ? ' · shown above' : ''}</small><strong>{invoice.items.map((item)=>item.description).join(', ')}</strong><small>{(() => { const qty = invoice.items.reduce((sum,item)=>sum+toNumber(item.quantity),0); return <>{qty} {qty === 1 ? 'piece' : 'pieces'}</>; })()} &nbsp; • &nbsp; {invoice.store} Store</small></span><Status>{invoice.orderStatus}</Status></div>)}</div></article><article><header><h2>Invoices</h2></header>{profile.invoices.slice(0,4).map((invoice)=><div className="client-list-row" key={invoice.invoiceNumber}><span><small>{invoice.invoiceNumber}</small>{Number.isFinite(Number(invoice.total)) && invoice.total !== null && invoice.total !== undefined && invoice.total !== '' ? <><strong>{money.format(Number(invoice.total))}</strong><small>{invoice.paymentStatus}</small></> : <strong>{invoice.paymentStatus}</strong>}</span><time>{new Date(invoice.invoiceDate).toLocaleDateString('en-GB')}</time></div>)}</article><article><header><h2>Measurements</h2></header><div className="client-measure-card"><i>⌁</i><strong>Your measurements</strong><p>{Object.keys(measurements).filter((key)=>key!=='profile').length ? 'We have your latest measurements saved.' : 'Measurements have not been saved yet.'}</p></div></article></section>
            <section className="client-portal-bottom"><article id="contact-details"><header><h2>Contact Details</h2></header><p>⌕ &nbsp; {profile.phone || 'Not provided'}</p><p>✉ &nbsp; {profile.email}</p><p>⌖ &nbsp; {details.address || 'Address not provided'}</p></article><article id="saved-styles"><header><h2>Saved Styles</h2></header><div className="client-saved-styles">{savedStyles.length ? savedStyles.map((image,index)=><img src={image.url || image.dataUrl || image} alt={`Saved style ${index+1}`} key={image.url || image.dataUrl || index}/>) : <p>Your saved style references will appear here.</p>}</div></article><article><header><h2>Address Book</h2></header><p><strong>⌖ &nbsp; Home</strong><br/>{details.address || 'No saved address'}</p><p><strong>⌖ &nbsp; Preferred Store</strong><br/>{details.preferredStore || currentOrder?.store ? `${details.preferredStore || currentOrder.store} Store` : 'Not assigned'}</p></article></section>
          </main>
          <ClientMembership membership={profile.membership} />
        </div>
      </section>
    </main>
  );
}

// The customer's membership on their own page. A member who is not yet Elite sees
// how far each of the three Elite criteria has come (spend and purchases over the last
// 12 months, and time as a customer), and what is still needed. Elite members see that
// they are Elite and no tracker. A customer who already meets all three but has not been
// upgraded is told it is being confirmed.
const ELITE_BENEFITS_URL = import.meta.env.VITE_ELITE_BENEFITS_URL || 'https://thewayitfits.com';
function ClientMembership({ membership }) {
  if (!membership) return null;
  const { tier, isElite, goals, progress, memberSince, qualifies } = membership;
  const percent = (value, goal) => (goal > 0 ? Math.min(100, Math.floor((toNumber(value) / goal) * 100)) : 100);
  const since = memberSince ? new Date(memberSince).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : '';
  const header = <header>♕ &nbsp; Your membership — {tier}</header>;
  if (isElite) {
    return (
      <aside className="client-membership" id="membership" data-testid="membership-elite">
        {header}
        <p>You are an Elite Member{membership.discountPercent ? `, with ${membership.discountPercent}% off every invoice` : ''}.</p>
        {since ? <p>Member since {since}.</p> : null}
        <p><a href={ELITE_BENEFITS_URL} target="_blank" rel="noreferrer">See Elite benefits on our website ›</a></p>
      </aside>
    );
  }
  if (qualifies) {
    return (
      <aside className="client-membership" id="membership" data-testid="membership-qualified">
        {header}
        <p>You&rsquo;ve qualified. Your Elite status is being confirmed.</p>
        {since ? <p>Member since {since}.</p> : null}
        <p><a href={ELITE_BENEFITS_URL} target="_blank" rel="noreferrer">See Elite benefits on our website ›</a></p>
      </aside>
    );
  }
  const spendLeft = Math.max(0, goals.spend - progress.spend);
  const ordersLeft = Math.max(0, goals.orders - progress.orders);
  const monthsLeft = Math.max(0, goals.months - progress.months);
  const needs = [
    spendLeft > 0 ? <span key="s"><strong>{money.format(spendLeft)}</strong> more spend</span> : null,
    ordersLeft > 0 ? <span key="o"><strong>{ordersLeft}</strong> more {ordersLeft === 1 ? 'purchase' : 'purchases'}</span> : null,
    monthsLeft > 0 ? <span key="m"><strong>{monthsLeft}</strong> more {monthsLeft === 1 ? 'month' : 'months'} as a customer</span> : null,
  ].filter(Boolean);
  return (
    <aside className="client-membership" id="membership" data-testid="membership-tracker">
      {header}
      <p>Here&rsquo;s where you stand over the last 12 months:</p>
      <label>Spend <strong>{money.format(progress.spend)} of {money.format(goals.spend)}</strong><span><i style={{ width: `${percent(progress.spend, goals.spend)}%` }} /></span><b>{percent(progress.spend, goals.spend)}%</b></label>
      <label>Purchases <strong>{progress.orders} of {goals.orders}</strong><span><i style={{ width: `${percent(progress.orders, goals.orders)}%` }} /></span><b>{percent(progress.orders, goals.orders)}%</b></label>
      <label>Relationship <strong>{progress.months} of {goals.months} months</strong><span><i style={{ width: `${percent(progress.months, goals.months)}%` }} /></span><b>{percent(progress.months, goals.months)}%</b></label>
      <p>To qualify for Elite membership you need all three: {needs.map((item, index) => <span key={index}>{index ? (index === needs.length - 1 ? ' and ' : ', ') : ''}{item}</span>)}.</p>
      {since ? <p>Member since {since}.</p> : null}
      <p><a href={ELITE_BENEFITS_URL} target="_blank" rel="noreferrer">See Elite benefits on our website ›</a></p>
    </aside>
  );
}

function OrderTableLike({ columns, rows }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>{columns.map((column) => <th key={column}>{column}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.join('-')}>
              {row.map((cell, index) => <td data-label={columns[index]} key={cell}>{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function renderView(activeView, role, viewProps = {}) {
  if (activeView === 'Overview') return <Overview role={role} currentRole={viewProps.currentRole} sentInvoices={viewProps.sentInvoices} productionJobs={viewProps.productionJobs} onUpdateJob={viewProps.onUpdateJob} onApproveInvoice={viewProps.onApproveInvoice} onInvoiceUpdated={viewProps.onInvoiceUpdated} onNavigate={viewProps.onNavigate} releasePercent={viewProps.releasePercent} />;
  if (activeView === 'Invoices') {
    if (role === 'accounts') return <AccountsInvoicesPage sentInvoices={viewProps.sentInvoices} onApproveInvoice={viewProps.onApproveInvoice} onInvoiceUpdated={viewProps.onInvoiceUpdated} currentRole={viewProps.currentRole} releasePercent={viewProps.releasePercent} />;
    if (['store_manager', 'owner', 'admin'].includes(role)) {
      return (
        <StoreInvoicesView
          sentInvoices={viewProps.sentInvoices}
          currentRole={viewProps.currentRole}
          onInvoiceSent={viewProps.onInvoiceSent}
          onApproveInvoice={viewProps.onApproveInvoice}
          onInvoiceChanged={viewProps.onInvoiceUpdated}
          onInvoiceDeleted={viewProps.onInvoiceDeleted}
          onOrderSheetArchived={viewProps.onOrderSheetArchived}
          releasePercent={viewProps.releasePercent}
          onNavigate={viewProps.onNavigate}
          onOverrideHold={viewProps.onOverrideHold}
        />
      );
    }
    return <OrdersView sentInvoices={viewProps.sentInvoices} />;
  }
  if (activeView === 'Orders') return ['store_manager', 'owner', 'admin'].includes(role) ? <StoreManagerOrdersPage sentInvoices={viewProps.sentInvoices} onNavigate={viewProps.onNavigate} currentRole={viewProps.currentRole} role={role} onInvoiceChanged={viewProps.onInvoiceUpdated} onInvoiceDeleted={viewProps.onInvoiceDeleted} onOrderSheetRemoved={viewProps.onOrderSheetArchived} onOrderSheetUpdated={viewProps.onOrderSheetUpdated} /> : <OrdersView sentInvoices={viewProps.sentInvoices} />;
  if (activeView === 'Customers') return role === 'store_manager' || role === 'owner' || role === 'admin' ? <StoreManagerCustomersPage sentInvoices={viewProps.sentInvoices} onNavigate={viewProps.onNavigate} currentRole={viewProps.currentRole} /> : <CustomersView />;
  if (activeView === 'New Invoice') return <NewInvoiceView currentRole={viewProps.currentRole} onInvoiceSent={viewProps.onInvoiceSent} />;
  if (activeView === 'Order Sheet') {
    return (
      <OrderSheetView
        sentInvoices={viewProps.sentInvoices}
        onCreateJob={viewProps.onCreateJob}
        onOrderSheetUpdated={viewProps.onOrderSheetUpdated}
        onInvoiceSent={viewProps.onInvoiceSent}
        onNavigate={viewProps.onNavigate}
        currentRole={viewProps.currentRole}
        onLogout={viewProps.onLogout}
      />
    );
  }
  if (activeView === 'Order Sheets') return <StoreManagerOrderSheetsPage sentInvoices={viewProps.sentInvoices} onNavigate={viewProps.onNavigate} currentRole={viewProps.currentRole} role={role} onInvoiceChanged={viewProps.onInvoiceUpdated} onInvoiceDeleted={viewProps.onInvoiceDeleted} onOrderSheetRemoved={viewProps.onOrderSheetArchived} onOrderSheetUpdated={viewProps.onOrderSheetUpdated} />;
  if (activeView === 'Payments') return ['accounts', 'owner', 'admin'].includes(role)
    ? <AccountsPaymentsPage sentInvoices={viewProps.sentInvoices} onInvoiceUpdated={viewProps.onInvoiceUpdated} />
    : <PaymentsView sentInvoices={viewProps.sentInvoices} onApproveInvoice={viewProps.onApproveInvoice} releasePercent={viewProps.releasePercent} />;
  if (activeView === 'Assign Fabric' && role === 'inventory_manager') return <InventoryAssignFabricTab onNavigate={viewProps.onNavigate} />;
  if (activeView === 'Production' && role === 'inventory_manager') return <InventoryProductionView productionJobs={viewProps.productionJobs} onNavigate={viewProps.onNavigate} />;
  if (activeView === 'Production') return <ProductionView productionJobs={viewProps.productionJobs} blockedJobs={viewProps.blockedProductionJobs} onUpdateJob={viewProps.onUpdateJob} currentRole={viewProps.currentRole} onOverrideHold={viewProps.onOverrideHold} onApproveInvoice={viewProps.onApproveInvoice} onOrderSheetUpdated={viewProps.onOrderSheetUpdated} />;
  // Adding stock is limited to Inventory, Owner and Admin — Production and
  // Store Managers can see levels for planning/sales but cannot change them, and an Owner
  // both adds directly and reviews the edit requests other roles submit.
  if (activeView === 'Inventory') return role === 'accounts' ? <AccountsInventoryReconciliationPage />
    : role === 'inventory_manager' ? <InventoryListPage currentRole={viewProps.currentRole} />
    : role === 'owner' || role === 'admin' ? <InventoryListPage currentRole={viewProps.currentRole} ownerMode canArchive={role === 'owner'} />
    : role === 'production_manager' || role === 'store_manager' ? <InventoryListPage currentRole={viewProps.currentRole} readOnly />
    : <InventoryView />;
  if (activeView === 'Reconciliations') return <InventoryView />;
  if (activeView === 'Staff') return <StaffView role={role} currentRole={viewProps.currentRole} />;
  if (activeView === 'Tailors & Staff') return <StaffView role={role} currentRole={viewProps.currentRole} />;
  if (activeView === 'User Management') return <UserManagementPage currentRole={viewProps.currentRole} />;
  if (activeView === 'Stores') return <OwnerStoresPage sentInvoices={viewProps.sentInvoices} />;
  if (activeView === 'Departments') return <DepartmentsPage currentRole={viewProps.currentRole} />;
  if (activeView === 'Memberships') return <MembershipsPage />;
  if (activeView === 'Shopify Orders') return <ShopifyOrdersPage canSync={role === 'owner'} />;
  if (activeView === 'Shopify Sync' && role === 'owner') return <ShopifySyncPage />;
  if (activeView === 'Settings') return <SettingsPage onLogout={viewProps.onSignOut} />;
  if (activeView === 'Reports') return <ReportsView role={role} />;
  if (activeView === 'My Tasks') return <MyTasksPage currentRole={viewProps.currentRole} productionJobs={viewProps.productionJobs} onUpdateJob={viewProps.onUpdateJob} />;
  if (activeView === 'My Log') return <WeeklyLogPage currentRole={viewProps.currentRole} productionJobs={viewProps.productionJobs} />;
  if (activeView === 'Tailor List') return <TailorReportsPage mode="list" productionJobs={viewProps.productionJobs} />;
  if (activeView === 'Tailor Target' && ['production_manager', 'owner', 'admin'].includes(role)) return <TailorTargetPage />;
  if (activeView === 'Tailor Performance') return <TailorReportsPage mode="performance" productionJobs={viewProps.productionJobs} />;
  if (activeView === 'Notifications') return <NotificationPanel role={role} currentRole={viewProps.currentRole} onNavigate={viewProps.onNavigate} />;
  return <Overview role={role} />;
}

function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const restoredSession = useMemo(sessionFromStorage, []);
  const [role, setRole] = useState(restoredSession?.role || null);
  const visibleNav = navByRole[role];
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  // What the notification someone opened said, shown at the top of the page it took
  // them to so they know what they came for. Kept for the visit (and a refresh of it).
  const [notificationContext, setNotificationContext] = useState(() => {
    try { return JSON.parse(window.sessionStorage.getItem('twif_notification_context') || 'null'); } catch { return null; }
  });
  const rememberNotificationContext = (value) => {
    setNotificationContext(value);
    try {
      if (value) window.sessionStorage.setItem('twif_notification_context', JSON.stringify(value));
      else window.sessionStorage.removeItem('twif_notification_context');
    } catch { /* storage unavailable: the heading just lasts this visit */ }
  };
  // The Production Manager's Shortcuts fold away and scroll on their own, so
  // the main tabs above them never need a scrollbar.
  const [shortcutsOpen, setShortcutsOpen] = useState(true);
  const [sentInvoices, setSentInvoices] = useState([]);
  // Every order that has an order sheet, for the roles that run or oversee
  // production. The invoice list above holds only the latest hundred, ranked
  // differently for each role, so the production board is built from this
  // complete set instead and Owner, Admin and Production see the same jobs.
  const [productionInvoices, setProductionInvoices] = useState(null);
  // How much of an invoice has to be paid before production may start. Held in
  // Settings so the shop can change it without a deploy.
  const [releasePercent, setReleasePercent] = useState(DEFAULT_RELEASE_PERCENT);
  const [productionJobs, setProductionJobs] = useState([]);
  const [signedInAccount, setSignedInAccount] = useState(restoredSession);
  const [staffProfile, setStaffProfile] = useState(null);
  // Explains an automatic sign-out on the login screen, so a staff member who
  // returns to a logged-out device knows why rather than assuming a fault.
  const [signOutReason, setSignOutReason] = useState(
    expiredOnLoad() ? 'Signed out after 8 hours of inactivity. Please sign in again.' : ''
  );
  const signedIn = Boolean(role && signedInAccount);

  // Local storage says who the browser thinks it is; the server says who the
  // token actually belongs to. A token that has expired or been revoked sends
  // the person back to the login screen rather than leaving them in a shell
  // whose every request fails.
  useEffect(() => {
    if (!signedIn) return undefined;
    let live = true;

    api.get('/oms/auth/me')
      .then((response) => {
        const staff = response.data?.data?.staff;
        if (!live || !staff) return;
        setSignedInAccount((current) => ({
          ...current,
          id: staff.id,
          role: staff.role,
          phone: staff.phone,
          name: staff.displayName,
          store: staff.store,
          tailorDepartment: staff.tailorDepartment,
          tailorDepartments: staff.tailorDepartments || (staff.tailorDepartment ? [staff.tailorDepartment] : []),
          tailorGrade: staff.tailorGrade,
          profileImageUrl: staff.profileImageUrl || current?.profileImageUrl,
        }));
        setRole(staff.role);
      })
      .catch((error) => {
        if (!live || error.response?.status !== 401) return;
        handleLogout('Your session has ended. Please sign in again.');
      });

    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn]);
  const pathSegments = location.pathname.split('/').filter(Boolean);
  const requestedViewSlug = pathSegments[0] === roleSlug(role) ? pathSegments[1] : '';
  const activeView = visibleNav?.find((item) => viewSlug(item) === requestedViewSlug)
    || visibleNav?.[0] || 'Overview';

  const currentRole = useMemo(() => {
    const roleDetails = roles.find((item) => item.id === role);
    if (!roleDetails) return null;
    return {
      ...roleDetails,
      ...signedInAccount,
      // `signedInAccount.id` is the staff UUID. Keep `id` as the role key;
      // role checks throughout the app compare it with "owner", "admin", etc.
      id: roleDetails.id,
      name: staffProfile?.displayName || signedInAccount?.name || roleDetails.name,
      profileImageUrl: staffProfile?.profileImageUrl || '',
      // Who this actually is, as the server knows them. Used where ownership
      // matters — a display name is not unique enough to decide that.
      staffId: staffProfile?.id || signedInAccount?.id || null,
      tailorDepartment: staffProfile?.tailorDepartment || signedInAccount?.tailorDepartment || null,
      tailorDepartments: staffProfile?.tailorDepartments || signedInAccount?.tailorDepartments || [],
      tailorGrade: staffProfile?.tailorGrade || signedInAccount?.tailorGrade || null,
    };
  }, [role, signedInAccount, staffProfile]);

  // Refetched whenever the view changes, so the dashboard counts and lists
  // reflect what other staff have added rather than a snapshot taken at login.
  // Keyed on the view rather than the full path, so drilling into a record
  // does not re-request.
  // The payment gate reads from Settings, so the board has to know what the
  // threshold currently is rather than assuming the default.
  useEffect(() => {
    if (!signedIn) return;
    api.get('/oms/settings')
      .then((response) => {
        const value = Number(response.data?.data?.settings?.paymentReleasePercent);
        if (Number.isFinite(value)) setReleasePercent(value);
      })
      .catch(() => {});
  }, [signedIn]);

  // Bumped to ask for the orders again without changing view — used when the
  // app comes back to the foreground.
  const [refreshTick, setRefreshTick] = useState(0);

  // When the lists were last read. Moving between pages used to read all three
  // again every time; a page change now only asks again if they are a while old.
  const listsLoadedAt = useRef({ at: 0, tick: -1, signedIn: false });
  const LISTS_FRESH_FOR = 60 * 1000;
  // A page change must not throw away a read that is still on its way, so a read
  // is only dropped when a newer one has started or the person has signed out.
  const listsGeneration = useRef(0);
  // Whether the orders have arrived, so a page can say Loading, or offer another
  // try, instead of showing an empty list that only looks like a finished one.
  const [listsStatus, setListsStatus] = useState('loading');
  const listsRetries = useRef(0);
  const listsRetryTimer = useRef(null);
  const retryLists = () => {
    listsRetries.current = 0;
    setListsStatus('loading');
    setRefreshTick((tick) => tick + 1);
  };

  useEffect(() => {
    if (!signedIn) {
      listsLoadedAt.current = { at: 0, tick: -1, signedIn: false };
      listsGeneration.current += 1;
      window.clearTimeout(listsRetryTimer.current);
      listsRetries.current = 0;
      setListsStatus('loading');
      return undefined;
    }
    const previous = listsLoadedAt.current;
    const stillFresh = previous.signedIn && previous.tick === refreshTick && Date.now() - previous.at < LISTS_FRESH_FOR;
    if (stillFresh) return undefined;
    listsLoadedAt.current = { at: Date.now(), tick: refreshTick, signedIn: true };

    listsGeneration.current += 1;
    const generation = listsGeneration.current;
    const isCancelled = () => generation !== listsGeneration.current;

    // The customer list comes along so a job whose order sheet was raised
    // before the customer was measured can still find their figures. It is only
    // used to fill that gap, so the orders are put on screen as soon as they
    // arrive and the jobs are drawn again once the customers have too, rather
    // than the whole page waiting on the slower of the two.
    let invoices = null;
    let productionList = null;
    let profiles = [];
    const watchesProduction = ['owner', 'admin', 'production_manager', 'inventory_manager', 'tailor'].includes(role);
    const draw = () => {
      // For the production roles the jobs come from the complete production list;
      // until it arrives (or if it cannot be had) the ordinary list stands in.
      const source = productionList || invoices;
      if (isCancelled() || !source) return;
      setProductionJobs(source.map((invoice) => productionJobFromInvoice(invoice, profiles)).filter(Boolean));
    };
    const markReady = () => { listsRetries.current = 0; setListsStatus('ready'); };
    // A list that could not be had is asked for again a few times on its own,
    // a little later each time; what is already on screen stays until then.
    const couldNotLoad = () => {
      if (isCancelled()) return;
      setListsStatus((current) => (current === 'ready' ? current : 'failed'));
      if (listsRetries.current >= 4) return;
      listsRetries.current += 1;
      window.clearTimeout(listsRetryTimer.current);
      listsRetryTimer.current = window.setTimeout(() => {
        setListsStatus((current) => (current === 'failed' ? 'loading' : current));
        setRefreshTick((tick) => tick + 1);
      }, 3000 * listsRetries.current);
    };
    api.get('/oms/invoices/sent')
      .then((invoiceResponse) => {
        if (isCancelled()) return;
        invoices = invoiceResponse.data?.data?.invoices || [];
        setSentInvoices(invoices);
        if (!watchesProduction) markReady();
        draw();
      })
      .catch(() => {
        // Keep the local cache visible if the API is unavailable.
        if (!watchesProduction) couldNotLoad();
      });
    if (watchesProduction) {
      api.get('/oms/invoices/sent', { params: { production: true } })
        .then((response) => {
          if (isCancelled()) return;
          productionList = response.data?.data?.invoices || [];
          setProductionInvoices(productionList);
          markReady();
          draw();
        })
        .catch(couldNotLoad);
    }
    api.get('/oms/customers')
      .then((customerResponse) => {
        profiles = customerResponse?.data?.data?.customers || [];
        draw();
      })
      .catch(() => {});

 }, [signedIn, activeView, refreshTick]); // eslint-disable-line react-hooks/exhaustive-deps

  // A phone that has been asleep wakes showing whatever was on screen when it
  // slept: nothing refetches, because the view has not changed. Coming back to
  // the app asks for the orders again, which is what the reader expects to see.
  useEffect(() => {
    if (!signedIn) return undefined;

    // Only when it has been away long enough to have missed something —
    // otherwise switching apps for a moment would refetch on every return.
    let leftAt = 0;
    const STALE_AFTER = 30 * 1000;

    const onHidden = () => { leftAt = Date.now(); };
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return onHidden();
      if (leftAt && Date.now() - leftAt < STALE_AFTER) return undefined;
      leftAt = 0;
      setRefreshTick((tick) => tick + 1);
      return undefined;
    };

    document.addEventListener('visibilitychange', onVisible);
    // iOS Safari does not always fire visibilitychange when returning from the
    // lock screen, but it does fire pageshow.
    window.addEventListener('pageshow', onVisible);
    window.addEventListener('focus', onVisible);

    // Someone who stays on one page never triggers either of those, so what
    // another person did meanwhile — an invoice deleted or archived, an order
    // approved — stayed on their screen until they happened to move. Ask again
    // every few minutes while the app is on screen. Every read pulls the whole
    // order list, so this is kept slow; a minute was enough to load the server
    // with everyone's screens asking at once.
    const poll = window.setInterval(() => {
      if (document.visibilityState === 'visible') setRefreshTick((tick) => tick + 1);
    }, 5 * 60 * 1000);

    return () => {
      window.clearInterval(poll);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pageshow', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [signedIn]);

  useEffect(() => {
    if (!signedIn || !signedInAccount?.phone) return;
    api.get('/oms/staff')
      .then((response) => {
        const phone = signedInAccount.phone.replace(/\D/g, '');
        const profile = (response.data?.data?.staffUsers || []).find((item) => item.phone.replace(/\D/g, '') === phone);
        if (profile) setStaffProfile(profile);
      })
      .catch(() => {});
  }, [signedIn, signedInAccount]);

  // Stacked table rows on mobile take their labels from the column headers.
  useLabelledTables(location.pathname);
  // Horizontal card rows show how many cards there are and where you are.
  useCarouselIndicators(location.pathname);

  // React Router keeps the previous scroll offset when the view changes, which
  // lands you part-way down — or at the bottom of — the page you just opened.
  // The rAF re-run covers the browser restoring its own offset after paint.
  useEffect(() => {
    const toTop = () => window.scrollTo(0, 0);
    toTop();
    const frame = window.requestAnimationFrame(toTop);
    return () => window.cancelAnimationFrame(frame);
  }, [location.pathname]);

  useEffect(() => {
    if (!signedIn || location.pathname.startsWith('/c/')) return;
    const basePath = `/${roleSlug(role)}`;
    const validSlugs = new Set((visibleNav || []).map(viewSlug));
    const isAuthOrRoot = ['/', '/login', '/register', '/registration-success'].includes(location.pathname);
    const hasCorrectRole = location.pathname === basePath || location.pathname.startsWith(`${basePath}/`);
    if (isAuthOrRoot || !hasCorrectRole || !validSlugs.has(pathSegments[1])) {
      navigate(`${basePath}/${viewSlug(visibleNav?.[0] || 'Overview')}`, { replace: true });
    }
  }, [signedIn, role, location.pathname, navigate, visibleNav]);

  const recordSentInvoice = (invoice) => {
    // The server already scopes a store manager's own list to their store;
    // this optimistic update has to match it, or sending an invoice for a
    // different store (a store manager can send for any store, not just
    // their own) made it flash into — and stay in, until the next reload —
    // a list that's supposed to be scoped away from it.
    const staffStore = staffProfile?.store;
    if (role === 'store_manager' && staffStore && staffStore !== 'all'
      && invoice.storeKey && invoice.storeKey !== staffStore) {
      return;
    }
    setSentInvoices((current) => [
      { ...invoice, accountApprovalStatus: invoice.accountApprovalStatus || 'Pending Accounts' },
      ...current.filter((item) => item.invoiceNumber !== invoice.invoiceNumber),
    ]);
  };

  // Accounts recording a payment changes what production may pick up, so the
  // fresh invoice has to reach the shared list the gate reads from.
  const applyInvoiceUpdate = (invoice) => {
    if (!invoice?.invoiceNumber) return;
    setSentInvoices((current) => current.map((item) => (
      item.invoiceNumber === invoice.invoiceNumber ? invoice : item
    )));
  };

  // Returns the request's promise so a caller that cares (an approve button
  // that needs to show "only 40% paid, 70% needed") can catch a rejection.
  // A server that refuses the change — an under-threshold approval, most
  // often — used to be indistinguishable from one that accepted it, because
  // the optimistic update stood and the failure was swallowed silently.
  const updateInvoiceApproval = (invoiceNumber, status, note = '') => {
    setSentInvoices((current) => current.map((invoice) => (
      invoice.invoiceNumber === invoiceNumber ? { ...invoice, accountApprovalStatus: status } : invoice
    )));

    return api.patch(`/oms/invoices/${invoiceNumber}/account-approval`, { status, note }).then((response) => {
      const invoice = response.data?.data?.invoice;
      if (!invoice) return;
      setSentInvoices((current) => current.map((item) => (
        item.invoiceNumber === invoice.invoiceNumber ? invoice : item
      )));
      setProductionJobs((current) => mergeJobsByInvoice(current, [productionJobFromInvoice(invoice)]));
    }).catch((error) => {
      // The change never landed, so the optimistic status shown above has to
      // come back off — otherwise Accounts sees "Approved" on an invoice the
      // server refused to approve.
      setSentInvoices((current) => current.map((invoice) => (
        invoice.invoiceNumber === invoiceNumber ? { ...invoice, accountApprovalStatus: invoiceApprovalStatus(invoice) } : invoice
      )));
      throw error;
    });
  };

  const createProductionJob = (job) => {
    setProductionJobs((current) => [job, ...current]);
    // Without this, a freshly raised order sheet was invisible on the Store
    // Manager's own Order Sheets and Orders pages — both read `sentInvoices`,
    // not `productionJobs` — until the next full reload happened to refetch it.
    if (job?.invoiceNumber) {
      setSentInvoices((current) => current.map((invoice) => (
        invoice.invoiceNumber === job.invoiceNumber ? { ...invoice, orderSheet: job } : invoice
      )));
    }
  };

  // An order sheet corrected before Production picks it up — see
  // OrderSheetView's edit mode. Kept in both lists the app already keeps: the
  // raw invoice (`sentInvoices`, what the Order Sheets/Orders pages read) and
  // the derived job (`productionJobs`, what the Production board reads).
  const applyOrderSheetUpdate = (invoiceNumber, nextOrderSheet) => {
    if (!invoiceNumber || !nextOrderSheet) return;
    setSentInvoices((current) => current.map((invoice) => (
      invoice.invoiceNumber === invoiceNumber ? { ...invoice, orderSheet: nextOrderSheet } : invoice
    )));
    setProductionJobs((current) => mergeJobsByInvoice(current, [productionJobFromInvoice({ invoiceNumber, orderSheet: nextOrderSheet })]));
  };

  // Same shape as updateInvoiceApproval: returns the request's promise, and
  // reverts the optimistic board state on failure rather than leaving a job
  // reading "In Progress"/"Ready" locally when the server actually rejected
  // it (e.g. missing department, invoice under the payment threshold) — the
  // silent version of this let a tailor believe a job was done when nothing
  // had actually saved.
  const updateProductionJob = (jobId, changes) => {
    const existingJob = productionJobs.find((job) => job.id === jobId);
    const updatedJob = existingJob ? {
      ...existingJob,
      ...changes,
      updatedAt: new Date().toISOString(),
    } : null;

    setProductionJobs((current) => current.map((job) => (
      job.id === jobId ? updatedJob : job
    )));

    if (!updatedJob?.trackingToken) return Promise.resolve(updatedJob);

    // The job's own status is saved, not the customer-facing label. Sending
    // customerStatus() here overwrote 'Assigned' with 'Order Received' and
    // 'Ready' with 'Ready for Collection', so after a reload the job matched
    // none of the production board's states and dropped out of every count.
    // The server derives what the customer is shown from this value.
    return api.patch(`/oms/tracking/order-sheet/${updatedJob.trackingToken}`, updatedJob)
      .then((response) => {
        // The server stamps the moment a department is marked ready. Taken from
        // its answer straight away, so a tailor's On Time / Delayed shows without
        // the page being reloaded.
        const savedItems = response?.data?.data?.orderSheet?.items;
        if (!Array.isArray(savedItems) || !Array.isArray(updatedJob.items)) return updatedJob;
        // A tailor's copy holds only their own garments, each with its place on the whole order
        // (`orderPosition`); the saved sheet is read at that place, not at the garment's position in the copy.
        const withStamps = updatedJob.items.map((item, position) => {
          const saved = savedItems[Number.isInteger(item?.orderPosition) ? item.orderPosition : position];
          return {
            ...item,
            ...(saved?.departmentReady ? { departmentReady: saved.departmentReady } : {}),
            ...(saved?.departmentReadyAt ? { departmentReadyAt: saved.departmentReadyAt } : {}),
            ...(saved?.departmentReadyBy ? { departmentReadyBy: saved.departmentReadyBy } : {}),
            ...(saved?.tailorReadyAt ? { tailorReadyAt: saved.tailorReadyAt } : {}),
          };
        });
        setProductionJobs((current) => current.map((job) => (job.id === jobId ? { ...job, items: withStamps } : job)));
        return { ...updatedJob, items: withStamps };
      })
      .catch((error) => {
        setProductionJobs((current) => current.map((job) => (
          job.id === jobId ? existingJob : job
        )));
        throw error;
      });
  };

  // An Owner or Admin releasing an order the payment gate is holding. The
  // server records who did it and why, and tells the shop.
  const overrideProductionHold = async (job, reason) => {
    if (!job?.trackingToken) return;
    const confirmed = window.confirm(
      `${job.customer}'s order is held: ${reason}.\n\nSend it to production anyway? This is recorded against the order.`
    );
    if (!confirmed) return;
    try {
      const response = await api.patch(`/oms/tracking/order-sheet/${job.trackingToken}`, {
        ...job,
        overrideProductionHold: true,
      });
      const sheet = response.data?.data?.orderSheet;
      setProductionJobs((current) => current.map((item) => (
        item.id === job.id ? { ...item, productionOverride: sheet?.productionOverride || { reason } } : item
      )));
    } catch (error) {
      window.alert(error.response?.data?.message || 'That order could not be released.');
    }
  };

  // A rejected invoice goes back to the Store Manager and drops out of the
  // production pipeline entirely — it belongs in neither list below, rather
  // than lingering as "held" with a stale Awaiting Accounts approval reason.
  // The invoice each job belongs to: from the complete production list, with the
  // copy on screen taking over where there is one, as it may be newer.
  const invoicesForProduction = productionInvoices
    ? [...new Map([...productionInvoices, ...sentInvoices].map((invoice) => [invoice.invoiceNumber, invoice])).values()]
    : sentInvoices;
  const productionEligibleJobs = productionJobs.filter((job) => (
    invoiceApprovalStatus(invoicesForProduction.find((invoice) => invoice.invoiceNumber === job.invoiceNumber)) !== 'Rejected'
  ));

  // Only jobs that may actually be worked reach the board and the tailors.
  const approvedProductionJobs = productionEligibleJobs.filter((job) => canShowJobInProduction(job, invoicesForProduction, releasePercent));

  // The rest are held, each with the reason, so Production can see what is
  // stuck and chase it rather than wondering where an order went.
  const blockedProductionJobs = productionEligibleJobs
    .map((job) => ({ job, reason: productionBlockReason(job, invoicesForProduction, releasePercent) }))
    .filter((entry) => entry.reason);

  const handleLogin = (account) => {
    setRole(account.role);
    setSignedInAccount(account);
    setStaffProfile(null);
    window.localStorage.setItem(OMS_SESSION_KEY, JSON.stringify({
      role: account.role, phone: account.phone, label: account.label, name: account.name,
    }));
    markActive();
    setMobileMenuOpen(false);
    navigate(`/${roleSlug(account.role)}/${viewSlug(navByRole[account.role][0])}`, { replace: true });
  };

  const [changingPin, setChangingPin] = useState(false);
  const handleLogout = (reason = '') => {
    clearSessionStorage();
    rememberNotificationContext(null);
    setRole(null);
    setSignedInAccount(null);
    setStaffProfile(null);
    setMobileMenuOpen(false);
    setSignOutReason(reason);
    navigate('/login', { replace: true });
  };

  const signOut = async () => {
    await deleteDraftsOf(draftOwnerOf(currentRole));
    handleLogout();
  };
  useEffect(() => { purgeStaleDrafts(); }, []);

  // The server refuses every request from a deactivated account. The API layer
  // reports it, and the session ends here so they land on the login screen with
  // the reason instead of staying in a screen where nothing works.
  useEffect(() => {
    if (!signedIn) return undefined;
    const onDeactivated = () => handleLogout('Your account has been deactivated. Please contact an Owner or Admin.');
    window.addEventListener('twif:account-deactivated', onDeactivated);
    return () => window.removeEventListener('twif:account-deactivated', onDeactivated);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn]);

  // Idle timeout. Activity refreshes the stamp; a minute-by-minute check ends
  // the session once 8 hours have passed with none. The visibility check
  // catches a device that was simply asleep, where no timer would have fired.
  useEffect(() => {
    if (!signedIn) return undefined;

    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
    const onActivity = () => markActive();
    events.forEach((name) => window.addEventListener(name, onActivity, { passive: true }));

    const endIfIdle = () => {
      const lastActive = readLastActive();
      if (lastActive && Date.now() - lastActive <= IDLE_LIMIT_MS) return;
      handleLogout('Signed out after 8 hours of inactivity. Please sign in again.');
    };

    const intervalId = window.setInterval(endIfIdle, 60 * 1000);
    const onVisible = () => { if (document.visibilityState === 'visible') endIfIdle(); };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      events.forEach((name) => window.removeEventListener(name, onActivity));
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [signedIn]);

  // `params` lets a dashboard tile land on a view with a filter already applied
  // — e.g. Awaiting Payment opens Invoices already narrowed to unpaid ones.
  const openView = (view, params, context) => {
    setMobileMenuOpen(false);
    const query = params ? `?${new URLSearchParams(params).toString()}` : '';
    const path = `/${roleSlug(role)}/${viewSlug(view)}`;
    // Opened from a notification: its message goes with the user. Opened any other way: it goes.
    rememberNotificationContext(context?.message ? { message: String(context.message), path } : null);
    navigate(`${path}${query}`);
  };

  const profileMatch = window.location.pathname.match(/^\/c\/([^/?#]+)\/profile\/?$/);
  if (profileMatch) {
    return <CustomerPortalPage token={decodeURIComponent(profileMatch[1])} sentInvoices={sentInvoices} />;
  }

  const trackingMatch = window.location.pathname.match(/^\/c\/([^/?#]+)\/?$/);
  if (trackingMatch) {
    return (
      <CustomerTrackingPage
        token={decodeURIComponent(trackingMatch[1])}
        productionJobs={productionJobs}
        sentInvoices={sentInvoices}
      />
    );
  }

  if (!signedIn) {
    if (location.pathname !== '/login') return <Navigate to="/login" replace />;
    return <LoginPage onLogin={handleLogin} notice={signOutReason} />;
  }

  return (
    <div className={classNames('app-shell', mobileMenuOpen && 'menu-open', role === 'production_manager' && 'production-role-shell', role === 'accounts' && 'accounts-role-shell', role === 'store_manager' && 'store-role-shell', role === 'owner' && 'owner-role-shell', role === 'tailor' && 'tailor-role-shell')}>
      {mobileMenuOpen && <button className="drawer-scrim" aria-label="Close menu" onClick={() => setMobileMenuOpen(false)} />}
      <aside className="sidebar" aria-label="Main navigation">
        <div className="brand-lockup">
          <img className="mark" src="/logo.jpeg" alt="twif" />
          <div>
            <strong>twif</strong>
            <span>The Way It Fits</span>
          </div>
        </div>
        <nav>
          {visibleNav.map((item) => {
            const IconComp = NAV_ICONS[item];
            return (
              <NavLink
                className={({ isActive }) => isActive ? 'active' : ''}
                key={item}
                to={`/${roleSlug(role)}/${viewSlug(item)}`}
                onClick={() => setMobileMenuOpen(false)}
              >
                {IconComp && <IconComp size={16} />}
                {navLabel(role, item)}
              </NavLink>
            );
          })}
        </nav>
        {role === 'production_manager' ? (
          <div className={classNames('production-shortcuts', !shortcutsOpen && 'collapsed')}>
            <button type="button" className="production-shortcuts-toggle" aria-expanded={shortcutsOpen} aria-controls="production-shortcuts-list" onClick={() => setShortcutsOpen((open) => !open)}>
              <span>Shortcuts</span>
              <b aria-hidden="true">{shortcutsOpen ? '▾' : '▸'}</b>
            </button>
            {shortcutsOpen ? (
              <div className="production-shortcuts-list" id="production-shortcuts-list">
                {/* Each shortcut opens the Production board with its own filter on. */}
                {[
                  ['Active Jobs', Activity, 'In Progress'],
                  ['Assign Tailor', Users, 'Order Sheet Confirmed'],
                  ['Fabric Allocation', Boxes, AWAITING_FABRIC],
                ].map(([label, Icon, filter]) => (
                  <button type="button" key={label} onClick={() => openView('Production', { filter })}>
                    <Icon size={14} />{label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
        {/* Who is signed in, and the account actions, both live at the foot of
            the navigation — where they are looked for — rather than in the
            corner of the top bar. The avatar is still the control for changing
            the profile photo. */}
        <div className="sidebar-footer">
          <div className="sidebar-identity">
            <ProfilePhotoControl
              account={currentRole}
              onProfileImageChange={(profileImageUrl) => setStaffProfile((current) => ({ ...current, profileImageUrl }))}
            />
            <span className="user-identity">
              <strong>{currentRole?.name?.split(' (')[0]}</strong>
              <small>{accountTypeByRole[role]?.short || currentRole?.label}</small>
            </span>
          </div>
          <button type="button" className="sidebar-logout sidebar-changepin" onClick={() => setChangingPin(true)}>
            Change PIN
          </button>
          <button type="button" className="sidebar-logout" onClick={signOut}>
            Logout
          </button>
        </div>
      </aside>
      {changingPin ? (
        <ChangePinDialog
          onClose={() => setChangingPin(false)}
          onChanged={(reason) => { setChangingPin(false); handleLogout(reason); }}
        />
      ) : null}

      <main className="workspace">
        <header className="topbar">
          <button
            className="menu-button"
            type="button"
            aria-label="Open menu"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen(true)}
          >
            <span />
            <span />
            <span />
          </button>
          <div>
            <span className="eyebrow">Operations Management System</span>
            {/* On a phone the wordmark told the user nothing they did not
                already know; their own name and role is worth the line. */}
            <span className="mobile-app-label">
              {currentRole?.name?.split(' (')[0] || 'twif OMS'}
              {accountTypeByRole[role]?.short ? <em> · {accountTypeByRole[role].short}</em> : null}
            </span>
            <h1>{activeView === 'Portal Preview' ? 'Customer Tracking Preview' : role === 'accounts' && activeView === 'Overview' ? 'Account Dashboard' : role === 'accounts' && activeView === 'Inventory' ? 'Inventory Reconciliation' : role === 'inventory_manager' && activeView === 'Overview' ? 'Inventory Dashboard' : ['inventory_manager', 'owner', 'admin', 'production_manager'].includes(role) && activeView === 'Inventory' ? 'Inventory List' : activeView}</h1>
            {role === 'production_manager' && activeView === 'Production' ? <p className="topbar-subtitle">Manage active jobs, assign tailors, confirm fabric and track production progress.</p> : null}
            {role === 'accounts' && activeView === 'Overview' ? <p className="topbar-subtitle">Review, approve and reconcile with confidence.</p> : null}
            {role === 'accounts' && activeView === 'Invoices' ? <p className="topbar-subtitle">Review, approve and manage customer invoices before they enter production.</p> : null}
            {role === 'accounts' && activeView === 'Payments' ? <p className="topbar-subtitle">Track and manage all payments received across stores.</p> : null}
            {role === 'accounts' && activeView === 'Inventory' ? <p className="topbar-subtitle">Reconcile fabric allocations, deductions and adjustments across all stores.</p> : null}
            {role === 'inventory_manager' && activeView === 'Overview' ? <p className="topbar-subtitle">Monitor stock levels, allocate fabrics and receive deliveries.</p> : null}
            {(role === 'inventory_manager' || role === 'admin') && activeView === 'Inventory' ? <p className="topbar-subtitle">View and manage all fabrics in stock.</p> : null}
            {role === 'owner' && activeView === 'Inventory' ? <p className="topbar-subtitle">Add stock directly, or review the edit requests other roles submit.</p> : null}
            {role === 'production_manager' && activeView === 'Inventory' ? <p className="topbar-subtitle">View stock levels for planning. Adding or editing items is limited to Inventory, Owner and Admin.</p> : null}
            {role === 'store_manager' && activeView === 'Orders' ? <p className="topbar-subtitle">Manage and track all invoices and order sheets.</p> : null}
            {role === 'store_manager' && activeView === 'Invoices' ? <p className="topbar-subtitle">View sent invoices, monitor approvals and create new invoices.</p> : null}
            {role === 'owner' && activeView === 'Overview' ? <p className="topbar-subtitle">Real-time summary of your business performance and activity.</p> : null}
            {role === 'tailor' && activeView === 'My Tasks' ? <p className="topbar-subtitle">Jobs assigned to you. Start work and mark ready when done.</p> : null}
            {role === 'tailor' && activeView === 'My Log' ? <p className="topbar-subtitle">Your completed work, over any period you choose.</p> : null}
            {role === 'store_manager' && activeView === 'Overview' ? <p className="topbar-subtitle">Good morning, {currentRole?.name?.split(' (')[0] || 'Store Manager'}. Welcome to the store!</p> : null}
            {role === 'store_manager' && activeView === 'Customers' ? <p className="topbar-subtitle">Manage customer profiles and create new orders.</p> : null}
          </div>
          <div className="topbar-actions">
            {/* Identity sits at the foot of the sidebar with the account
                actions; the bell is the only thing left up here. */}
            <NotificationBell role={role} currentRole={currentRole} onOpen={() => openView('Notifications')} />
          </div>
        </header>

        {notificationContext?.message && location.pathname.startsWith(notificationContext.path) ? (
          <div className="notification-context" role="status" data-testid="notification-context">
            <Bell size={15} aria-hidden="true" />
            <span title={notificationContext.message}>{notificationContext.message}</span>
            <button type="button" aria-label="Dismiss notification heading" onClick={() => rememberNotificationContext(null)}>×</button>
          </div>
        ) : null}
        <ListsStatusContext.Provider value={{ status: listsStatus, retry: retryLists }}>
        <Routes>
          {(visibleNav || []).map((view) => (
            <Route
              key={view}
              path={`/${roleSlug(role)}/${viewSlug(view)}/*`}
              element={renderView(view, role, {
                currentRole,
                onNavigate: openView,
                onInvoiceSent: recordSentInvoice,
                onApproveInvoice: updateInvoiceApproval,
                onInvoiceUpdated: applyInvoiceUpdate,
                onInvoiceDeleted: (invoiceNumber) => {
                  setSentInvoices((current) => current.filter((item) => item.invoiceNumber !== invoiceNumber));
                  setProductionJobs((current) => current.filter((job) => job.invoiceNumber !== invoiceNumber));
                },
                onOrderSheetArchived: (invoiceNumber) => {
                  setProductionJobs((current) => current.filter((job) => job.invoiceNumber !== invoiceNumber));
                },
                sentInvoices,
                productionJobs: approvedProductionJobs,
                blockedProductionJobs,
                onCreateJob: createProductionJob,
                onOrderSheetUpdated: applyOrderSheetUpdate,
                onUpdateJob: updateProductionJob,
                onOverrideHold: overrideProductionHold,
                releasePercent,
                onLogout: handleLogout,
                onSignOut: signOut,
              })}
            />
          ))}
          <Route path="*" element={<Navigate to={`/${roleSlug(role)}/${viewSlug(visibleNav?.[0] || 'Overview')}`} replace />} />
        </Routes>
        </ListsStatusContext.Provider>
      </main>
      {/* A role with few enough views shows them all, so More is dropped —
          for a Tailor it opened a drawer holding nothing new. */}
      <nav
        className="mobile-bottom-nav"
        aria-label="Mobile navigation"
        style={{ gridTemplateColumns: `repeat(${Math.min(visibleNav.length, 5)}, minmax(0, 1fr))` }}
      >
        {visibleNav.slice(0, visibleNav.length > 5 ? 4 : 5).map((item) => {
          const IconComp = NAV_ICONS[item];
          const label = navLabel(role, item);
          return (
            <NavLink key={item} to={`/${roleSlug(role)}/${viewSlug(item)}`} onClick={() => setMobileMenuOpen(false)}>
              {IconComp ? <IconComp size={21} strokeWidth={1.7} /> : <LayoutDashboard size={21} strokeWidth={1.7} />}
              <span>{label.length > 12 ? label.split(' ')[0] : label}</span>
            </NavLink>
          );
        })}
        {visibleNav.length > 5 ? (
          <button type="button" onClick={() => setMobileMenuOpen(true)} aria-label="Open all navigation">
            <MoreHorizontal size={21} strokeWidth={1.7} /><span>More</span>
          </button>
        ) : null}
      </nav>
    </div>
  );
}

export default App;
