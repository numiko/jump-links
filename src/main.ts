import '../lib/jumplinks.css';
import { JumpLinks } from '../lib/jumplinks';
import type { JumpLinksOptions } from '../lib/jumplinks';

declare global {
  interface HTMLElement {
    jumpLinksInstance?: JumpLinks;
  }
}

const jumpLinksElement: HTMLElement | null = document.querySelector('[data-js-jump-links]');
const jumpLinksAnchors: NodeListOf<HTMLAnchorElement> = document.querySelectorAll('[data-js-jump-links-anchor]');
const jumpLinkLabel: HTMLElement | null = document.querySelector('[data-js-jump-links-label]');
const activeLinkClasses: string[] = ['underline', 'text-black'];

/**
 * Option overrides for the Playwright tests, picked with the test query parameter.
 * e.g. localhost:5173/?test=no-progress
 */
const testOptions: Record<string, Partial<JumpLinksOptions>> = {
  'no-progress': { progress: false },
  'default-triggers': { stickyTriggerStart: null, stickyTriggerEnd: null },
  'sticky-callback': {
    onStickyTrigger: ({ jumpLinks, isSticky }) => {
      jumpLinks.dataset.sticky = String(isSticky);
    }
  },
  offsets: { stickyTriggerStartOffset: -200, stickyTriggerEndOffset: 200 }
};
const testName = new URLSearchParams(window.location.search).get('test') ?? '';

if (jumpLinksElement) {
  jumpLinksElement.jumpLinksInstance = new JumpLinks(jumpLinksElement, {
    progress: true,
    stickyTriggerStart: '[data-js-jump-links-trigger-start]',
    stickyTriggerEnd: '[data-js-jump-links-trigger-end]',
    onIntersection: ({ intersectingSection, intersectingLink }) => {
      // Remove underline from all links and add it to the intersecting link if it exists
      jumpLinksAnchors.forEach(link => {
        activeLinkClasses.forEach(className => {
          link.classList.toggle(className, link === intersectingLink);
        });
      });

      // Set the label to the intersecting section's h2 text or the section's id
      if (jumpLinkLabel) {
        const heading = intersectingSection.querySelector('h2');
        jumpLinkLabel.textContent = heading?.textContent || intersectingSection.id;
      }
    },
    onLinkClick: ({ link }) => {
      // Close the dropdown once a section has been picked
      link.closest('details')?.removeAttribute('open');
    },
    ...testOptions[testName]
  });
}
