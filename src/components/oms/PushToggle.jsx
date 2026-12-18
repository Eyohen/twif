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

const PANEL_KEY = 'twif_push_panel_open';

export default function PushToggle() {
  const [server, setServer] = useState(null);
  const [subscribed, setSubscribed] = useState(false);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  // Remembered per device: 'open' or 'closed'. With no choice made yet the panel is
  // open only while this device still needs setting up.
  const [choice, setChoice] = useState(() => { try { return window.localStorage.getItem(PANEL_KEY); } catch { return null; } });

  const say = useCallback((text) => setToast(text), []);
  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(''), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const refresh = useCallback(async () => {
    if (!supported()) { setChecked(true); return; }
    try {
      // getRegistration answers at once; .ready would wait for a worker that may never come.
      const registration = await navigator.serviceWorker.getRegistration();
      setSubscribed(Boolean(registration && await registration.pushManager.getSubscription()));
    } catch { /* leave it as off */ }
    setChecked(true);
  }, []);

  useEffect(() => {
    api.get('/oms/push/public-key').then((response) => setServer(response.data?.data || { enabled: false })).catch(() => setServer({ enabled: false }));
    refresh();
  }, [refresh]);

  if (!server?.enabled || !checked) return null;

  const open = choice ? choice === 'open' : !subscribed;
  const setOpen = (next) => {
    const value = next ? 'open' : 'closed';
    setChoice(value);
    try { window.localStorage.setItem(PANEL_KEY, value); } catch { /* not remembered */ }
  };

  const turnOn = async () => {
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') { say('Notifications are blocked for this site. Allow them in the browser settings, then try again.'); return; }
      const registration = await navigator.serviceWorker.ready;
      const subscription = (await registration.pushManager.getSubscription())
        || await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(server.publicKey) });
      await api.post('/oms/push/subscribe', { subscription: subscription.toJSON() });
      setSubscribed(true);
      setOpen(false);
      say('Notifications are on for this device.');
    } catch (error) {
      say(error.response?.data?.message || 'Notifications could not be turned on for this device.');
    } finally { setBusy(false); }
  };

  const turnOff = async () => {
    setBusy(true);
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await api.post('/oms/push/unsubscribe', { endpoint: subscription.endpoint }).catch(() => {});
        await subscription.unsubscribe();
      }
      setSubscribed(false);
      say('Notifications are off for this device.');
    } finally { setBusy(false); }
  };

  const test = async () => {
    setBusy(true);
    try {
      await api.post('/oms/push/test');
      say('A test notification was sent. It should appear in a moment.');
    } catch (error) {
      say(error.response?.data?.message || 'The test could not be sent.');
    } finally { setBusy(false); }
  };

  return (
    <div className="push-settings" data-testid="push-toggle">
      <button
        type="button"
        className="push-settings-toggle"
        aria-expanded={open}
        aria-controls="push-settings-panel"
        onClick={() => setOpen(!open)}
      >
        {open ? 'Hide notification settings' : 'Notification settings'}
      </button>
      {open ? (
        <div className="push-settings-panel" id="push-settings-panel">
          {!supported() ? (
            <span>{isIphone()
              ? 'To get notifications on an iPhone, open this site in Safari, tap Share, choose Add to Home Screen, then open it from there.'
              : 'This browser cannot show notifications when the app is closed.'}</span>
          ) : (
            <>
              <span>{subscribed
                ? 'Notifications are on for this device, so new orders, payments and jobs reach you when the app is closed.'
                : 'Turn on notifications so new orders, payments and jobs reach you on this device when the app is closed.'}</span>
              <span className="push-settings-actions">
                {subscribed ? <button type="button" disabled={busy} onClick={test}>Send a test</button> : null}
                <button type="button" disabled={busy} onClick={subscribed ? turnOff : turnOn}>{subscribed ? 'Turn off' : 'Turn on notifications'}</button>
              </span>
            </>
          )}
        </div>
      ) : null}
      {toast ? <div className="push-toast" role="status" aria-live="polite">{toast}</div> : null}
    </div>
  );
}
