import { expect, test, type Locator, type Page } from '@playwright/test'
import { byId } from '../src/core/chemistry'
import { solution, depths, type Mark } from '../src/core/drawing'
import { storageKey, type Progress } from '../src/core/progress'

const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const progress = (p: Page): Promise<Progress> =>
  p.evaluate((key) => JSON.parse(localStorage.getItem(key)!), storageKey)
async function point(svg: Locator, x: number, y: number) {
  return svg.evaluate(
    (s, xy) => {
      const { x, y } = new DOMPoint(...xy).matrixTransform((s as SVGSVGElement).getScreenCTM()!)
      return { x, y }
    },
    [x, y],
  )
}
async function stroke(page: Page, svg: Locator, x: number, y: number, u: number, v: number) {
  const a = await point(svg, x, y)
  const b = await point(svg, u, v)
  await page.mouse.move(a.x, a.y)
  await page.mouse.down()
  await page.mouse.move(b.x, b.y, { steps: 7 })
  await page.mouse.up()
}
async function aim(page: Page, m: Mark) {
  const angle = (m.angle * Math.PI) / 180
  const pos = await point(page.locator('.drawing-pad'), Math.cos(angle) * 124, Math.sin(angle) * 124)
  await page.keyboard.press(String(depths.indexOf(m.depth) + 1))
  await page.keyboard.press(m.end === 'atom' ? 'x' : 'l')
  await page.mouse.click(pos.x, pos.y)
}
async function choose(page: Page, level: string) {
  await page.goto('/#drawing')
  await button(page, level).click()
  await page.locator('details summary').filter({ hasText: 'Specific geometries' }).click()
  await button(page, 'Clear selection').click()
  await page.locator('button.pick').filter({ hasText: 'Tetrahedral' }).click()
  await page.getByLabel('Diagrams').fill('1')
  await button(page, 'Start session').click()
}
test('trace the edges, fill the wedge, draw separate crossbars and inspect depth', async ({ page }) => {
  await page.goto('/#drawing')
  await button(page, 'Start session').click()
  await button(page, 'Wedge lesson').click()
  const lesson = page.getByRole('dialog')
  const svg = lesson.locator('svg.trace')
  await button(page, 'Side view').click()
  await expect(lesson.getByText(/X sits in front/)).toBeVisible()
  await lesson.getByRole('button', { name: 'Dashed wedge' }).click()
  await expect(lesson.getByText(/X sits behind/)).toBeVisible()
  await button(page, 'Trace stroke').click()
  await lesson.getByRole('button', { name: 'Solid wedge' }).click()
  await stroke(page, svg, 70, 92, 250, 130)
  await expect(lesson.getByText(/Trace the highlighted/)).toBeVisible()
  await stroke(page, svg, 70, 92, 250, 54)
  await stroke(page, svg, 70, 92, 250, 130)
  await stroke(page, svg, 250, 54, 250, 130)
  const fill = await point(svg, 210, 92)
  await page.mouse.click(fill.x, fill.y)
  await expect(lesson.getByText('Complete', { exact: true })).toBeVisible()
  await lesson.locator('footer .primary').click()
  await button(page, 'Flip').click()
  for (let i = 0; i < 6; i++) {
    const x = 320 - (78 + i * 34)
    await stroke(page, svg, x, 86 - i * 6.4, x, 98 + i * 6.4)
  }
  await expect(lesson.getByText('Complete', { exact: true })).toBeVisible()
  await lesson.locator('footer .primary').click()
  await stroke(page, svg, 250, 92, 70, 92)
  await lesson.locator('footer .primary').click()
  await expect(lesson).toHaveCount(0)
  await expect(page.locator('.drawing-pad [data-depth]')).toHaveCount(0)
})
test('complete 15 guided diagrams with pointer and keyboard, correcting a wrong wedge', async ({
  page,
}) => {
  await page.goto('/')
  await button(page, 'Practice').click()
  await page.getByRole('button', { name: /^Diagram drawing/ }).click()
  await button(page, 'Start session').click()
  const pad = page.locator('.drawing-pad')
  await page.keyboard.press('2')
  await stroke(page, pad, 0, 0, 0, -122)
  await expect(page.getByText('Correct top · Line to X')).toBeVisible()
  await button(page, 'Undo').click()
  await expect(pad.locator('[data-depth]')).toHaveCount(0)
  await button(page, 'Redo').click()
  await expect(pad.locator('[data-depth]')).toHaveCount(1)
  await button(page, 'Reset diagram').click()
  await page.keyboard.press('1')
  await stroke(page, pad, 0, 0, 0, -122)
  await expect(page.locator('.draw-edit')).toContainText('1 / 4')
  for (let i = 0; i < 15; i++) {
    const axe = await page.locator('.drawing-heading h1 span').innerText()
    const g = Object.values(byId).find((g) => g.axe === axe)!
    const ordered = solution(g).sort((a, b) => depths.indexOf(a.depth) - depths.indexOf(b.depth))
    await pad.focus()
    for (const m of ordered.slice(i === 0 ? 1 : 0)) {
      await page.keyboard.press(String(depths.indexOf(m.depth) + 1))
      await page.keyboard.press(m.end === 'atom' ? 'x' : 'l')
      await page.keyboard.press('Space')
    }
    await button(page, 'Check diagram').click()
    await expect(page.getByText('Correct diagram')).toBeVisible()
    await button(page, i === 14 ? 'See results' : 'Next diagram').click()
  }
  const data = await progress(page)
  expect(data.sessions[0].right).toBe(15)
  expect(new Set(data.history.map((a) => a.id)).size).toBe(15)
  expect(data.history.every((a) => a.hint && a.skill === 'drawing')).toBe(true)
})
test('repair a gap and a misplaced stroke', async ({ page }) => {
  await choose(page, 'Repair')
  const pad = page.locator('.drawing-pad')
  await expect(pad.locator('[data-depth]')).toHaveCount(3)
  await button(page, 'Hint').click()
  for (const m of solution(byId['4-0'])) await aim(page, m)
  await button(page, 'Check diagram').click()
  await button(page, 'See results').click()
  const data = await progress(page)
  expect(data.history[0]).toMatchObject({ ok: true, hint: true, drawingLevel: 'Standard' })
  await button(page, 'Try from memory').click()
  await expect(page.getByText('From memory · 1 of 1')).toBeVisible()
  await expect(page.locator('.drawing-heading h1')).toContainText('Tetrahedral')
  await expect(pad.locator('[data-depth]')).toHaveCount(0)
})
test('changing one tool preserves the other part of a mark in the preview and after placement', async ({
  page,
}) => {
  await choose(page, 'From memory')
  const pad = page.locator('.drawing-pad')
  const top = await point(pad, 0, -124)
  const right = await point(pad, 124, 0)
  const strokes = page.locator('.stroke-buttons button')
  const ends = page.locator('.draw-ends button')
  const mark = (depth: string, end: string) => pad.locator(`[data-depth="${depth}"][data-end="${end}"]`)
  await page.mouse.click(top.x, top.y)
  await ends.last().click()
  await page.mouse.click(right.x, right.y)
  await strokes.nth(1).click()
  await expect(ends.last()).toHaveAttribute('aria-pressed', 'true')
  await page.mouse.move(top.x, top.y)
  await page.mouse.down()
  await expect(mark('front', 'atom')).toHaveCount(1)
  await page.mouse.up()
  await expect(mark('front', 'atom')).toHaveCount(1)
  await expect(mark('line', 'pair')).toHaveCount(1)
  await ends.first().click()
  await expect(strokes.nth(1)).toHaveAttribute('aria-pressed', 'true')
  await page.mouse.click(right.x, right.y)
  await expect(mark('line', 'atom')).toHaveCount(1)
  await expect(mark('front', 'atom')).toHaveCount(1)
  await button(page, 'Undo').click()
  await expect(mark('line', 'pair')).toHaveCount(1)
  await button(page, 'Redo').click()
  await expect(mark('line', 'atom')).toHaveCount(1)
  // Choosing both tools explicitly still replaces both parts together.
  await page.keyboard.press('l')
  await page.keyboard.press('3')
  await page.mouse.click(top.x, top.y)
  await expect(mark('back', 'pair')).toHaveCount(1)
})
test('draw from memory, save the first attempt, correct it and retry from the notebook', async ({
  page,
}) => {
  await choose(page, 'From memory')
  await expect(page.locator('.draw-guide')).toHaveCount(0)
  const rotated = solution(byId['4-0']).map((m) => ({ ...m, angle: m.angle + 47 }))
  for (const m of rotated) await aim(page, m.depth === 'front' ? { ...m, depth: 'line' } : m)
  await button(page, 'Check diagram').click()
  await expect(page.getByText('3 of 4 sites correct')).toBeVisible()
  await button(page, 'Show chart').click()
  await expect(page.locator('.draw-instruction .chart-diagram')).toBeVisible()
  await aim(page, rotated[2])
  await button(page, 'Check again').click()
  await expect(page.getByText('Diagram corrected')).toBeVisible()
  await button(page, 'See results').click()
  const data = await progress(page)
  expect(data.history).toHaveLength(1)
  expect(data.history[0]).toMatchObject({ ok: false, skill: 'drawing', drawingLevel: 'Advanced' })
  await page.reload()
  await button(page, 'Mistakes').click()
  await page.locator('.reviews summary').first().click()
  await expect(page.locator('.review-drawings svg')).toHaveCount(2)
  await button(page, 'Practice again').click()
  await expect(page.getByText('From memory · 1 of 1')).toBeVisible()
  for (const m of rotated) await aim(page, m)
  await button(page, 'Check diagram').click()
  await expect(page.getByText('Correct diagram')).toBeVisible()
})
test.describe('touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 375, height: 786 } })
  test('repeat stroke edits across atoms and lone pairs by touch', async ({ page }) => {
    await choose(page, 'Guided')
    const pad = page.locator('.drawing-pad')
    const top = await point(pad, 0, -124)
    const right = await point(pad, 116, 42)
    const strokes = page.locator('.stroke-buttons button')
    const ends = page.locator('.draw-ends button')
    await strokes.nth(1).tap()
    await page.touchscreen.tap(top.x, top.y)
    await ends.last().tap()
    await page.touchscreen.tap(right.x, right.y)
    await strokes.last().tap()
    await page.touchscreen.tap(top.x, top.y)
    await page.touchscreen.tap(right.x, right.y)
    await expect(pad.locator('[data-depth="back"][data-end="atom"]')).toHaveCount(1)
    await expect(pad.locator('[data-depth="back"][data-end="pair"]')).toHaveCount(1)
    await strokes.first().tap()
    await page.touchscreen.tap(top.x, top.y)
    await ends.first().tap()
    await page.touchscreen.tap(right.x, right.y)
    await expect(pad.locator('[data-depth="back"][data-end="atom"]')).toHaveCount(1)
    await expect(pad.locator('[data-depth="line"][data-end="atom"]')).toHaveCount(1)
  })
  test('open from a chart cell and place each bond by touch', async ({ page }) => {
    await page.goto('/#reference')
    await page.locator('.sheet button').filter({ hasText: 'Tetrahedral' }).first().tap()
    await button(page, 'Draw AX₄').tap()
    for (const key of ['Line', 'Line', 'Solid wedge', 'Dashed wedge']) {
      await page.locator('.stroke-buttons button').filter({ hasText: key }).tap()
      await page.locator('.draw-guide.current circle').last().tap()
    }
    await button(page, 'Check diagram').tap()
    await expect(page.getByText('Correct diagram')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await button(page, 'See results').tap()
    expect((await progress(page)).history[0].ok).toBe(true)
  })
})

test('credits the reported tetrahedron on submission and corrects a prior false miss on reload', async ({
  page,
}) => {
  await choose(page, 'From memory')
  for (const m of [
    { angle: 276, depth: 'line' },
    { angle: 173, depth: 'line' },
    { angle: 87, depth: 'front' },
    { angle: 29, depth: 'back' },
  ] as const)
    await aim(page, { ...m, end: 'atom' })
  await button(page, 'Check diagram').click()
  await expect(page.getByText('Correct diagram')).toBeVisible()
  await button(page, 'See results').click()
  const data = await progress(page)
  data.history[0].ok = false
  data.sessions[0].right = 0
  await page.evaluate(
    ([key, json]) => localStorage.setItem(key, json),
    [storageKey, JSON.stringify(data)],
  )
  await page.reload()
  await expect.poll(async () => (await progress(page)).sessions[0].right).toBe(1)
  expect((await progress(page)).history[0].ok).toBe(true)
  await button(page, 'Mistakes').click()
  await expect(page.getByText('No mistakes yet')).toBeVisible()
})
