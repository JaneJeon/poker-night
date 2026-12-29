// Taken over from the old client word for word. No native speaker has read them yet (issue #20).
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
  hand: ({ best }) => hand(best)
}
