// The words of the screens around the table.

export interface RoomWords {
  title: string
  makeRoom: string
  singlePlayer: string
  /** A room this device has a place in, named by who else sits there. */
  backTo: (names: string[]) => string
  backToYourRoom: string
  itsOver: string

  /** What the three lines open, for somebody who can't see them. */
  menu: string
  close: string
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
  chipsStay: string
  stay: string
}
