import { definePreview } from '@storybook/react-vite'
import '../src/app/base.css'
import { Symbols } from '../src/app/draw/Symbols.tsx'
import '../src/fonts.css'
import { comparePicture } from './picture.ts'

export default definePreview({
  addons: [],
  parameters: {
    viewport: {
      options: {
        phone: {
          name: 'Phone',
          styles: { width: '440px', height: '728px' },
          type: 'mobile'
        },
        laptop: {
          name: 'Laptop',
          styles: { width: '1040px', height: '728px' },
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
  afterEach: comparePicture
})
