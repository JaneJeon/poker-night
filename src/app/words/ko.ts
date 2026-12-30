import type { Words } from './words.ts'

export const ko: Words = {
  room: {
    makeRoom: '방 만들기',
    singlePlayer: '혼자 하기',
    backTo: names => names.join(', '),
    backToYourRoom: '만들어 둔 방',
    itsOver: '끝났어요'
  }
}
