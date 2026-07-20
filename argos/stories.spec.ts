import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from '@playwright/test'
import { argosScreenshot } from '@argos-ci/playwright'

type StoryIndex = {
  entries: Record<string, { id: string; title: string; name: string; type: string }>
}

// The repo root has no `"type": "module"`, so this spec is loaded as CJS and
// `import.meta` is unavailable: resolve the index from `__dirname` instead.
const indexPath = join(__dirname, '../docs/storybook-static/index.json')
const index: StoryIndex = JSON.parse(readFileSync(indexPath, 'utf-8'))

const only = process.env.ARGOS_ONLY?.split(',').map((s) => s.trim())

const stories = Object.values(index.entries).filter(
  (entry) => entry.type === 'story' && (!only || only.includes(entry.id)),
)

for (const story of stories) {
  test(`${story.title} › ${story.name}`, async ({ page }) => {
    await page.goto(`/iframe.html?id=${story.id}&viewMode=story`)
    // Wait for Storybook's own render cycle: some stories render in a portal
    // and leave #storybook-root empty, so don't wait on the root itself.
    await page.waitForFunction(() => {
      const phase = (
        window as unknown as {
          __STORYBOOK_PREVIEW__?: { currentRender?: { phase?: string } }
        }
      ).__STORYBOOK_PREVIEW__?.currentRender?.phase
      return phase === 'completed' || phase === 'finished'
    })
    // Reuse the repo's own `chromatic` story parameters rather than inventing
    // new ones: `disableSnapshot` opts a story out, and `delay` is the render
    // settling time the stories already declare (300ms via CHROMATIC_PARAMETERS
    // in docs/stories/utils/parameters.ts).
    const chromatic = await page.evaluate(
      () =>
        (
          window as unknown as {
            __STORYBOOK_PREVIEW__?: {
              currentRender?: {
                story?: {
                  parameters?: {
                    chromatic?: { disableSnapshot?: boolean; delay?: number }
                  }
                }
              }
            }
          }
        ).__STORYBOOK_PREVIEW__?.currentRender?.story?.parameters?.chromatic ?? {},
    )
    test.skip(
      chromatic.disableSnapshot === true,
      'story opts out of snapshots (chromatic parameter)',
    )
    // Carousels/scrolling lists may settle on a non-deterministic offset:
    // pin every scroll position before capturing.
    await page.evaluate(() => {
      for (const el of Array.from(document.querySelectorAll('*'))) {
        if (el.scrollLeft !== 0) el.scrollLeft = 0
        if (el.scrollTop !== 0) el.scrollTop = 0
      }
    })
    // Spinners and skeletons legitimately keep aria-busy forever.
    const isLoadingState = /load(ing|er)|skeleton|spinner|progress/i.test(
      `${story.title} ${story.name}`,
    )
    if (chromatic.delay) await page.waitForTimeout(chromatic.delay)
    await argosScreenshot(page, story.id, {
      stabilize: isLoadingState ? { waitForAriaBusy: false } : true,
    })
  })
}
