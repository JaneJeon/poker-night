import { addons } from 'storybook/manager-api'

// An open inspector can leave less height than the shortest phone.
// Screen stories need the whole canvas. Keep the inspector for controls.
addons.setConfig({
  layoutCustomisations: {
    showPanel(state, userChoice) {
      return state.storyId?.startsWith('screens-') ? false : userChoice
    }
  }
})
