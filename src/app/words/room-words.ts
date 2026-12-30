// The words of the screens around the table.

export interface RoomWords {
  makeRoom: string
  singlePlayer: string
  /** A room this device has a place in, named by who else sits there. */
  backTo: (names: string[]) => string
  backToYourRoom: string
  itsOver: string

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
  leave: string
  foldAndLeave: string
}
