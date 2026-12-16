import { expect, test } from 'bun:test'
import { chromium } from 'playwright'
import { page } from './view'
import { Contacts, contactsType } from '@mychain/contacts'
import { zeroHash } from 'viem'

test('the nano view shows and filters read-only Contacts records without exporting their sources', async () => {
  const address = '0x1111111111111111111111111111111111111111'
  const reader = await Contacts.read({
    registry: { list: async () => [{ name: 'contacts', target: address, codehash: contactsType.codehash }] },
    at: async () => ({
      address, labels: async () => ({ status: 'ok', value: ['alice', 'bob'] }),
      get: async () => ({ status: 'ok', value: { profile: address, hash: zeroHash, number: 1n, source: 'https://private.example' } }),
    }),
  })
  const html = await page(reader)
  expect(html).not.toContain('private.example')
  const browser = await chromium.launch({ channel: process.env.CI ? undefined : 'chrome' })
  try {
    const tab = await browser.newPage()
    const errors: string[] = []
    tab.on('pageerror', e => errors.push(e.message))
    await tab.setContent(html)
    await tab.locator('li').first().waitFor({ timeout: 5000 })
    expect(await tab.locator('li').count()).toBe(2)
    await tab.getByRole('searchbox').fill('BO')
    expect(await tab.locator('li').allTextContents()).toEqual(['bob' + address])
    expect(errors).toEqual([])
  } finally { await browser.close() }
}, 30_000)
