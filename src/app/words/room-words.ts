// The words of the screens around the table.

export interface RoomWords {
  makeRoom: string
  singlePlayer: string
  /** A room this device has a place in, named by who else sits there. */
  backTo: (names: string[]) => string
  backToYourRoom: string
  itsOver: string
}
