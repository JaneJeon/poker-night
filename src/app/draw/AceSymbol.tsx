// The big engraved spade on the ace of spades.
const SPADE =
  'M50 39C58.5 51 74 63 74 79C74 87 68.5 91 63 91C58.5 91 55 88.5 53 85C53 91 55.5 96.5 59.5 101H40.5C44.5 96.5 47 91 47 85C45 88.5 41.5 91 37 91C31.5 91 26 87 26 79C26 63 41.5 51 50 39z'

export const AceSymbol = () => (
  <>
    <pattern
      id="engrave"
      width="3.8"
      height="5.32"
      patternUnits="userSpaceOnUse"
      x="50"
      y="50"
    >
      <path d="M0 0 3.8 5.32M3.8 0 0 5.32" stroke="#fff" strokeWidth=".6" />
    </pattern>
    <symbol id="ace" viewBox="0 0 100 140">
      <clipPath id="acep">
        <path d={SPADE} />
      </clipPath>
      <g stroke="currentColor" strokeMiterlimit="9">
        <path strokeWidth="6.4" d={SPADE} />
        <path stroke="#fff" strokeWidth="3.4" d={SPADE} />
        <path strokeWidth="1" d={SPADE} />
        <g clipPath="url(#acep)">
          <path
            fill="url(#engrave)"
            stroke="#fff"
            strokeWidth="12.6"
            d={SPADE}
          />
          <path fill="none" strokeWidth="11.2" d={SPADE} />
        </g>
      </g>
    </symbol>
  </>
)
