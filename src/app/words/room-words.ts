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
  connectionLost: string
  noConnection: string
  leave: string

  itsOver: string
  won: string
  playAgain: string
}

/** How a line of the paper is written: +120, −80, 0. */
export const signed = (n: number) =>
  `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`
