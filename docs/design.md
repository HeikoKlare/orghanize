# Design agreements

Choices about the look and use of the app that apply across pages, with their reasons.
They were made on purpose: do not change one in passing, but propose it to the owner.

What the app promises is in the [spec](spec.md). Details of a single page are not listed
here; the app and its tests show them.

- **The next step stands out most.** What tells the user which pull request can move
  forward, such as the review states, is the most visible part after the title. What only
  gives context is less prominent, such as the repository in a block, which is small and grey.
- **Review states are coloured badges with text,** and so are similar states. The same kind of state looks the same
  everywhere. Red and yellow ask for work, green is good, blue points to a person, and grey
  is neutral. "Nothing there" is plain grey text or empty, not a badge.
- **Values that do not explain themselves have a heading or a small grey label.** Nobody
  should have to guess what a number means.
- **Dotted underlines mean "more on hover or tap".** Hover alone never holds information,
  as phones have none.
- **The layout follows the space, not the device.** The same information and controls are
  available at every width. Only their arrangement changes.
- **Values can be compared down the page.** The same value is in the same place in every
  entry where the width allows it.
- **Primer comes first.** The app shows GitHub data, so it uses GitHub's components,
  colours and spacing, in light and dark. Own styles only fill gaps.

Add an agreement when the owner makes a choice that later pages should follow. Keep this
document to about one page: replace or remove agreements rather than collect exceptions.
