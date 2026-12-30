import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import {
  adminPage,
  baseURL,
  db,
  emulatorGoogleLogin,
  guestLogin,
  messages,
  prepareBrowser,
  resetEmulators,
} from './helpers';

test.beforeEach(async ({ page }) => {
  await resetEmulators();
  await prepareBrowser(page);
});

test('message routes enforce audience, origin and retry safety', async ({ page, browser }) => {
  const guestId = await guestLogin(page, 'ko');
  const uid = await emulatorGoogleLogin(page, 'ko');
  const admin = await adminPage(browser);
  try {
    const endpoint = (user: string) => `${baseURL}/api/admin/users/${user}/messages`;
    const headers = { origin: baseURL };
    const data = { id: randomUUID(), title: 'Private', body: 'For one account only' };
    const send = (user = uid) => admin.request.post(endpoint(user), { headers, data });
    expect((await page.request.get(endpoint(uid))).status()).toBe(403);
    expect((await page.request.post(endpoint(uid), { headers, data })).status()).toBe(403);
    expect((await admin.request.post(endpoint(uid), { data })).status()).toBe(403);
    expect((await send(guestId)).status()).toBe(404);
    expect((await send('missing-account')).status()).toBe(404);
    for (const invalid of [
      { body: '  ' },
      { title: 'a'.repeat(81) },
      { link: 'javascript:alert(1)' },
      { link: 'https://user:password@example.test' },
      { id: 'other/inbox/message' },
    ]) {
      const res = await admin.request.post(endpoint(uid), {
        headers,
        data: { ...data, ...invalid },
      });
      expect(res.status()).toBe(400);
    }

    const concurrent = await Promise.all([send(), send()]);
    expect(concurrent.map((response) => response.status()).sort()).toEqual([200, 201]);
    const confirm = `${baseURL}/api/messages/${data.id}`;
    for (const bad of [{ origin: 'https://other.test' }, { 'x-message-user': 'other' }]) {
      const res = await page.request.patch(confirm, {
        headers: { ...headers, 'x-message-user': uid, ...bad },
      });
      expect(res.status()).toBe(403);
    }
    const confirmed = await page.request.patch(confirm, {
      headers: { ...headers, 'x-message-user': uid },
    });
    expect(confirmed.status()).toBe(200);
    expect((await send()).status()).toBe(200);
    const changed = await admin.request.post(endpoint(uid), {
      headers,
      data: { ...data, body: 'Changed' },
    });
    expect(changed.status()).toBe(409);
    const history = await admin.request.get(endpoint(uid));
    expect(history.headers()['cache-control']).toContain('no-store');
    expect((await history.json()).messages).toEqual([
      expect.objectContaining({ ...data, confirmed: true }),
    ]);
  } finally {
    await admin.context().close();
  }
});

test('admin previews a private message and only its recipient can confirm and reopen it', async ({
  page,
  browser,
}, testInfo) => {
  const mobile = testInfo.project.name === 'mobile';
  const locale = mobile ? 'en' : 'ko';
  const m = messages(locale);
  const a = m.admin.messages;
  const uid = await emulatorGoogleLogin(page, locale);
  const admin = await adminPage(browser);
  const title = '오늘 커피는 제가 살게요';
  const body = '꾸준히 찾아주셔서 고맙습니다.\n좋아하는 영상과 함께 즐겨 주세요.';
  const link = 'https://example.test/coffee/private-coupon';
  try {
    if (mobile) await admin.setViewportSize({ width: 375, height: 760 });
    await admin.goto(`${baseURL}/${locale}/admin`);
    const open = admin
      .getByRole('row')
      .filter({ hasText: 'member@example.test' })
      .getByRole('button');
    await open.click();
    const composer = admin.getByRole('dialog');
    await expect(composer).toContainText('member@example.test');
    await composer.getByRole('textbox', { name: a.title }).fill(title);
    await composer.getByRole('textbox', { name: a.body }).fill(body);
    const url = composer.getByRole('textbox', { name: a.link });
    await url.fill('javascript:alert(1)');
    const preview = composer.getByRole('button', { name: a.preview });
    await expect(preview).toBeDisabled();
    await url.fill(link);
    await preview.click();
    await expect(composer.getByText(title)).toBeVisible();
    const mailbox = db.collection('_userMessages').doc(uid).collection('inbox');
    expect((await mailbox.get()).empty).toBe(true);
    await composer.getByRole('button', { name: a.send, exact: true }).click();
    await expect(composer.getByText(a.sent, { exact: true })).toBeVisible();
    await composer.getByRole('button', { name: a.close, exact: true }).last().click();
    const sent = await mailbox.get();
    expect(sent.size).toBe(1);
    const item = sent.docs[0];
    expect(item.data()).toMatchObject({ title, body, link, confirmedAt: null });

    const other = await admin.goto(`${baseURL}/${locale}/dashboard`);
    expect(await other!.text()).not.toContain('private-coupon');
    const foreign = await admin.request.patch(`${baseURL}/api/messages/${item.id}`, {
      headers: { origin: baseURL, 'x-message-user': 'e2e-admin' },
    });
    expect(foreign.status()).toBe(404);

    await page.reload();
    const inbox = page.getByRole('dialog');
    await expect(inbox.getByRole('heading', { name: title })).toBeVisible();
    await expect(inbox.getByRole('link')).toHaveAttribute('href', link);
    await expect(inbox.getByRole('link')).toHaveAttribute('rel', /noreferrer/);
    await inbox.getByRole('button', { name: m.inbox.later }).click();
    await expect(inbox).toBeHidden();
    expect((await item.ref.get()).get('confirmedAt')).toBeNull();
    const reopen = page.getByRole('button', { name: m.inbox.title, exact: true });
    await reopen.click();
    const confirm = inbox.getByRole('button', { name: m.inbox.confirm, exact: true });
    await page.route('**/api/messages/**', (route) => route.fulfill({ status: 503 }), { times: 1 });
    await confirm.click();
    await expect(inbox.getByRole('alert')).toHaveText(m.inbox.confirmError);
    expect((await item.ref.get()).get('confirmedAt')).toBeNull();
    await confirm.click();
    await expect(inbox).toBeHidden();
    expect((await item.ref.get()).get('confirmedAt')).toBeTruthy();
    await page.reload();
    await expect(reopen).toBeVisible();
    await expect(inbox).toBeHidden();
    await reopen.click();
    await expect(inbox.getByRole('link')).toHaveAttribute('href', link);

    // A new message must start at the top even if the first button is below a long body.
    const longTitle = 'A'.repeat(80);
    await mailbox.doc(randomUUID()).create({
      title: longTitle,
      body: 'YTTM '.repeat(400),
      link: '',
      createdAt: new Date(),
      confirmedAt: null,
    });
    await page.reload();
    await expect(inbox.getByRole('heading', { name: longTitle })).toBeInViewport();
    await expect(confirm).toBeInViewport();
    await inbox.getByRole('button', { name: m.inbox.list, exact: true }).click();
    await expect(inbox.getByText(m.inbox.pending, { exact: true })).toBeVisible();
    await inbox.getByRole('button', { name: new RegExp(title) }).click();
    await expect(inbox.getByRole('link')).toHaveAttribute('href', link);

    await admin.goto(`${baseURL}/${locale}/admin`);
    await open.click();
    await composer.getByRole('button', { name: a.history }).click();
    const coffee = composer.getByRole('button').filter({ hasText: title });
    await expect(coffee.getByText(m.inbox.confirmed, { exact: true })).toBeVisible();
    const otherMessage = composer.getByRole('button').filter({ hasText: longTitle });
    await expect(otherMessage.getByText(m.inbox.pending, { exact: true })).toBeVisible();
  } finally {
    await admin.context().close();
  }
});
