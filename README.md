> **Note:** The functionality of this package relies on the tailwind class `translate-y-0`. If the sticky nav functionality is not working, make sure to add this class to the tailwind safelist js file.

# Jump Links

A lightweight JavaScript package that creates a fixed navigation bar showing scroll progress and allowing users to jump between sections. The navigation can be revealed/hidden based on scroll position and supports both class-based and custom animations.

## Features
- Smooth scrolling to sections
- Progress bar indication
- Configurable sticky behavior
- Support for both CSS classes and custom animations
- Intersection Observer for accurate section tracking
- Responsive to window resizing
- Accessible navigation

## Installation

```bash
npm install @numiko/jump-links
```

## API

See [documentation](https://numiko.github.io/jump-links/) for more detail on how to use the package.

## Tests

End-to-end tests run via [Playwright](https://playwright.dev) against the Vite dev server (started automatically).

```shell
npm test            # run the suite headless
npm run test:ui     # open Playwright's UI runner
npm run test:report # open the last HTML report
```

To watch the tests run in a browser, or step through one with the Playwright Inspector:

```shell
npx playwright test --headed --workers=1     # run the suite in a visible browser, one test at a time
npx playwright test -g "Link click" --headed # only run tests whose name matches
npx playwright test -g "Link click" --debug  # step through tests with the Playwright Inspector
```

**One test is expected to fail.** `focus moves to the section when a link is clicked` is marked with `test.fail` because of a known bug: the module removes the section's temporary `tabindex` straight after focusing it, so the browser moves focus back to `<body>`. Remove `test.fail` once the bug is fixed.
