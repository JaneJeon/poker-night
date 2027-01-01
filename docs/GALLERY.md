# The gallery

Run `npm run gallery` after installing the project's dependencies. Open [Storybook](http://localhost:6006/?path=/story/controls-button--at-the-table). Choose a control from the sidebar and a Phone or Laptop viewport from the toolbar. The examples use the app's components, styles and words. Try the Rest story by hand or choose a story that plays out a press, hover, keyboard focus or pending action.

Storybook runs separately from the game and needs no room, Redis server or build of the app. To save a standalone copy, run `npm run gallery:build`.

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
