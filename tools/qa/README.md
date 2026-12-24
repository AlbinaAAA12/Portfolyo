# Local QA fixtures

These HTML fixtures import the application through Vite. With the local dev server
running, open the paths below at the indicated viewport size. Click the run button.
The button exposes `data-status="passed"` or `"failed"` when finished, and
`#results` contains the JSON checks. Allow the application onboarding to finish.

## Section navigation

- `/tools/qa/desktop-swipes.html` at 1101 CSS pixels or wider checks that horizontal
  wheel and drag input cannot change sections, navigation buttons work, the case
  deck retains its dimensions and vertical scrolling, and Resume opens as a modal.
- `/tools/qa/mobile-swipes.html` at 320–1100 CSS pixels checks that section swipes
  do not navigate, the case menu and back button work, the case page scrolls,
  and Resume opens from the menu and profile with focus restored after closing.

Both fixtures check that the PDF download link is enabled and its asset is a PDF.
The filenames retain their original paths for existing local links.

## Resume

- `/tools/qa/resume-refinements.html` checks the resume curtain, period, PDF,
  scroll and dismissal. Replay onboarding separately to inspect the gallery poses.
- `/tools/qa/resume-swipe-down.html` checks downward dismissal on compact layouts,
  rejection of other gestures, and the close button. Desktop touch input should
  leave the sheet open.

Synthetic events check application routing. Verify native touch scrolling,
pinch zoom, trackpad behavior and browser edge gestures on physical devices.
