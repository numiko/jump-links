import { test, expect } from '@playwright/test';

const NAV = '[data-js-jump-links]';
const LABEL = '[data-js-jump-links-label]';
const START_TRIGGER = '[data-js-jump-links-trigger-start]';
const END_TRIGGER = '[data-js-jump-links-trigger-end]';
const TRIGGERS = { start: START_TRIGGER, end: END_TRIGGER };
const sectionNumbers = [1, 2, 3, 4];

/**
 * Browser-side helper. Used with page.waitForFunction to obtain a JSHandle to the
 * JumpLinks instance once it's been attached to the nav.
 * @param {string} selector - The jump links nav selector.
 * @returns {JumpLinks | undefined} The JumpLinks instance attached to the nav,
 * or undefined if not yet attached.
 */
const getJumpLinksInstance = selector => document.querySelector(selector)?.jumpLinksInstance;

/**
 * Loads the demo page with its default options and waits for JumpLinks to be attached.
 * Used with test.beforeEach in suites that don't need an options preset or a hash.
 * @param {{ page: import('@playwright/test').Page }} fixtures
 */
const loadDemoPage = async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(getJumpLinksInstance, NAV);
};

/**
 * Browser-side helper. Instantly scrolls so an element's top or bottom edge sits `offset` pixels
 * from the top of the viewport, then waits two animation frames for the module's scroll handler to run.
 * @param {{ selector: string, edge?: 'top' | 'bottom', offset?: number }} options
 */
const scrollEdgeTo = async ({ selector, edge = 'top', offset = 0 }) => {
  const distance = document.querySelector(selector).getBoundingClientRect()[edge] - offset;
  window.scrollBy({ top: distance, behavior: 'instant' });
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
};

/**
 * Browser-side helper. How far the page has scrolled from the top of the start trigger
 * to the bottom of the end trigger, as a percentage.
 * @param {{ start: string, end: string }} triggers
 * @returns {number}
 */
const getScrolledPercentage = ({ start, end }) => {
  const startTop = document.querySelector(start).getBoundingClientRect().top + window.scrollY;
  const endBottom = document.querySelector(end).getBoundingClientRect().bottom + window.scrollY;
  return Math.min(100, Math.max(0, ((window.scrollY - startTop) / (endBottom - startTop)) * 100));
};

/**
 * @param {import('@playwright/test').Page} page
 * @returns {Promise<string>} The value of --jump-links-progress, or '' when it isn't set.
 */
const getProgress = page => page.evaluate(() => document.documentElement.style.getPropertyValue('--jump-links-progress'));

/**
 * @param {import('@playwright/test').Locator} nav
 */
const expectNavVisible = async nav => {
  await expect(nav).toHaveAttribute('aria-hidden', 'false');
  await expect(nav).toBeInViewport();
};

/**
 * @param {import('@playwright/test').Locator} nav
 */
const expectNavHidden = async nav => {
  await expect(nav).toHaveAttribute('aria-hidden', 'true');
  await expect(nav).not.toBeInViewport();
};

test.describe('Sticky nav', () => {
  test.beforeEach(loadDemoPage);

  test('nav is hidden until the start trigger scrolls past the top of the viewport', async ({ page }) => {
    // Arrange
    const nav = page.locator(NAV);

    // Assert nav is hidden on load
    await expectNavHidden(nav);

    // Act
    await page.evaluate(scrollEdgeTo, { selector: START_TRIGGER, offset: 10 });

    // Assert nav stays hidden while the start trigger is still in view
    await expectNavHidden(nav);

    // Act
    await page.evaluate(scrollEdgeTo, { selector: START_TRIGGER, offset: -10 });

    // Assert nav is shown once the start trigger has passed the top
    await expectNavVisible(nav);
  });

  test('nav hides once the end trigger scrolls past the top of the viewport', async ({ page }) => {
    // Arrange
    const nav = page.locator(NAV);

    // Act
    await page.evaluate(scrollEdgeTo, { selector: END_TRIGGER, edge: 'bottom', offset: 10 });

    // Assert nav is still shown while the end trigger is in view
    await expectNavVisible(nav);

    // Act
    await page.evaluate(scrollEdgeTo, { selector: END_TRIGGER, edge: 'bottom', offset: -10 });

    // Assert nav is hidden once the end trigger has passed the top
    await expectNavHidden(nav);
  });

  test('nav hides when scrolling back to the top of the page', async ({ page }) => {
    // Arrange
    const nav = page.locator(NAV);
    await page.evaluate(scrollEdgeTo, { selector: START_TRIGGER, offset: -100 });

    // Assert nav is shown between the triggers
    await expectNavVisible(nav);

    // Act
    await page.evaluate(scrollEdgeTo, { selector: 'html' });

    // Assert nav is hidden again
    await expectNavHidden(nav);
  });
});

/**
 * Test suite for each section.
 * @param {number} sectionNumber - The section number (1 to 4).
 */
sectionNumbers.forEach(sectionNumber => {
  test.describe(`Section ${sectionNumber}`, () => {
    test(`section ${sectionNumber} link is highlighted and labelled when it crosses the middle of the viewport`, async ({ page }) => {
      // Arrange
      await loadDemoPage({ page });
      const nav = page.locator(NAV);

      // Act
      await page.evaluate(scrollEdgeTo, { selector: `#section${sectionNumber}`, offset: 100 });

      // Assert the label shows the section's heading
      await expect(page.locator(LABEL)).toHaveText(`Section ${sectionNumber}`);

      // Assert only this section's link is highlighted
      await expect(nav.locator(`[href="#section${sectionNumber}"]`)).toHaveClass(/underline/);
      await expect(nav.locator('[data-js-jump-links-anchor].underline')).toHaveCount(1);
    });

    test(`landing on #section${sectionNumber} shows the nav with section ${sectionNumber} active`, async ({ page }) => {
      // Arrange
      const nav = page.locator(NAV);

      // Act
      await page.goto(`/#section${sectionNumber}`);
      await page.waitForFunction(getJumpLinksInstance, NAV);

      // Assert nav is shown with the section's link highlighted and labelled
      await expectNavVisible(nav);
      await expect(page.locator(LABEL)).toHaveText(`Section ${sectionNumber}`);
      await expect(nav.locator(`[href="#section${sectionNumber}"]`)).toHaveClass(/underline/);

      // Assert progress reflects where the page landed rather than staying at 0%
      await expect(async () => {
        const expected = await page.evaluate(getScrolledPercentage, TRIGGERS);
        expect(parseFloat(await getProgress(page))).toBeCloseTo(expected, 0);
      }).toPass();
    });
  });
});

test.describe('Link click', () => {
  test.beforeEach(loadDemoPage);

  test('page scrolls to the section and the dropdown closes when a link is clicked', async ({ page }) => {
    // Arrange
    const dropdown = page.locator(`${NAV} details`);
    const section = page.locator('#section3');
    await page.evaluate(scrollEdgeTo, { selector: START_TRIGGER, offset: -100 });

    // Act
    await dropdown.locator('summary').click();
    await dropdown.locator('[href="#section3"]').click();

    /**
     * Assert the section lands at the 4rem scroll-margin-top set in lib/jumplinks.css.
     * Polling assertion retries until the smooth scroll has finished.
     */
    await expect(async () => {
      expect(await section.evaluate(el => Math.round(el.getBoundingClientRect().top))).toBe(64);
    }).toPass();

    // Assert the dropdown has closed and the URL hash is unchanged
    await expect(dropdown).not.toHaveAttribute('open');
    expect(new URL(page.url()).hash).toBe('');
  });

  test('focus moves to the section when a link is clicked', async ({ page }) => {
    // Arrange
    const dropdown = page.locator(`${NAV} details`);
    const section = page.locator('#section3');
    await page.evaluate(scrollEdgeTo, { selector: START_TRIGGER, offset: -100 });

    // Act
    await dropdown.locator('summary').click();
    await dropdown.locator('[href="#section3"]').click();

    // Assert
    await expect(section).toBeFocused();

    // Act
    await page.keyboard.press('Tab');

    // Assert the temporary tabindex is removed once focus moves away
    await expect(section).not.toBeFocused();
    await expect(section).not.toHaveAttribute('tabindex');
  });

  test('active section only updates once the smooth scroll has finished', async ({ page }) => {
    // Arrange
    const dropdown = page.locator(`${NAV} details`);
    const label = page.locator(LABEL);
    await page.evaluate(scrollEdgeTo, { selector: START_TRIGGER, offset: -100 });
    await expect(label).toHaveText('Section 1');

    // Record every label change, so any section passed during the scroll would show up
    await page.evaluate(selector => {
      const labelElement = document.querySelector(selector);
      window.labelHistory = [];
      new MutationObserver(() => window.labelHistory.push(labelElement.textContent))
        .observe(labelElement, { childList: true });
    }, LABEL);

    // Act
    await dropdown.locator('summary').click();
    await dropdown.locator('[href="#section4"]').click();

    // Assert the label went straight to Section 4 without passing through Sections 2 and 3
    await expect(label).toHaveText('Section 4');
    expect(await page.evaluate(() => window.labelHistory)).toEqual(['Section 4']);
  });
});

test.describe('Progress bar', () => {
  test.beforeEach(loadDemoPage);

  test('progress bar is empty before the start trigger', async ({ page }) => {
    /**
     * Assert progress is 0%. Polling assertion retries until the module has finished
     * initialising, as the first progress update waits for the IntersectionObserver.
     */
    await expect(async () => {
      expect(await getProgress(page)).toBe('0.00%');
    }).toPass();
  });

  test('progress bar is full after the end trigger', async ({ page }) => {
    // Act
    await page.evaluate(scrollEdgeTo, { selector: END_TRIGGER, edge: 'bottom', offset: -10 });

    // Assert
    await expect(async () => {
      expect(await getProgress(page)).toBe('100.00%');
    }).toPass();
  });

  test('progress bar fills in proportion to the distance scrolled between the triggers', async ({ page }) => {
    // Act
    await page.evaluate(scrollEdgeTo, { selector: '#section2' });

    // Assert
    const expected = await page.evaluate(getScrolledPercentage, TRIGGERS);
    expect(parseFloat(await getProgress(page))).toBeCloseTo(expected, 0);
  });

  test('progress bar recalculates when the viewport is resized', async ({ page }) => {
    // Arrange
    // Stop Chrome adjusting the scroll position on resize, so only the module's resize handling can update progress
    await page.addStyleTag({ content: 'html { overflow-anchor: none; }' });
    await page.evaluate(scrollEdgeTo, { selector: '#section2' });
    const before = await page.evaluate(getScrolledPercentage, TRIGGERS);

    // Act
    await page.setViewportSize({ width: 1280, height: 1000 });

    // Assert the page geometry changed and progress was recalculated to match it
    const after = await page.evaluate(getScrolledPercentage, TRIGGERS);
    expect(after).not.toBeCloseTo(before, 0);
    await expect(async () => {
      expect(parseFloat(await getProgress(page))).toBeCloseTo(after, 0);
    }).toPass();
  });
});

test.describe('destroy()', () => {
  test('nav stops reacting to scrolling after destroy() is called', async ({ page }) => {
    // Arrange
    await page.goto('/');
    const jumpLinksInstance = await page.waitForFunction(getJumpLinksInstance, NAV);

    // Act
    await jumpLinksInstance.evaluate(jl => jl.destroy());
    await page.evaluate(scrollEdgeTo, { selector: START_TRIGGER, offset: -100 });

    // Assert nav stays hidden even though the start trigger has passed the top
    await expectNavHidden(page.locator(NAV));
  });
});

test.describe('Options', () => {
  test('progress bar is unset when progress is false', async ({ page }) => {
    // Arrange
    await page.goto('/?test=no-progress');
    await page.waitForFunction(getJumpLinksInstance, NAV);

    // Act
    await page.evaluate(scrollEdgeTo, { selector: '#section2' });

    // Assert
    expect(await getProgress(page)).toBe('');
  });

  test('nav uses the first and last sections as sticky triggers by default', async ({ page }) => {
    // Arrange
    await page.goto('/?test=default-triggers');
    await page.waitForFunction(getJumpLinksInstance, NAV);

    const nav = page.locator(NAV);

    // Act
    await page.evaluate(scrollEdgeTo, { selector: '#section1', offset: 10 });

    // Assert nav stays hidden while the first section is still in view
    await expectNavHidden(nav);

    // Act
    await page.evaluate(scrollEdgeTo, { selector: '#section1', offset: -10 });

    // Assert nav is shown once the first section has passed the top
    await expectNavVisible(nav);
  });

  test('onStickyTrigger callback replaces the default classes', async ({ page }) => {
    // Arrange
    await page.goto('/?test=sticky-callback');
    await page.waitForFunction(getJumpLinksInstance, NAV);

    const nav = page.locator(NAV);

    // Act
    await page.evaluate(scrollEdgeTo, { selector: START_TRIGGER, offset: -10 });

    // Assert the callback ran with isSticky true and the default classes weren't added
    await expect(nav).toHaveAttribute('data-sticky', 'true');
    await expect(nav).toHaveAttribute('aria-hidden', 'false');
    await expect(nav).not.toHaveClass(/translate-y-0/);

    // Act
    await page.evaluate(scrollEdgeTo, { selector: 'html' });

    // Assert the callback ran with isSticky false
    await expect(nav).toHaveAttribute('data-sticky', 'false');
  });

  test('sticky trigger offsets move where the nav shows and hides', async ({ page }) => {
    // Arrange
    await page.goto('/?test=offsets');
    await page.waitForFunction(getJumpLinksInstance, NAV);

    const nav = page.locator(NAV);

    // Act
    await page.evaluate(scrollEdgeTo, { selector: START_TRIGGER, offset: 150 });

    // Assert nav is shown before the start trigger reaches the top (start offset of -200)
    await expectNavVisible(nav);

    // Act
    await page.evaluate(scrollEdgeTo, { selector: END_TRIGGER, edge: 'bottom', offset: -150 });

    // Assert nav is still shown after the end trigger has passed the top (end offset of 200)
    await expectNavVisible(nav);

    // Act
    await page.evaluate(scrollEdgeTo, { selector: END_TRIGGER, edge: 'bottom', offset: -250 });

    // Assert nav is hidden once the end trigger is more than 200px past the top
    await expectNavHidden(nav);
  });
});
