import { Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { createRequire } from 'node:module';
import { API_URL } from '../support/world.js';

const requireFromServer = createRequire(import.meta.url);
const push = requireFromServer('../../../server/services/push.service.js');

// The notices the API really wrote for the discount, put through the real push service
// with a device for each role and a send that records instead of calling a push service.
Then(/^a push should go to a device of the Owner and of the Admin reading "([^"]+)" the customer's invoice$/, async function (start) {
  // Throwaway keys, for this test process only.
  if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) {
    const keys = createRequire(new URL('../../../server/package.json', import.meta.url))('web-push').generateVAPIDKeys();
    process.env.VAPID_PUBLIC_KEY = keys.publicKey;
    process.env.VAPID_PRIVATE_KEY = keys.privateKey;
  }
  const subscriptions = [];
  this.pushed = {};
  for (const [role, label] of [['owner', 'Owner'], ['admin', 'Administrator']]) {
    const client = await this.api(label);
    const body = await (await client.get(`${API_URL}/oms/notifications`)).json();
    await client.dispose();
    const note = (body.data.notifications || []).find((item) => item.metadata?.event === 'discount_approval_required' && item.message === `${start} ${this.discountCustomer} invoice.`);
    expect(note, `${label} has no discount notification`).toBeTruthy();
    const staffId = `staff-${role}`;
    subscriptions.push({ staffId, role, endpoint: `https://fcm.googleapis.com/fcm/send/${role}-device`, p256dh: 'p', auth: 'a', destroy: async () => {} });
    this.pushed[role] = { note: { ...note, recipientRole: role }, staffId };
  }
  const db = {
    PushSubscription: { findAll: async () => subscriptions },
    StaffUser: { findAll: async () => subscriptions.map((sub) => ({ id: sub.staffId, role: sub.role })) },
  };
  const sent = [];
  for (const role of Object.keys(this.pushed)) {
    await push.pushNotifications(db, [this.pushed[role].note], async () => true, async (subscription, payload) => { sent.push({ endpoint: subscription.endpoint, payload: JSON.parse(payload) }); });
  }
  this.sentPushes = sent;
  for (const role of ['owner', 'admin']) {
    const got = sent.find((entry) => entry.endpoint.includes(`${role}-device`));
    expect(got, `no push to the ${role}'s device`).toBeTruthy();
    expect(got.payload.body).toBe(`${start} ${this.discountCustomer} invoice.`);
    expect(got.payload.title).toBe('Discount approval required');
  }
});

Then("tapping it should open that notification on their own Notifications page", async function () {
  for (const [role, base] of [['owner', 'owner'], ['admin', 'admin']]) {
    const got = this.sentPushes.find((entry) => entry.endpoint.includes(`${role}-device`));
    expect(got.payload.url).toBe(`/${base}/notifications?open=${this.pushed[role].note.id}`);
  }
});
