import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, CheckCircle, XCircle, Circle, Link2, Download, Webhook } from 'lucide-react';
import { api } from '../../lib/api';

// Shopify Sync: whether the store is connected, a button to bring across what the
// store already holds, and what has arrived since. Webhooks only report what
// happens from now on, so the import is what fills the page the first time.
export default function ShopifySyncPage() {
  const [status, setStatus] = useState(null);
  const [notice, setNotice] = useState(null);
  const [progress, setProgress] = useState(null);
  const [working, setWorking] = useState('');
  const pollRef = useRef(null);

  const load = useCallback(() => api.get('/oms/shopify/sync-status')
    .then((response) => setStatus(response.data?.data || null))
    .catch((error) => setNotice({ tone: 'error', text: error.response?.data?.message || 'The Shopify sync status could not be loaded.' })), []);

  const stopPolling = () => { if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; } };

  // Reads the import's progress until it finishes, then refreshes the figures.
  const watchImport = useCallback(() => {
    stopPolling();
    pollRef.current = setInterval(async () => {
      try {
        const response = await api.get('/oms/shopify/import-status');
        const next = response.data?.data;
        setProgress(next);
        if (next && !next.running) { stopPolling(); load(); }
      } catch { stopPolling(); }
    }, 1500);
  }, [load]);

  useEffect(() => {
    load();
    api.get('/oms/shopify/import-status')
      .then((response) => { const next = response.data?.data; setProgress(next); if (next?.running) watchImport(); })
      .catch(() => {});
    return stopPolling;
  }, [load, watchImport]);

  const startImport = async () => {
    setNotice(null);
    setWorking('import');
    try {
      const response = await api.post('/oms/shopify/import');
      setProgress(response.data?.data?.progress || null);
      watchImport();
    } catch (error) {
      setNotice({ tone: 'error', text: error.response?.data?.message || 'The import could not be started.' });
    } finally {
      setWorking('');
    }
  };

  const registerWebhooks = async () => {
    setNotice(null);
    setWorking('webhooks');
    try {
      const response = await api.post('/oms/shopify/register-webhooks');
      const results = response.data?.data?.webhooks || [];
      const failed = results.filter((entry) => entry.result === 'failed');
      setNotice(failed.length
        ? { tone: 'error', text: `Some subscriptions failed: ${failed.map((entry) => `${entry.topic} — ${entry.message}`).join('; ')}` }
        : { tone: 'success', text: 'Shopify will now send new and changed customers and orders here.' });
      load();
    } catch (error) {
      setNotice({ tone: 'error', text: error.response?.data?.message || 'The webhooks could not be set up.' });
    } finally {
      setWorking('');
    }
  };

  if (!status) {
    return (
      <div className="os-page">
        <div className="os-card" style={{ padding: 40, textAlign: 'center', color: '#8a7a6a' }}>
          {notice?.text || 'Loading Shopify sync status…'}
        </div>
      </div>
    );
  }

  const setup = status.setup || {};
  const configured = setup.hasClientId && setup.hasClientSecret && setup.hasEncryptionKey && setup.shopDomain && setup.appOrigin;
  const connectUrl = `${String(api.defaults.baseURL || '').replace(/\/$/, '')}/oms/shopify/install`;
  const running = Boolean(progress?.running);
  const steps = [
    [Boolean(setup.shopDomain), 'Shop domain set', setup.shopDomain || 'SHOPIFY_SHOP_DOMAIN is missing on the server.'],
    [Boolean(setup.hasClientId && setup.hasClientSecret), 'Client ID and secret set', 'SHOPIFY_CLIENT_ID or SHOPIFY_CLIENT_SECRET is missing on the server.'],
    [Boolean(setup.appOrigin), 'Server address set', setup.appOrigin || 'SHOPIFY_APP_URL is missing. It must be this server\'s public address.'],
    [Boolean(setup.hasEncryptionKey), 'Encryption key set', 'ENCRYPTION_KEY is missing on the server.'],
    [Boolean(setup.connected), 'Shopify connected', setup.connected ? `Connected${setup.installedAt ? ` ${new Date(setup.installedAt).toLocaleDateString('en-GB')}` : ''}` : 'Not connected yet. Use Connect Shopify.'],
  ];

  return (
    <div className="os-page">
      <div className="os-page-header">
        <div className="os-page-title">
          <RefreshCw size={22} strokeWidth={1.8} />
          <div>
            <h2>Shopify Sync</h2>
            <p>Customers and orders arriving from the Shopify store</p>
          </div>
        </div>
      </div>

      {notice ? <div className={`os-message ${notice.tone === 'error' ? 'os-msg-error' : 'os-msg-success'}`} role="status">{notice.text}</div> : null}

      <section className="os-card">
        <div className="os-card-head"><div><strong>Connection</strong><p>What has to be in place for Shopify to sync</p></div></div>
        <div className="os-card-body" style={{ gap: 10 }}>
          <ul className="shopify-steps">
            {steps.map(([done, title, detail]) => (
              <li key={title} className={done ? 'is-done' : ''}>
                {done ? <CheckCircle size={15} strokeWidth={1.8} /> : <Circle size={15} strokeWidth={1.8} />}
                <div><strong>{title}</strong><small>{detail}</small></div>
              </li>
            ))}
          </ul>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <a className="shopify-action" href={connectUrl} target="_blank" rel="noreferrer" aria-disabled={!configured} style={configured ? undefined : { pointerEvents: 'none', opacity: 0.5 }}>
              <Link2 size={14} /> {setup.connected ? 'Reconnect Shopify' : 'Connect Shopify'}
            </a>
            <button type="button" className="shopify-action" onClick={registerWebhooks} disabled={!setup.connected || working === 'webhooks'}>
              <Webhook size={14} /> {working === 'webhooks' ? 'Setting up…' : 'Set up live updates'}
            </button>
            <button type="button" className="shopify-action is-primary" onClick={startImport} disabled={!setup.connected || running || working === 'import'}>
              <Download size={14} /> {running ? 'Importing…' : 'Import from Shopify'}
            </button>
          </div>
          {!configured && setup.diagnostics ? (
            <small style={{ color: '#8a7a6a', wordBreak: 'break-all' }}>
              What the server sees: service {setup.diagnostics.service || '?'}, environment {setup.diagnostics.environment || '?'}, commit {setup.diagnostics.commit || '?'}, deployment {setup.diagnostics.deployment || '?'}.
              {' '}Value lengths: {Object.entries(setup.diagnostics.lengths || {}).map(([name, length]) => `${name} ${length}`).join(', ')}.
              {' '}Variable names found: {(setup.diagnostics.matchingNames || []).join(', ') || 'none'}.
            </small>
          ) : null}
          <small style={{ color: '#8a7a6a' }}>
            Importing reads the customers and orders already in the store. Shopify gives an app the last 60 days of orders unless it has been approved for older ones. Importing again is safe: nothing is duplicated.
          </small>
        </div>
      </section>

      {progress && (progress.running || progress.finishedAt) ? (
        <section className="os-card" aria-label="Import progress">
          <div className="os-card-head"><div><strong>{progress.running ? `Importing ${progress.stage || ''}…` : 'Last import'}</strong>
            <p>{progress.startedAt ? `Started ${new Date(progress.startedAt).toLocaleString('en-GB')}` : ''}{progress.finishedAt ? ` · finished ${new Date(progress.finishedAt).toLocaleString('en-GB')}` : ''}</p></div></div>
          <div className="os-card-body" style={{ gap: 6 }}>
            <div className="shopify-import-figures">
              <span><strong>{progress.customers}</strong> customers</span>
              <span><strong>{progress.orders}</strong> orders</span>
              {progress.skippedOrders ? <span><strong>{progress.skippedOrders}</strong> guest orders skipped</span> : null}
              {progress.failures ? <span className="is-bad"><strong>{progress.failures}</strong> failed</span> : null}
            </div>
            {progress.error ? <p style={{ margin: 0, color: '#8a3520', fontSize: 13 }}>{progress.error}</p> : null}
            {(progress.errors || []).map((line) => <p key={line} style={{ margin: 0, color: '#8a3520', fontSize: 12 }}>{line}</p>)}
          </div>
        </section>
      ) : null}

      <div className="os-kpi-row">
        {[
          ['Linked Customers', status.linkedCustomers],
          ['Orders Synced', status.ordersSynced],
          ['Last Sync', status.lastSyncAt ? new Date(status.lastSyncAt).toLocaleString('en-GB') : 'Never'],
        ].map(([label, value]) => (
          <div key={label} className="os-card" style={{ padding: '16px 18px' }}>
            <div style={{ fontSize: 11, textTransform: 'uppercase', color: '#8a7a6a', letterSpacing: '0.06em', fontWeight: 700 }}>{label}</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: '#1a1611', marginTop: 6 }}>{value}</div>
          </div>
        ))}
      </div>

      <section className="os-card">
        <div className="os-card-head">
          <div><strong>Recent Sync Activity</strong><p>{status.recentEvents.length} recent event{status.recentEvents.length === 1 ? '' : 's'}</p></div>
        </div>
        <div className="os-card-body" style={{ gap: 0 }}>
          {status.recentEvents.length ? status.recentEvents.map((event, index) => (
            <div key={`${event.shopifyId}-${index}`} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0', borderBottom: '1px solid #f3ede5' }}>
              {event.result === 'success'
                ? <CheckCircle size={15} strokeWidth={1.8} style={{ color: '#2a7d4f', flexShrink: 0 }} />
                : <XCircle size={15} strokeWidth={1.8} style={{ color: '#8a3520', flexShrink: 0 }} />}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: '#1a1611' }}>
                  {{ customer: 'Customer', order: 'Order', import: 'Import', webhooks: 'Live updates' }[event.type] || event.type} {event.shopifyId || ''}
                </div>
                <div style={{ fontSize: 12, color: '#8a7a6a' }}>
                  {event.result === 'success' || event.result === 'skipped' ? event.payloadSummary : event.errorMessage}
                </div>
              </div>
              <div style={{ fontSize: 11, color: '#b0a090', flexShrink: 0 }}>
                {new Date(event.createdAt).toLocaleString('en-GB')}
              </div>
            </div>
          )) : <p style={{ margin: 0, fontSize: 13, color: '#8a7a6a' }}>No Shopify activity yet.</p>}
        </div>
      </section>
    </div>
  );
}
