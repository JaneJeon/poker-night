// The words of the screens around the table.

export interface RoomWords {
  title: string
  makeRoom: string
  singlePlayer: string
  /** A room this device has a place in, named by who else sits there. */
  backTo: (names: string[]) => string
  backToYourRoom: string
  roomIsGone: string
  tooManyRooms: string
  roomRateLimit: string

  yourName: string
  typeAName: string
  nameIsTaken: string
  sitDown: string
  wasHereBefore: string
  whoAreYou: string
  areYou: (name: string) => string
  thatsMe: string
  anotherName: string
  allPlacesTaken: string
  opening: string
  connectionLost: string
  noConnection: string
  /** The hand went on without you. */
  othersFolded: string
  othersChecked: string
  /** For whoever isn't here while somebody new needs a place. */
  freeThisPlace: string
  /** Where a name would stand if somebody sat there. */
  free: string
  leave: string

  itsOver: string
  won: string
  playAgain: string

  /** The names of the signs of the menu, for somebody who can't see them: three lines, a cross and an arrow. */
  menu: string
  close: string
  /** From the order of hands to the rest of the menu. */
  back: string
  wonSoFar: string
  away: string
  nextHand: string
  gotUpWith: (n: number) => string
  borrowed: (from: string, n: number) => string
  notMe: string
  sendLink: string
  linkCopied: string
  startOver: string
  orderOfHands: string
  /** From the best to the worst. */
  hands: string[]
  lowestStraight: string
  suitsDecide: string
  foldAndLeave: string
}

/** How a line of the paper is written: +120, −80, 0. */
export const signed = (n: number) =>
  `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`
