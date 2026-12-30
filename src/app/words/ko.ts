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
  round: ({ round }) => ['첫 베팅', '두 번째 베팅', '마지막 베팅'][round - 1],
  won: ({ n }) => `${n} 땄어요`,
  hand: ({ best }) => hand(best),
  button: {
    deal: () => '카드 돌리기',
    'next hand': () => '다음 판',
    'start over': () => '처음부터 다시',
    show: () => '이 두 장 오픈',
    fold: () => '다이',
    check: () => '체크',
    call: ({ n }) => `콜 ${n}`,
    bet: ({ n }) => `베팅 ${n}`,
    raise: ({ n, high }) => `${high}\u00a0받고\u00a0${n! - high!}\u00a0더`,
    'all in': ({ n }) => `올인 ${n}`,
    lend: ({ n }) => `${n} 빌려주기`,
    exchange: ({ exchange }, name) => {
      const withPile = !exchange || exchange.with === 'pot'
      return withPile
        ? '판돈에서 바꾸기'
        : `${name(exchange.with)}한테서 바꾸기`
    }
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
