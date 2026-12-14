import { expect, test, type Page } from '@playwright/test'
import { chart, chartAnglesText, anglesText, counts, domains } from '../src/core/chemistry'
import { modes, type Mode } from '../src/core/options'
import { tableVariants } from '../src/core/validation'
import { storageKey, type Progress } from '../src/core/progress'
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const open = async (page: Page, mode: Mode) => {
  await button(page, 'Practice').click()
  await page
    .getByRole('button', { name: new RegExp('^' + modes[mode][0]) })
    .first()
    .click()
}
const data = (page: Page): Promise<Progress> =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), storageKey)
const snap = async (page: Page, key: string) => {
  if (process.env.VISUAL) await page.screenshot({ path: '/tmp/vsepr' + key + '.png', fullPage: true })
}
const faults: string[] = []
test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => faults.push(e.message))
  await page.goto('/')
  await expect(page.locator('.heat button')).toHaveCount(15)
})
test.afterEach(() => expect(faults.splice(0)).toEqual([]))
for (const mode of [
  'choice',
  'recall',
  'visual',
  'build',
  'angles',
  'reverse',
  'formula',
  'weak',
] as const) {
  test('completes ' + mode + ' and saves it', async ({ page }) => {
    await open(page, mode)
    await page.getByLabel('Questions', { exact: true }).fill('1')
    await button(page, 'Start session').click()
    await expect(page.locator('.question')).toBeVisible()
    await snap(page, mode)
    if (mode === 'recall' || mode === 'angles') {
      await page.getByLabel('Your answer').fill(mode === 'recall' ? 'linear' : '180')
      await page.keyboard.press('Enter')
    } else if (mode === 'reverse') {
      await page.keyboard.press('1')
      await button(page, 'Check').click()
    } else if (mode === 'build') {
      await button(page, '6').click()
      for (let i = 1; i <= 6; i++)
        await page.getByRole('button', { name: new RegExp('Position ' + i + ', empty') }).press('Space')
      await button(page, 'Check').click()
    } else {
      if (mode === 'formula') await button(page, 'Lewis hint').click()
      await page.keyboard.press('1')
    }
    await expect(page.locator('.feedback')).toBeVisible()
    await page.keyboard.press('Enter')
    await expect(page.locator('.results')).toBeVisible()
    await snap(page, mode + 'Result')
    await page.reload()
    const p = await data(page)
    expect(p.history.length).toBe(1)
    expect(p.sessions[0].mode).toBe(mode)
    await expect(page.getByText('Continue studying')).toBeVisible()
  })
}
for (const variant of tableVariants)
  test('grades ' + variant, async ({ page }) => {
    await open(page, 'table')
    await page.getByLabel('Table format').selectOption({ label: variant })
    await button(page, 'Start session').click()
    const inputs = page.locator('.labcell input')
    if (variant === 'Drag and drop') {
      await button(page, 'Linear').dragTo(page.locator('.labcell button').first())
      await expect(page.locator('.labcell.correct')).toHaveCount(1)
      await button(page, 'Bent').click()
      await button(page, '3 domains, 1 lone pairs').click()
      await expect(page.locator('.labcell.correct')).toHaveCount(2)
    } else if (variant === 'Missing cells') {
      await expect(inputs).toHaveCount(8)
      await inputs.first().fill('x')
    } else {
      for (const g of chart)
        await page
          .getByLabel(g.total + ' domains, ' + g.pairs + ' lone pairs', { exact: true })
          .fill(
            variant === 'IB chart angles'
              ? chartAnglesText(g).replace('≪', '<<')
              : variant === 'Bond angles'
                ? anglesText(g.angles)
                : g.chartName,
          )
      if (variant === 'Complete mastery') await fillHeaders(page)
    }
    await button(page, 'Check answers').click()
    await snap(page, variant)
    if (['Drag and drop', 'Missing cells'].includes(variant)) {
      await page.getByText(/Retry incorrect/).click()
      await expect(page.locator('.labcell.active')).toHaveCount(variant === 'Missing cells' ? 8 : 13)
      await button(page, 'Check answers').click()
    } else await expect(page.locator('.labfooter')).toContainText('100% accuracy')
    await button(page, 'View results').click()
    await expect(page.locator('.results')).toBeVisible()
  })
async function fillHeaders(page: Page) {
  for (const n of counts) {
    await page.getByLabel(n + ' domains, Electron geometry').fill(domains[n].name)
    await page.getByLabel(n + ' domains, Domain angles').fill(anglesText(domains[n].angles))
  }
}
test('end-to-end final exam, no hints or early feedback', async ({ page }) => {
  await open(page, 'exam')
  await button(page, 'Begin exam').click()
  await expect(page.locator('.table-grid input')).toHaveCount(25)
  await fillHeaders(page)
  for (const g of chart)
    await page.getByLabel(g.total + ' domains, ' + g.pairs + ' lone pairs', { exact: true }).fill(g.name)
  await snap(page, 'final')
  await button(page, 'Submit & continue').click()
  for (let i = 0; i < 18; i++) {
    await expect(page.locator('.progress-caption')).toContainText(i + 1 + ' / 18')
    await expect(page.locator('.feedback,.hint')).toHaveCount(0)
    if (i % 6 === 4) {
      await page.keyboard.press('1')
      await button(page, 'Submit').click()
    } else {
      await page.getByLabel('Your answer').fill('linear')
      await page.keyboard.press('Enter')
    }
  }
  await expect(page.locator('.results')).toBeVisible()
  const p = await data(page)
  expect(p.sessions[0].total).toBe(43)
  expect(p.history.slice(0, 25).every((a) => a.ok)).toBe(true)
  expect(p.history.some((a) => a.hint)).toBe(false)
  expect(new Set(p.history.map((a) => a.skill)).size).toBe(6)
})
test('speed challenge uses the clock and scores', async ({ page }) => {
  await page.clock.install()
  await open(page, 'speed')
  await button(page, '30s').click()
  await button(page, 'Start session').click()
  await page.keyboard.press('2')
  await page.clock.fastForward(1600)
  await expect(page.locator('.progress-caption')).toContainText('Question 2')
  await page.clock.fastForward(30000)
  await expect(page.locator('.results')).toBeVisible()
  await expect(page.getByText(/Personal best/)).toBeVisible()
})
test('reference model can rotate, change shape, switch views and start targeted practice', async ({
  page,
}) => {
  await button(page, 'Reference').click()
  await page.getByText('Tetrahedral', { exact: true }).last().click()
  await button(page, 'Add lone pair').click()
  await expect(page.getByRole('dialog').locator('h1')).toHaveText('Trigonal Pyramid')
  for (const name of ['Lone pairs', 'Atom labels', 'Domain arrangement', 'Bond angles', 'Auto-rotate'])
    await page.getByRole('switch', { name }).click()
  await button(page, 'Reset camera').click()
  await button(page, '2D').click()
  await expect(page.locator('dialog .interactive')).toHaveCount(0)
  await button(page, '3D').click()
  await button(page, 'Practice AX₃E').click()
  await expect(page.locator('.context')).toContainText('3 bonding domains and 1 lone pair')
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').getByText('End session', { exact: true }).click()
  await expect(page.locator('nav')).toBeVisible()
})
test('delayed feedback saves a mistake, which can be practiced again', async ({ page }) => {
  await open(page, 'recall')
  await page.getByLabel('Questions', { exact: true }).fill('1')
  await page.getByRole('switch', { name: 'Immediate feedback' }).click()
  await button(page, 'Start session').click()
  await page.getByLabel('Your answer').fill('not a shape')
  await page.keyboard.press('Enter')
  await expect(page.locator('.results')).toBeVisible()
  await button(page, 'Mistakes').click()
  await page.locator('summary').click()
  await expect(page.locator('dd').first()).toHaveText('not a shape')
  await button(page, 'Practice again').click()
  await expect(page.locator('.answer-input')).toBeVisible()
})
test('phone overview and study work without page overflow', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 })
  for (const name of ['Reference', 'Practice', 'Mistakes', 'Overview', 'Start studying']) {
    await button(page, name).click()
    expect(await page.evaluate(() => document.body.scrollWidth <= window.innerWidth)).toBe(true)
  }
  await page.keyboard.press('1')
  await snap(page, 'phone')
  await expect(page.locator('.feedback')).toBeVisible()
})
test('guided multiple choice keeps shortcut labels in sync and repeats misses later', async ({
  page,
}) => {
  await button(page, 'Practice').click()
  await button(page, 'Learn the basics').click()
  await page.getByLabel('Questions', { exact: true }).fill('4')
  await button(page, 'Start session').click()
  await expect(page.locator('.choices button')).toHaveCount(4)
  const initial = await page.locator('.context').innerText()
  await button(page, 'Skip').click()
  await page.keyboard.press('Enter')
  for (let i = 1; i <= 2; i++) {
    const selected = await page.locator('.choices button').nth(i).innerText()
    await page.keyboard.press(String(i + 1))
    expect(selected).toContain((await data(page)).history[i].response)
    await page.keyboard.press('Enter')
  }
  await expect(page.locator('.context')).toHaveText(initial)
})
test('complete mastery lets the learner retry only the missed header', async ({ page }) => {
  await open(page, 'table')
  await page.getByLabel('Table format').selectOption({ label: 'Complete mastery' })
  await button(page, 'Start session').click()
  await fillHeaders(page)
  await page.getByLabel('5 domains, Domain angles').fill('90')
  for (const g of chart)
    await page.getByLabel(g.total + ' domains, ' + g.pairs + ' lone pairs', { exact: true }).fill(g.name)
  await button(page, 'Check answers').click()
  await button(page, 'Retry incorrect (1)').click()
  await expect(page.locator('.table-grid input')).toHaveCount(1)
  await page.getByLabel('5 domains, Domain angles').fill('120, 180, 90')
  await button(page, 'Check answers').click()
  await expect(page.locator('.labfooter')).toContainText('100% accuracy')
})
test('a touch user can construct seesaw with an alternative equatorial pair', async ({ browser }) => {
  const page = await browser.newPage({ hasTouch: true, viewport: { width: 390, height: 844 } })
  await page.goto('/')
  await open(page, 'build')
  await page.locator('summary').tap()
  await button(page, 'Clear selection').tap()
  await page.locator('.pick').filter({ hasText: 'Seesaw' }).tap()
  await button(page, 'Start session').tap()
  await button(page, '5').tap()
  for (const i of [1, 2, 4, 5])
    await page.getByRole('button', { name: new RegExp('Position ' + i + ', empty') }).tap()
  await page.getByRole('button', { name: /Lone pair 0/ }).tap()
  await page.getByRole('button', { name: /Position 3, empty/ }).tap()
  await button(page, 'Check').tap()
  await expect(page.locator('.feedback.pass')).toBeVisible()
  await page.close()
})
test('timed recall stops automatically and local preferences persist', async ({ page }) => {
  await page.clock.install()
  await button(page, 'Settings').click()
  await page.getByRole('switch', { name: 'Reduce motion' }).click()
  await button(page, 'Close').click()
  await open(page, 'recall')
  await page.getByLabel('Time limit').selectOption('60')
  await button(page, 'Start session').click()
  await page.getByLabel('Your answer').fill('Bent')
  await page.keyboard.press('Enter')
  await page.clock.fastForward(61000)
  await expect(page.locator('.results')).toContainText('9 unanswered')
  await page.reload()
  await expect(page.locator('body')).toHaveClass('reduced')
})
test('table keyboard navigation accepts synonyms and supports reset', async ({ page }) => {
  await open(page, 'table')
  await page.getByLabel('Table format').selectOption({ label: 'Blank table' })
  await button(page, 'Start session').click()
  await page.getByLabel('2 domains, 0 lone pairs').focus()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.type('angular')
  await page.keyboard.press('Enter')
  await expect(page.locator('.labcell.correct')).toHaveCount(1)
  await button(page, 'Reset table').click()
  await page.locator('dialog').getByText('Reset table', { exact: true }).click()
  await expect(page.locator('.labcell.correct')).toHaveCount(0)
  await expect(page.locator('.labfooter')).toContainText('0 / 15')
})

test('reference uses the IB sheet and keeps ideal angles available', async ({ page }) => {
  await page.goto('/#reference')
  const cells = page.locator('.sheet button')
  await expect(cells).toHaveCount(15)
  for (const [index, g] of chart.entries()) {
    const cell = cells.nth(index)
    await expect(cell.locator('b')).toHaveText(g.chartName)
    await expect(cell.locator('[data-site=atom]')).toHaveCount(g.bonds)
    await expect(cell.locator('[data-site=pair] circle')).toHaveCount(2 * g.pairs)
    expect([...new Set(await cell.locator('.angle-mark').allTextContents())]).toEqual(g.chartAngles)
  }
  await cells.nth(5).click()
  await expect(page.getByRole('dialog')).toContainText('≪109°')
  await expect(page.getByRole('dialog')).toContainText('109.5°')
  await button(page, 'Close').click()
  await button(page, '3D models').click()
  await expect(page.locator('.reference-grid .molecule')).toHaveCount(15)
  await button(page, 'IB HL chart').click()
  await button(page, 'Practice chart').click()
  await button(page, 'Start session').click()
  await expect(page.locator('.labcell .chart-diagram')).toHaveCount(15)
})
test('a chart-angle miss is retried as a chart angle', async ({ page }) => {
  await open(page, 'table')
  await page.getByLabel('Table format').selectOption({ label: 'IB chart angles' })
  await button(page, 'Start session').click()
  for (const g of chart)
    await page
      .getByLabel(g.total + ' domains, ' + g.pairs + ' lone pairs', { exact: true })
      .fill(g.id === '4-2' ? '<109' : chartAnglesText(g))
  await button(page, 'Check answers').click()
  await button(page, 'Retry incorrect (1)').click()
  await expect(page.locator('.labcell input')).toHaveCount(1)
  await page.locator('.labcell input').fill('<<109')
  await button(page, 'Check answers').click()
  await expect(page.locator('.labfooter')).toContainText('100% accuracy')
})
