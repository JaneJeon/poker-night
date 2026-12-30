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
    yourName: '이름',
    typeAName: '이름을 적어 주세요.',
    nameIsTaken: '이미 있는 이름이에요.',
    sitDown: '들어가기',
    wasHereBefore: '전에 앉았던 자리',
    whoAreYou: '누구세요?',
    areYou: name => `${name} 맞으세요?`,
    thatsMe: '네, 맞아요',
    anotherName: '다른 이름으로 들어가기',
    allPlacesTaken: '자리가 다 찼어요.',
    connectionLost: '연결이 끊겼어요. 다시 연결하는 중이에요',
    noConnection: '인터넷 연결이 안 돼요. 다시 해 보세요.',
    leave: '나가기',
    itsOver: '끝났어요',
    won: '딴 칩',
    playAgain: '한 판 더'
  }
}
