// Taken over from the old client and from the rooms it has today. Two are new here: the word on the raise button, which now matches the word that stands by the
// bet afterwards, and the reason for not lending everything. No native speaker has read any of them yet (issue #20).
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
    `${first} 탑`,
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
  bet: ({ n }) => `베팅 ${n}`,
  raisedTo: ({ n }) => `레이즈 ${n}`,
  called: () => '콜',
  owes: ({ n }) => `${n} 더 내야 해요`,
  allIn: ({ n }) => `올인 ${n}`,
  checked: () => '체크',
  folded: () => '다이',
  first: () => '선',
  away: () => '자리에 없어요',
  yourTurn: () => '내 차례',
  pickTwo: () => '두 장 고르세요',
  round: ({ round }) => ['첫 베팅', '두 번째 베팅', '마지막 베팅'][round - 1],
  won: ({ n }) => `${n} 땄어요`,
  hand: ({ best }) => hand(best),
  button: {
    deal: () => '카드 돌리기',
    'next hand': () => '다음 판',
    show: () => '이 두 장 오픈',
    fold: () => '다이',
    check: () => '체크',
    call: ({ n }) => `콜 ${n}`,
    bet: ({ n }) => `베팅 ${n}`,
    raise: ({ n }) => `레이즈 ${n}`,
    'all in': ({ n }) => `올인 ${n}`,
    lend: ({ n }) => `${n} 빌려주기`,
    exchange: ({ exchange }, name) => {
      const withPile = !exchange || exchange.with === 'pot'
      return withPile
        ? '판돈에서 바꾸기'
        : `${name(exchange.with)}한테서 바꾸기`
    }
  },
  closingPile: '판돈에서 바꾸기',
  closingBack: n => `${n}개 거슬러 받아요`,
  room: {
    title: '포커 한판',
    makeRoom: '방 만들기',
    singlePlayer: '혼자 하기',
    backTo: names => `${names.join(', ')}랑 하던 방`,
    backToYourRoom: '만들어 둔 방',
    roomResults: '방 결과',
    roomIsGone: '없어진 방이에요. 링크를 다시 받아 주세요.',
    roomIsBusy:
      '이 방에 접속한 사람이 너무 많아요. 잠시 후 다시 들어와 주세요.',
    opening: '들어가는 중이에요',
    connectionLost: '연결이 끊겼어요. 다시 연결하는 중이에요',
    noConnection: '인터넷 연결이 안 돼요. 다시 해 보세요.',
    tooManyRooms: '지금은 방을 더 만들 수 없어요.',
    roomRateLimit:
      '방을 너무 많이 만들었어요. 한 시간쯤 있다가 다시 해 보세요.',
    yourName: '이름',
    typeAName: '이름을 적어 주세요.',
    nameIsTaken: '이미 있는 이름이에요.',
    sitDown: '들어가기',
    wasHereBefore: '전에 앉았던 자리',
    areYou: name => `${name} 맞으세요?`,
    thatsMe: '네, 맞아요',
    notMe: '아니요',
    allPlacesTaken: '자리가 다 찼어요.',
    here: '자리에 있어요',
    freePlace: '빈자리',
    freeThisPlace: '자리 비우기',
    returnWait:
      '이번 판이 끝나면 다시 해 주세요. 지금은 이 칩으로 잔돈을 바꿔야 할 수 있어요.',

    returnRefresh: '새로고침한 뒤 다시 선택해 주세요.',
    returnStale: '테이블이 바뀌었어요. 다시 선택해 주세요.',
    away: '자리에 없어요',
    corner: '메뉴',
    close: '닫기',
    you: '나',
    bot: number => `컴퓨터 ${number}`,
    wonSoFar: '지금까지 딴 칩',
    hasNow: n => `칩 ${n}`,
    gotUpWith: n => `${n} 갖고 일어났어요`,
    borrowed: (from, to, n) => `${to}: ${from}한테 ${n} 빌렸어요`,
    sendLink: '링크 보내기',
    linkCopied: '링크 복사했어요',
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
    suitsDecide: '패가 똑같으면 무늬로 따져요',
    lowestStraight: '백스트레이트(A-2-3-4-5)는 스트레이트 중에 제일 낮아요',
    startOver: '처음부터 다시',
    startAfresh: '처음부터 다시',
    leave: '나가기',
    foldAndLeave: '다이하고 나가기',
    itsOver: '끝났어요',
    won: '딴 칩',
    playAgain: '한 판 더'
  },
  reason: {
    'no black in round 1': () => '첫 베팅 때는 검은 칩 못 써요',
    'at most this to open': ({ n }) => `첫 베팅은 ${n}개까지예요`,
    'no all-in in round 1': ({ who, has }, name) => {
      const rule = '첫 베팅 때는 올인 못 해요'
      return who ? `${name(who)} 칩이 ${has}밖에 안 남았어요. ${rule}` : rule
    },
    'they only have': ({ who, has }, name) =>
      `${name(who)} 칩이 ${has}밖에 안 남았어요`,
    'more to call': ({ n }) => `콜 하려면 ${n} 더`,
    'unmatchable raise': ({ n }) =>
      `지금은 ${n}이면 모든 콜에 필요한 칩을 맞출 수 없어요`,
    'ante needs change': () => '흰 칩을 준비해야 시작할 수 있어요',
    'ten whites make a red': () => '흰 칩 10개가 빨간 칩 1개예요',
    'one colour at a time': () => '한 가지 색만 바꿀 수 있어요',
    'nobody can change it': () => '바꿔 줄 칩이 없어요',
    'table changed': () => '칩을 확인해 주세요',
    'exchange unknown': () => '교환됐는지 알 수 없어요. 칩을 확인해 주세요.',
    'keep some for yourself': () => '다 빌려줄 수는 없어요',
    'loan leaves call': () => '이대로 빌려주면 콜할 때 바꿀 칩이 부족해요'
  }
}
