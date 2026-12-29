// The words of the screens around the table: the title, the door, the corner and a sealed room.

export interface RoomWords {
  title: string
  makeRoom: string
  singlePlayer: string
  /** A room this device has a place in, named by who else sits there. */
  backTo: (names: string[]) => string
  backToYourRoom: string
  roomResults: string
  roomIsGone: string
  roomIsBusy: string
  opening: string
  connectionLost: string
  noConnection: string
  tooManyRooms: string
  roomRateLimit: string

  yourName: string
  typeAName: string
  nameIsTaken: string
  sitDown: string
  wasHereBefore: string
  areYou: (name: string) => string
  thatsMe: string
  notMe: string
  allPlacesTaken: string
  here: string
  freePlace: string
  freeThisPlace: string
  returnWait: string
  returnRefresh: string
  returnStale: string
  away: string

  /** What the three lines open, for somebody who can't see them. */
  corner: string
  close: string
  you: string
  bot: (number: string) => string
  wonSoFar: string
  hasNow: (n: number) => string
  gotUpWith: (n: number) => string
  borrowed: (from: string, to: string, n: number) => string
  sendLink: string
  linkCopied: string
  orderOfHands: string
  /** From the best to the worst. */
  hands: string[]
  suitsDecide: string
  lowestStraight: string
  startOver: string
  startAfresh: string
  leave: string
  foldAndLeave: string

  itsOver: string
  won: string
  playAgain: string
}

/** How a line of the paper is written: +120, −80, 0. */
export const signed = (n: number) =>
  `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`
