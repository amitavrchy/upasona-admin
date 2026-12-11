import { expect, test, type Page } from '@playwright/test';
import { ADMIN_EMAIL, apiCall, signIn, signInAsStaff } from './helpers';

const run = Date.now().toString(36);

test.describe.serial('console', () => {
  // One super-admin sign-in for the whole run keeps OTP requests under the API's rate limit.
  let admin: Page;
  test.beforeAll(async ({ browser }) => {
    admin = await browser.newPage();
    await signInAsStaff(admin, ADMIN_EMAIL);
  });
  test.afterAll(async () => admin?.close());

  test('redirects to sign-in without a session', async ({ page }) => {
    await page.goto('/upasona/schedule');
    await expect(page).toHaveURL(/\/login\?next=%2Fupasona%2Fschedule/);
  });

  test('super admin: dashboard, CSV import, review to publish', async () => {
    const page = admin;
    await page.goto('/');

    // Dashboard renders its charts and the accessible table view.
    await expect(page.getByRole('region', { name: 'Daily active users' })).toBeVisible();
    const dau = page.getByRole('region', { name: 'Daily active users' });
    await dau.getByRole('button', { name: 'Show table' }).click();
    await expect(dau.getByRole('columnheader', { name: 'Active users' })).toBeVisible();

    // CSV import: dry run reports every row, then the import writes them.
    await page.goto('/c/forum/moderation-terms');
    await page.getByRole('button', { name: 'Import' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Or paste').fill(`pattern,kind,category,action\ne2e-${run}-one,keyword,spam,review\ne2e-${run}-two,keyword,spam,block\n`);
    await dialog.getByRole('button', { name: 'Check rows' }).click();
    await expect(dialog.getByText('All 2 rows are valid')).toBeVisible();
    await dialog.getByRole('button', { name: /^Import 2 rows$/ }).click();
    await expect(page.getByText('Imported 2 rows')).toBeVisible();
    const terms = await apiCall<{ items: { id: string; pattern: string }[] }>(page.request, 'GET', `/admin/forum/moderation-terms?q=e2e-${run}`);
    expect(terms.items.map((t) => t.pattern).sort()).toEqual([`e2e-${run}-one`, `e2e-${run}-two`]);
    for (const t of terms.items) await apiCall(page.request, 'DELETE', `/admin/forum/moderation-terms/${t.id}`);

    // A broken row blocks the whole import.
    await page.reload();
    await page.getByRole('button', { name: 'Import' }).click();
    await page.getByRole('dialog').getByLabel('Or paste').fill('pattern,category\nx,not-a-category\n');
    await page.getByRole('dialog').getByRole('button', { name: 'Check rows' }).click();
    await expect(page.getByRole('dialog').getByText('1 rows need fixing')).toBeVisible();
    await expect(page.getByRole('dialog').getByRole('button', { name: /^Import/ })).toBeDisabled();
    await page.keyboard.press('Escape');

    // Review workflow: draft → review → approved → published, through the rail.
    const item = await apiCall<{ id: string }>(page.request, 'POST', '/admin/daily/motivation', {
      kind: 'quote',
      body: { bn: `পরীক্ষা ${run}`, en: `E2E motivation ${run}` },
      license: 'CC-BY-SA-4.0',
    });
    await page.goto(`/c/daily/motivation/${item.id}`);
    const rail = page.getByRole('region', { name: 'Workflow' });
    await rail.getByRole('button', { name: 'Send for review' }).click();
    await expect(page.getByText('Send for review done')).toBeVisible();

    // It now waits in the cross-module review queue.
    await page.goto('/review');
    await expect(page.getByRole('link', { name: new RegExp(`E2E motivation ${run}`) })).toBeVisible();
    await page.getByRole('link', { name: new RegExp(`E2E motivation ${run}`) }).click();

    await rail.getByRole('button', { name: 'Approve' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Approve' }).click();
    await expect(page.getByText('Approve done')).toBeVisible();
    await rail.getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Publish' }).click();
    await expect(page.getByText('Publish done')).toBeVisible();
    await expect(rail.locator('.rail-step.current')).toContainText('Published');

    const live = await apiCall<{ status: string }>(page.request, 'GET', `/admin/daily/motivation/${item.id}`);
    expect(live.status).toBe('published');
    // Clean up: unpublish then delete.
    await apiCall(page.request, 'POST', `/admin/daily/motivation/${item.id}/transition`, { to: 'draft', note: 'e2e cleanup' });
    await apiCall(page.request, 'DELETE', `/admin/daily/motivation/${item.id}`);
  });

  test('roles: non-staff refused, editor denied a module it lacks', async ({ browser }) => {
    const email = `e2e-editor-${run}@upasona.local`;

    // 1. A plain app account cannot enter the console.
    const guest = await browser.newPage();
    await signIn(guest, email);
    await expect(guest.locator('.error-box')).toContainText('no staff role');
    await guest.close();

    // 2. A super admin makes that account an editor.
    const users = await apiCall<{ id: string; email: string }[]>(admin.request, 'GET', `/admin/users?q=${encodeURIComponent(email)}`);
    expect(users).toHaveLength(1);
    await apiCall(admin.request, 'PATCH', `/admin/users/${users[0].id}`, { role: 'editor' });

    // 3. The editor works with content but cannot see or use roles and permissions.
    const editor = await browser.newPage();
    await signInAsStaff(editor, email);
    const nav = editor.getByRole('navigation');
    await expect(nav.getByRole('link', { name: 'Daily mantras' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Roles and permissions' })).toHaveCount(0);
    await editor.goto('/roles');
    await expect(editor.getByRole('heading', { name: 'No access' })).toBeVisible();
    const denied = await editor.request.get('/api/proxy/admin/rbac/matrix');
    expect(denied.status()).toBe(403);
    await editor.goto('/c/daily/mantras');
    await expect(editor.getByRole('heading', { name: 'Daily mantras', level: 1 })).toBeVisible();

    // Clean up: the account goes back to a plain user and is disabled.
    await apiCall(admin.request, 'PATCH', `/admin/users/${users[0].id}`, { role: 'user', disabled: true });
    await editor.close();
  });
});
