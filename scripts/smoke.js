import { _electron } from 'playwright'
import { mkdtemp, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'

const dir = await mkdtemp(join(tmpdir(), 'docpath-smoke-'))
const binary = process.argv[2]
const options = binary ? { executablePath: resolve(binary), args: [] } : { args: ['.'] }
options.args.push('--user-data-dir=' + dir)
const errors = []
async function run(check) {
  const app = await _electron.launch(options)
  try {
    const w = await app.firstWindow()
    w.setDefaultTimeout(15000)
    w.on('pageerror', (e) => errors.push(e.message))
    await w.locator('.banner').waitFor()
    assert.equal(await w.evaluate(() => window.reader.account()), null)
    await check(w)
    assert.deepEqual(errors, [])
  } finally {
    await app.close()
  }
}
try {
  await run(async (w) => {
    await w.locator('.topic .icon').first().click()
    await w.locator('.banner button').click()
    await w.locator('article').waitFor()
    await w.getByText('Tekst źródłowy').click()
    await w.locator('pre.source').waitFor()
    assert.match(await w.locator('pre.source').textContent(), /PGHOST/)
    await w.getByText('Karty', { exact: true }).click()
    await w.locator('.actions .primary').click()
    await w.locator('.reader .return').first().click()
    await w.getByText('Cel dzienny').click()
    await w.locator('form input').first().fill('9')
    await w.getByText('Zapisz cel').click()
    await w.getByText('1 z 9 kart').waitFor()
    await w.locator('.docs button').nth(1).click()
    await w.locator('.banner button').click()
    await w.locator('.gate').waitFor()
    await w.locator('.finder').click()
    await w.locator('input[placeholder^="Wyszukaj"]').fill('Error Handling Functions')
    await w.locator('.matches button').first().click()
    await w.locator('.subtopics').waitFor()
    await w.locator('.subtopics button:not(.return)').first().click()
    await w.locator('.gate').waitFor()
    await w.locator('.docs button').first().click()
    await w.getByText('Dodaj dokumentację').click()
    await w.locator('input[name=name]').fill('PostgreSQL 18')
    await w.locator('input[name=url]').fill('https://www.postgresql.org/docs/18/tutorial-start.html')
    await w.locator('form button[type=submit]').click()
    await w.locator('h1').getByText('PostgreSQL 18').waitFor()
    assert.match(await w.locator('.content').textContent(), /Architectural Fundamentals/)
  })
  await run(async (w) => {
    await w.getByText('1 z 9 kart').waitFor()
    await w.locator('.docs button').filter({ hasText: 'PostgreSQL19' }).first().click()
    await w.locator('.topic.checked .marked').waitFor()
    await w.locator('.banner button').click()
    assert.equal(await w.locator('article h1').innerText(), 'Klient i serwer')
    await w.getByText('Zakładki').click()
    await w.locator('.matches button').first().click()
    assert.equal(await w.locator('article h1').innerText(), 'Instalacja PostgreSQL')
  })
  console.log('OK: konto, czytnik, źródło, import, zakładki, postęp, cel i ponowne uruchomienie')
} finally {
  await rm(dir, { recursive: true, force: true })
}
