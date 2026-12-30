import type { Words } from './words.ts'

export const ko: Words = {
  room: {
    title: '포커 한판',
    makeRoom: '방 만들기',
    singlePlayer: '혼자 하기',
    backTo: names => names.join(', '),
    backToYourRoom: '만들어 둔 방',
    roomIsGone: '없어진 방이에요. 링크를 다시 받아 주세요.',
    tooManyRooms: '지금은 방을 더 만들 수 없어요.',
    roomRateLimit:
      '방을 너무 많이 만들었어요. 한 시간쯤 있다가 다시 해 보세요.',
    noConnection: '인터넷 연결이 안 돼요. 다시 해 보세요.',
    itsOver: '끝났어요'
  }
}
