import { definePreview } from '@storybook/react-vite'
import '../src/app/base.css'
import { Symbols } from '../src/app/draw/Symbols.tsx'
import '../src/fonts.css'
import { takePicture } from './picture.ts'

export default definePreview({
  addons: [],
  parameters: {
    viewport: {
      options: {
        phone: {
          name: 'Phone',
          styles: { width: '402px', height: '681px' },
          type: 'mobile'
        },
        laptop: {
          name: 'Laptop',
          styles: { width: '1470px', height: '800px' },
          type: 'desktop'
        }
      }
    }
  },
  decorators: [
    Story => (
      <>
        <Symbols />
        <Story />
      </>
    )
  ],
  afterEach: takePicture
})
