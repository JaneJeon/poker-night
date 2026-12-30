import type { Words } from './words.ts'

export const ko: Words = {
  room: {
    makeRoom: '방 만들기',
    singlePlayer: '혼자 하기',
    backTo: names => names.join(', '),
    backToYourRoom: '만들어 둔 방',
    itsOver: '끝났어요'
  },
  button: {
    deal: () => '카드 돌리기',
    'next hand': () => '다음 판',
    'start over': () => '처음부터 다시',
    'send the link': () => '초대 링크 보내기',
    'link copied': () => '링크 복사했어요',
    'show these two': () => '이 두 장 오픈',
    fold: () => '다이',
    check: () => '체크',
    call: ({ n }) => ['콜 ', n],
    bet: ({ n }) => ['베팅 ', n],
    raise: ({ from, to }) => [from, ' 받고 ', to - from, ' 더'],
    'all in': ({ n }) => ['올인 ', n],
    exchange: ({ name }) => (name ? `${name}한테서 바꾸기` : '판돈에서 바꾸기'),
    'go on without': ({ name }) => `${name} 빼고 계속하기`,
    'check for': ({ name }) => `한 번 더 누르면 ${name} 체크로 넘겨요`,
    'fold for': ({ name }) => `한 번 더 누르면 ${name} 다이로 넘겨요`
  }
}
