// Taken over from the old client. Two are new here: the word on the raise button, which now matches the word that stands by the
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
  allIn: ({ n }) => `올인 ${n}`,
  checked: () => '체크',
  folded: () => '다이',
  first: () => '선',
  away: () => '연결 끊김',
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
    'nobody can change it': () => '바꿔 줄 칩이 없어요',
    'keep some for yourself': () => '다 빌려줄 수는 없어요'
  }
}
