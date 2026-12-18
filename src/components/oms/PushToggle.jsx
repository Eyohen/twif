import { useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api';

// Lets someone allow notifications on this phone or browser, so an order, a payment
// or a job reaches them when the app is closed. Shown only where the server has push
// set up and the browser can do it.

const keyToBytes = (key) => {
  const padded = `${key}${'='.repeat((4 - (key.length % 4)) % 4)}`.replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(padded);
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
};

const supported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const isIphone = () => /iPhone|iPad|iPod/i.test(navigator.userAgent);

export default function PushToggle() {
  const [server, setServer] = useState(null);
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const refresh = useCallback(async () => {
    if (!supported()) return;
    try {
      const registration = await navigator.serviceWorker.ready;
      setSubscribed(Boolean(await registration.pushManager.getSubscription()));
    } catch { /* leave it as off */ }
  }, []);

  useEffect(() => {
    api.get('/oms/push/public-key').then((response) => setServer(response.data?.data || { enabled: false })).catch(() => setServer({ enabled: false }));
    refresh();
  }, [refresh]);

  if (!server?.enabled) return null;

  if (!supported()) {
    return (
      <div className="os-row-notice" role="status" data-testid="push-toggle">
        <span>{isIphone()
          ? 'To get notifications on an iPhone, open this site in Safari, tap Share, choose Add to Home Screen, then open it from there.'
          : 'This browser cannot show notifications when the app is closed.'}</span>
      </div>
    );
  }

  const turnOn = async () => {
    setBusy(true); setMessage('');
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') { setMessage('Notifications are blocked for this site. Allow them in the browser settings, then try again.'); return; }
      const registration = await navigator.serviceWorker.ready;
      const subscription = (await registration.pushManager.getSubscription())
        || await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(server.publicKey) });
      await api.post('/oms/push/subscribe', { subscription: subscription.toJSON() });
      setSubscribed(true);
      setMessage('Notifications are on for this device.');
    } catch (error) {
      setMessage(error.response?.data?.message || 'Notifications could not be turned on for this device.');
    } finally { setBusy(false); }
  };

  const turnOff = async () => {
    setBusy(true); setMessage('');
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await api.post('/oms/push/unsubscribe', { endpoint: subscription.endpoint }).catch(() => {});
        await subscription.unsubscribe();
      }
      setSubscribed(false);
      setMessage('Notifications are off for this device.');
    } finally { setBusy(false); }
  };

  const test = async () => {
    setBusy(true); setMessage('');
    try {
      await api.post('/oms/push/test');
      setMessage('A test notification was sent. It should appear in a moment.');
    } catch (error) {
      setMessage(error.response?.data?.message || 'The test could not be sent.');
    } finally { setBusy(false); }
  };

  return (
    <div className="os-row-notice" role="status" data-testid="push-toggle" style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
      <span style={{ flex: 1, minWidth: 220 }}>{message || (subscribed
        ? 'Notifications are on for this device, so new orders, payments and jobs reach you when the app is closed.'
        : 'Turn on notifications so new orders, payments and jobs reach you on this device when the app is closed.')}</span>
      {subscribed ? <button type="button" disabled={busy} onClick={test}>Send a test</button> : null}
      <button type="button" disabled={busy} onClick={subscribed ? turnOff : turnOn}>{subscribed ? 'Turn off' : 'Turn on notifications'}</button>
    </div>
  );
}
