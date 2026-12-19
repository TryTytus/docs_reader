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
    await w.locator('.docs button').filter({ hasText: 'Library Reference' }).click()
    await w.getByRole('button', { name: 'Text Processing Services', exact: true }).click()
    await w.getByRole('button', { name: 're — Regular expression operations', exact: true }).click()
    const syntax = w.getByRole('button', { name: 'Regular expression syntax', exact: true })
    await syntax.click()
    const special = w.getByRole('button', { name: 'Special characters', exact: true })
    await special.waitFor()
    const syntaxRow = w.locator('.chapter-head').filter({ has: syntax })
    await w.getByRole('checkbox', { name: 'Ukończono Special characters', exact: true }).click()
    assert.equal(await syntaxRow.getByRole('checkbox').getAttribute('aria-checked'), 'mixed')
    await w.getByRole('button', { name: 'Ukryj Regular expression syntax', exact: true }).click()
    await syntax.waitFor({ state: 'hidden' })
    await w.getByRole('button', { name: 'Tylko widoczne', exact: true }).click()
    await w.getByRole('menuitem', { name: 'Wszystkie', exact: true }).click()
    await special.waitFor()
    assert.equal(await syntaxRow.locator('.fraction').textContent(), '25%')
    await w.getByRole('button', { name: 'Wszystkie', exact: true }).click()
    await w.getByRole('menuitem', { name: 'Tylko widoczne', exact: true }).click()
    await special.waitFor({ state: 'hidden' })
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
    await w.locator('.docs button').filter({ hasText: 'Library Reference' }).click()
    await w.getByRole('button', { name: 'Text Processing Services', exact: true }).click()
    await w.getByRole('button', { name: 're — Regular expression operations', exact: true }).click()
    assert.equal(
      await w.getByRole('button', { name: 'Regular expression syntax', exact: true }).count(),
      0,
    )
    await w.getByRole('button', { name: 'Tylko widoczne', exact: true }).click()
    await w.getByRole('menuitem', { name: 'Wszystkie', exact: true }).click()
    await w.getByRole('button', { name: 'Pokaż Regular expression syntax', exact: true }).click()
    await w.getByRole('button', { name: 'Regular expression syntax', exact: true }).click()
    assert.equal(
      await w
        .getByRole('checkbox', { name: 'Ukończono Special characters', exact: true })
        .getAttribute('aria-checked'),
      'true',
    )
    await w.locator('.docs button').filter({ hasText: 'PostgreSQL19' }).first().click()
    await w.locator('.topic.checked .marked').waitFor()
    await w.locator('.banner button').click()
    assert.equal(await w.locator('article h1').innerText(), 'Klient i serwer')
    await w.getByText('Zakładki').click()
    await w.locator('.matches button').first().click()
    assert.equal(await w.locator('article h1').innerText(), 'Instalacja PostgreSQL')
    await w.locator('.reader .return').first().click()
    await w.getByRole('button', { name: '1.3. Creating a Database', exact: true }).click()
    await w.getByRole('button', { name: 'Następna karta', exact: true }).click()
    assert.equal(await w.locator('.reader-title .fraction').textContent(), '50%')
    await w.locator('.reader .return').first().click()
    assert.equal(
      await w
        .locator('.topic')
        .filter({ hasText: 'Creating a Database' })
        .locator('.fraction')
        .textContent(),
      '50%',
    )
  })
  console.log('OK: konto, czytnik, źródło, import, zakładki, postęp, cel i ponowne uruchomienie')
} finally {
  await rm(dir, { recursive: true, force: true })
}
