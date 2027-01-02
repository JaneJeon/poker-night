import type { Best } from '../../engine.ts'
import type { Words } from './words.ts'

const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A']

function hand(best: Best): string {
  const first = RANKS[best.ranks[0]]
  const second = RANKS[best.ranks[1]]
  const straight =
    best.run === 'top'
      ? '마운틴'
      : best.run === 'wheel'
        ? '백스트레이트'
        : `${first} 스트레이트`
  const straightFlush =
    best.run === 'top'
      ? '로열 스트레이트 플러시'
      : best.run === 'wheel'
        ? '백스트레이트 플러시'
        : `${first} 스트레이트 플러시`
  const names = [
    `${first}탑`,
    `${first} 원페어`,
    `${first}, ${second} 투페어`,
    `${first} 트리플`,
    straight,
    `${first} 플러시`,
    `${first} 풀하우스`,
    `${first} 포카드`,
    straightFlush
  ]
  return names[best.cat]
}

export const ko: Words = {
  language: 'ko',
  payment: n => `지금 ${n}`,
  partCall: (chosen, extra) => `선택 ${chosen} · 내 칩에서 ${extra}`,
  bet: ({ n }) => `베팅 ${n}`,
  raisedTo: ({ n }) => `레이즈 ${n}`,
  called: () => '콜',
  allIn: ({ n }) => `올인 ${n}`,
  checked: () => '체크',
  folded: () => '다이',
  first: () => '선',
  away: () => '자리에 없어요',
  yourTurn: () => '내 차례',
  pickTwo: () => '두 장 고르세요',
  youDeal: () => '카드 돌릴 차례',
  round: ({ round }) => ['첫 베팅', '두 번째 베팅', '마지막 베팅'][round - 1],
  won: ({ n }) => `${n} 땄어요`,
  hand: ({ best }) => hand(best),
  reason: {
    'no black in round 1': () => '첫 베팅 때는 검은 칩 못 써요',
    'at most this to open': ({ n }) => `첫 베팅은 ${n}개까지예요`,
    'including the call': ({ n }) => `콜 포함 최대 ${n}`,
    'no all-in in round 1': ({ who, has }, name) => {
      const rule = '첫 베팅 때는 올인 못 해요'
      return who ? `${name(who)} 칩이 ${has}밖에 안 남았어요. ${rule}` : rule
    },
    'they only have': ({ who, has }, name) =>
      `${name(who)} 칩이 ${has}밖에 안 남았어요`,
    'more to call': ({ n }) => `콜 하려면 ${n} 더`,
    'ten whites make a red': () => '흰 칩 10개가 빨간 칩 1개예요',
    'one colour at a time': () => '한 가지 색만 바꿀 수 있어요',
    'nobody can change it': () => '바꿔 줄 칩이 없어요'
  },
  you: '나',
  bot: number => `컴퓨터 ${number}`,
  room: {
    title: '포커 한판',
    makeRoom: '방 만들기',
    singlePlayer: '혼자 하기',
    resumeRoom: '다시 입장',
    resumePractice: '혼자 이어 하기',
    otherRooms: '다른 방',
    pastResults: '지난 기록',
    lastVisit: '마지막 방문',
    yourRoom: '내 방',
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
    noNewBuyIn: '새로 오신 분께 드릴 칩이 부족해요.',
    notEnoughChips: '케이스에 칩이 부족해요.',
    connectionLost: '연결이 끊겼어요. 다시 연결하는 중이에요',
    noConnection: '인터넷 연결이 안 돼요. 다시 해 보세요.',
    leave: '나가기',
    itsOver: '끝났어요',
    won: '딴 칩',
    playAgain: '한 판 더',
    menu: '메뉴',
    close: '닫기',
    back: '뒤로',
    scores: '점수',
    player: '이름',
    myLanguage: '화면 언어',
    restart: n => `${n}개씩 받고 다시 할까요?`,
    cancel: '취소',
    chipsNow: '지금 가진 칩',
    wonOrLost: '딴/잃은 칩',
    away: '자리에 없어요',
    nextHand: '다음 판부터',
    gotUpWith: n => `${n} 갖고 일어났어요`,
    borrowed: (from, n) => `${from}한테 ${n} 빌렸어요`,
    lent: (to, n) => `${to}한테 ${n} 빌려줬어요`,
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
    foldAndLeave: '다이하고 나가기'
  },
  button: {
    deal: () => '카드 돌리기',
    'next hand': () => '다음 판',
    'start over': () => '처음부터 다시',
    'show these two': () => '이 두 장 오픈',
    fold: () => '다이',
    check: () => '체크',
    call: ({ n }) => ['콜 ', n],
    bet: ({ n, max }) => [max ? '최대 베팅 ' : '베팅 ', n],
    raise: ({ from, to, max }) =>
      max ? ['최대 ', to, '까지'] : [from, ' 받고 ', to - from, ' 더'],
    'all in': ({ n }) => `올인 ${n}`,
    exchange: ({ name }) => (name ? `${name}한테서 바꾸기` : '판돈에서 바꾸기'),
    lend: ({ n }) => `${n} 빌려주기`,
    'go on without': ({ name }) => `${name} 빼고 계속하기`,
    'check for': ({ name }) => `한 번 더 누르면 ${name} 체크로 넘겨요`,
    'fold for': ({ name }) => `한 번 더 누르면 ${name} 다이로 넘겨요`
  }
}
