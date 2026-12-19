import { expect, test } from 'bun:test'
import { chromium } from 'playwright'
import { join } from 'node:path'

test('Contacts views follow CRUD, focus and an encrypted snapshot across restart', async () => {
  const dir = import.meta.dir
  expect(await Bun.spawn(['bun', 'serve.ts', 'build'], { cwd: dir, stderr: 'inherit' }).exited).toBe(0)
  const server = Bun.serve({ hostname: '127.0.0.1', port: 0, async fetch(req) {
    const path = new URL(req.url).pathname
    const file = Bun.file(join(dir, 'dist', path === '/' ? 'index.html' : path))
    return await file.exists() ? new Response(file) : new Response(null, { status: 404 })
  } })
  const browser = await chromium.launch({ channel: process.env.CI ? undefined : 'chrome' })
  try {
    const page = await browser.newPage()
    const errors: string[] = []
    page.on('pageerror', e => { errors.push(e.message); console.error(e.message) })
    page.setDefaultTimeout(6000)
    await page.goto(server.url.href)
    const tree = page.locator('.sidebar')
    const map = page.locator('mychain-contact-graph')
    await tree.getByText('Alice').click()
    await map.locator('h2').getByText('Alice').waitFor()
    for (const name of ['List', 'Hierarchy', 'Tree', 'Network']) {
      const tab = map.getByRole('tab', { name, exact: true })
      await tab.click()
      expect(await tab.getAttribute('aria-selected')).toBe('true')
    }
    await page.getByText('+ Add entity').click()
    await page.getByText('Choose from Contacts JSON').click()
    await page.locator('#book').setInputFiles({ name: 'book.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify([{ label: 'leon', profile: '0x' + '1'.repeat(40), source: 'https://private.invalid' }])) })
    await page.locator('#contact').selectOption({ label: 'leon' })
    expect(await page.getByLabel('Name').inputValue()).toBe('leon')
    await page.getByLabel('Name').fill('Leon')
    await page.getByText('Save entity').click()
    await tree.getByText('Leon').click()
    await map.locator('h2').getByText('Leon').waitFor()
    expect(await map.locator('code').innerText()).toContain('0x' + '1'.repeat(40))
    expect(await map.locator('#root').innerText()).not.toContain('private.invalid')
    await map.getByText('Edit').click()
    await page.getByLabel('Name').fill('Leona')
    await page.getByText('Save entity').click()
    await tree.getByText('Leona').waitFor()
    const password = async (action: string, pass = 'test-passphrase') => {
      await page.getByText(action).click()
      await page.getByLabel('Passphrase').fill(pass)
      await page.getByText('Continue').click()
    }
    await password('Save offline copy')
    await page.getByText(/Encrypted copy saved/).waitFor()
    page.once('dialog', d => d.accept())
    await map.getByText('Delete').click()
    await tree.getByText('Leona').waitFor({ state: 'detached' })
    await page.reload()
    await tree.getByText('Alice').waitFor()
    await password('Open offline', 'wrong-password')
    await page.getByText(/Could not unlock/).waitFor()
    expect(await tree.count()).toBe(0)
    await password('Open offline')
    await tree.getByText('Leona').waitFor()
    expect(await map.getByText('Edit').count()).toBe(0)
    await page.getByText('Disconnect').click()
    expect(await tree.count()).toBe(0)
    await page.goto(server.url.href + '?chainURI=https%3A%2F%2Fexample.org%2Fchains%2Fteam')
    await page.getByText('Connect wallet').waitFor()
    expect(await tree.count()).toBe(0)
    expect(errors).toEqual([])
  } finally { await browser.close(); server.stop(true) }
}, 30000)
