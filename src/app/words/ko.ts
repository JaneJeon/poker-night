import type { Words } from './words.ts'

export const ko: Words = {
  room: {
    makeRoom: '방 만들기',
    singlePlayer: '혼자 하기',
    backTo: names => names.join(', '),
    backToYourRoom: '만들어 둔 방',
    itsOver: '끝났어요',
    menu: '메뉴',
    close: '닫기',
    wonSoFar: '지금까지 딴 칩',
    away: '자리에 없어요',
    nextHand: '다음 판부터',
    gotUpWith: n => `${n} 갖고 일어났어요`,
    borrowed: (from, n) => `${from}한테 ${n} 빌렸어요`,
    notMe: '저 아니에요',
    sendLink: '링크 보내기',
    linkCopied: '링크 복사했어요',
    startOver: '처음부터 다시',
    orderOfHands: '족보',
    hands: [
      '로열 스트레이트 플러시',
      '스트레이트 플러시',
      '포카드',
      '풀하우스',
      '플러시',
      '스트레이트',
      '트리플',
      '투페어',
      '원페어',
      '탑 (노페어)'
    ],
    lowestStraight: '백스트레이트(A-2-3-4-5)는 스트레이트 중에 제일 낮아요',
    suitsDecide: '패가 똑같으면 무늬로 따져요',
    leave: '나가기',
    foldAndLeave: '다이하고 나가기',
    chipsStay: '칩은 그대로 있어요.',
    stay: '아니요, 더 할래요'
  }
}
