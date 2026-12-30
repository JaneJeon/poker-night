import { AceSymbol } from './AceSymbol.tsx'
import { BackSymbol } from './CardBack.tsx'
import { ChipSymbol } from './ChipSymbol.tsx'
import { SuitSymbols } from './SuitSymbols.tsx'

/** What every chip and card is drawn with. It's on the page once, and never seen by itself. */
export const Symbols = () => (
  <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
    <SuitSymbols />
    <AceSymbol />
    <BackSymbol />
    <ChipSymbol />
    <linearGradient id="round" x2="1" y2="0">
      <stop stopOpacity=".22" />
      <stop offset=".25" stopOpacity=".13" />
      <stop offset=".6" stopOpacity=".13" />
      <stop offset="1" stopOpacity=".32" />
    </linearGradient>
    <radialGradient id="shade">
      <stop stopOpacity=".5" />
      <stop offset=".7" stopOpacity=".36" />
      <stop offset="1" stopOpacity="0" />
    </radialGradient>
  </svg>
)
