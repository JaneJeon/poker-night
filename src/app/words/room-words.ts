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
  noConnection: string
  itsOver: string
}
