# The gallery

Run `npm run gallery` after installing the project's dependencies. Open [Storybook](http://localhost:6006/?path=/story/controls-button--at-the-table). Choose a control from the sidebar and a Phone or Laptop viewport from the toolbar. The examples use the app's components, styles and words. Try the Rest story by hand or choose a story that plays out a press, hover, keyboard focus or pending action.

Storybook runs separately from the game and needs no room, Redis server or build of the app. To build a standalone static site, run `npm run gallery:build` and serve `dist-gallery/` over HTTP.

## Compare two commits

Commit the story first, then compare the source from two actual Git revisions with it:

```sh
npm run gallery:compare -- HEAD~1 HEAD src/app/ui/Button.stories.tsx --project laptop -t 'At The Table'
```

The tool extracts `src/` and `art/` from each revision into a temporary directory and uses the same stories, fixtures, settings and installed dependencies from the current HEAD in both. It leaves your checkout alone. The source must be compatible with the selected story and installed dependencies. Each comparison makes one temporary copy of the local dependencies, using copy-on-write where supported. It does not install packages again.

The command prints the path to a new `shots/compare/…/index.html` for the before-and-after pairs. The page links to `comparison.json` with the exact commits and source tree IDs, fixture and dependency hashes, viewport sizes, filters and PNG hashes. A comparison with no pictures or an incomplete pair fails. Pictures can differ by a few pixels around curved edges even when the source is unchanged. Open both pictures and judge the change.

The same story and test selection run on both revisions. If all pictures can be paired but a test fails on either side, the page records the failure and the command exits unsuccessfully. If the older source cannot render this story, choose a story whose inputs both versions accept.

A check beside a picture reports what the browser saw. **Bot Won** checks whose name is lit. **Before the Deal** and **Raised Bet to Call** measure the center of the button face. The gallery saves the picture before reporting a failure, so the older mistake and its correction stay visible together. The comparison still exits with a failure if either side failed.

## Try the table

The Screens examples give the full canvas to the game. The inspector stays available on Controls. Select a Phone or Laptop size in the toolbar for a specific comparison.

Open [Screens / Table](http://localhost:6006/?path=/story/screens-table--before-the-deal) to see the actual practice table in seven moments, in either language. Use the real controls, select cards, carry chips or open the corner and change language. After you play, use Storybook's Reload story button in the toolbar to return to the starting scene. Leave closes the scene. No story uses the game saved in your browser.

Use [Bot Won](http://localhost:6006/?path=/story/screens-table--bot-won) or [Bot Won In Korean](http://localhost:6006/?path=/story/screens-table--bot-won-in-korean) to look at a finished hand won by a bot. The bot holds the deck and the next hand begins when you press “Next hand”. Use Reload story to look at that result again.

```sh
npm run test:gallery -- src/app/table/Table.stories.tsx
```

[table-scenes.ts](../.storybook/table-scenes.ts) reaches each synthetic starting moment through a fixed shuffle and legal acts of the engine. Practice continues with its normal bots once you play. The tests also save the generated starting game data beside each picture. A comparison checks that the data is identical across revisions, including the cards and chips that aren't visible. If a rule change generates a different state, the comparison reports the first different line and stops.

The earliest compatible source is the commit adding `ControlledSoloMenu` after the `playPractice` session entry point. Run this command to find that revision in your branch.

```sh
git log -S'export function ControlledSoloMenu' --oneline -- src/app/room/SoloMenu.tsx
```

Earlier source cannot render the tabletop stories with this harness. Start a comparison at that revision or later.

```sh
npm run gallery:compare -- BEFORE AFTER src/app/table/Table.stories.tsx --project laptop -t 'Raised Bet To Call'
```

## Try the title

Open [Screens / Title](http://localhost:6006/?path=/story/screens-title--open-and-finished). Drag a chip from the case, switch languages and look at two past games with the same players. Compare that page with **First Visit** and **Only Finished**. These examples use saved-room samples. Opening a real room or starting single player needs the app.

## Add an example

Place a `*.stories.tsx` file beside the component in `src/app`. Follow [Button.stories.tsx](../src/app/ui/Button.stories.tsx) for isolated controls or use a title under `Screens/` for a full composition. Fixtures can use `BothLanguages` and the other helpers in [controls.tsx](../.storybook/controls.tsx). Keep reusable synthetic props and fixtures in `.storybook/` so they can be shared across revisions.

Use the real component and CSS, including the app's words. Define the synthetic props and use the story's `play` function to reach and check any interaction state. Use a literal saved fixture if a change to the game might change generated props. A comparison can then render both revisions with the same inputs.

## Save pictures and check interactions

Install Chromium once with `npx playwright install chromium` if needed. Run the tests for a single story on a single viewport:

```sh
npm run test:gallery -- src/app/ui/IconButton.stories.tsx --project phone -t 'Korean Hover'
```

Omit `-t` for all stories in the file, `--project` for both viewports, or the filename for the entire gallery. The tests take PNGs of the actual rendered states after their interaction checks. Controls are measured and cropped to the examples. Other stories capture the viewport, including open overlays. Pictures are written to `shots/gallery/`; remove old pictures before collecting a new selection.

Phone and Laptop set the viewport size. Both use Chromium with a mouse and keyboard to exercise the control states. Use the app's Playwright tests for touch, cross-browser and actual room behavior.

## Try the score sheet

Open [Screens / Menu](http://localhost:6006/?path=/story/screens-menu--before-the-deal). Compare four scores of zero with the totals after a hand. Then try the room with loans. The language switch and the hand rankings work on the sheet. The other actions stay inside the example. Use the game to check what they do to a real hand and where Leave takes you.

```sh
npm run test:gallery -- src/app/room/Menu.stories.tsx
```
