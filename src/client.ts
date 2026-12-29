// Runs in the browser. The server sends the whole visible table after every change, and this
// draws it.
import interactjs from 'interactjs'
import { caseIllustration } from './case.ts'
import courts from '../art/courts.webp'
import cuts from '../art/cuts.json'
import recordings from '../art/tape.mp3'
import { exact, NONE, plus, worth, splitBets, raiseCanBeCalled, canLendWithoutStranding, type Chips as Mix } from './engine.ts'
import type { Glimpse } from './wire.ts'
import { AGAIN, LEASE, holdingKey, lookingKey, keyOf, moment, isCurrent, isEmpty, newsMoment, atCurrentNews, missedNews } from './glimpse.ts'
import { gives, planExchange, exchangeChoices, nextQuotedChange, type ExchangeIntent } from './exchange.ts'
import { open as playAlone } from './solo.ts'
import { readGrip } from './grip.ts'
import { paidAction, paidClosingCall, paidRefund, samePaid, type PaidPicture } from './legacy-paid-pace.ts'
import { reconcileRoomHistory, type KnownRoom } from './room-history.ts'

import { STACK_HEIGHT, addStacks, checkedSource, chooseExchangeStacks, chooseStacks, countAt, packed, removeStacks, recipientAvoid, sourceFor, stackLayout, type StackLayout } from './stack-layout.ts'

export function client() {
  type Any = any
  const interact = interactjs as Any
  const doc = document, query = new URLSearchParams(location.search), [, dir, link = ''] = location.pathname.split('/')
  // Where you are: in a room, at the table you have to yourself, or at the title screen.
  let key = dir === 't' ? link : ''
  const solo = dir === 'solo'
  const keep = {
    get(k: string) { try { return localStorage.getItem(k) } catch { return null } },
    set(k: string, v: string) { try { localStorage.setItem(k, v) } catch {} },
  }
  // ?as=2 lets two people share one browser, each in their own tab.
  const as0 = query.get('as') ?? '', slot = 'me' + as0
  // Browsers inside chat apps, and Safari after a week, forget what a page wrote down. The server has the same token in a cookie.
  const token = keep.get(slot) ?? (as0 ? null : /(?:^|; )me=([0-9a-f]{32})/.exec(doc.cookie)?.[1]) ?? [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('')
  keep.set(slot, token)
  if (!as0) doc.cookie = `me=${token};path=/;max-age=31536000;samesite=lax${location.protocol === 'https:' ? ';secure' : ''}`
  // The rooms this browser has sat in, the latest first: the key, who else was there, and when.
  const rooms = (): KnownRoom[] => { try { return JSON.parse(keep.get('rooms' + as0) ?? '[]') } catch { return [] } }
  let lang: 'en' | 'ko' = (query.get('lang') ?? keep.get('lang' + slot) ?? navigator.languages.find(l => /^(ko|en)/.test(l)) ?? 'en').startsWith('ko') ? 'ko' : 'en'

  // ------------------------------------------------------------------ words
  const R = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A']
  const W: Any = {
    en: {
      rounds: ['', 'Round 1', 'Round 2', 'Last round'], first: 'Starts the betting', start: '1st', with: (n: Any) => `Exchange with ${n || 'the pile'}`, left: (n: Any, x: Any) => `${n} only has ${x} left`, ten: '10 whites make a red', title: 'Poker night', pot: 'Pot', opening: 'Opening the table', lost: 'Connection lost. Trying again', me: 'You', bot: (n: Any) => 'Bot ' + n,
      yourTurn: 'Your turn', youDeal: 'You deal', turn: (n: Any) => `${n}’s turn`, choose: 'Pick two', chooseGo: 'Show these two',
      change: 'Exchange', gives: (x: Any) => `Gives ${x}`, noChange: 'No change', unconfirmedExchange: 'Couldn’t confirm the exchange. Check your chips.', oneKind: 'One colour at a time', lend: (x: Any) => `Lend ${x}`, lendMe: 'Someone can lend you some: they drag chips over to you', short: (x: Any) => `${x} more to call`,
      backs: (x: Any) => `You get ${x} back`, howBet: 'Take chips to bet', howRaise: 'Take chips to raise', allMine: 'You have every chip',
      wait: (n: Any) => `Waiting for ${n}`, choosing: (n: Any) => `Waiting for ${n}`, 
      fold: 'Fold', check: 'Check', call: 'Call', bet: 'Bet', raise: 'Raise', allin: 'All in', cap: '4 at most to open round 1',
      raiseTo: (n: Any) => `Raise to ${n}`, betGo: (n: Any) => `Bet\u00a0${n}`, one: (n: Any) => `Take back ${n}`, peek: 'Look at your card', noBlack: 'No black in round 1', checkChips: 'Check your chips', noRaise: (n: number) => `We can’t make change for every call at ${n}`, loanChange: 'That would leave a call without change', noAllin: (n: Any, x: Any) => (n ? `${n} has ${x} left. ` : '') + 'No all-ins in round 1', chip: { k: 'Black', r: 'Red', w: 'White' },
      did: { fold: 'Folded', check: 'Checked', call: 'Called', bet: 'Bet', raise: 'Raised to' }, ready: 'Ready', 
      anteChange: 'Need change for the ante', deal: 'Deal', next: (n: Any) => `${n} deals`, won: (k: Any) => `Won ${k}`, again0: 'Next hand',
      skip: (n: Any) => `Go on without ${n}`, away: 'Away', broke: 'Out of chips',
      name: 'Your name', noName: 'Type a name first.', sit: 'Sit down', back: 'I was here before', who: 'Who are you?', other: 'Sit down with another name', free: 'Free', full: 'All four places are taken.', notme: 'Not me', taken: 'Someone here already has that name.',
      fresh: 'New room', solo: 'Single player', backTo: (l: string[]) => `Back to the room with ${l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' : ''}${l.at(-1)}`, backAlone: 'Back to your room', noRoom: 'That room isn’t there any more. Ask for the link again.', many: 'That’s a lot of new rooms. Try again in an hour.', noMore: 'No more rooms can be made right now.', noNet: 'No connection. Try again.', leave: 'Leave', foldLeave: 'Fold and leave', stay: 'Stay', returnWait: 'Finish this hand first. We may need these chips for change.', returnRefresh: 'Refresh the page, then choose again.', returnStale: 'The table changed. Choose again.', needChips: 'Someone needs more chips first', invite: 'Send the link', invite1: 'Send the invite link', areYou: (n: Any) => `Are you ${n}?`, itsMe: 'Yes, that’s me', later: 'Next hand', copied: 'Link copied',
      sheet: 'Menu', close: 'Close', replay: 'Play again', over: 'It’s over', up1: (n: Any) => `got up with ${n}`, loan: (from: Any, to: Any, n: Any) => `${to} borrowed ${n} from ${from}`, soFar: 'Won so far', inAll: 'Won', chipsStay: 'Your chips stay.', reset: 'Start over', ranks: 'Order of hands', suits: 'If two hands match, the suit decides', free1: 'Free this place',
      news: { sat: (n: Any) => `${n} sat down`, skip: (n: Any) => `Moved on without ${n}` },
      hand(b: Any) {
        const one = ['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'jack', 'queen', 'king', 'ace'], up = (w: string) => w[0].toUpperCase() + w.slice(1)
        const s = (r: number) => one[r] + (r === 4 ? 'es' : 's'), [a, c] = b.ranks, top = one[b.run === 'wheel' ? 3 : a]
        return [`${up(one[a])} high`, `Pair of ${s(a)}`, `${up(s(a))} and ${s(c)}`, `Three ${s(a)}`, `Straight to the ${top}`, `Flush, ${one[a]} high`, `Full house, ${s(a)} over ${s(c)}`, `Four ${s(a)}`, b.run === 'top' ? 'Royal flush' : `Straight flush to the ${top}`][b.cat]
      },
      list: ['Royal flush', 'Straight flush', 'Four of a kind', 'Full house', 'Flush', 'Straight', 'Three of a kind', 'Two pair', 'One pair', 'High card'], low: 'A-2-3-4-5 is the lowest straight',
      goneFold: 'You were gone, so the others folded for you', goneCheck: 'You were gone, so the others checked for you', again: (n: Any, free: Any) => `Tap again and ${n} ${free ? 'checks' : 'folds'}`,
      suitName: ['clubs', 'hearts', 'diamonds', 'spades'], card: (r: Any, s: Any) => `${r} of ${s}`,
    },
    ko: {
      rounds: ['', '첫 베팅', '두 번째 베팅', '마지막 베팅'], first: '선', start: '선', with: (n: Any) => `${n || '판돈'}에서 바꾸기`.replace(/^(?!판돈)(.*)에서/, '$1한테서'), left: (n: Any, x: Any) => `${n} 칩이 ${x}밖에 안 남았어요`, ten: '흰 칩 10개가 빨간 칩 1개예요', title: '포커 한판', pot: '판돈', opening: '들어가는 중이에요', lost: '연결이 끊겼어요. 다시 연결하는 중이에요', me: '나', bot: (n: Any) => '컴퓨터 ' + n,
      yourTurn: '내 차례', youDeal: '카드 돌릴 차례', turn: (n: Any) => `${n} 차례예요`, choose: '두 장 고르세요', chooseGo: '이 두 장 오픈',
      change: '바꾸기', gives: (x: Any) => `${x}로 바꿔요`, noChange: '바꿔 줄 칩이 없어요', unconfirmedExchange: '교환됐는지 알 수 없어요. 칩을 확인해 주세요.', oneKind: '한 가지 색만 바꿀 수 있어요', lend: (x: Any) => `${x} 빌려주기`, lendMe: '누가 칩을 끌어다 주면 다시 할 수 있어요', short: (x: Any) => `콜 하려면 ${x} 더`,
      backs: (x: Any) => `${x} 거슬러 받아요`, howBet: '칩을 집으면 베팅', howRaise: '칩을 집으면 레이즈', allMine: '칩을 다 땄어요!',
      wait: (n: Any) => `${n}님이 돌아오면 다시 시작해요`, choosing: (n: Any) => `${n} 고르는 중이에요`, 
      fold: '다이', check: '체크', call: '콜', bet: '베팅', raise: '레이즈', allin: '올인', cap: '첫 베팅은 4개까지예요',
      raiseTo: (n: Any, c: Any, x: Any) => `${c}\u00a0받고\u00a0${x}\u00a0더`, betGo: (n: Any) => `베팅 ${n}`, one: (n: Any) => `${n} 도로 가져오기`, peek: '내 카드 보기', noBlack: '첫 베팅 때는 검은 칩 못 써요', checkChips: '칩을 확인해 주세요', noRaise: (n: number) => `지금은 ${n}이면 모든 콜에 필요한 칩을 맞출 수 없어요`, loanChange: '이대로 빌려주면 콜할 때 바꿀 칩이 부족해요', noAllin: (n: Any, x: Any) => (n ? `${n} 칩이 ${x}밖에 안 남았어요. ` : '') + '첫 베팅 때는 올인 못 해요', chip: { k: '검은 칩', r: '빨간 칩', w: '흰 칩' },
      did: { fold: '다이', check: '체크', call: '콜', bet: '베팅', raise: '레이즈' }, ready: '골랐어요', 
      anteChange: '흰 칩을 준비해야 시작할 수 있어요', deal: '카드 돌리기', next: (n: Any) => `카드 돌리는 건 ${n} 차례예요`, won: (k: Any) => `${k} 땄어요`, again0: '다음 판',
      skip: (n: Any) => `${n} 빼고 계속하기`, away: '자리에 없어요', broke: '칩 없음',
      name: '이름', noName: '이름을 적어 주세요.', sit: '들어가기', back: '전에 앉았던 자리', who: '누구세요?', other: '다른 이름으로 들어가기', free: '빈자리', full: '자리가 다 찼어요.', notme: '저 아니에요', taken: '이미 있는 이름이에요.',
      fresh: '방 만들기', solo: '혼자 하기', backTo: (l: string[]) => l.join(', '), backAlone: '만들어 둔 방', noRoom: '없어진 방이에요. 링크를 다시 받아 주세요.', many: '방을 너무 많이 만들었어요. 한 시간쯤 있다가 다시 해 보세요.', noMore: '지금은 방을 더 만들 수 없어요.', noNet: '인터넷 연결이 안 돼요. 다시 해 보세요.', leave: '나가기', foldLeave: '다이하고 나가기', stay: '아니요, 더 할래요', returnWait: '이번 판이 끝나면 다시 해 주세요. 지금은 이 칩으로 잔돈을 바꿔야 할 수 있어요.', returnRefresh: '새로고침한 뒤 다시 선택해 주세요.', returnStale: '테이블이 바뀌었어요. 다시 선택해 주세요.', needChips: '칩 떨어진 분이 칩을 더 받아야 시작해요', invite: '링크 보내기', invite1: '초대 링크 보내기', areYou: (n: Any) => `${n} 맞으세요?`, itsMe: '네, 맞아요', later: '다음 판부터', copied: '링크 복사했어요',
      sheet: '메뉴', close: '닫기', replay: '한 판 더', over: '끝났어요', up1: (n: Any) => `${n} 갖고 일어났어요`, loan: (from: Any, to: Any, n: Any) => `${to}: ${from}한테 ${n} 빌렸어요`, soFar: '지금까지 딴 칩', inAll: '딴 칩', chipsStay: '칩은 그대로 있어요.', reset: '처음부터 다시', ranks: '족보', suits: '패가 똑같으면 무늬로 따져요', free1: '자리 비우기',
      news: { sat: (n: Any) => `${n}님이 들어왔어요`, skip: (n: Any) => `${n}님 빼고 계속해요` },
      hand(b: Any) {
        const [a, c] = b.ranks, A = R[a], C = R[c]
        const run = b.run === 'top' ? '마운틴' : b.run === 'wheel' ? '백스트레이트' : `${A} 스트레이트`
        return [`${A}탑`, `${A} 원페어`, `${A}, ${C} 투페어`, `${A} 트리플`, run, `${A} 플러시`, `${A} 풀하우스`, `${A} 포카드`, b.run === 'top' ? '로열 스트레이트 플러시' : b.run === 'wheel' ? '백스트레이트 플러시' : `${A} 스트레이트 플러시`][b.cat]
      },
      list: ['로열 스트레이트 플러시', '스트레이트 플러시', '포카드', '풀하우스', '플러시', '스트레이트', '트리플', '투페어', '원페어', '탑 (노페어)'], low: '백스트레이트(A-2-3-4-5)는 스트레이트 중에 제일 낮아요',
      goneFold: '연결이 끊긴 사이에 다이로 넘어갔어요', goneCheck: '연결이 끊긴 사이에 체크로 넘어갔어요', again: (n: Any, free: Any) => `한 번 더 누르면 ${n} ${free ? '체크' : '다이'}로 넘겨요`,
      suitName: ['클로버', '하트', '다이아', '스페이드'], card: (r: Any, s: Any) => `${s} ${r}`,
    },
  }
  let T = W[lang]

  // ------------------------------------------------------------------ drawing
  // Every amount is counted in whites, and says so.
  // What a number counts: white chips. Beside real chips that's plain to see. Anywhere else the chip itself stands with it.
  const U = '<svg class="u" viewBox="-52 -52 104 104" aria-hidden="true"><use href="#chip" x="-50" y="-50" width="100" height="100"/></svg>'
  const esc = (s: Any) => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
  const icon = (id: string, cls = '') => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`
  const suit = (s: number) => icon('s' + s, 'suit ' + (s === 1 || s === 2 ? 'r' : 'k'))
  const chip = (k: string) => icon('chip', 'chip ' + k)
  // The deck. Every outline and position here is measured off a real modern deck: they come from Chris
  // Aguilar's "Vectorized Playing Cards" (LGPL 3), traced from a 600 dpi scan of the standard faces. The
  // inks, the court frame and the small corner spade are then matched to photographs of real Bee No. 92
  // decks. A card is 100 by 140; the figures are in twentieths of that.
  const FIG: Any = {
    2: 'M79 420l1-18c5-55 17-74 86-132c33-28 44-42 46-58c4-38-30-50-52-50c-29-1-62 17-46 57l-33 9c-6-37 0-72 31-88c40-20 92-12 119 20c17 21 21 51 12 74c-28 60-122 86-129 155l103 0l0-38l31 0l0 70z',
    3: 'M80 354l23-16c19 31 41 52 75 49c51-4 72-56 61-95c-10-35-52-53-85-34c-8 5-17 10-17 10l-12-19l78-91l-85 0l0 37l-32 0l0-67l165 0l0 23c0 0-44 45-59 70c36 1 66 24 76 59c6 19 3 62-5 80c-13 31-49 56-83 57c-56 4-85-34-100-63z',
    4: 'M164 418l0-25l23 0l0-41l-116 0l0-30l125-188l20 0l0 188l36 0l0 30l-36 0l0 41l19 0l0 25zM187 203l-80 119l80 0z',
    5: 'M77 339l29 0c6 17 18 35 34 40c47 11 77-15 86-45c12-36 0-87-32-106c-26-15-66-2-84 30l-20-12l11-120l131 0l0 28l-106 0l-2 50c23-16 58-16 81-4c43 20 64 67 55 123c-12 55-37 86-95 91c-65 0-88-44-88-75z',
    6: 'M78 326c-4-25-4-88-1-107c10-57 32-84 69-92c37-8 88 1 99 49l-31 0c-16-32-58-23-81-9c-19 11-27 58-23 61c0 0 35-26 63-24c59 6 84 57 82 104c-2 58-21 104-84 107c-60-2-87-34-93-89zM226 310c0-40-18-69-53-73c-35-3-70 30-68 71c2 41 19 75 61 75c45 0 60-44 60-73z',
    7: 'M115 419c19-99 39-173 92-253l-108 0l0 34l-29 0l0-65l158 0l20 31c-57 60-108 256-99 253z',
    8: 'M65 339c2-39 16-53 45-74c-23-16-33-39-31-59c5-49 43-73 85-72c42 1 78 33 80 69c3 30-6 45-29 61c27 22 44 36 43 75c-1 38-34 84-92 86c-58 1-102-47-101-86zM228 340c2-36-30-60-66-60c-35 0-66 29-66 61c0 34 41 52 67 52c32 0 62-23 65-53zM216 213c1-30-27-51-56-50c-26 1-53 20-53 45c0 31 31 46 57 47c24 1 52-19 52-42z',
    9: 'M78 355l27-8c10 27 31 35 53 33c39-3 52-46 55-84c-15 16-38 24-58 23c-62-3-78-52-79-103c-1-44 17-75 48-89c17-7 54-7 71 1c38 20 52 54 50 136c0 67-15 145-88 147c-42 5-74-27-79-56zM184 282c13-8 20-15 26-27c5-9 6-13 5-32c-4-49-30-76-67-71c-21 3-33 15-39 36c-13 40 3 86 32 97c13 5 33 3 43-3z',
    10: 'M72 409l0-281l28 0l0 281zM182 128c-26 0-48 24-48 54l0 173c0 30 22 54 48 54l16 0c27 0 48-24 48-54l0-173c0-30-21-54-48-54l-16 0zM190 154c16 0 29 12 29 27l0 176c0 15-13 27-29 27c-15 0-28-12-28-27l0-176c0-15 13-27 28-27z',
    J: 'M159 128l0 31l31 0c0 0 1 30 1 93c0 62 2 93-2 110c-11 41-71 41-83 12c-7-17-5-30-5-47l-33 0c0 0 0 8 0 19c0 45 16 67 52 76c37 9 80-6 95-37c9-17 8-18 8-125c1-72 2-101 2-101l28 0l0-31z',
    Q: 'M159 129c-27 0-55 19-62 54c-2 8-3 22-3 60c-1 57-2 53-2 53l-24-1l1 32l26 0c0 0 0 2 0 20c2 44 9 60 35 72c17 8 48 8 63-3c8-5 9-5 20 1c21 13 39 6 39 6l0-32c-35-1-39-9-30-31c1-2 1-5 1-9c2-36 1-158-3-172c-9-33-36-50-61-50zM156 161c12 0 25 9 31 24c6 17 6 15 7 117c1 50-1 50-1 50c-19-26-43-44-70-53c0 0 0 2 0-47c-1-51 0-62 8-75c6-11 15-16 25-16zM139 344c16 13 31 28 42 41c-15 10-31 11-40 6c-11-6-16-20-17-43c0-13 4-14 15-4z',
    K: 'M68 131l0 26l25-1l0 227l-27 0l0 27l76 0l0-27l-20 0l0-65l33-43l44 108l-28 0l0 27l84 0l0-27l-23 0l-59-139l60-88l18 0l0-25l-80 0l0 25l26 0l-75 108l0-108l20 0l0-25z',
    A: 'M69 415l0-24l24 0l50-261l29 0l56 261l19 0l0 24l-65 0l0-24l17 0l-7-40l-66 0l-5 40l18 0l0 24zM187 322l-29-139l-27 139z',
  }
  // Bee's jumbo-index deck (No. 77), for phones: the same cards with letters you can read at arm's length, and the
  // picture small inside its blue frame. Every letter is one even line, so these are the lines, traced from photos.
  const BIG: Any = {
    2: 'M-6.4 7.1C-6.2 3.4-3.6 1.3.2 1.3C4.2 1.3 6.7 3.6 6.7 6.8C6.7 10.4 4 11.5.4 12.8C-3.6 14.2-6 16-6.1 20.7H6.1V15.4',
    3: 'M-6.4 6.5V1.3H7M6.2 1.9L-5.5 10.1M-2.6 8.6C-1.2 8.1 0 8.1.9 8.2C4.6 8.6 6.7 11.1 6.7 14.4C6.7 18.2 3.9 20.7 0 20.7C-3.9 20.7-6.6 18.2-6.8 13.9',
    4: 'M3.6 0V20.8M3 1.1L-7.1 13.6V14.7H8.4M-.9 20.8H8.2',
    5: 'M7.2 1.3H-4.7L-5.5 11.2M-5.2 10.3C-3.9 9-2 8.3.2 8.3C4.2 8.3 6.6 11 6.6 14.5C6.6 18.3 3.9 20.7 0 20.7C-3.8 20.7-6.2 18.6-6.5 14.7',
    6: 'M-6.5 14.7C-6.5 11-3.7 8.6.3 8.6S6.9 11 6.9 14.7S4.2 20.7.3 20.7S-6.5 18.4-6.5 14.7C-7.6 7-5.8 1.3-.2 1.3C3.6 1.3 6.2 3.2 6.9 7',
    7: 'M-6.5 6.8V1.3H7.7M6.7 1.3C3.3 6 1 13 .9 22',
    8: 'M-.1 11.2C-4 11.2-6.3 9.3-6.3 6.3S-3.8 1.3-.1 1.3S6.1 3.3 6.1 6.3S3.8 11.2-.1 11.2C-4.4 11.2-7 13-7 16S-4.3 20.7 0 20.7S7 19 7 16S4.2 11.2-.1 11.2',
    9: 'M6.5 7.3C6.5 11 3.7 13.4-.3 13.4S-6.9 11-6.9 7.3S-4.2 1.3-.3 1.3S6.5 3.6 6.5 7.3C7.6 15 5.8 20.7.2 20.7C-3.6 20.7-6.2 18.8-6.9 15',
    10: 'M-8 0V22M-3 7.2C-3 3.3-.8 1.3 2.5 1.3S8 3.3 8 7.2V14.8C8 18.7 5.8 20.7 2.5 20.7S-3 18.7-3 14.8Z',
    J: 'M3.2 1.2V14.8C3.2 18.6.9 20.7-2 20.7S-6.7 18.7-6.7 15.2V14.2M-1.6 1.2H7.9',
    Q: 'M-6.9 7.3C-6.9 3.4-4.7 1.3-.8 1.3S5.5 3.4 5.5 7.3V14.2C5.5 18.1 3.2 20.2-.8 20.2S-6.9 18.1-6.9 14.2ZM-9.6 17C-8 14.7-5.5 13.9-3 14.3C1.5 15 3.1 18.9 6 20.5C7.3 21.2 8.6 21.3 10 21.2',
    K: 'M-5.9 1.2V20.8M-10.3 1.2H-1.4M-10.3 20.8H-1.4M1.6 1.2H10.4M1.6 20.8H10.5M6 1.2L-5.9 14.4M-1.4 9.2L6.2 20.8',
    A: 'M-5.9 20.8L-.4 1M.5 1L5.9 20.8M-1.8.7H1.9M-4.2 14H4.2M-9.9 20.8H-2M1.9 20.8H9.9',
  }
  // Where the pips sit differs a little by suit: clubs are wider, so their columns stand closer in.
  const SUIT: Any = [[27.6, .407, .417, 28.4], [25, .41, .443, 28.4], [25, .41, .41, 28.4], [25, .352, .44, 28.4]]
  const TWO = [[0, 25.5], [0, 114.5]], FOUR = [[1, 25.5], [1, 114.5]], SIX = [...FOUR, [1, 70]], TEN = [...FOUR, [1, 54.9], [1, 85.1]]
  const SPOTS: Any = { 2: TWO, 3: [...TWO, [0, 70]], 4: FOUR, 5: [...FOUR, [0, 70]], 6: SIX, 7: [...SIX, [0, 47.7]], 8: [...SIX, [0, 47.7], [0, 92.3]], 9: [...TEN, [0, 70]], 10: [...TEN, [0, 40.2], [0, 99.8]], A: [[0, 70]] }
  // Big letters wherever the screen is small: a phone either way up.
  const small = matchMedia('(max-width:899px),(max-height:519px)'), wide = matchMedia('(min-width:900px) and (min-height:560px) and (min-aspect-ratio:1/1)')
  const face = (c: number) => `<svg viewBox="0 0 100 140" aria-hidden="true">${small.matches ? jumbo(c) : full(c)}</svg>`
  const court = (s: number, j: number, x: number, y: number, w: number, h: number) => `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${s * 280} ${j * 455} 280 455" preserveAspectRatio="none"><image href="${courts}" width="1120" height="1365"/></svg>`
  function jumbo(c: number) {
    const r = R[c >> 2], s = c & 3, pip = (x: number, y: number, z = 12.6) => `<use href="#s${s}" width="${z}" height="${z}" transform="${y > 70 ? `rotate(180 ${x} ${y}) ` : ''}translate(${x - z / 2} ${y - z / 2})"/>`
    const corner = `<path d="${BIG[r]}" transform="translate(13.2 7.4)" fill="none" stroke="currentColor" stroke-width="${'JQKA'.includes(r) ? 2.8 : 2.6}"/>${pip(12.9, 47.5, 21.5)}`
    const middle = c === 51 ? '<use href="#ace" width="100" height="140" transform="translate(27.5 38.5) scale(.45)"/>' : SPOTS[r]?.flatMap(([side, y]: number[]) => { const v = 70 + (y - 70) * 0.66; return side ? [pip(36.5, v), pip(63.5, v)] : [pip(50, v)] }).join('') ?? court(s, (c >> 2) - 9, 25.4, 28.6, 49.2, 82.8)
    return `${corner}<g transform="rotate(180 50 70)">${corner}</g>${middle}<rect x="25.4" y="28.6" width="49.2" height="82.8" rx=".8" fill="none" stroke="#1d4693" stroke-width=".9"/>`
  }
  function full(c: number) {
    const r = R[c >> 2], s = c & 3, court = (c >> 2) - 9, [col, w, h, y0] = SUIT[s] // J Q K are 0 1 2
    const big = s > 2 ? 28.1 : 27, pip = (x: number, y: number) => `<use href="#s${s}" width="${big}" height="${big}" transform="${y > 70 ? `rotate(180 ${x} ${y}) ` : ''}translate(${x - big / 2} ${y - big / 2})"/>`
    const corner = `<path transform="scale(.05)" d="${FIG[r]}"/><use href="#s${[5, 1, 6, 4][s]}" width="27" height="27" transform="translate(${(8.1 - 13.5 * w).toFixed(2)} ${(y0 - 13.5 * h).toFixed(2)}) scale(${w} ${h})"/>`
    const middle: string = c === 51 ? '<use href="#ace" width="100" height="140"/>' : SPOTS[r]?.flatMap(([side, y]: number[]) => (side ? [pip(col, y), pip(100 - col, y)] : [pip(50, y)])).join('')
      ?? `<svg x="15" y="13.7" width="70" height="112.6" viewBox="${s * 280} ${court * 455} 280 455" preserveAspectRatio="none"><image href="${courts}" width="1120" height="1365"/></svg><path d="M14.8 13.5H85.2V126.5H14.8z" fill="none" stroke="#0c2668" stroke-width="1"/>`
    return `${corner}<g transform="rotate(180 50 70)">${corner}</g>${middle}`
  }
  // Chips seen from the side, as they lie in the case. Each one is turned a little differently, and
  // its six blocks get narrower towards the edges, the way they do on the real ones.
  const INK: Any = { k: ['#222328', '#ebe8dc'], b: ['#27448f', '#ebe8dc'], g: ['#38894f', '#ebe8dc'], r: ['#ad2330', '#ebe8dc'], w: ['#ebe8dc', '#25347c'] }
  // Chips standing on the table, seen from where you sit. A stack is chip on chip, each turned and nudged a
  // little. The plastic is dead matte (checked against photos of used ones), so there is no highlight anywhere,
  // only a faint shade towards one side. Every one of them is a separate thing (`g.c`) that can be picked up, slid over and put down.
  const RISE = 8.4, seen = new Map<string, string>()
  // Where a chip lies in its stack. The ones you've taken stand clear above the rest. A chip only ever goes up or down, never sideways.
  const LIFT = 26, ROOM = 4
  const where1 = (i: number, r: number, up = -1) => `transform:translate(${((r - 0.5) * 3.4 + (Math.floor(i / 5) % 2 ? 8.5 : 0)).toFixed(1)}px,${up >= 0 ? (-(i - up) * RISE - LIFT - up * ROOM).toFixed(1) : -(i * RISE).toFixed(1)}px)`
  function coin(k: string, i: number, seed: number, faced: boolean) {
    const id = `${k}${i}.${seed}.${faced}`
    if (seen.has(id)) return seen.get(id)!
    const [c, b] = INK[k], roll = (n: number) => { const x = Math.sin((i + 1) * 12.9898 * n + seed * 78.233 + k.charCodeAt(0) * 3.7 + n) * 43758.5453; return x - Math.floor(x) }
    // Every fifth chip starts a new five, nudged aside, so eight reads as five and three.
    const turn = Math.floor(roll(1) * 60)
    const p = (d: number, y: number) => `${(50 - 49.6 * Math.cos(d / 57.2958)).toFixed(1)} ${(31 + y + 30 * Math.sin(d / 57.2958)).toFixed(1)}`
    let blocks = ''
    for (let j = 0; j < 4; j++) {
      const m = turn + j * 60, a = Math.max(0, m - 8.4 - roll(3 + j)), z = Math.min(180, m + 8.4 + roll(7 + j))
      if (z > a) blocks += `M${p(a, 0)}L${p((a + z) / 2, 0)}L${p(z, 0)}L${p(z, RISE)}L${p((a + z) / 2, RISE)}L${p(a, RISE)}z`
    }
    const body = `M0 31v${RISE}a50 30 0 0 0 100 0v${-RISE}`
    const out = `<g class="c" data-c="${k}" data-k="${i}" data-r="${roll(2).toFixed(2)}" style="${where1(i, i ? roll(2) : 0.5)}"><path d="${body}a50 30 0 0 0 -100 0z" fill="${c}"/><path d="${blocks}" fill="${b}"/><path d="${body}a50 30 0 0 1 -100 0z" fill="url(#round)"/><path d="M2.4 ${40 + RISE - 0.4}A50 30 0 0 0 97.6 ${40 + RISE - 0.4}" fill="none" stroke="#000" stroke-opacity="${k === 'k' ? 0.8 : 0.3}" stroke-width=".9"/>${faced ? `<g transform="translate(50 31) scale(1 .6)"><g class="spin" style="--c:${c};--n:${b}${k === 'w' ? ';--e:.17' : ''}"><use href="#chip" x="-50" y="-50" width="100" height="100" transform="rotate(${90 - turn})"/></g></g>` : ''}</g>`
    seen.set(id, out)
    return out
  }
  const DIM = '<path class="dim" data-k="dim" d="M0 31a50 30 0 0 1 100 0v6.4a50 30 0 0 1-100 0z"/>'
  // `up` of them are being taken: they stand apart, and the ones that stay go dark.
  const chipAt = (k: string, i: number, n: number, seed: number, faced: boolean, up = 0, dims = false) => {
    const g = coin(k, i, seed, faced)
    if (!up) return dims ? g.replace(/<\/g>$/, DIM + '</g>') : g
    const j = i - (n - up)
    return j < 0 ? g.replace(/<\/g>$/, DIM + '</g>') : g.replace('class="c"', 'class="c up1"').replace(/data-r="([\d.]+)" style="[^"]*"/, (_, r) => `data-r="${r}" style="${where1(i, +r, j)}"`)
  }
  const stack = (k: string, n: number, seed = 1, style = '', all = false, up = 0) => `<svg class="stack" data-k="${k}${seed}" viewBox="0 0 100 69" aria-hidden="true"${style ? ` style="${style}"` : ''}><ellipse data-k="s" cx="53" cy="43" rx="57" ry="34" fill="url(#shade)"/>${Array.from({ length: n }, (_, i) => chipAt(k, i, n, seed, all || up > 0 || i > n - 3, up, all)).join('')}</svg>`
  // Blacks, reds and whites. Nothing is worked out from an amount: what you see is what is really there.
  const KINDS = ['k', 'r', 'w'], VAL: Any = { k: 50, r: 10, w: 1 }
  const list = (c: Mix) => c.flatMap((n, i) => Array(n).fill(KINDS[i])) as string[], one = (k: string) => KINDS.map(x => +(x === k)) as Mix
  // Chips that are expected somewhere, and the ones that are there already. What's missing is the silhouette of the very chips that
  // will lie there: the right colour, as many as it takes, each in its own place. When one comes, it fills its place, and nothing
  // else moves. They stand in stacks by colour, as they'd be put down, and an empty stack fills from the table up.
  const hollow = (k: string, real: number, n: number, seed = 3, aim = '') => {
    const y = (i: number) => (31 - i * RISE).toFixed(1), left = n - real
    return left ? `<g class="ghost"${aim}>${Array.from({ length: left }, (_, i) => coin(k, real + i, seed, true).replace('class="c"', '')).join('')}</g><path d="M0 ${y(n - 1)}a50 30 0 0 1 100 0v${(RISE * left).toFixed(1)}a50 30 0 0 1-100 0z"/><path d="M0 ${y(n - 1)}a50 30 0 0 0 100 0"/>` : ''
  }
  const partly = (k: string, real: number, n: number, seed = 3, aim = '') => {
    return `<svg class="stack shell" data-k="${k}" viewBox="0 0 100 69" aria-hidden="true">${real ? `<ellipse data-k="s" cx="53" cy="43" rx="57" ry="34" fill="url(#shade)"/>${Array.from({ length: real }, (_, i) => coin(k, i, seed, true)).join('')}` : ''}${hollow(k, real, n, seed, aim)}</svg>`
  }
  function lot(k: string, real: number, n: number, tap = false, aim = '') {
    return Array.from({ length: Math.ceil(n / 10) }, (_, i) => {
      const m = Math.min(10, n - i * 10), r = Math.max(0, Math.min(m, real - i * 10)), pic = partly(k, r, m, i + 3, aim), at = `data-k="e${k}${i}" style="--n0:${m}"`
      return r && tap ? `<button ${at} class="one" data-do="unfore" data-arg="${k}" data-n="${r}" aria-label="${T.one(VAL[k])}">${pic}</button>` : `<span ${at} class="one">${pic}</span>`
    }).join('')
  }
  const places = (real: Mix, rest: Mix) => KINDS.map((k, j) => lot(k, real[j], real[j] + rest[j])).join('')
  // The cloth in front of you. Each colour that lies there or is asked for has its own spot, in the order they came. When you put
  // something down or take it back, everything else stays where it is.
  const laid = (real: Mix, rest: Mix, sum: number, aim = '') => {
    const n = (k: string) => { const j = KINDS.indexOf(k); return real[j] + rest[j] }, at = [...ui.order, ...KINDS.filter(k => n(k) && !ui.order.includes(k))] as string[]
    while (at.length && !n(at.at(-1)!)) at.pop() // an empty spot at the end needs no room
    return at.map(k => `<span class="lot" data-k="e${k}">${lot(k, real[KINDS.indexOf(k)], n(k), true, aim)}</span>`).join('') + `<b class="cost" style="--high:${Math.min(10, Math.max(1, ...KINDS.map(n)))}">${sum}</b>`
  }
  const missing = (c: Mix) => places(NONE, c)
  // Someone's own chips: stacks of ten, side by side, and what's left over in a last short one. In front of you every colour keeps
  // its place, even when it's gone, so red is always where red was. With many stacks they stand closer together. A chip never
  // gets smaller, and a stack never gets higher.
  const HIGH10 = STACK_HEIGHT
  const shape = (c: Mix, most = 5, columns?: StackLayout) => { const n = stackLayout(c,columns).reduce((n, m) => n + m.length, 0); return `--over:${n > most ? ((n - most) / (n - 1)).toFixed(3) : 0}` }
  // With a lot of chips they stand in two rows, whites in front and the big ones behind, as people build them up. Side by side they'd be
  // so close together that nobody could tell one stack from the next.
  const heaped = (c: Mix, columns?: StackLayout) => { const [k, r, w] = stackLayout(c,columns).map(m => m.length); return k + r + w > 6 && w > 1 && k + r > 0 }
  const rows = (c: Mix, most: number, columns?: StackLayout) => { const [k, r, w] = stackLayout(c,columns).map(m => m.length), n = heaped(c,columns) ? Math.max(k + r, w) : k + r + w; return `--over:${n > most ? ((n - most) / (n - 1)).toFixed(3) : 0}` }
  // How many are being taken off each column. With only the amounts known, they come off the last column first.
  type Lift = Record<string, number>
  function lifts(c: Mix, up: Mix, columns?: StackLayout): Lift {
    return chooseStacks(stackLayout(c,columns),up) ?? {}
  }
  const amount = (l: Lift) => KINDS.map(k => Object.keys(l).reduce((n, c) => n + (c[0] === k ? l[c] : 0), 0)) as Mix
  const both = (a: Lift, b: Lift, sign = 1) => { const o: Lift = { ...a }; for (const c in b) { o[c] = (o[c] ?? 0) + sign * b[c]; if (o[c] <= 0) delete o[c] } return o }
  // So many of each colour off the stacks, the last stack of a colour first, not counting what's already been taken off them.
  function off0(c: Mix, columns: StackLayout, gone: Lift = {}): Lift {
    const all = chooseStacks(columns,plus(c,amount(gone)),gone)
    return all ? both(all,gone,-1) : {}
  }
  const tagged = (n: number, k: string) => `<b class="tag" data-k="tag">${n * VAL[k]}</b>`
  // `soon`: chips that would come on top.
  // `less`: chips that belong to a stack and are somewhere else just now, in your fingers or in front of you. They're missing from
  // the very stack they came off, and an empty stack keeps its place.
  function stock(c: Mix, up: Lift = {}, mine = false, soon: Mix = NONE, less: Lift = {}, columns?: StackLayout) {
    const current = stackLayout(c, columns), planned = addStacks(current, soon)
    return KINDS.map((k, j) => {
      if (!planned[j].length) return mine && planned.slice(j).some(row => row.length) ? `<i data-k="${k}" class="spare0"></i>` : ''
      return `<span data-k="${k}">${planned[j].map((size, i) => {
        const n = size - (less[k + i] ?? 0), r = Math.max(0, Math.min(n, (current[j][i] ?? 0) - (less[k + i] ?? 0))), u = up[k + i] ?? 0, pic = !n || r < n ? partly(k, r, n, i + 3, ' data-aim') : stack(k, n, i + 3, '', mine, u)
        if (mine && !n) {
          // A valid grip can empty its own source before Interact starts moving. Keep that button's geometry until release.
          const source = grip?.kind === 'chip' && grip.col === k + i && grip.b.matches('.slot') && ui.hand?.cols[k + i]
          const tag = source ? 'button' : 'span'
          return `<${tag} data-k="${k + i}" class="slot empty" data-arg="${k}" data-col="${k + i}" style="--n0:0;--u:0" aria-hidden="true"${source ? ' tabindex="-1"' : ''}>${pic}</${tag}>`
        }
        return mine ? `<button data-k="${k + i}" class="slot ${u ? 'pick' : ''}" data-do="add" data-arg="${k}" data-col="${k + i}" style="--n0:${n};--u:${u}" aria-label="${T.chip[k]} ${VAL[k]}, ×${n}">${pic}${u ? tagged(u, k) : ''}</button>` : `<i data-k="${k + i}" class="col ${u ? 'pick' : ''}">${pic}</i>`
      }).join('')}</span>`
    }).join('')
  }
    // `at` is when a card leaves the dealer's hand, in milliseconds. Cards already on the table have none.
  function card(c: number, o: { spare?: boolean; key?: boolean; at?: number | null } = {}) {
    const s = c & 3, red = s === 1 || s === 2 ? ' r' : ' k', label = T.card(R[c >> 2], T.suitName[s])
    const cls = `card${red}`
    return `<li data-k="c${c}"${o.spare || o.key ? ` class="${o.spare ? 'spare' : 'key'}"` : ''}${o.at != null ? ` data-at="${o.at}"` : ''}><span class="${cls}" role="img" aria-label="${label}">${face(c)}</span></li>`
  }
  const back = '<svg viewBox="0 0 100 140" aria-hidden="true"><use href="#back"/></svg>', mini = `<i class="mini">${back}</i>`
  // One of your own hidden cards. It lies face down and stays face down. When you peek, only the edge nearest you bends
  // up, and since that edge comes up towards you, what's printed in its corner reads the right way up.
  // One that was dealt to another of your browsers stays face down in this one.
  const secret = (c: number | null, i: number, at: number | null) => c == null ? `<li data-k="u${i}" style="--i:${i}"><span class="card back">${back}</span></li>` : `<li data-k="c${c}" class="${c === ui.unseen ? 'fresh' : ui.up ? 'up' : ''}" style="--i:${i}"${at != null ? ` data-at="${at}"` : ''}><span class="card back">${back}</span><span class="card edge ${(c & 3) === 1 || (c & 3) === 2 ? 'r' : 'k'}" aria-hidden="true">${face(c)}</span></li>`
  // While you choose two, your four cards are in your hand: held at the edge of the table nearest you, facing you. A card is one
  // sheet of paper, so you see its face and nothing of its back, except on its way to you.
  const inHand = (c: number, i: number, at: number | null, on = false) => { const g = ui.card?.c === c ? ui.card : null; return `<li data-k="c${c}" class="${on ? 'sel' : ''} ${g ? 'drag' : ''}" style="--f:${i}${g ? `;translate:${g.x}px ${g.y}px` : ''}"${at != null ? ` data-at="${at}"` : ''}><span class="card back">${back}</span><button class="card ${(c & 3) === 1 || (c & 3) === 2 ? 'r' : 'k'}" data-do="mark" data-arg="${c}" aria-pressed="${on}" aria-label="${T.card(R[c >> 2], T.suitName[c & 3])}">${face(c)}</button></li>` }
  const backs = (n: number, at: (i: number) => number | null, eyes: number[] = []) => Array.from({ length: n }, (_, i) => `<li class="b ${eyes.includes(i) ? 'held' : ''}" data-k="b${i}"${at(i) != null ? ` data-at="${at(i)}"` : ''}><span class="card back">${back}</span></li>`).join('')
  // One card at a time, clockwise from whoever the round starts with, as at the table.
  const DEAL = 125, NEXT = 340 // milliseconds between two cards
  function leaves(id: string, down: boolean) {
    const h = S.hand, live = h.seats.filter((s: Any) => !s.folded), from = live.findIndex((s: Any) => s.id === h.first), n = live.length
    const pos = (live.findIndex((s: Any) => s.id === id) - from + n) % n
    return (i: number, last: number) => (h.over || h.due || (!h.street && live[(pos + from) % n]?.ready) ? null : h.street === 0 ? 60 + (i * n + pos) * DEAL : i === last && down === (h.street === 3) ? 40 + pos * NEXT : null)
  }
  // The pot: everyone's chips pushed together, lying as they fell. The highest ones are in the middle.
  // The pile. Every chip in it has its own place that never changes, so when more come in, nothing that lies there moves.
  // `tight`: how closely they lie, for a heap that has to stand beside somebody's stacks.
  function heap(c: Mix, soon: Mix = NONE, tight = 1, lift: Mix = NONE) {
    const at = plus(c, soon).flatMap((m, j) => Array.from({ length: Math.min(m, 84) }, (_, i) => {
      const n = i % 28, up = Math.floor(i / 28), a = n * 2.39996 + [2.6, 1.1, 0.4][j], far = 0.3 * Math.sqrt(n + [0.5, 1.4, 0.15][j])
      return { k: KINDS[j], i, not: i >= c[j], x: far * 1.15 * tight * Math.cos(a), y: far * 0.52 * tight * (tight < 1 ? 0.8 : 1) * Math.sin(a), up: (up * 0.2 + Math.max(0, 1.1 - far) * 0.16 + (j < 2 ? 0.3 : 0)) * (tight < 1 ? 0.6 : 1) + (i < c[j] && i >= c[j] - lift[j] ? 0.25 : 0) }
    }))
    return at.sort((a, b) => a.up - b.up || a.y - b.y).map(c => `<svg class="stack ${c.not ? 'shell' : ''}" data-k="${c.k}${c.i}" viewBox="0 0 100 69" aria-hidden="true" style="transform:translate(${c.x.toFixed(2)}em,${(c.y - c.up).toFixed(2)}em)">${c.not ? partly(c.k, 0, 1, c.i + 20, ' data-aim').replace(/^<svg[^>]*>|<\/svg>$/g, '') : `<ellipse data-k="s" cx="53" cy="43" rx="57" ry="34" fill="url(#shade)"/>${coin(c.k, 0, c.i + 20, true)}`}</svg>`).join('')
  }
  const spread = (c: Mix) => Math.min(4.4, Math.max(2.2, 0.69 * Math.sqrt(Math.min(28, Math.max(...c)) + 1) + 1)).toFixed(2)
  // What is worth the same: a black and five reds, a red and ten whites, and back again.
  let S: Any = null, ui: Any = { order: [], sel: [], lie: null, bag: [0, 0, 0], lift: {}, out: {}, fore: [0, 0, 0], hand: null, card: null, why: '', skip: '', no: 0, x: 0, need: 0, sure: false, end: false, sent: false, note: '', draft: keep.get('name' + as0) ?? '' }
  let online = false, seenNews = 0, wasMine = false, soon: Any = 0
  const nm = (p: Any) => (p.name === '~me' ? T.me : p.name[0] === '~' ? T.bot(p.name.slice(1)) : p.name)
  // The open cards that made somebody highest: the pair, the three, both pairs, or the one high card.
  const first = (s: Any, h: Any) => h?.street > 0 && !h.over && !h.faceUp && h.lead === s?.id
  // Next to a small row of cards there's only room for the kind of hand.
  const tag = (b: Any) => (b.cat < 4 || b.cat === 7 || lang === 'ko' ? T.hand(b) : T.list[b.cat === 8 && b.run === 'top' ? 0 : 9 - b.cat])
  const who = (id: string) => { const p = S.players.find((p: Any) => p.id === id); return p ? nm(p) : '' }
  const btn = (act: string, label: string, cls = '', arg = '', off = false, identity = act + arg) =>
    `<button data-k="${identity}" class="${cls}" data-do="${act}" data-arg="${esc(arg)}"${off || (S && lost() && !ANYTIME.test(act)) ? ' aria-disabled="true"' : ''}>${label}</button>`

  // Once hands are compared, the five that count lie together and the other two are pushed aside.
  // They're laid out the way people do it: pairs and threes first, then from high to low.
  const sorted = (cards: number[], five?: number[]) => {
    if (!five) return cards
    const many = (c: number) => five.filter(x => x >> 2 === c >> 2).length, low = five.every(c => [12, 0, 1, 2, 3].includes(c >> 2)) && five.every(c => many(c) === 1)
    const at = (c: number) => (low && c >> 2 === 12 ? -1 : c >> 2)
    return [...[...five].sort((a, b) => many(b) - many(a) || at(b) - at(a) || b - a), ...cards.filter(c => !five.includes(c)).sort((a, b) => b - a)]
  }
  // The end of a hand, told by the cards. Every card stays where it has been lying all along. The hidden ones turn over in their
  // place. Then what each of them had moves up: the pair, the straight, and only as many of the others as it took to tell two hands
  // apart. So yours and theirs can be compared at a glance. A card that's moved up means this and nothing else, and during a hand nothing says what anybody has: that's the game.
  function told(cards: number[], id: string) {
    const { best, pots } = S.hand.over, b = best[id], many = (c: number) => b.cards.filter((x: number) => x >> 2 === c >> 2).length
    const core = (b: Any) => ([4, 5, 6, 8].includes(b.cat) ? 5 : b.cat === 7 ? 4 : b.cat === 3 ? 3 : b.cat === 2 ? 4 : b.cat === 1 ? 2 : 1)
    const top = best[pots[0].win], next = pots[0].who.filter((x: string) => x !== pots[0].win).map((x: string) => best[x]).sort((a: Any, b: Any) => b.score - a.score)[0]
    let n = core(b)
    // Equal so far? Then the next card decides, and so on down.
    if (next && next.cat === top.cat && b.cat === top.cat) {
      const at = top.ranks.findIndex((r: number, i: number) => r !== next.ranks[i]), groups = { 0: 1, 1: 1, 2: 2, 3: 1, 7: 1 } as Any
      const equal = b.ranks.slice(0, groups[b.cat] ?? 9).every((r: number, i: number) => r === top.ranks[i])
      if (groups[b.cat] && at >= groups[b.cat] && equal) n += at - groups[b.cat] + 1
    }
    const key = sorted(cards, b.cards).slice(0, Math.min(5, n))
    return (c: number) => ({ key: key.includes(c), spare: !key.includes(c) })
  }
  // Little reminders come back every evening until you've done the thing once that evening. Weeks can pass between games.
  const today = new Date().toDateString(), knows = (k: string) => keep.get(k) === today, learn = (k: string) => keep.set(k, today)

  // A chip is with somebody or in the pile, and nowhere else. So what each person did stands beside them the way they'd say it,
  // until the next card: "Raised to 12", "Called". A raise wipes the other answers away, because they don't count any more. Empty
  // spots take their place: this many are still expected from you.
  const word = (t: string, cls = '') => `<b class="word ${cls}" data-k="b1">${t}</b>`
  const between = () => !S.hand || (!!S.hand.over && !S.hand.over.still)
  const owes = (s: Any, chips: number) => { const h = S.hand; return !s || s.folded || !h.street || h.due || h.over ? 0 : Math.min(h.high - s.bet, chips) }
  const count1 = (has: Mix, n: number) => exact(has, n, black()) ?? NONE
  // Everything that's bet is in the pile at once. Until the next card, what each of them put in this round stands together on their own
  // side of it, so you can see whose it is, and what they still owe stands there as an outline. If they paid with a big chip and took
  // change, other chips from the pile stand for it. (An upright phone has no room around the pile. There it's in each person's own row.)
  function sides(h: Any) {
    let heap: Mix = h?.pot ?? NONE; const side: Record<string, Mix> = {}
    if (h && !h.over) for (const s of h.seats) if (s.bet > 0) { // once hands are compared, all of it is one pile
      const p: Mix = s.put ?? NONE, own = p.every((n, i) => n >= 0 && n <= heap[i]) && worth(p) === s.bet ? p : exact(heap, s.bet)
      if (own) { side[s.id] = own; heap = plus(heap, own, -1) }
    }
    return { heap, side }
  }
  // Somebody's chips on their side, what would come on top, and the word for it. A word about chips stands by those chips.
  // More than three stacks stand closer together, so the place never gets wider.
  function stake(id: string, real: Mix, rest: Mix) {
    const on = KINDS.map((k, j) => (real[j] + rest[j] ? `<span class="lot" data-k="e${k}">${lot(k, real[j], real[j] + rest[j])}</span>` : '')).join(''), n = real.reduce((n, m, j) => n + Math.ceil((m + rest[j]) / 10), 0)
    return on ? `<span class="need0 bets" data-k="bets" data-side="${id}" style="--over:${n > 3 ? ((n - 3) / (n - 1)).toFixed(3) : 0}">${on}</span>` : ''
  }
  const cost = (n: number) => (n > 0 ? `<b class="cost" data-k="cost">${n}</b>` : '')
  // What somebody has bet this round and what they still owe, as chips, and in words what that is. In a row on a phone your own
  // outline is where you lay the chips out, so here it only shows while you carry some that would go in.
  function bet(s: Any, h: Any, chips: number): [string, string] {
    const real = sides(h).side[s.id] ?? NONE, n = owes(s, chips), has = S.players.find((p: Any) => p.id === s.id)?.has ?? NONE
    if (s.id === S.me && !wide.matches) return [stake(s.id, real, S.options && ui.hand && !ui.hand.done && ui.x >= S.options.call && !raiseRefusal(ui.bag) ? ui.bag : NONE), n > 0 || !s.bet || s.folded ? '' : said(s, h, chips)]
    if (s.id === S.me && S.options) return [stake(s.id, real, ui.x ? (raiseRefusal(ui.bag) ? NONE : ui.bag) : n > 0 ? lacks(n, has) : NONE), cost(ui.x || n)]
    return [stake(s.id, real, n > 0 ? count1(has, n) : NONE), n > 0 ? cost(n) : s.folded || !s.bet ? '' : said(s, h, chips)]
  }
  const staked = (s: Any, h: Any, chips: number) => bet(s, h, chips).join('')
  // What somebody just won lies beside their stacks as it lay in the middle, with what it is. At the next deal it's put away. You can
  // put yours into your stacks earlier with a touch: when you've won everything, there's no next deal until you've lent somebody some.
  const stacked = (id: string) => S.hand?.over?.stacked?.includes(id) || (id === S.me && ui.stacked === S.hand?.no)
  function uncollected(p: Any): Mix {
    const over = S.hand?.over
    if (!over || over.still || !p || over.stacked?.includes(p.id)) return NONE
    const chips = over.got?.[p.id] ?? NONE
    return chips.every((n: number, i: number) => n <= p.has[i]) ? chips : NONE
  }
  function wonBy(id: string): Mix {
    return stacked(id) ? NONE : uncollected(S.players.find((p: Any) => p.id === id))
  }
  const columnsOf = (p: Any): StackLayout => {
    const heap = uncollected(p), layout = stackLayout(plus(p.has, heap, -1), S.stackSources ? p.columns : undefined)
    // Use the same columns for local collection and its accepted answer.
    return stacked(p.id) && worth(heap) ? addStacks(layout, heap) : layout
  }
  const currentSource = (layout: StackLayout, take: Lift) => S.stackSources && Number.isSafeInteger(S.stackGeneration) ? sourceFor(layout,take,S.stackGeneration) : undefined
  function won(id: string) {
    const over = S.hand?.over, gain = over?.gain[id]
    const chips = wonBy(id)
    if (!gain) return ''
    const resultOnly = !worth(chips) && !over.still
    const word = `<b class="word ${resultOnly ? 'result' : 'top1'}" data-k="b2">${T.won(String(gain))}</b>`
    // After the chips are stacked, this is still the result of the finished hand at this place.
    if (resultOnly) return word
    const [tag, act] = id === S.me && worth(chips) ? ['button', ' data-do="stack"'] : ['span', '']
    const pile = `<span class="heap" data-k="wh" data-won="${id}">${worth(chips) ? heap(chips, NONE, 0.5) : ''}</span>`
    return `<${tag} class="won" data-k="won"${act}>${word}${pile}</${tag}>`
  }
  const spots = (c: Mix, n: number) => missing(c) + (n > 1 ? `<b class="cost">${n}</b>` : '')
  function said(s: Any, h: Any, chips: number) {
    const k = s.last?.k, now = h.just?.id === s.id, o = h.over
    if (o) {
      // What they had. If two hands were the same, the suit is what decided.
      const b = o.best[s.id], tie = b && o.bySuit && o.best[o.pots[0].win].score >> 2 === b.score >> 2
      return b ? word(`${s.id === S.me ? T.hand(b) : tag(b)}${tie ? suit(b.score & 3) : ''}`) : ''
    }
    if (!h.street) return ''
    if (s.folded) return ''
    if (!s.bet) return k === 'check' && (now || !h.high) ? word(T.did.check) : ''
    if (s.bet < h.high && chips > 0) return ''
    return chips < 1 ? word(`${T.allin} ${s.bet}`, h.by === s.id ? 'top1' : '') : h.by === s.id ? word(`${T.did[k ?? 'bet']} ${s.bet}`, 'top1') : word(T.did.call)
  }
  // What's said about a person and not about chips stays by the person.
  const aside = (s: Any, h: Any, chips: number) => (!h.over && s.bet > 0 && !s.folded ? '' : said(s, h, chips))
  // Everyone the table is waiting for right now. While something is still moving, that's nobody.
  function waiting(): string[] {
    const h = S.hand
    if (S.landing || h?.over?.still) return []
    if (S.all && S.players.length > 1) return [S.all] // nobody can play until they lend some
    if (between()) return ready() && dealing() ? [dealing()] : []
    if (h.just) return [] // what they just did is said by their word and their chips
    if (h.due) return dealing() ? [dealing()] : []
    if (!h.street) return h.seats.filter((s: Any) => !s.folded && !s.ready).map((s: Any) => s.id)
    return h.turn ? [h.turn] : []
  }
  // Everyone looks at whoever they're waiting for. On a screen, that person's name is lit.
  // Who would be dealt in now.
  const needsAnteChange = () => between() && S.dealBlocked === 'change'
  const ready = () => !needsAnteChange() && !S.all && S.players.filter((p: Any) => p.on && p.chips > 0).length > 1
  // Chips someone has picked up and not put in yet are still theirs: they stand apart from their stack, for everyone to see.
  function heldLift(table: Any, p: Any, x: Glimpse | undefined): Lift | null {
    if (!(p?.on && x && 'held' in x && isCurrent(table,x))) return null
    const over=table.hand?.over, won=over&&!over.still&&!over.stacked?.includes(p.id)?over.got?.[p.id]??NONE:NONE
    const has=won.every((n:number,j:number)=>n<=p.has[j])?plus(p.has,won,-1):p.has
    const columns=stackLayout(has,table.stackSources?p.columns:undefined)
    if(!table.stackSources) return chooseStacks(columns,x.held)
    if(x.generation!==table.stackGeneration || !x.source || !x.from || !Number.isSafeInteger(x.atNews) || x.atNews!>newsMoment(table)) return null
    return checkedSource(columns,x.held,{take:x.source,from:x.from})
  }
  const lifting = (p: Any): Lift => heldLift(S,p,handSeen(p.id,holdingKey(p.id))) ?? {}
  const eyesOf = (id: string) => {
    const look = handSeen(id, lookingKey(id))
    return look && 'lifts' in look ? look.lifts : []
  }
  // Out of chips: where the stacks stood there's room for new ones, as many as everybody starts with, and whoever has some can put
  // them there.
  const EMPTY = () => ([['k', 4], ['r', 8], ['w', 10], ['w', 10]] as const).map(([k, n]) => `<i class="col">${partly(k, 0, n)}</i>`).join('')
  const foldedPile = () => `<div class="folded-hand" data-k="folded-hand"><ul class="cards folded-cards" data-k="folded-cards" style="--us:0;--bs:0"><li data-k="folded"><span class="card back">${back}</span></li></ul><em class="did">${T.did.fold}</em></div>`
  // Somebody is away, has no cards in this hand, and there's no other free place: touch their name, and somebody new can have it.
  const idle = (p: Any) => !p.on && S.players.length > 3 && !!S.me && (between() || !S.hand.seats.some((s: Any) => s.id === p.id))
  function rival(p: Any) {
    const h = S.hand, s = h?.seats.find((s: Any) => s.id === p.id), over = h?.over, best = over?.best?.[p.id], open = !!s?.down, eyes = eyesOf(p.id)
    const end = best && open ? told([...s.down, ...s.up], p.id) : null
    const cards = !s || s.folded ? ''
      : (open ? s.down.map((c: number, i: number) => card(c, { ...end?.(c), at: h.faceUp ? leaves(p.id, true)(i, s.down.length - 1) : null })).join('') : backs(s.hidden, i => leaves(p.id, true)(i, s.hidden - 1), eyes)) + s.up.map((c: number, i: number) => card(c, { ...end?.(c), at: leaves(p.id, false)(i, s.up.length - 1) })).join('')
    // Why there are no cards in front of someone, or why they don't answer.
    const gone = s?.folded && h.just?.id !== p.id, broke = !p.chips && (between() || !s || s.folded)
    const did = !p.on ? T.away : broke ? T.broke : h && !s && !over ? T.later : ''
    const got = wonBy(p.id), has = plus(p.has, got, -1), [on, what] = s && !over && !wide.matches ? bet(s, h, p.chips) : ['', ''], state = ui.who === p.id && idle(p) ? btn('remove', T.free1, 'send', p.id) : did && !end ? `<em class="did">${did}</em>` : ''
    // On a phone what they did or have stands in one place, over the place for their bet.
    const line = wide.matches || !s ? state : over ? said(s, h, p.chips) || state : state || what || aside(s, h, p.chips)
    return `<article data-k="${p.id}" data-id="${p.id}" class="patch rival ${waiting().includes(p.id) ? 'on' : ''} ${gone ? 'out' : ''} ${!p.on || broke ? 'absent' : ''}">
      <div class="who"><div class="id" data-k="id"><span class="nm" data-k="nm"><h2>${idle(p) ? `<button data-do="who" data-arg="${p.id}" aria-expanded="${ui.who === p.id}">${esc(nm(p))}</button>` : esc(nm(p))}</h2><span class="by" data-k="by">${first(s, h) ? starts() : ''}${!wide.matches ? '' : state || (s && !over ? aside(s, h, p.chips) : '')}</span></span>${wide.matches || !line ? '' : `<span class="line" data-k="line">${line}</span>`}</div>${dealing() === p.id ? (deckReady() ? deck.replace('class="deck"', 'class="deck soon"') : deck) : ''}<p class="own" data-k="own"><span class="stock ${heaped(has,columnsOf(p)) ? 'deep' : ''}" data-k="stock" style="${rows(p.chips || !between() ? has : [4, 8, 20], wide.matches ? 5 : 3,p.chips || !between() ? columnsOf(p) : undefined)}">${p.chips || !between() ? stock(has, lifting(p),false,NONE,{},columnsOf(p)) : EMPTY()}</span>${worth(has) ? `<i class="cnt n" data-k="n">${worth(has)}</i>` : ''}</p></div>
      <div class="lane"><div class="put" data-k="put">${!s ? '' : over ? (wide.matches ? said(s, h, p.chips) : '') + won(p.id) : on}</div></div>
      <div class="hand">${s?.folded ? foldedPile() : `<ul class="cards ${open ? 'open' : ''} ${end ? 'told' : ''}"${best && open ? ` aria-label="${esc(T.hand(best))}"` : ''} style="--us:${s ? Math.max(0, s.up.length + (open ? s.down.length : 0) - 1) : 0};--bs:${s && !open ? s.hidden - (s.up.length ? 0 : 1) : 0}">${cards}</ul>`}</div></article>`
  }

  // The deck: a thick block of cards. It lies with whoever deals, from the moment there is anyone at the table, all through
  // the hand, and then with whoever won.
  const dealing = () => S.dealer
  // Who starts the betting isn't a thing on the table, so it's a label and looks like one. Only what really lies on the table at home
  // is drawn as a thing.
  const starts = () => `<em class="lead" data-k="lead" title="${T.first}">${T.start}</em>`
  // What you're asked to do, by its name: a turn is something to say about the bet, and nothing else is called one.
  const task = () => (between() ? T.again0 : S.hand.due ? T.youDeal : S.hand.street ? T.yourTurn : T.choose)
  const picked = () => ui.sel.filter((x: Any) => x != null) as number[]
  const deckReady = () => !S.landing && (between() ? ready() : S.hand.due)
  const deck = `<i class="deck" data-k="deck" aria-hidden="true"><svg viewBox="0 0 122 170"><path d="M6 144L20 166H118V24L104 6V140Z" fill="#e9e8e1"/>${Array.from({ length: 9 }, (_, i) => `<path d="M${5 + i * 1.7} ${142 + i * 2.6}H${103 + i * 1.7}V${8 + i * 2.2}" fill="none" stroke="#8d8c84" stroke-width=".8"/>`).join('')}<path d="M4 140L18.500 166.500H118.500V22L103 4" fill="none" stroke="#17181c" stroke-opacity=".5" stroke-width="1"/><svg x="2" y="2" width="102" height="142.800" viewBox="0 0 100 140"><rect width="100" height="140" rx="5" fill="#fff"/><use href="#back"/></svg><g class="next0"><path d="M3 5h102v142h-102z" fill="#000" fill-opacity=".28" transform="translate(5 4)"/><svg x="2" y="2" width="102" height="142.800" viewBox="0 0 100 140"><rect width="100" height="140" rx="5" fill="#fff"/><use href="#back"/></svg></g></svg></i>`.replace(/(\.\d*?[1-9])0+(?=\D)/g, '$1')
  // What's about the table and doesn't lie on it: the round, the room's link for as long as somebody else could come in, and its menu.
  // On a laptop the round stands under the pile.
  const round = () => (S.hand?.street && !S.hand.over ? `<p class="round" data-k="round">${T.rounds[S.hand.street]}</p>` : '')
  function strip() {
    const open = !solo && S.me && S.players.length > 1 && S.players.length < 4 && between() && !lost()
    const link = open ? btn('invite', ui.copied ? T.copied : T.invite, 'send') : ''
    return `<header class="strip" data-k="strip">${wide.matches ? '' : round()}${link}<button class="menu" data-k="sheet" data-do="sheet" aria-label="${T.sheet}"><svg viewBox="3 3 18 18" aria-hidden="true"><path d="M4 6.5h16M4 12h16M4 17.5h16"/></svg></button></header>`
  }
  // Everyone else's place, from the one on your left on. Before the first hand there are four places, taken or not, and
  // nobody moves when somebody sits down. From then on there are only the people who play. Without a place of your own yet, you'd get
  // the next free one, so sitting down changes nothing but your own side.
  const early = () => !solo && !S.hands && !S.hand
  function others(): Any[] {
    const at = S.players.findIndex((p: Any) => p.id === S.me), have = S.players.length, n = Math.max(early() ? 4 : 0, have + +(at < 0)), from = at < 0 ? have : at
    return Array.from({ length: n - 1 }, (_, i) => S.players[(from + 1 + i) % n] ?? null)
  }
  // A free place: the chips that will stand there are missing.
  const free = (i: number) => `<article data-k="free${i}" class="patch rival free"><div class="who"><div class="id"><span class="nobody">${T.free}</span></div><p class="own"><span class="stock" style="${rows([4, 8, 20], wide.matches ? 5 : 3)}">${EMPTY()}</span></p></div><div class="lane"></div><div class="hand"></div></article>`
  const round0 = (l: Any[]) => `<div class="rivals" data-k="rivals">${l.map((p, i) => (p ? rival(p) : free(i))).join('')}</div>`
  // The middle: the pile. After a hand it goes to whoever won.
  const pile = (): Mix => (between() ? NONE : S.hand.pot)
  function middle(status: string) {
    const h = S.hand, pot = pile(), live = !!worth(pot)
    const at = S.players.findIndex((p: Any) => p.id === S.me), n = S.players.length, side = sides(h), low = side.heap
    // Your side is the near one. The others' are where they sit.
    const around = !wide.matches || !h?.street ? '' : S.players.map((_: Any, i: number) => { const p = S.players[(Math.max(0, at) + i) % n], s = h.seats.find((s: Any) => s.id === p.id); return `<div class="side ${i ? [['t'], ['l', 'r'], ['l', 't', 'r']][n - 2]?.[i - 1] ?? 't' : 'b'}" data-k="side${p.id}">${s && !(h.over && !h.over.still) ? staked(s, h, p.chips) : ''}</div>` }).join('')
    // The number is what lies in the heap: the bets of this round are with their owners until the next card.
    const sum = worth(low)
    return `<section data-k="pot" class="patch pot ${live ? '' : 'idle'}">${!live && !dealing() ? deck : ''}${around}<div class="heap" data-k="heap" style="--hw:${live ? spread(low) : 0}em">${live ? heap(low) : ''}</div>
      <div class="words"><p class="status" role="status">${status || (live ? `<b class="sum" aria-label="${T.pot} ${worth(pot)}"><span>${sum}</span></b>` : '')}</p>${wide.matches ? round() : ''}<p class="small">${esc(ui.note)}</p></div></section>`
  }
  const quotedActor = (view: Any) => typeof view?.me === 'string' && Number.isSafeInteger(view.exchangeSeq) && view.exchangeSeq >= 0 ? { from: view.me as string, seq: view.exchangeSeq as number } : null
  const sameQuoteActor = (quote: ExchangeIntent, view: Any) => quote.from === view?.me && quote.seq === quotedActor(view)?.seq
  // At the original count a quote can still count; one step later its exact receipt can still be answered.
  const receiptWindow = (quote: ExchangeIntent, view: Any) => { const actor = quotedActor(view); return !!actor && actor.from === quote.from && (actor.seq === quote.seq + 1 || (actor.seq === quote.seq && quote.no === (view.hand?.no ?? null) && (!quote.source || quote.source.generation === view.stackGeneration))) }
  const exchangeActor = () => online && ws?.readyState === 1 && !exchangeResync && !exchangeUncertain && S?.me === newest?.me && S?.exchangeSeq === newest?.exchangeSeq ? quotedActor(S) : null
  // Short of the right chips? Then one has to be changed first, and the button says what for what. It's with whoever really has them.
  const change = (x: Any) => {
    // A pressed exchange still says what it said when the finger went down.
    const pressed = finger?.taken && finger.on?.dataset.do === 'swap' ? finger.on : [...down].find(b => b.isConnected && b.dataset.do === 'swap')
    if (pressed) return pressed.outerHTML
    const pic = (c: Mix) => c.map((n, i) => n ? `${n > 1 ? n : ''}${stack(KINDS[i], 1, 4)}` : '').filter(Boolean).join(' ')
    const reserve = staged(), columns = myColumns(), all = chooseStacks(columns, plus(x.give, amount(reserve)), reserve)
    if (!all) return ''
    const source = currentSource(columns, both(all, reserve, -1))
    return btn('swap', `<span>${T.with(who(x.who) ? esc(who(x.who)) : '')}</span><span>${pic(x.give)}<i>→</i>${pic(x.get)}</span>`, 'go ante', encodeURIComponent(JSON.stringify({ ...exchangeActor(), with: x.who, c: x.give, back: x.get, no: S.hand?.no ?? null, fromBets: x.fromBets, source })), false, 'swap')
  }

  // A known, already accepted price can require heap change as part of the final call.
  // This is one explicit Call, not a standalone exchange instruction.
  const closingOffer = () => S?.options?.call && !ui.x && S.pay?.closing && !S.pay.change && S.pay.c && S.pay.n === S.options.call ? { me: S.me, ...at(), call: S.options.call, c: S.pay.c, back: S.pay.back, closing: S.pay.closing } : null
  function closingButton(offer: Any) {
    const pressed = finger?.taken && finger.on?.dataset.k === 'closing-call' ? finger.on : [...down].find(b => b.isConnected && b.dataset.k === 'closing-call')
    if (pressed) return pressed.outerHTML
    const pic = (c: Mix) => c.map((n, i) => n ? `${n > 1 ? n : ''}${stack(KINDS[i], 1, 4)}` : '').filter(Boolean).join(' ')
    return btn('call', `<span>${T.call} ${offer.call}${U}</span><span>${pic(offer.closing.exchange.give)}<i>→</i>${pic(offer.closing.exchange.get)}</span>`, 'go ante', encodeURIComponent(JSON.stringify(offer)), false, 'closing-call')
  }
  // Everyone here knows the game, so nothing explains its rules. MODEL.md says what there is on the table and what can happen
  // to it. Every chip moves because someone moved it, every card because the dealer dealt it, and the only buttons are the
  // things you could say right now.
  function table() {
    const h = S.hand, over = h?.over, resting = between(), at = S.players.findIndex((p: Any) => p.id === S.me), me = S.players[at], s = h?.seats.find((s: Any) => s.id === S.me)
    const around = others(), o = S.options, mine = s && !s.folded, now = performance.now(), picking = h && h.street === 0 && !h.due && !over
    if (h && ui.no !== h.no) Object.assign(ui, { no: h.no, sel: [], bag: NONE, lift: {}, out: {}, fore: NONE, x: 0, up: false, unseen: null, thrown: '', street: h.street, stacked: undefined })
    // A new card comes: whatever you were holding up lies flat again.
    if (h && ui.street !== h.street) { ui.street = h.street; ui.up = false }
    // The last card comes face down like the others, and nobody looks at it but you.
    if (mine && h.street === 3 && ui.unseen === null) ui.unseen = keep.get('seen') === `${h.no}.${s.down.at(-1)}` ? -1 : s.down.at(-1)
    if (!o) Object.assign(ui, { bag: NONE, lift: {}, out: {}, fore: NONE, x: 0 })
    // What you let go of over somebody or over the pile is on its way. It's theirs as soon as your chips say so.
    // And what you still hold goes home first when your own chips change under you, or when it was a bet and your turn is over.
    const columns = columnsOf(me)
    cancelStaleGrip(columns)
    const h0 = ui.hand, changed = (cols: Lift) => !!ui.had && Object.keys(cols).some(k => countAt(ui.had,k) !== countAt(columns,k))
    if (h0) {
      const hasChanged=h0.has.join()!==me.has.join(), quoted=h0.request || grip?.locked?.quote
      const sourceChanged=changed(h0.front?ui.out:h0.cols)
      const accepted=h0.request && S.got===h0.request
      if (accepted || sourceChanged || (hasChanged && ((h0.done && (!quoted || accepted)) || (!S.stackSources && !quoted))) || (h0.done && now>h0.until && (!h0.request || !ui.sent)) || (h0.front && !h0.done && !o)) {
        ui.hand=null
        if(grip?.kind==='chip'||grip?.kind==='fore') { if (grip.on) { grip=null;flag('') } else stopPreparedGrip() }
      } else if(hasChanged) h0.has=me.has
    }
    const receiptHere = matchingStaged(S), keepLaid = receiptHere && sameLift(ui.out, stagedExchange!.out) && sameLift(ui.lift, stagedExchange!.lift)
    const reserved = both(ui.out, ui.lift)
    if (o && changed(reserved) && (!keepLaid || Object.keys(reserved).some(k => reserved[k] > countAt(columns, k)))) Object.assign(ui,{bag:NONE,lift:{},out:{},fore:NONE,x:0})
    if (receiptHere) stagedExchange = null
    ui.had=columns
    if (!picking && ui.card) ui.card = null
    if (!h) Object.assign(ui, { no: 0, sel: [], up: false })
    const rivals = round0(around)
    const late = Object.keys(S.skipIn).find(id => S.skipIn[id] <= now)
    const skip = (id: string) => { const x = h.seats.find((s: Any) => s.id === id); return btn('skip', esc(ui.skip === id ? T.again(who(id), h.street && x.bet === h.high) : T.skip(who(id))), 'go', id) }
    // `say` is the one line that says it in words. The buttons below are only ever buttons.
    let status = '', keys = '', say = '', hint = '', need = '', calling = false, gap = false
    // Who everyone is waiting for is there to see: an empty spot, cards still in the hand, the deck. Only when it takes a while
    // is it said in words as well.
    const slow = now - ui.quiet > 7000, all = (f: (p: Any) => boolean) => S.players.filter(f).map((p: Any) => esc(nm(p))).join(', ')
    const set = picking && s?.ready, blind = picking && s?.down?.includes(null)

    if (S.landing) {
      // Something is still on its way. Nothing is asked of anyone until it has come to rest.
    } else if (resting) {
      // Between two hands. The old cards stay to be looked at until whoever has the deck starts the next hand. That's one press for
      // the whole table: everyone's white goes in and the cards go round.
      const here = (f: (p: Any) => boolean) => S.players.some(f)
      if (needsAnteChange()) {
        if (dealing() === S.me) say = T.anteChange
      } else if (S.all && S.players.length > 1) {
        // While what you've won still lies there, it says so itself.
        if (S.all === S.me && !worth(wonBy(S.me))) {
          say = T.allMine
          hint = T.needChips
          calling = true
        }
        keys = btn('reset', T.reset, 'go')
      }
      else if (me.chips < 1) { if (solo) keys = btn('reset', T.reset, 'go') }
      else if (S.deal) keys = btn('deal', S.hands ? T.again0 : T.deal, 'go')
      else if (S.players.length < 2) keys = btn('invite', ui.copied ? T.copied : T.invite1, 'go') // alone, it's the one thing to do, so it stands where that always stands
      else if (!ready()) say = here(p => p.on && p.chips < 1) ? T.needChips : T.wait(all(p => !p.on))
      else if (slow) say = T.next(esc(who(S.dealer))) // their name is lit and the deck is loose, so it's there to see
    } else if (over) {
      // The cards have turned over and lie in order. Who won is there to read, and then the pile goes over to them.
    } else if (h.due) {
      // The betting is over, or the chosen cards are up. The next card comes when the dealer deals it.
      if (S.deal) keys = btn('deal', T.deal, 'go'); else if (slow) say = esc(T.next(who(S.dealer)))
    } else if (picking) {
      const wait = h.seats.filter((x: Any) => !x.folded && !x.ready && x.id !== S.me).map((x: Any) => esc(who(x.id)))
      if (mine && blind) say = T.later
      else if (mine && !set) keys = picked().length === 2 ? btn('choose', T.chooseGo, 'go') : ''
      else { say = slow && wait.length ? T.choosing(wait.join(', ')) : ''; if (late) keys = skip(late) }
    } else if (o) {
      // Only what you could say right now, and each always in the same place: fold on the left, what goes on in the middle, all in
      // on the right. You can fold even when it costs nothing to stay: then nobody ever sees your cards.
      const raise = ui.x > o.call, sum = s.bet + ui.x, closing = closingOffer(), rejection = raise ? raiseRefusal(ui.bag) : '', pay = callPlan(ui.bag), left = plus(me.has, ui.bag, -1), push = pushPlan()
      const available = (c: Any) => c?.give.every((n: number, i: number) => n <= left[i]) ? c : null
      const first1 = exchangeActor() ? nextQuotedChange(left, available(S.pay?.change), (S.changes ?? []).map(available)) : null
      if (o.call > worth(ui.fore) && worth(lacks(o.call - worth(ui.fore), plus(me.has, ui.fore, -1)))) gap = true
      keys = btn('fold', T.fold, 'no left')
        // Call says what it costs you, which is what the empty spots show. A raise says what it's raised to, as people do.
        + (raise ? rejection ? '' : btn('raise', me.chips === ui.x ? `${T.allin} ${ui.x}${U}` : h.high ? T.raiseTo(sum + U, h.high + U, sum - h.high + U) : T.betGo(sum + U), 'go') : o.check && !ui.x ? btn('check', T.check, 'go') : closing ? closingButton(closing) : !pay && first1 ? change(first1) : pay || callWithChange(ui.bag) ? btn('call', `${o.call === me.chips ? T.allin : T.call} ${o.call}${U}`, 'go') : '')
        + (me.chips !== ui.x && push && ui.x < worth(push) && o.call < me.chips ? btn('push', `${T.allin} ${worth(push)}${U}`, 'no push') : '')
      if (rejection) hint = `<b class="why">${rejection}</b>`
      else if (closing) hint = `${T.with('')} · ${T.backs(worth(closing.back) + U)}`
      else if (o.max && !/data-do="swap"/.test(keys) && !ui.x && !knows('bet')) hint = o.check ? T.howBet : T.howRaise
    } else {
      say = slow && h.turn && h.turn !== S.me && !h.just ? esc(T.turn(who(h.turn))) : ''
      if (late) keys = skip(late)
    }
    const best = over?.best?.[S.me]
    if (!resting && waiting().includes(S.me) && !h?.just && (keys || (picking && !set)) && !say) { say = task(); calling = true }
    if (s?.gone && !o && !(h.due && S.deal)) say = s.folded ? T.goneFold : T.goneCheck
    if (h && !over && !s) hint = me.chips < 1 ? T.lendMe : T.later
    // What's expected of you lies in front of you, empty, and fills as you put chips there.
    const owe = owes(s, me.chips), carried = ui.hand, put0 = (carried?.front ? NONE : ui.fore) as Mix, rest = Math.max(0, owe - worth(put0)), asked0: Mix = rest && !wide.matches ? lacks(rest, plus(me.has, put0, -1)) : NONE
    const there = KINDS.filter((_, j) => put0[j] || asked0[j]); ui.order = worth(put0) ? [...ui.order, ...there.filter((k: string) => !ui.order.includes(k))] : there
    ui.asked = asked0; ui.owe = wide.matches ? 0 : owe
    if ((owe > 0 && !wide.matches) || worth(put0)) need = laid(put0, asked0, worth(put0) ? worth(plus(put0, asked0)) : ui.owe)
    // Something just couldn't be done, and this says why, until you touch something else.
    const why = ui.why || (ui.err === 'net' ? T.noNet : '')
    if (why) hint = `<b class="why">${why}</b>`
    if (lost()) { say = T.lost; hint = ''; keys = ''; need = ''; calling = false }

    const shown = over ? over.shown.includes(S.me) : h?.faceUp, end = best ? told([...s.up, ...s.down], S.me) : null
    // Your open cards lie on the cloth. The hidden ones are on your side until they're shown.
    // While you choose, all four are in your hand. Then two lie on the cloth, face up, for everyone to see.
    const down = s?.down ?? [], choosing = picking && mine && !set && !blind
    // Turned over, they stay where they are and only show the other side.
    const faced = shown
    const open = !mine ? '' : choosing ? [0, 1].map(i => (ui.sel[i] == null ? `<li data-k="g${i}" class="gap"></li>` : inHand(ui.sel[i], i, null, true))).join('') : s.up.map((c: number, i: number) => card(c, { ...end?.(c), at: leaves(S.me, false)(i, s.up.length - 1) })).join('')
    const kept = !mine || (over && !shown && !s.down) || choosing ? []
      // The newest lies on top. The ones under it stick out to the right, so once the edges are up you can read them all.
      // They keep their places: the empty one on the left is for the last card.
      : [...down.keys()].sort((a: number, b: number) => (b > 1 ? 1 : 0) - (a > 1 ? 1 : 0) || a - b).map((i: number) => (faced ? card(down[i], { ...end?.(down[i]), at: h.faceUp ? leaves(S.me, true)(i, down.length - 1) : null }) : secret(down[i], i > 1 ? 0 : i + 1, leaves(S.me, true)(i, down.length - 1))))
    const dead = lost(), gone1 = carried && !carried.front ? both(ui.out, carried.cols) : (ui.out as Lift), has1 = plus(me.has, wonBy(S.me), -1), stays = plus(has1, amount(gone1), -1), most = ui.most = (wide.matches ? 4 : 5) - columns.filter((row, i) => !row.length && columns.slice(i).some(x => x.length)).length
    const mine0 = !s || s.folded || picking || !h.street ? '' : over && end ? said(s, h, me.chips) : over ? '' : aside(s, h, me.chips)
    // On your side of the pile: what you've bet, and at the end what you won. What you're laying out is beside it and nearer to you.
    const [on1, what1] = s && !over && h.street && !wide.matches ? bet(s, h, me.chips) : ['', ''], res = !s ? '' : over ? `<div class="put" data-k="put">${won(S.me)}</div>` : wide.matches ? '' : `<div class="side b" data-k="side${S.me}">${on1}${what1}</div>`
    return `<main class="cloth n${around.length} ${dead ? 'dead' : ''} ${choosing ? 'choosing' : over ? 'done' : ''}">${strip()}${rivals}${middle(status)}
      <section data-k="me" class="patch me">
        <div class="lane" data-k="lane"><p class="say ${calling ? '' : 'calm'}" data-k="say">${say || mine0 || first(s, h) ? `<span class="by">${first(s, h) ? starts() : ''}${say ? `<b>${say}</b>` : mine0}</span>` : ''}${hint ? `<small>${hint}</small>` : ''}</p>
          <div class="spot" data-k="spot">${res}${need ? `<div class="need0 fore" data-k="need"${gap ? ' data-do="fill"' : ''}>${need}</div>` : ''}</div></div>
        <div class="hand" data-k="hand">${s?.folded ? foldedPile() : (choosing ? `<ul class="cards fan" data-k="fan">${s.down.map((c: number, i: number, l: Any) => (ui.sel.includes(c) ? `<li class="hole" data-k="h${i}" style="--f:${i - (l.length - 1) / 2}"></li>` : inHand(c, i - (l.length - 1) / 2, leaves(S.me, true)(i, 3)))).join('')}</ul>` : '') + (open ? `<ul class="cards ${kept.length || choosing ? 'pub' : 'all'} ${end ? 'told' : ''}" data-k="pub"${best ? ` aria-label="${esc(T.hand(best))}"` : ''}>${open}</ul>` : '') + (kept.length ? `<div class="kept" data-k="kept"><ul class="cards sec ${kept.length < 3 ? 'two' : ''} ${faced ? 'faced' : ''} ${end ? 'told' : ''}" data-k="sec">${kept.join('')}</ul>${faced || !down.some((c: Any) => c != null) ? '' : `<button class="touch" data-k="touch" data-do="peek" aria-pressed="${!!ui.up}" aria-label="${ui.up ? down.filter((c: Any) => c != null).map((c: number) => T.card(R[c >> 2], T.suitName[c & 3])).join(', ') : T.peek}"></button>`}</div>` : '')}</div>
        <div class="purse" data-k="purse"><div class="stock" data-k="stock" style="${shape(me.chips || !between() ? has1 : [4, 8, 20], most,me.chips || !between() ? columns : undefined)}">${me.chips || !between() ? stock(has1, ui.lift, true, NONE, gone1, columns) : EMPTY()}</div>${worth(stays) ? `<i class="cnt n" data-k="n">${worth(stays)}</i>` : !me.chips && between() ? `<i class="cnt" data-k="n0">${T.broke}</i>` : ''}${hasUnconfirmedExchange(S.me) ? `<p data-k="exchange-confirmation" class="exchange-confirmation" role="status">${T.unconfirmedExchange}</p>` : ''}</div>
        ${dealing() === S.me ? (S.deal && deckReady() ? deck.replace('<i class="deck"', `<button class="deck soon" data-do="deal" aria-label="${T.deal}"`).replace(/<\/i>$/, '</button>') : deck) : ''}</section>
      <nav data-k="bar" class="bar"><div class="keys" data-k="keys">${keys}</div></nav></main>`
  }
  // Many chips in a narrow place are set down closer together, just enough to fit.
  function snug(e: Any) {
    const me = e.closest('.me'), box = e.querySelector(me ? '.spot' : '.put'), free = e.clientWidth + 1 - (me && !wide.matches ? (e.querySelector('.say b')?.offsetWidth ?? 0) + 10 : 0)
    const held = me ? 0 : (e.querySelector('.top')?.offsetWidth ?? 0)
    e.style.setProperty('--held', `${held ? held + 4 : 0}px`)
    const room = () => (wide.matches ? 0 : held) + Math.max(...[...(me ? [box] : box?.children ?? [])].map((c: Any) => Math.max(c.scrollWidth, c.offsetWidth)), 0) > free
    for (const k of ['', '.3', '.5', '.68', '.8']) { k ? e.style.setProperty('--snug', k) : e.style.removeProperty('--snug'); if (!room()) break }
  }
  // The title screen. What you most likely want comes first: the room you were in last.
  function title() {
    // As many open rooms as there's room for, and a result even when the title has to scroll.
    const high = innerHeight - (innerWidth >= 800 && innerWidth > innerHeight ? 100 : 196 + innerWidth * 0.37) - (ui.err ? 34 : 0)
    const known = rooms(), most = Math.max(1, Math.min(4, Math.floor(high / 62) - 2)), name = (r: Any) => (r.who.length ? T.backTo(r.who.map(esc)) : T.backAlone)
    const back = known.filter(r => !r.over).slice(0, most).map(r => ['room', name(r), r.key]), all = [...back, ['fresh', T.fresh, ''], ['solo', T.solo, '']]
    // One that's over isn't a place to go back to. You can still look at how it ended.
    const past = known.filter(r => r.over).slice(0, Math.max(1, Math.min(2, most - back.length)))
    return `<main class="cloth door" style="--k:${all.length + past.length * 0.8 + (ui.err ? 0.5 : 0)}"><section class="case"><h1>${T.title}</h1><p class="langs">${tongues()}</p>${caseIllustration()}</section>
      <section class="patch form"><p class="err" role="alert">${T[({ gone: 'noRoom', many: 'many', full: 'noMore', net: 'noNet' } as Any)[ui.err]] ?? ''}</p><div class="ways">${all.map(([act, label, arg], i) => btn(act, label, i ? 'no' : 'go', arg)).join('')}${past.map(r => btn('room', `${r.who.length ? r.who.map(esc).join(', ') + ' · ' : ''}${T.over}`, 'send', r.key)).join('')}</div></section></main>`
  }
  // A room that's over. How it ended, as plain text on the cloth, and one thing to press.
  const ended = () => `<main class="cloth sealed"><section class="patch"><p class="scores-heading"><span>${T.over}</span><span>${T.inAll}</span></p><ul class="scores">${[...S.sealed].sort((a: Any, b: Any) => b.net - a.net).map((l: Any) => `<li><span>${esc(l.name)}</span><b>${signed(l.net)}</b></li>`).join('')}</ul>
      ${btn('again', T.replay, 'go')}<div class="side-by-side"><p class="langs">${tongues()}</p>${btn('leave', T.leave, 'send')}</div></section></main>`
  const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`
  // The room before you have a place in it: who's there, what's free, and your name. The cards of a hand that's going on aren't for you yet.
  function outside() {
    const real = S
    S = { ...real, hand: null, landing: !!real.hand && !real.hand.over }
    try {
      // Whoever isn't here is most likely the one who's standing there now, with another phone or another browser. So that's asked first.
      const all = others(), full = S.players.length > 3, gone = S.players.filter((p: Any) => !p.on || p.id === S.was), asked = gone.filter((p: Any) => p.id === ui.claim), who = asked.length ? asked : gone
      const err = lost() ? T.lost : ({ taken: T.taken, name: T.noName, net: T.noNet } as Any)[ui.err] ?? '', form = !full && (ui.other || !gone.length) && !asked.length
      const say = who.length === 1 ? `<p>${esc(T.areYou(nm(who[0])))}</p><div class="picks">${btn('claim', T.itsMe, 'go', who[0].id)}` : `<p>${T.who}</p><div class="picks">${who.map((p: Any) => btn('claim', esc(nm(p)), 'go', p.id)).join('')}`
      return `<main class="cloth n${Math.min(3, all.length)} outside ${full ? 'full' : ''}">${strip()}${round0(all.slice(0, 3))}${middle('')}
        <section data-k="me" class="patch seat">${all[3] ? rival(all[3]) : ''}${err ? `<p class="err" role="alert">${err}</p>` : ''}${full ? `<p>${T.full}</p>` : ''}${form
          ? `<form><label for="name">${T.name}</label><input id="name" maxlength="14" autocomplete="off" autocapitalize="words" enterkeyhint="go" value="${esc(ui.draft)}">${btn('sit', T.sit, 'go')}</form>${gone.length ? btn('other', T.back, 'send') : ''}`
          : gone.length ? `${say}${full ? '' : `<i></i>${btn('other', T.other, 'no', '1')}`}</div>` : `<div class="picks">${btn('leave', T.leave, 'no')}</div>`}<p class="langs">${tongues()}</p></section>
        <nav data-k="bar" class="bar"><div class="keys" data-k="keys"></div></nav></main>`
    } finally { S = real }
  }
  const tongues = () => (['ko', 'en'] as const).map(l => `<button data-k="l${l}" data-do="lang" data-arg="${l}" aria-pressed="${lang === l}" lang="${l}">${l === 'ko' ? '한국어' : 'English'}</button>`).join('')

  // The corner opens the room: who's in it and how each stands, its link, what beats what, and the way out, set apart from the rest.
  // What concerns one person or one thing on the table is done there and not here.
  const aboveMe = () => `${root.querySelector('[data-k=me]')!.getBoundingClientRect().top - 8}px` // your turn can come while it's open
  function sheet() {
    const h = S.hand, seated = !solo && !!S.me
    const paper = [...S.paper].sort((a: Any, b: Any) => b.net - a.net), even = paper.every((l: Any) => !l.net)
    const eg = ['Ts Js Qs Ks As', '5h 6h 7h 8h 9h', '9s 9d 9h 9c', 'Ks Kd Kh 4c 4s', '2d 6d 9d Jd Ad', '6c 7d 8s 9h Tc', 'Qs Qd Qc', 'Js Jh 4d 4c', 'As Ac', 'Kd']
    const mini = (s: string) => s.split(' ').map(x => { const u = 'chds'.indexOf(x[1]); return `<span class="${u === 1 || u === 2 ? 'r' : 'k'}">${x[0] === 'T' ? '10' : x[0]}${suit(u)}</span>` }).join('')
    const where = (l: Any) => {
      const p = S.players.find((p: Any) => p.id === l.id)
      if (!p) return T.up1(l.chips)
      if (!p.on) return T.away
      return h && !h.over && !h.seats.some((s: Any) => s.id === p.id) ? T.later : ''
    }
    const row = (l: Any) => {
      const note = where(l)
      const wrong = seated && l.id === S.me ? btn('notme', T.notme, 'send') : ''
      const gone = !S.players.some((p: Any) => p.id === l.id && p.on)
      return `<li data-k="${esc(l.name)}" class="${gone ? 'is-away' : ''}"><span>${esc(nm(l))}${note ? `<small>${esc(note)}</small>` : ''}${wrong}</span>${even ? '' : `<b>${signed(l.net)}</b>`}</li>`
    }
    const hands = `<ol data-k="list">${T.list.map((n: string, i: number) => `<li><span>${n}</span><span class="eg">${mini(eg[i])}</span></li>`).join('')}<li class="low">${T.low}</li><li class="low">${T.suits}<span class="eg">${[3, 2, 1, 0].map(suit).join(' &gt; ')}</span></li><li class="credit" lang="en"><p>Card faces: <a href="https://code.google.com/archive/p/vectorized-playing-cards/" target="_blank" rel="noreferrer">Vectorized Playing Cards 1.3</a>, copyright 2011 Chris Aguilar, used under the <a href="https://www.gnu.org/licenses/lgpl-3.0.html" target="_blank" rel="noreferrer">LGPL 3</a>.</p></li></ol>`
    return `<div class="paper"><div class="scrolling">
      ${even ? '' : `<p class="scores-heading">${T.soFar}</p>`}<ul class="scores">${paper.map(row).join('')}</ul>
      ${S.loans.map((l: Any) => `<p class="loan">${esc(T.loan(l.from, l.to, l.n))}</p>`).join('')}
      <div class="choices">${solo ? btn('reset', T.reset) : seated ? btn('invite', ui.copied ? T.copied : T.invite) : ''}
        <button data-k="hands" data-do="hands" aria-expanded="${!!ui.hands}">${T.ranks}</button>${ui.hands ? hands : ''}
        ${solo || seated ? `<p class="langs">${tongues()}</p>` : ''}</div></div>${btn('sheet', T.close, 'send')}
      <div class="way-out">${ui.go ? `<div class="side-by-side">${btn('leave', T.foldLeave, '', '1')}<small>${T.chipsStay}</small></div>` + btn('stay', T.stay) : btn('leave', T.leave)}</div></div>`
  }

  // ------------------------------------------------------------------ keeping the page in step
  // Turns new HTML into the smallest change to what's on screen, so cards slide in once and stay.
  let added: Any[] = []
  type CardTurn = { old: Element; showing: Animation; hidden: Animation[] }
  const cardTurns = new WeakMap<Element, CardTurn>()
  const faceUp = (card: Any) => !card.firstElementChild.matches('.back') || !!card.querySelector('button')
  function finishTurn(card: Element, turn: CardTurn) {
    if (cardTurns.get(card) !== turn) return
    cardTurns.delete(card)
    for (const animation of turn.hidden) animation.cancel()
    turn.showing.cancel()
    turn.old.remove()
  }
  function morph(from: Any, to: Any) {
    if (from.nodeType !== to.nodeType || from.nodeName !== to.nodeName) { from.replaceWith(to); added.push(to); return }
    if (from.nodeType === 3) { if (from.data !== to.data) from.data = to.data; return }
    // A card halfway through a turn still shows its old side. That side belongs to its animation, not the new HTML.
    const turn = cardTurns.get(from), keep = turn && faceUp(from) === faceUp(to) ? turn.old : null
    if (turn && !keep) finishTurn(from, turn)
    if (down.has(from)) to.classList.add('pressed')
    for (const a of [...from.attributes]) if (!to.hasAttribute(a.name) && a.name !== 'open') from.removeAttribute(a.name)
    for (const a of [...to.attributes]) if (from.getAttribute(a.name) !== a.value && !(a.name === 'value' && from.nodeName === 'INPUT')) from.setAttribute(a.name, a.value)
    const old = new Map([...from.childNodes].filter((n: Any) => n.dataset?.k).map((n: Any) => [n.dataset.k, n]))
    let at = from.firstChild
    for (const next of [...to.childNodes] as Any[]) {
      const same: Any = next.dataset?.k ? old.get(next.dataset.k) : at && at !== keep && !at.dataset?.k ? at : null
      if (same) { if (same === at) at = at.nextSibling; else from.insertBefore(same, at); morph(same, next) } else { from.insertBefore(next, at); added.push(next) }
    }
    while (at) { const n = at.nextSibling; if (at !== keep) at.remove(); at = n }
  }
  // ------------------------------------------------------------------ things moving on the table
  // Where everything was before a change and after it. Whatever moved, slides: chips from your stacks to the
  // cloth, from the cloth to the pot and from the pot to the winner; cards out of the deck and back to it.
  const spot = (e: Any) => { const r = e?.getBoundingClientRect(); return r && { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width } }
  const cardsOf = (id: string, box: Any) => [...(id === S.me ? root.querySelectorAll('.me .cards li:not(.gap,.hole)') : box?.querySelectorAll('.cards li') ?? [])] as Any[]
  function lie() {
    const h = S?.hand, on: Any = { heap: spot(root.querySelector('.pot .heap')), deck: spot(root.querySelector('.deck')) }
    for (const p of S.players) {
      const box = root.querySelector(`[data-k="${p.id === S.me ? 'me' : p.id}"]`)
      on[p.id] = { box, side: new Map(cardsOf(p.id, box).map((l: Any) => [l.dataset.k, !l.firstElementChild.matches('.back') || !!l.querySelector('button')])), cards: new Map(cardsOf(p.id, box).map((l: Any) => [l.dataset.k, { ...spot(l.firstElementChild)!, w: l.firstElementChild.offsetWidth }])) }
    }
    return { no: h?.no ?? null, news: S.news?.n, just: h?.just, paid: !!h?.over && !h.over.still, on, folded: Object.fromEntries((h?.seats ?? []).map((s: Any) => [s.id, s.folded])) }
  }
  const calm = matchMedia('(prefers-reduced-motion:reduce)'), air = doc.getElementById('air')!
  let landed = 0
  // With Reduce Motion on, nothing flies: things fade in where they end up, at the same moments and with the same sounds.
  // The browser may draw one frame before a movement's start. `backwards` keeps that frame from showing the thing where it's going.
  const move = (e: Any, frames: Any, o: Any) => (calm.matches ? e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, delay: (o.delay ?? 0) + o.duration * 0.4, fill: 'backwards' }) : e.animate(frames, { fill: 'backwards', ...o }))
  const hide = (e: Any, ms: number) => ms > 0 && e.animate([{ opacity: 0 }, { opacity: 0 }], { duration: ms, fill: 'backwards' })
  // ---- chips
  // Every chip is one thing. It gets a number when it comes out of the case and keeps it. `ledger` says which chip lies in which spot,
  // and that's the only thing that decides what moves: after every change each spot is asked who lies in it. Whoever lay there still
  // does. Whoever has lost their spot goes to one that has come free for their colour, the nearest that they could have gone to, and
  // they set off from where they were at that moment, in the air, in your fingers or in a stack. Nothing else can make a chip
  // move, nothing can put one in two places, and none comes from nowhere: only when there's no chip left over does one come out of the case.
  type Spot = { key: string; g: string; k: string; e: Any; id?: number }
  type Flight = { e: Any; a: Animation; hid: Animation } // what flies and the hidden chip where it will lie
  let ledger = new Map<string, number>(), chips = 0
  const colour = new Map<number, string>(), flying = new Map<number, Flight>(), fading = new Map<number, Animation>()
  let counts: { g: string; e: HTMLElement; value: number; incoming: Spot[] }[] = []
  // Count the chips that have actually arrived at each place.
  function countLandings() {
    for (const { e, value, incoming } of counts) {
      const pending = incoming.reduce((n, s) => n + (flying.has(s.id!) || fading.has(s.id!) ? VAL[s.k] : 0), 0)
      const actual = String(value - pending)
      if (e.textContent !== actual) e.textContent = actual
    }
  }
  // Every spot a chip can lie in, as it's drawn right now. `g` is whose it is or what: s: somebody's stacks, f what's in front of you,
  // h your fingers, b: a bet, heap, w: what somebody has just won.
  function lying(): Spot[] {
    const out: Spot[] = [], add = (g: string, name: string, box: Any) => { if (box) [...box.querySelectorAll('g.c')].forEach((e: Any, i) => out.push({ key: `${g}/${name}/${i}`, g, k: e.dataset.c, e })) }
    const heapy = (g: string, box: Any) => { for (const e of ([...(box?.querySelectorAll('svg.stack') ?? [])] as Any[]).sort((a, b) => +a.dataset.k.slice(1) - +b.dataset.k.slice(1))) add(g, e.dataset.k, e) }
    for (const p of S.players) {
      const mine = p.id === S.me
      for (const e of root.querySelectorAll(mine ? '.purse .stock :is(.slot,.col)' : `.rival[data-id="${p.id}"] .own .stock .col`) as Any) add('s:' + p.id, e.dataset.k, e)
      for (const e of root.querySelectorAll(`[data-side="${p.id}"] .one`) as Any) add('b:' + p.id, e.dataset.k, e)
      heapy('w:' + p.id, root.querySelector(`[data-won="${p.id}"]`))
    }
    for (const e of root.querySelectorAll('.me .fore:not(.brief) .one') as Any) add('f', e.dataset.k, e)
    for (const e of air.querySelectorAll('.hold>span') as Any) add('h', e.dataset.k, e)
    heapy('heap', root.querySelector('.pot .heap'))
    return out
  }
  const seat0 = (e: Any) => spot(e.firstElementChild)! // its body: the pattern on it reaches further in the browser's sums
  // Where every chip is at this moment, also while it's in the air.
  function where() {
    const at = new Map<number, Any>()
    for (const s of lying()) { const id = ledger.get(s.key); if (id != null) {
      const owner=s.g.startsWith('s:')?s.g.slice(2):s.g==='h'||s.g==='f'?S.me:null
      if(owner && S.stackSources && S.players.find((p: Any)=>p.id===owner)?.columnReset?.includes(KINDS.indexOf(s.k))) { stopMotion(id); continue }
      const f = flying.get(id); at.set(id, f?.e.isConnected ? spot(f.e.querySelector('g.c').firstElementChild) : seat0(s.e))
    } }
    return at
  }
  // How near two places are: a chip that's needed somewhere comes from the nearest place that has one over.
  function near(a: string, b: string) {
    const [p, x] = a.split(':'), [q, y] = b.split(':'), own = y === S.me || q === 'heap'
    if (a === b) return 0
    if (p === 'h') return 1 // what you let go of goes first
    if (p === 'w') return q === 's' ? (x === y ? 1.5 : 7) : 6
    if (p === 'f') return own ? (q === 'b' ? 2 : q === 's' ? 2.5 : 3) : 8
    if (p === 's') return q === 'f' || q === 'h' ? 2 : q === 'b' ? (x === y ? 3 : 9) : q === 'heap' ? 4 : 9
    if (p === 'b') return q === 'heap' ? 2 : q === 'w' ? 4 : q === 's' ? (x === y ? 5 : 7) : 8
    return q === 'w' ? 3 : q === 's' ? 5 : 6 // the heap
  }
  // While a chip is on its way, what's drawn at the other end isn't to be seen. Landing is one act: it's there, and gone from the air.
  function land(id: number) {
    const f = flying.get(id)
    if (!f) return
    flying.delete(id); f.hid.cancel(); f.e.remove(); f.a.cancel()
  }
  function stopFade(id: number) {
    const fade = fading.get(id)
    fading.delete(id); fade?.cancel()
  }
  function stopMotion(id: number) { land(id); stopFade(id) }
  // A preview and a full redraw can both replace a chip's destination. Keep its animation on the current element,
  // with its clock and completion unchanged. Nothing at the destination is shown before the moving chip arrives.
  function reconcileChips(now = lying(), newLabels = false) {
    const targets = new Map<number, Any>()
    for (const s of now) {
      const id = ledger.get(s.key)
      if (id == null) continue
      s.id = id; s.e.dataset.id = id; targets.set(id, s.e)
    }
    for (const [id, f] of flying) {
      const target = targets.get(id), effect = f.hid.effect as KeyframeEffect
      if (!target) land(id)
      else if (effect.target !== target) effect.target = target
    }
    for (const [id, fade] of fading) {
      const target = targets.get(id), effect = fade.effect as KeyframeEffect
      if (!target) stopFade(id)
      else if (effect.target !== target) effect.target = target
    }
    // A full draw supplies the place's worth, even when a large heap is represented by fewer chips.
    // A preview leaves those labels in place, so keep their worth and re-read just the arriving chips.
    if (newLabels) {
      const nums: [string, Any][] = [...S.players.map((p: Any) => ['s:' + p.id, root.querySelector(p.id === S.me ? '.purse .n' : `.rival[data-id="${p.id}"] .own .n`)]), ['heap', root.querySelector('.sum span')]] as Any
      counts = nums.filter(([, e]) => e).map(([g, e]) => ({ g, e, value: +e.textContent, incoming: [] }))
    }
    for (const count of counts) count.incoming = now.filter(s => s.g === count.g && (flying.has(s.id!) || fading.has(s.id!)))
    countLandings()
  }
  function moveChips(was: Map<number, Any>, out0: string[], exchange = false) {
    const now = lying(), left = new Map(ledger), next = new Map<string, number>(), open: Spot[] = []
    for (const s of now) { const id = ledger.get(s.key); if (id != null && colour.get(id) === s.k) { s.id = id; next.set(s.key, id); left.delete(s.key) } else open.push(s) }
    const lost = [...left].map(([key, id]) => ({ id, k: colour.get(id)!, g: key.split('/')[0], to: null as Spot | null })), kinds = (l: { g: string }[]) => [...new Set(l.map(x => x.g))]
    const trips: { a: string; b: string; k: string; l: { id: number; to: Spot }[] }[] = []
    for (const [a, b] of kinds(lost).flatMap(a => kinds(open).map(b => [a, b] as const)).sort((x, y) => near(...x) - near(...y))) for (const k of KINDS) {
      const src = lost.filter(x => x.g === a && x.k === k && !x.to), dst = open.filter(s => s.g === b && s.k === k && s.id == null), n = Math.min(src.length, dst.length)
      if (n) trips.push({ a, b, k, l: src.slice(0, n).map((x, i) => { x.to = dst[i]; dst[i].id = x.id; next.set(dst[i].key, x.id); return { id: x.id, to: dst[i] } }) })
    }
    // Whatever is still open comes out of the case, and whatever is still over goes back into it.
    const dealt: Any[] = []
    for (const s of open) if (s.id == null) { s.id = ++chips; colour.set(s.id, s.k); next.set(s.key, s.id); if (out0.includes(s.g)) dealt.push(s.e.closest('.stack')) }
    for (const x of lost) if (!x.to) { colour.delete(x.id); stopMotion(x.id) }
    ledger = next
    for (const s of now) s.e.dataset.id = s.id
    if (dealt.length) drop([...new Set(dealt)], 150)
    const seen = new Map<Any, number>()
    for (const { a, b, k, l } of trips) {
      const from = was.get(l[0].id)
      if (!from) { for (const { id } of l) stopMotion(id); continue }
      const paths = l.map(({ id, to }) => ({ id, to, p: was.get(id) ?? from, q: seat0(to.e) }))
      const z = paths[0].q, same = a.slice(2) === b.slice(2), give = trips.some(t => t.a === b)
      const far = Math.max(...paths.map(({ p, q }) => Math.hypot(q.x - p.x, q.y - p.y)))
      // A payment's change comes back after what goes in. Both halves of an exchange move together.
      const wait = !exchange && (a === 'heap' || a[0] === 'b') && b[0] === 's' && give ? 240 : 0
      const pace = b === 'h' ? 110 : a === 'h' ? Math.round(Math.min(600, 130 + far * 0.65)) : a === b ? 220 : a === 'f' || b === 'f' ? 240 : b[0] === 'w' ? 900 : a[0] === 'b' ? 320 : same ? 320 : Math.round(Math.min(820, Math.max(400, 340 + far * 0.6)))
      // Even the winner's own heap can be far from their stacks. Keep the pace for a short move, and let a whole flight take as long as its farthest chip needs.
      const ms = b === 'h' ? pace : Math.max(pace, Math.ceil(far * 0.65))
      const first = !now.some(s => s.g === b && s.k === k && !l.some(x => x.to === s))
      paths.forEach(({ id, to, p, q }, i) => {
        const end = wait + ms, svg = to.e.closest('svg')
        stopMotion(id)
        if (b === 'h') { to.e.animate([{ translate: `${((p.x - q.x) * 100) / q.w}px ${((p.y - q.y) * 100) / q.w}px` }, { translate: '0 0' }], { duration: ms, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'backwards' }); return }
        if (calm.matches) {
          const fade = move(to.e, [], { duration: ms, delay: wait })
          fading.set(id, fade)
          const arrived = () => { if (fading.get(id) === fade) { fading.delete(id); countLandings() } }
          fade.finished.then(arrived, arrived)
        } else {
          air.insertAdjacentHTML('beforeend', `<svg class="stack" viewBox="0 0 100 69" aria-hidden="true" data-fly="${id}">${i ? '' : '<ellipse cx="53" cy="43" rx="57" ry="34" fill="url(#shade)"/>'}${to.e.outerHTML.replace(/translate\([^)]*\)/, 'translate(0,0)').replace(/ data-id="\d+"/, '')}</svg>`)
          const e = air.lastElementChild as Any, put = (p: Any) => `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) scale(${(p.w / 40).toFixed(3)})`
          const trip = e.animate([{ transform: put(p) }, { transform: put(q) }], { duration: ms, delay: wait, easing: a === 'h' ? 'cubic-bezier(.3,.7,.3,1)' : 'cubic-bezier(.4,.05,.2,1)', fill: 'both' })
          const hid = to.e.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1e5, fill: 'both' })
          const f: Flight = { e, a: trip, hid }
          flying.set(id, f)
          const arrived = () => { if (flying.get(id) === f) { land(id); countLandings() } }
          trip.finished.then(arrived, arrived)
        }
        seen.set(svg, Math.min(seen.get(svg) ?? 1e9, end))
      })
      if (b === 'h') { clack(0, 0.35); continue }
      // On its own it lands on the cloth. On top of others it clicks.
      const end = wait + ms, n = l.length
      hear(z.x); if (b[0] === 'w') clatter(wait + 120, end, 14, true); else if (n < 2) clack(end - 20, 0.95, first); else clatter(end - 20, end, n, first)
      if (a !== b) landed = Math.max(landed, end)
    }
    // A stack that isn't there yet throws no shadow.
    for (const [svg, end] of seen) if ([...svg.querySelectorAll('g.c')].every((e: Any) => { const f = flying.get(+e.dataset.id); return !!f })) { const s = svg.querySelector('ellipse'); if (s) hide(s, end) }
    reconcileChips(now, true)
  }
  // Stacks set down out of the case, one after the other.
  function drop(all: Any[], wait = 0) {
    all.forEach((e, i) => {
      const at = wait + i * 130, ms = at + 260
      move(e, [{ opacity: 0, translate: '0 -34px' }, { opacity: 0, translate: '0 -34px', offset: at / ms }, { opacity: 1, offset: Math.min(0.99, (at + 60) / ms) }, { opacity: 1, translate: '0 0' }], { duration: ms, easing: 'cubic-bezier(.3,.2,.4,1)' })
      hear(spot(e)?.x); clatter(ms - 40, ms, 8, true)
    })
  }
  // Cards gathered face down into a pile.
  function muck(cards: Any[], to: Any, wait = 0) {
    if (!to || calm.matches) return
    cards.forEach((c, i) => {
      air.insertAdjacentHTML('beforeend', `<span class="card back"><svg viewBox="0 0 100 140"><use href="#back"/></svg></span>`)
      const e = air.lastElementChild as HTMLElement
      e.style.width = c.w + 'px'
      e.animate([{ transform: `translate(${c.x}px,${c.y}px) translate(-50%,-50%)` }, { transform: `translate(${to.x}px,${to.y}px) translate(-50%,-50%) rotate(${(i % 5) * 14 - 30}deg) scale(${(to.w / c.w).toFixed(2)})`, opacity: 1, offset: 0.92 }, { transform: `translate(${to.x}px,${to.y}px) translate(-50%,-50%) scale(${(to.w / c.w).toFixed(2)})`, opacity: 0 }], { duration: 620, delay: wait + i * 26, easing: 'cubic-bezier(.4,.1,.4,1)', fill: 'both' }).onfinish = () => e.remove()
    })
  }
  function settle(was: Any, now: Any) {
    const dealing = now.no !== null && now.no !== was.no, cleared = now.no === null && was.no !== null, deck = (cleared ? now.on.deck : was.on.deck) ?? now.on.deck ?? now.on.heap
    let lag = 0
    if (dealing || cleared) {
      // The old cards go back first, and only then do the new ones come out.
      const old = Object.values(was.on).flatMap((p: Any) => (p?.cards ? [...p.cards.values()] : []))
      if (old.length) { hear(deck.x); muck(old, deck); sweep(60); sweep(330); if (old.length > 14) sweep(560); landed = Math.max(landed, 620 + old.length * 26); lag = dealing ? 760 : 0 }
      if (dealing) riffle(lag)
    }
    for (const { id } of S.players) if (was.on[id]?.box && now.on[id] && now.folded[id] && !was.folded[id] && !dealing) {
      const pile = now.on[id].box.querySelector('.folded-cards .back'), to = now.on[id].cards.get('folded'), old = [...was.on[id].cards.values()]
      if (!pile || !to) continue
      if (old.length && !calm.matches) {
        const duration = 620 + (old.length - 1) * 26
        hide(pile, duration); muck(old, to)
        landed = Math.max(landed, duration)
      }
      hear(to.x); sweep(60); flick(470)
    }
    // A check is a rap on the table: that person's things jump, twice, and the word lands.
    if (now.just && now.just !== was.just && now.just.k === 'check') {
      const box = now.on[now.just.id].box
      if (!calm.matches) for (const e of box.querySelectorAll('.own,.purse,.hand .cards')) e.animate([{ translate: '0 0', easing: 'ease-out' }, { translate: '0 -9px', offset: 0.22, easing: 'ease-in' }, { translate: '0 0', offset: 0.42, easing: 'ease-out' }, { translate: '0 -6px', offset: 0.62, easing: 'ease-in' }, { translate: '0 0', offset: 0.8 }, { translate: '0 0' }], { duration: 520 })
      const word = box.querySelector('.word')
      if (word) move(word, [{ scale: 1.6, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 240, delay: 190, easing: 'ease-in', fill: 'backwards' })
      hear(spot(box)?.x); knock(210); knock(410 + Math.random() * 40, 1)
    }
    // One card, one movement: it goes straight to where it now belongs, and if it also shows its other side, it turns on the way.
    const turned = new Set<Any>()
    for (const { id } of S.players) {
      const old = was.on[id]?.cards
      if (!old || dealing || cleared || !now.on[id]?.box) continue
      const seat = S.hand?.seats.find((s: Any) => s.id === id), side = was.on[id].side
      for (const li of cardsOf(id, now.on[id].box)) {
        const k = li.dataset.k, up = now.on[id].side.get(k), z = now.on[id].cards.get(k)
        // Somebody else's card had no name while it lay face down. It's the one that was in this place.
        const c0 = +k.slice(1), i = k[0] === 'c' && !old.has(k) && seat ? (seat.down?.indexOf(c0) >= 0 ? seat.down.indexOf(c0) : seat.up.indexOf(c0) >= 0 && old.has('b3') ? 2 + seat.up.indexOf(c0) : -1) : -1
        const from = i >= 0 ? 'b' + i : k, a = old.get(from), before = side.get(from)
        if (from !== k && a) turned.add(li)
        if (!a || !z) continue
        const far = Math.hypot(a.x - z.x, a.y - z.y) > 1.5, flip = before != null && before !== up
        if (!far && !flip) continue
        const at = (p: number, d: number) => `translate(${((a.x - z.x) * p).toFixed(1)}px,${((a.y - z.y) * p).toFixed(1)}px) scale(${(1 + (a.w / z.w - 1) * p).toFixed(3)}) perspective(800px) rotateY(${d}deg)`, ms = flip ? 560 : 420
        if (flip && !calm.matches) {
          const c = +k.slice(1), red = (c & 3) === 1 || (c & 3) === 2
          const earlier = cardTurns.get(li)
          if (earlier) finishTurn(li, earlier)
          li.insertAdjacentHTML('beforeend', `<span class="card old ${before ? (red ? 'r' : 'k') : 'back'}">${before ? face(c) : back}</span>`)
          const old = li.lastElementChild!, showing = old.animate([{ opacity: 1 }, { opacity: 1 }], { duration: ms / 2 })
          const hidden = [...li.children].slice(0, -1).map(e => hide(e, ms / 2))
          const turn = { old, showing, hidden }
          cardTurns.set(li, turn)
          showing.onfinish = () => finishTurn(li, turn)
        }
        move(li, flip ? [{ transform: at(1, 0), easing: 'ease-in' }, { transform: at(0.5, 90), offset: 0.499, easing: 'linear' }, { transform: at(0.5, -90), offset: 0.5, easing: 'ease-out' }, { transform: at(0, 0) }] : [{ transform: at(1, 0) }, { transform: at(0, 0) }], { duration: ms, easing: flip ? 'linear' : 'cubic-bezier(.3,.7,.3,1)' })
        landed = Math.max(landed, ms); if (flip) { hear(z.x); flick(ms * 0.55 + Math.random() * 90) }
      }
    }
    const top = ui.top && !S.deal ? ui.top : null, firstAt = top ? Math.min(...([...root.querySelectorAll('.cards li[data-at]')] as Any[]).map(e => +e.dataset.at)) : -1
    let n = 0, last = 0
    for (const e of added.flatMap(n => (n.querySelectorAll ? [n, ...n.querySelectorAll('.cards li')] : []))) {
      if (!e.matches('.cards li:not(.gap,.hole)') || e.closest('.folded-cards')) continue
      if (turned.has(e)) continue
      const id = e.closest('.rival')?.dataset.k ?? S.me, known = !dealing && !cleared && was.on[id]?.cards.has(e.dataset.k)
      const at = !known && e.dataset.at && +e.dataset.at + lag, c = e.firstElementChild, me = spot(e)!
      if (at) {
        const held1 = top && +e.dataset.at === firstAt ? top.at : null, d = held1 ?? deck
        const mine4 = e.querySelector('button'), from = { transform: `translate(${d.x - me.x}px,${d.y - me.y}px) ${held1 ? '' : 'rotate(-50deg) '}scale(${Math.min(1, d.w / me.w).toFixed(2)})`, opacity: held1 ? 1 : 0 }
        if (held1) setTimeout(() => { top.e.remove(); if (ui.top === top) { ui.top = null; flag('') } }, at)
        if (mine4) {
          // Into your hand: only its back until it's there, and then you turn it towards you.
          const turn = (d: number) => `perspective(900px) rotateY(${d}deg)`
          move(e, [{ ...from, easing: 'cubic-bezier(.2,.75,.3,1)' }, { opacity: 1, offset: 0.07 }, { transform: turn(0), offset: 0.6, easing: 'ease-in' }, { transform: turn(90), offset: 0.79, easing: 'ease-out' }, { transform: turn(0) }], { duration: 640, delay: +at, fill: 'backwards' })
          hide(mine4, +at + 640 * 0.79); c.animate([{ opacity: 1 }, { opacity: 1 }], { duration: +at + 640 * 0.79 })
          last = Math.max(last, +at + 640)
        } else move(c, [from, { opacity: 1, offset: 0.12 }, { transform: 'none' }], { duration: 400, delay: +at, easing: 'cubic-bezier(.2,.75,.3,1)', fill: 'backwards' })
        last = Math.max(last, +at + 400)
        if (n++ < 20) { hear(me.x); flick(+at + 280) }
      } else if (id !== S.me && !was.on[id]?.cards.has(e.dataset.k)) { move(c, [{ transform: 'perspective(700px) rotateY(90deg)' }, { transform: 'perspective(700px) rotateY(0deg)' }], { duration: 380, delay: 260, easing: 'ease-out', fill: 'backwards' }); if (!n++) flick(260) }
    }
    // Whoever won takes the deck, because they deal next.
    const pack = root.querySelector('.deck') as Any, a = was.on.deck, z = now.on.deck
    if (pack && a && z && Math.hypot(a.x - z.x, a.y - z.y) > 3) move(pack, [{ transform: `translate(${a.x - z.x}px,${a.y - z.y}px) scale(${a.w / z.w})` }, { transform: 'none' }], { duration: 460, delay: landed + 120, easing: 'cubic-bezier(.4,.1,.3,1)', fill: 'backwards' })
    hear(); return { cards: last }
  }

  // What you can do isn't there until everything it depends on has come to rest. Two things don't count. The chips you pick up
  // yourself: you can take the next one while the last is in the air. And what others do while everybody is choosing at once.
  let still = 0
  function rest(cards: number, was: Any) {
    const h = S.hand, together = was.no === (h?.no ?? null) && h && !h.over && !h.due && !h.street
    const ms = together ? 0 : Math.max(ui.own ? 0 : landed, cards), at = performance.now() + ms
    ui.own = false
    if (ms > 60 && at > still) still = at
    settled()
  }
  const settled = () => { const left = still - performance.now(), b = root.querySelector('.bar') as Any; if (!b) return; b.classList.toggle('wait', left > 0); for (const d of root.querySelectorAll('.deck')) d.classList.toggle('off', left <= 0 && d.classList.contains('soon')); clearTimeout(ui.calmed); if (left > 0) ui.calmed = setTimeout(() => { ui.fresh = performance.now(); settled() }, left + 10) }

  const root = doc.getElementById('app')!, box = doc.getElementById('box') as HTMLDialogElement
  let recovering = false
  function draw(snap = false) {
    const recovered = recovering; recovering = false
    T = W[lang]
    doc.documentElement.lang = lang
    const seated = S?.me && S.players.some((p: Any) => p.id === S.me), t = doc.createElement('div')
    if ((!seated || S.sealed) && grip && !grip.on && (grip.kind === 'won' || grip.source)) { stopPreparedGrip(); drawHand() }
    t.innerHTML = !S ? (key || solo ? `<main class="cloth door"><p class="patch">${ui.slow ? T.opening : ''}</p></main>` : title()) : S.sealed ? ended() : seated ? table() : ui.sent && !S.players.length ? '<main class="cloth door"></main>' : outside()
    const was = !recovered && !snap && ui.lie && Object.assign(ui.lie, { on: lie().on }), at0 = !recovered && !snap && seated && ledger.size ? where() : new Map<number, Any>(), here0 = ui.here as string[] | undefined
    if (snap) { for (const id of flying.keys()) land(id); for (const id of fading.keys()) stopFade(id) }
    const own = ui.own
    added = []
    if (recovered) root.replaceChildren(...t.childNodes)
    else morph(root, Object.assign(t, { id: 'app' }))
    if (over0) { const b = slotOf(over0.col); if (b) paint(b, over0.n = Math.min(over0.n ?? 1, count0(b))); else over0 = null }
    if (seated) for (const e of root.querySelectorAll('.lane') as Any) snug(e)
    if (ui.thrown) for (const c of mineAll()) c.style.translate = ui.thrown
    if (seated) drawHand()
    const lies = seated ? lie() : null
    landed = 0
    // Only somebody who really sits down gets chips out of the case. Whoever comes back finds the table as it is.
    const came = !seated ? [] : here0 ? S.players.filter((p: Any) => !here0.includes(p.id)).map((p: Any) => 's:' + p.id) : ui.door ? ['s:' + S.me] : []
    ui.here = seated ? S.players.map((p: Any) => p.id) : undefined; ui.door = !!S && !seated
    if (seated) { try { moveChips(recovered || snap || doc.hidden ? new Map() : at0, recovered || snap || doc.hidden ? [] : came, !!S.paidMotion?.exchange || (S.news?.k === 'swap' && S.news?.to === 'pot' && S.news.n !== was?.news)) } catch (e) { console.error(e) } } else { for (const id of flying.keys()) land(id); for (const id of fading.keys()) stopFade(id); counts = []; ledger = new Map() }
    // If a movement ever goes wrong, the table itself must still be right.
    if (was && lies && !doc.hidden) { try { rest(settle(was, lies).cards, was) } catch (e) { console.error(e) } }
    ui.lie = lies
    if (peel) bend(peel.p)
    restoreOffer()
    if (seated) settled()
    if (S?.sealed) box.close()
    if (box.open && S) { const d = doc.createElement('dialog'); d.id = 'box'; d.style.maxHeight = aboveMe(); d.innerHTML = sheet(); morph(box, d) }
    const live = !!(seated && !S.hand?.just && waiting().includes(S.me))
    doc.title = live ? '● ' + task() : T.title
    // A button that has only just appeared takes no taps for a moment, so nobody presses it by accident.
    const now = performance.now(), bar = `${S?.hand?.street ? S.hand.n : ''} ${ui.skip} ${[...root.querySelectorAll('.keys [data-k]')].map((b: Any) => b.dataset.k.replace(/^(call|raise|check)$/, 'go').replace(/^(push|fold)$/, 'side'))}`
    if (bar !== ui.bar) { ui.bar = bar; ui.fresh = now; ui.mine = !!own; for (const b of root.querySelectorAll('.keys>*')) b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out" }) }
    if (live && !wasMine) navigator.vibrate?.(60) // silent: nothing rings at a real table when it's your turn
    wasMine = live
    // What was asked has been answered, and now the answer is there to see.
    if (answer && ui.sent) answer.seen = S
    else if (answer && S !== answer.seen) answered()
    clearTimeout(soon)
    const still0 = S && `${S.v} ${S.hand?.just?.id} ${!!S.landing}`
    if (still0 !== ui.stand) { ui.stand = still0; ui.quiet = now }
    const next = Math.min(...[...Object.values(S?.skipIn ?? {}), ui.quiet + 7050, 0].map(Number).filter(n => n > now && n < now + 6e5))
    if (next < Infinity) soon = setTimeout(draw, next - now + 60)
    publishHands()
  }

  // iPhones let a page make sound only from the moment a finger lifts, not when it lands. And after a trip to
  // another app, Safari can leave the old sound engine stuck for good, so if asking once didn't help, start a new one.
  let audio: Any = null, asked = 0
  function listen() {
    if (audio?.state === 'running') return
    const now = performance.now()
    if (audio && now - asked < 350) return
    if (audio && asked) { audio.close().catch(() => {}); audio = null }
    if (!audio) { try { (navigator as Any).audioSession.type = 'ambient' } catch {} audio = new AudioContext() }
    asked = now
    audio.resume().catch(() => {})
    if (!tape) load().catch(() => {})
  }
  for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, listen, { capture: true, passive: true })
  // The very first tap is still waking the engine up when its own sound is due, so that one waits a moment.
  function when(play: () => void) {
    if (doc.hidden || !audio) return
    if (audio.state === 'running' && tape) return play()
    const mine = audio, until = performance.now() + 400, again = () => { if (mine !== audio || performance.now() > until) return; mine.state === 'running' && tape ? play() : setTimeout(again, 25) }
    again()
  }
  // The only sounds are the ones a table makes: chips, cards, and a rap on the wood. All of them are real recordings
  // (Kenney's Casino Audio and Impact Sounds, public domain), one after another on one short tape. The blip at the start marks where the tape begins, because browsers add their own silence first.
  let tape: Any = null, zero = 0, lastClack = 0
  async function load() {
    const buf = await (await fetch(recordings)).arrayBuffer()
    tape = await new Promise((yes, no) => audio.decodeAudioData(buf, yes, no))
    const d = tape.getChannelData(0)
    let i = 0
    while (i < d.length && Math.abs(d[i]) < 0.35) i++
    zero = i / tape.sampleRate - 0.05
  }
  // Nothing at a real table sounds the same twice. There are many recordings of every kind of knock, they come in a new order
  // each time, and each is played a little faster or slower, brighter or duller, louder or softer, from where it happens on the table.
  const CUTS: Any = cuts, bags: Any = {}
  const draw1 = (g: string) => { const l = (bags[g] ??= []); if (!l.length) { l.push(...CUTS[g].keys()); for (let i = l.length - 1; i; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]] } if (l.at(-1) === bags[g + 0]) l.reverse() } return (bags[g + 0] = l.pop()) }
  let from0 = 0 // where across the table things are happening, from -1 to 1
  const hear = (x?: number) => { from0 = x == null ? 0 : Math.max(-1, Math.min(1, (x / innerWidth) * 2 - 1)) * 0.7 }
  const vary = (n: number) => 1 + (Math.random() * 2 - 1) * n
  function sound(g: string, ms: number, loud: number, o: { slow?: number; dull?: number } = {}) {
    const pan = from0, [at, long] = CUTS[g][draw1(g)]
    when(() => {
      const src = audio.createBufferSource(), gain = audio.createGain(), tone = audio.createBiquadFilter(), side = audio.createStereoPanner?.()
      src.buffer = tape; src.playbackRate.value = (o.slow ?? 1) * vary(0.08); gain.gain.value = loud * vary(0.22)
      tone.type = 'highshelf'; tone.frequency.value = 2600; tone.gain.value = -(o.dull ?? 0) + Math.random() * 5 - 3
      src.connect(tone).connect(gain); if (side) { side.pan.value = pan; gain.connect(side).connect(audio.destination) } else gain.connect(audio.destination)
      src.start(audio.currentTime + ms / 1000, Math.max(0, zero + at), long)
    })
  }
  // A chip put down: on other chips it clicks, on the cloth it's a dull knock with the table under it.
  function clack(ms: number, loud: number, cloth = false) {
    const at = performance.now() + ms
    if (Math.abs(at - lastClack) < 16) return
    lastClack = at
    sound('chip', ms, loud * (cloth ? 0.42 : 0.6), { dull: cloth ? 11 : 0, slow: cloth ? 0.93 : 1 })
    if (cloth) sound('thud', ms, loud * 0.5, { dull: 6 })
  }
  const flick = (ms: number) => sound('card', ms, 0.36), riffle = (ms: number) => sound('riffle', ms, 0.4), sweep = (ms: number) => sound('shove', ms, 0.34)
  // Knuckles on a table with a cloth over it.
  const knock = (ms: number, second = 0) => { sound('knock', ms, second ? 0.62 : 0.85, { dull: 9, slow: 0.9 }); sound('thud', ms, 0.7, { dull: 5, slow: 0.85 }) }
  // A handful set down: the bottom chip meets the cloth, the ones on top of it settle in a few quick, uneven clicks, each a
  // little softer than the one before.
  function clatter(from: number, to: number, n: number, cloth = false) {
    clack(from, 0.95, cloth)
    let at = from, loud = 0.75
    const k = Math.min(9, Math.round(Math.sqrt(n) * vary(0.35) + 0.4)), long = Math.max(to - from, 0)
    for (let i = 0; i < k; i++) { at += long > 200 ? (long / k) * vary(0.6) : (34 + i * 9) * vary(0.45); clack(at, loud * vary(0.25)); if (long <= 200) loud *= 0.8 }
  }

  // ------------------------------------------------------------------ keeping a human pace
  // At a table one thing happens at a time: someone acts, everyone sees it, and only then is it the next
  // person's turn. So nothing is drawn the moment it arrives. It waits in line, and every move gets its own moment.
  type Step = [Any, number, boolean?]
  let steps: Step[] = [], beat: Any = 0, newest: Any = null
  // Long enough to see it happen and take it in, even while half listening to someone on the phone.
  const PACE: Any = { check: 750, fold: 900, call: 1050, bet: 1150, raise: 1300 }
  const picture = (table: Any): PaidPicture => ({ pot: table.hand.pot, seats: table.hand.seats, players: table.players })
  function visiblePicture(table: Any): PaidPicture | null {
    const visible = sides(table.hand)
    if (table.hand.seats.some((seat: Any) => seat.bet && !visible.side[seat.id])) return null
    return { ...picture(table), seats: table.hand.seats.map((s: Any) => ({ ...s, put: visible.side[s.id] ?? NONE })) }
  }
  // Intermediate pictures use the accepted sources when present, and the engine's automatic last-stack rule otherwise.
  function paidColumns(before: Any, players: Any[], transfer?: { id: string; give: Mix; get: Mix; source?: Lift }) {
    return players.map(p => {
      const prior = before.players.find((q: Any) => q.id === p.id)
      if (!before.stackSources || !prior?.columns) return p
      const explicit = transfer?.id === p.id ? transfer : undefined
      const give = explicit?.give ?? prior.has.map((n: number, i: number) => Math.max(0, n - p.has[i])) as Mix
      const get = explicit?.get ?? p.has.map((n: number, i: number) => Math.max(0, n - prior.has[i])) as Mix
      const columns = stackLayout(prior.has, prior.columns), take = chooseStacks(columns, give, explicit?.source)
      if (!take || (explicit?.source && JSON.stringify(amount(explicit.source)) !== JSON.stringify(give))) return { ...p, columns: undefined }
      return { ...p, columns: addStacks(removeStacks(columns, take), get) }
    })
  }
  // The table right after someone's move, before the refund or turn passes on.
  function acted(a: Any, did: Any, accepted?: PaidPicture): Any {
    const before = accepted ? null : visiblePicture(a), paid = accepted ?? (before && paidAction(before, did))
    if (!paid) return null
    const players = accepted ? paid.players : paidColumns(a, paid.players, { id: did.id, give: did.c, get: did.back, source: did.source })
    return { ...a, options: null, skipIn: {}, deal: false, players, hand: { ...a.hand, pot: paid.pot, just: did, turn: null, next: null, fresh: false, high: Math.max(a.hand.high, did.bet), by: did.k === 'bet' || did.k === 'raise' ? did.id : a.hand.by, seats: paid.seats.map((x: Any) => (x.id === did.id ? { ...x, last: did, ...(did.k === 'fold' ? { folded: true, ...(did.id === a.me ? {} : { up: [], hidden: 0 }) } : {}) } : x)) } }
  }
  function recoveredPaid(m: Any) {
    clearTimeout(beat); beat = 0; steps = []; newest = S = m
    draw(true)
  }
  function paidMatch(last: Any, m: Any) {
    const current = picture(last), b = m.hand
    const same = b.over ? samePaid(current, { ...current, seats: b.seats }) : samePaid(current, picture(m))
    return same && (!m.stackSources || last.players.every((p: Any) => {
      const final = m.players.find((q: Any) => q.id === p.id)
      return !!p.columns && JSON.stringify(p.columns) === JSON.stringify(final?.columns)
    }))
  }
  function closingMoves(a: Any, m: Any) {
    const did = m.hand.closedCall, prior = visiblePicture(a), path = prior && paidClosingCall(prior, did)
    if (!path || m.hand.back) return null
    const moves: Step[] = []
    let last = { ...a, options: null, skipIn: {}, deal: false, pay: null, landing: true, hand: { ...a.hand, just: null, turn: null, next: null, fresh: false, due: true } }
    for (const { picture: paid, exchange, payment } of path) {
      const transfer = exchange ? { id: did.id, ...did.closing.exchange } : payment ? { id: did.id, give: did.closing.payment, get: NONE, source: did.closing.paymentSource } : undefined
      const players = paidColumns(last, paid.players, transfer)
      last = payment ? acted(last, did, { ...paid, players }) : { ...last, players, hand: { ...last.hand, pot: paid.pot, seats: paid.seats } }
      last.paidMotion = { exchange }
      moves.push([last, payment ? PACE.call : exchange ? 900 : 650])
    }
    return paidMatch(last, m) ? { moves, last } : null
  }
  function paidMoves(a: Any, m: Any, did: Any) {
    const before = acted(a, did), b = m.hand
    if (!before) return null
    if (b.back) before.paidMotion = { exchange: false }
    const moves: Step[] = [[before, did.allin ? 1700 : PACE[did.k] - (did.id === m.me ? 250 : 0)]]
    let last = before
    if (b.back) {
      const returning = paidRefund(picture(before), b.back)
      if (!returning) return null
      for (const { picture: paid, exchange } of returning) {
        const players = paidColumns(last, paid.players)
        last = { ...last, players, paidMotion: { exchange }, hand: { ...last.hand, pot: paid.pot, seats: paid.seats, due: true } }
        moves.push([last, exchange ? 900 : 650])
      }
    } else if (b.over?.back && !a.hand.back) return null
    return paidMatch(last, m) ? { moves, last } : null
  }
  // Somebody else's act may need the very stack the player has taken chips from.
  // Let those chips reach home on the old table before applying that act, so the
  // accepted move can take its actual source instead of refilling the wrong stack.
  function returnBefore(m: Any) {
    const h=ui.hand, p=m.players.find((p: Any)=>p.id===S?.me)
    if(!S?.stackSources || !m.stackSources || !p?.columns || ui.sent || h?.done) return 0
    const ownBet=m.hand?.just?.id===S.me && m.hand?.just!==S.hand?.just || m.hand?.n!==S.hand?.n && m.hand?.did?.id===S.me
    const ownNews=m.news?.n!==S.news?.n && m.news?.who===S.me
    if(ownBet||ownNews) return 0
    const selected=both(both(ui.out,ui.lift),h&&!h.front?h.cols:{})
    if (!Object.keys(selected).some(k=>countAt(ui.had,k)!==countAt(p.columns,k))) return 0
    Object.assign(ui,{bag:NONE,lift:{},out:{},fore:NONE,x:0,hand:null,own:true})
    if(grip?.kind==='chip'||grip?.kind==='fore') { grip=null;flag('') }
    draw()
    if(landed) { still=Math.max(still,performance.now()+landed);settled() }
    return landed
  }
  const changedGeneration = (before: Any, after: Any) => !!before && (!!before.stackSources !== !!after.stackSources || !!after.stackSources && before.stackGeneration !== after.stackGeneration)
  function recoverTable(m: Any) {
    clearTimeout(beat); beat=0; steps=[]
    for (const id of [...flying.keys()]) land(id)
    for (const id of [...fading.keys()]) stopFade(id)
    forgetHands(); sentHands.clear()
    for (const anim of root.getAnimations({subtree:true})) anim.cancel()
    for (const anim of air.getAnimations({subtree:true})) anim.cancel()
    air.replaceChildren()
    if (grip && !grip.on) stopPreparedGrip()
    grip=null; over0=null; peel=null; letUp(); down.clear(); moved=true; flag('')
    Object.assign(ui,{bag:NONE,lift:{},out:{},fore:NONE,x:0,hand:null, card:null,sel:[],up:false,thrown:'',top:null,stacked:undefined,had:undefined,own:false})
    still=0; clearTimeout(ui.calmed)
    newest=m; S=m; recovering=true; draw()
  }
  // Unsaid actions belong to their own seat and the hand that made them, even when the owner is waiting.
  const seenHands = new Map<string, Glimpse>(), handTimers = new Map<string, ReturnType<typeof setTimeout>>()
  const handSeen = (who: string, key: string) => {
    const g = seenHands.get(key)
    return g && S?.players.some((p: Any) => p.id === who && p.on) && isCurrent(S, g) ? g : undefined
  }
  function forgetHand(key: string) {
    clearTimeout(handTimers.get(key)); handTimers.delete(key)
    return seenHands.delete(key)
  }
  function forgetHands() {
    for (const key of handTimers.keys()) forgetHand(key)
  }
  function seeHand(who: string, glimpse: Glimpse) {
    if (!newest?.me || who === newest.me || !newest.players.some((p: Any) => p.id === who && p.on) || !isCurrent(newest, glimpse)) return
    const key = keyOf(who, glimpse)
    if ('held' in glimpse && newest.stackSources && !atCurrentNews(newest,glimpse.atNews)) return
    if (isEmpty(glimpse)) { if (forgetHand(key) && S?.me) draw(); return }
    if ('held' in glimpse && newest.stackSources && !heldLift(newest,newest.players.find((p: Any)=>p.id===who),glimpse)) return
    const changed = JSON.stringify(seenHands.get(key)) !== JSON.stringify(glimpse)
    seenHands.set(key, glimpse)
    clearTimeout(handTimers.get(key))
    handTimers.set(key, setTimeout(() => { if (forgetHand(key) && S?.me) draw() }, LEASE))
    if (changed && S?.me) draw()
  }
  function handsAt(m: Any) {
    const a = newest?.hand, b = m.hand
    if (!newest || newest.me !== m.me || a?.no !== b?.no || a?.n !== b?.n || a?.street !== b?.street || b?.over || b?.faceUp || b?.seats.some((s: Any) => s.id === m.me && s.folded)) lowerEdges()
    if (!newest || newest.me !== m.me || newest.v !== m.v || changedGeneration(newest,m)) return forgetHands()
    for (const p of newest.players) {
      const q = m.players.find((q: Any) => q.id === p.id)
      if (!q?.on || p.on !== q.on) { forgetHand(holdingKey(p.id)); forgetHand(lookingKey(p.id)) }
      else { const g=seenHands.get(holdingKey(p.id)); if(g && 'held' in g && (m.stackSources ? missedNews(newest,m) || !heldLift(m,q,g) : g.held.some((n:number,j:number)=>n>0&&p.has[j]!==q.has[j]))) forgetHand(holdingKey(p.id)) }
    }
  }
  function play(m: Any) {
    if (changedGeneration(newest,m)) return recoverTable(m)
    handsAt(m)
    const a = newest?.hand, b = m.hand, same = a && b && a.no === b.no
    // A legacy writer can tell us the new total but not the old stack source.
    // Start from what is known now; do not invent the missing journey.
    if (newest && m.stackSources && m.players.some((p: Any)=>p.columnReset?.length)) { clearTimeout(beat); beat=0;steps=[];newest=m;S=m;draw();return }
    if (b?.over && b.back?.sourceUnknown && (!same || !a.back?.sourceUnknown)) return recoveredPaid(m)
    if ((b?.closedCall || b?.back) && (!same || (b.n !== a.n && (b.n !== a.n + 1 || b.street !== a.street)))) return recoveredPaid(m)
    const still = { options: null, pay: null, skipIn: {}, deal: false, landing: true }
    // Nobody decided anything: chips were changed, or someone's connection came or went.
    if (same && a.n === b.n && a.street === b.street && a.due === b.due && !!a.over === !!b.over) {
      newest = m
      if (beat) steps[steps.length - 1] = [m, 0, steps.at(-1)?.[2]]
      else { const delay=returnBefore(m); if(delay) { steps.push([m,0]);beat=setTimeout(()=>{beat=0;next()},delay) } else { S=m;draw() } }
      return
    }
    // Not looking, a new hand, or something missed: go straight to how things are.
    if (doc.hidden || !same || a.over || b.street > a.street + 1 || b.n > a.n + 2) {
      clearTimeout(beat); steps = []
      // A new hand: the whites go in, the old cards go back, the new ones come round, and nothing is asked of anyone before they've landed.
      if (newest && !doc.hidden && !same && b?.changed?.length && !b.street) {
        const has = Object.fromEntries(newest.players.map((p: Any) => [p.id, p.has]))
        for (const { id, change: x } of b.changed) if (has[id] && has[x.who]) { has[id] = plus(plus(has[id], x.give, -1), x.get); has[x.who] = plus(plus(has[x.who], x.get, -1), x.give) }
        steps.push([{ ...newest, ...still, players: newest.players.map((p: Any) => ({ ...p, has: has[p.id], chips: worth(has[p.id]), columns: packed(has[p.id]) })) }, 1100])
      }
      if (newest && !doc.hidden && !same && b && !b.street && !b.over) steps.push([{ ...m, ...still }, 500 + b.seats.length * 4 * DEAL + 640 + (a ? 760 : 0)])
    } else {
      const did = b.did, gone = b.seats.filter((s: Any) => !s.folded)
      // The table as it was before the pile went to anyone.
      let last = newest
      if (a.street > 0 && did && b.n > a.n) {
        if (b.n !== a.n + 1 || b.street !== a.street) return recoveredPaid(m)
        const pace = b.closedCall ? closingMoves(newest, m) : paidMoves(newest, m, did)
        if (!pace) return recoveredPaid(m)
        last = pace.last; steps.push(...pace.moves)
      } else if (b.back && !a.back) return recoveredPaid(m)
      const kept = { ...m, ...still, players: m.players.map((p: Any) => { const x = last.players.find((q: Any) => q.id === p.id); return x ? { ...p, chips: x.chips, has: x.has, columns: x.columns } : p }) }
      // A new card for everyone: first it lands, then it shows who is highest, and then someone is asked to act.
      if (b.street > a.street) steps.push([{ ...kept, hand: { ...b, over: null, turn: null, next: null, pot: last.hand.pot } }, 500 + gone.length * NEXT + (b.over ? 900 : 0)])
      // The end. The cards turn over, each straight to where it belongs, with what they make and who won beside them. Everybody
      // gets to read that, and only then does the pile move.
      if (b.over) steps.push([{ ...kept, hand: { ...b, pot: last.hand.pot, over: { ...b.over, still: true } } }, b.over.showdown ? 2200 : 700])
    }
    newest = m
    steps.push([m, 0, steps.length > 0])
    if (!beat || steps.length === 1) { clearTimeout(beat); next() }
  }
  function next() {
    const [m, ms, last] = steps.shift()!
    const delay=returnBefore(m)
    if(delay) { steps.unshift([m,ms,last]);beat=setTimeout(()=>{beat=0;next()},delay);return }
    S = m
    // Between two moves the light still passes from one person to the other.
    const hold = ms || (steps.length ? 550 : 0)
    beat = hold ? setTimeout(() => { beat = 0; next() }, steps.length > 3 ? hold * 0.6 : hold) : 0
    draw()
    if (hold && m.paidMotion) { clearTimeout(beat); beat = setTimeout(() => { beat = 0; next() }, Math.max(hold, landed)) }
  }

  // ------------------------------------------------------------------ talking to the table
  let ws: Any = null, tries = 0, dead: Any = 0, deadAt = 0
  // What you said last, until the table has answered. If the line breaks in between, it's said again on the next one. Each has a name of
  // its own, so the table never does it twice.
  let asking: Any = null, sitting = !!key && !!pass('sit'), exchangeResync = false
  // An accepted exchange may remove other chips from a stack that still owns a laid chip. Keep it only when the exact receipt identifies the other source.
  type StagedTrade = { i: string; me: string; no: number; n: number; news: number; generation: number; out: Lift; lift: Lift; take: Lift; with: string; c: Mix; back: Mix; columns: StackLayout; result?: StackLayout }
  let stagedExchange: StagedTrade | null = null
  const sameLift = (a: Lift, b: Lift) => Object.keys(both(a,b)).every(k => (a[k] ?? 0) === (b[k] ?? 0))
  const stagedActor = (m: Any, p: StagedTrade) => m?.me === p.me && m.hand?.no === p.no && m.hand.n === p.n && m.stackGeneration === p.generation
  const matchingStaged = (m: Any) => !!stagedExchange?.result && stagedActor(m, stagedExchange) && m.news?.n === stagedExchange.news + 1 && JSON.stringify(m.players.find((p: Any) => p.id === m.me)?.columns) === JSON.stringify(stagedExchange.result)
  function acknowledgeStaged(m: Any) {
    const p = stagedExchange
    if (!p) return
    if (p.result) { if (!matchingStaged(m)) stagedExchange = null; return }
    if (!stagedActor(m, p) || (m.news?.n ?? 0) > p.news + 1) { stagedExchange = null; return }
    if (m.got !== p.i) return
    const news = m.news, columns = addStacks(removeStacks(p.columns, p.take), p.back)
    if (news?.n === p.news + 1 && news.k === 'swap' && news.who === p.me && news.to === p.with && news.c?.join() === p.c.join() && news.back?.join() === p.back.join() && news.source && sameLift(news.source, p.take) && JSON.stringify(m.players.find((x: Any) => x.id === p.me)?.columns) === JSON.stringify(columns)) p.result = columns
    else stagedExchange = null
  }
  let exchangeUncertain = false, exchangeRetry = false, exchangeAnswered = false, exchangeRefused = false, exchangeRetried = false, exchangeAcceptedOnOldLine = false
  // The current writer may establish that a retry cannot move chips, without establishing whether the original did.
  const unresolvedExchanges = new Map<string, Any>()
  const hasUnconfirmedExchange = (from: string) => (exchangeUncertain && asking?.t === 'exchange' && asking.from === from) || [...unresolvedExchanges.values()].some(quote => quote.from === from)
  const retainUnresolvedExchange = () => {
    if (!exchangeAcceptedOnOldLine) unresolvedExchanges.set(asking.i, asking)
    asking = null
    exchangeRetry = false
    exchangeAnswered = true
  }
  // Lines break all the time and are back at once: a phone changes masts, the server is replaced. That's nobody's business unless it lasts.
  const PATIENCE = 2000, lost = () => !online && performance.now() - ui.gone > PATIENCE
  const LONG = 8000
  let answer: Any = null
  // Somebody far away has been asked something. It's over when what they said is there to see, or when it takes too long, and then the page says so.
  const far = () => new Promise<void>(done => {
    clearTimeout(answer?.late)
    answer = { seen: S, done, late: setTimeout(tooLong, LONG) }
  })
  const answered = () => {
    clearTimeout(answer?.late)
    answer?.done()
    answer = null
  }
  // Ordinary acts keep their old timeout. A quoted exchange may already have counted.
  const tooLong = () => {
    if (asking?.t === 'exchange') {
      exchangeUncertain = exchangeResync = true
      // Raw refusals have no request ID. Reconnect before retrying so a late answer on the old
      // socket cannot be mistaken for a newer action. Give up sending after an unanswered retry.
      if (exchangeAcceptedOnOldLine || exchangeRetried || (online && !receiptWindow(asking, newest))) retainUnresolvedExchange()
      else exchangeRetry = true
      answered()
      if (online) renewLine()
      draw()
      return
    }
    const abandoned = !!asking
    asking = null
    ui.sent = going = false
    ui.stacked = undefined
    if (!lost()) ui.err = 'net'
    answered()
    // The abandoned ordinary act could also send an untagged refusal after the next quote.
    if (abandoned && online) renewLine()
    draw()
  }
  // To another page. This one stays as it is until that one is there.
  const visit = (to: string) => {
    ui.sent = true
    location.assign(to + location.search)
    return far()
  }
  const placeReturn = (m: Any) => m?.t === 'remove' || m?.t === 'notme'
  const tell = (m: Any) => {
    if (asking?.t === 'exchange' || (m.t === 'exchange' && (!exchangeActor() || !sameQuoteActor(m, S)))) return
    exchangeUncertain = exchangeRetry = exchangeAnswered = exchangeRefused = exchangeRetried = exchangeAcceptedOnOldLine = false
    if (placeReturn(m)) {
      const proof = { roomRevision: S?.roomRevision, from: S?.me, ...(m.t === 'remove' ? { awaySince: S?.returnAway?.[m.id], awayObservedAt: S?.returnObservedAt } : {}) }
      if (!Number.isSafeInteger(proof.roomRevision) || !proof.from || (m.t === 'remove' && (!Number.isSafeInteger(proof.awaySince) || !Number.isSafeInteger(proof.awayObservedAt)))) {
        ui.why = T.returnRefresh; draw(); return Promise.resolve()
      }
      m = { ...m, ...proof }
    }
    const done = far()
    asking = { ...m, i: Math.random().toString(36).slice(2), at: performance.now() }
    stagedExchange = m.t === 'exchange' && m.source && S.hand && Object.keys(staged()).length ? { i: asking.i, me: S.me, no: S.hand.no, n: S.hand.n, news: S.news?.n ?? 0, generation: S.stackGeneration, out: { ...ui.out }, lift: { ...ui.lift }, take: m.source.take, with: m.with, c: m.c, back: m.back, columns: myColumns() } : null
    if (m.t === 'exchange' && ui.hand?.done) ui.hand.request = asking.i
    ui.sent = true
    if (ws?.readyState === 1) ws.send(JSON.stringify(asking))
    else if (placeReturn(m)) { asking = null; ui.sent = false; ui.err = 'net'; answered() }
    draw()
    check(2500) // an answer has to come back, or the line is dead and the table says so
    return done
  }
  function connect() {
    if ((!key && !solo) || (ws && ws.readyState < 2)) return
    const w: Any = (ws = solo ? playAlone(() => keep.get('solo' + as0), (t: string) => keep.set('solo' + as0, t)) : new WebSocket(`${location.protocol === 'http:' ? 'ws' : 'wss'}://${location.host}/ws/${key}?me=${token}`))
    setTimeout(() => { if (w.readyState === 0) w.close() }, 8000)
    w.onmessage = (e: MessageEvent) => {
      const m = JSON.parse(e.data)
      if (w !== ws) {
        // A closed line cannot update the table or refuse the current act. An exact receipt on it still counts.
        if (asking?.t === 'exchange' && m.got === asking.i) exchangeAcceptedOnOldLine = true
        else if (unresolvedExchanges.delete(m.got)) draw()
        return
      }
      clearTimeout(dead); dead = 0
      if (m.hi) return
      if (m.held) { const { id, x: held, ...when } = m.held; seeHand(id, { held, ...when }); return }
      if (m.look) { const { id, i: lifts, ...when } = m.look; seeHand(id, { lifts, ...when }); return }
      if (m.go) { ws = null; w.close(); return location.replace(`/t/${m.go}${location.search}`) } // you asked to play again
      if (m.no) {
        if (asking?.t === 'exchange') {
          // A retry's refusal cannot settle the original delivery. Wait for the full view.
          exchangeResync = true
          exchangeRefused = true
          if (!exchangeUncertain && !exchangeAcceptedOnOldLine) {
            asking = null
            exchangeAnswered = true
            if (m.no === 'none') ui.why = T.noChange
          }
          return
        }
        if (!asking && exchangeAnswered) return
        ui.err = m.no
        if (m.no === 'loanchange' && asking?.t === 'lend') ui.why = T.loanChange
        if (placeReturn(asking)) {
          if (m.no === 'returnwait') ui.why = T.returnWait
          else if (m.no === 'returnrefresh') ui.why = T.returnRefresh
          else if (m.no === 'returnstale') ui.why = T.returnStale
        }
        ui.sent = false
        asking = null
        ui.stacked = undefined
        if (ui.hand?.done) ui.hand = null
        answered()
        draw()
        return
      }
      const t = performance.now(), again = !online
      online = true; tries = 0
      if (m.hand?.over?.stacked?.includes(m.me)) ui.stacked = undefined
      acknowledgeStaged(m)
      // Invalidate an exchange whose actor or writer is no longer known. A current count can also age a pressed quote.
      cancelExchangeOffer(m)
      unresolvedExchanges.delete(m.got)
      let retry = false, renew = false
      if (asking?.t === 'exchange') {
        if (m.got === asking.i || exchangeAcceptedOnOldLine) {
          renew = exchangeAcceptedOnOldLine && m.got !== asking.i && !exchangeRetry && !exchangeRefused && !!m.me && !m.sealed
          exchangeAnswered = true
          if (exchangeUncertain) exchangeResync = true
          asking = null
          exchangeRetry = false
        } else if (!receiptWindow(asking, m) || (exchangeUncertain && exchangeRefused)) {
          // This view cannot settle the original outcome. Retire its send eligibility permanently.
          // If the old send may still answer on this socket, obtain the next view on a new one.
          renew = !exchangeRetry && !exchangeRefused && !!m.me && !m.sealed
          exchangeUncertain = exchangeResync = true
          retainUnresolvedExchange()
        } else if (exchangeRetry) {
          exchangeRetry = exchangeRefused = false
          exchangeRetried = retry = true
        }
      } else {
        if (again && asking?.t === 'stack' && t - asking.at > 15e3) ui.stacked = undefined
        if (asking && changedGeneration(newest,m) && (asking.source !== undefined || asking.move?.source !== undefined)) { asking=null; answered() }
        if (asking && (m.got === undefined || m.got === asking.i || (again && t - asking.at > 15e3))) asking = null
        else if (asking && again && placeReturn(asking)) { asking = null; answered() }
        else if (asking && again) w.send(JSON.stringify(asking))
      }
      remember(m)
      if (m.me) seat()
      else if (sitting && !m.players.length) { sitting = false; tell({ t: 'sit', name: ui.draft.trim() }) } else sitting = false
      for (const k in m.skipIn) m.skipIn[k] += t
      if (m.me) Object.assign(ui, { err: '', claim: '' })
      if (m.hand?.over && ui.why === T.returnWait) ui.why = ''
      ui.sent = !!asking
      if (m.news && m.news.n !== seenNews) {
        const say = seenNews && m.news.who !== m.me && T.news[m.news.k]
        seenNews = m.news.n
        if (say) { const p = m.players.find((p: Any) => p.id === m.news.who); ui.note = say(p ? nm(p) : ''); setTimeout(() => { ui.note = ''; draw() }, 4500) }
      }
      if (exchangeResync) {
        exchangeResync = false
        ui.stacked = undefined
        if (ui.hand?.done && ui.hand.request) ui.hand = null
        answered()
        const snap = exchangeUncertain
        if (!asking) exchangeUncertain = false
        if(changedGeneration(newest,m)) recoverTable(m)
        else { handsAt(m); clearTimeout(beat); steps=[]; beat=0; newest=S=m; draw(snap) }
      } else play(m)
      if (renew) renewLine()
      else if (retry) {
        // Start a fresh answer window after the authoritative first view has been drawn.
        void far()
        w.send(JSON.stringify(asking))
        check(2500)
      }
      wake()
    }
    w.onclose = (e: CloseEvent) => {
      if (w !== ws) return
      if (e.code === 4404) return nowhere()
      cut()
      // A replacement may come up between attempts. Keep trying during the quiet period without spending the longer-outage backoff.
      let delay
      if (!tries) { tries = 1; delay = Math.random() * 120 }
      else if (ui.gone != null && performance.now() - ui.gone < PATIENCE) delay = 250
      else delay = Math.min(5000, 150 * 2 ** ++tries)
      setTimeout(connect, delay)
    }
  }
  const cut = () => {
    if (online) { ui.gone = performance.now(); setTimeout(draw, PATIENCE + 50) }
    online = false
    forgetHands()
    sentHands.clear()
    putDownHands()
    if (asking?.t === 'exchange') {
      exchangeUncertain = exchangeResync = true
      // A refused or interrupted retry may no longer be legal on the next line. Its receipt stays, but its send is retired.
      if (exchangeRetried || exchangeRefused || exchangeAcceptedOnOldLine) retainUnresolvedExchange()
      else exchangeRetry = true
    }
    const canceled = cancelExchangeOffer(null)
    if (grip?.shown) grip.S = null
    if (canceled || grip?.shown) draw()
  }
  // A raw refusal is untagged. Do not overlap an abandoned delivery and a new act on one socket.
  function renewLine() {
    const w = ws
    ws = null
    clearTimeout(dead); dead = 0
    cut()
    w?.close()
    // Wait for the fresh table before enabling any action.
    ui.sent = true
    connect()
  }
  // There is no such room, or not any more. So you're at the title screen, and it says so.
  function nowhere() {
    keep.set('rooms' + as0, JSON.stringify(rooms().filter(r => r.key !== key)))
    clearTimeout(beat); steps = []; beat = 0; newest = null
    forgetHands(); sentHands.clear(); lowerEdges()
    ws = null; key = ''; S = null; online = false; asking = null; exchangeResync = false; unresolvedExchanges.clear(); Object.assign(ui, { err: 'gone', sent: false, lie: null }); if (box.open) box.close()
    history.replaceState(null, '', '/' + location.search)
    draw()
  }
  // What has become of a room this browser knows.
  function rememberSealed(k: string) {
    const was = keep.get('rooms' + as0), now = rooms().map(r => r.key === k ? { ...r, over: true } : r)
    if (was && was !== JSON.stringify(now)) keep.set('rooms' + as0, JSON.stringify(now))
  }
  async function ask() {
    const asked = rooms(), was = keep.get('rooms' + as0)
    if (!asked.length) return
    const how: unknown = await fetch('/rooms/known', { method: 'POST', body: JSON.stringify(asked.map(r => r.key)) }).then(r => (r.ok ? r.json() : null)).catch(() => null)
    const now = reconcileRoomHistory(asked, rooms(), how)
    if (now) keep.set('rooms' + as0, JSON.stringify(now))
    if (was !== keep.get('rooms' + as0) && !S && !key) draw()
  }
  function remember(m: Any) {
    if (!key) return
    if (m.sealed) return rememberSealed(key)
    if (!m.me) { if (rooms().some(r => r.key === key)) keep.set('rooms' + as0, JSON.stringify(rooms().filter(r => r.key !== key))); return } // only rooms you have a place in
    const who = m.players.filter((p: Any) => p.id !== m.me).map((p: Any) => p.name), all = rooms(), old = all.find(r => r.key === key)
    if (old !== all[0] || !old || String(old.who) !== String(who) || Date.now() - old.at > 6e4) keep.set('rooms' + as0, JSON.stringify([{ key, who, at: Date.now() }, ...all.filter(r => r.key !== key)].slice(0, 12)))
  }
  // A phone can come back to a connection that looks open but isn't, so ask and expect an answer.
  function check(within: number) {
    if (ws?.readyState !== 1) return
    const w = ws
    w.send('{"t":"hi"}')
    const by = performance.now() + within
    if (dead && deadAt <= by) return
    clearTimeout(dead); deadAt = by
    dead = setTimeout(() => { dead = 0; if (w === ws) { ws = null; w.close(); cut(); connect() } }, within)
  }
  setInterval(() => check(3000), 4000)
  // Phones drop the connection in the background, so check the moment someone comes back.
  addEventListener('online', connect); addEventListener('pageshow', connect)
  // Back from another page, the browser may bring this one out just as it was left, with what led away from it still down.
  addEventListener('pageshow', e => {
    if (!e.persisted) return
    going = false
    ui.sent = !!asking
    answered()
    draw()
  })
  addEventListener('offline', () => check(1200))
  let lock: Any = null
  const wake = async () => {
    if (!S?.me || doc.visibilityState !== 'visible' || (lock && !lock.released)) return
    lock = { released: false } // stands in while the browser answers
    try { lock = await (navigator as Any).wakeLock.request('screen') } catch { lock = null }
  }
  doc.addEventListener('visibilitychange', () => {
    if (doc.visibilityState === 'visible') { tries = 0; connect(); check(2500); wake(); if (audio?.state !== 'running') audio?.resume().catch(() => {}) }
    else { putDownHands(); publishHands() }
  })

  const at = () => ({ no: S.hand?.no, n: S.hand?.n }), fades: Any = {}, soft = (k: string, v: Any, ms: number) => { ui[k] = v; draw(); clearTimeout(fades[k]); fades[k] = setTimeout(() => { ui[k] = ''; draw() }, ms) }
  const shout = (m: Any) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)) }
  // What lies in front of you and isn't said yet (`out`), and what a mouse holds just above its stack (`lift`), both by the stack it
  // came off. Everything else about them follows from that.
  const hold = (out: Lift, lift: Lift = {}) => { ui.own = true; const fore = amount(out), bag = plus(fore, amount(lift)); Object.assign(ui, { out, lift, fore, bag, x: worth(bag) }); navigator.vibrate?.(8); draw() }
  const busy = () => performance.now() < still
  const myColumns = (): StackLayout => columnsOf(S.players.find((p: Any) => p.id === S.me))
  const staged = () => both(ui.out,ui.lift)
  const carried = () => ui.hand?.front ? ui.out : ui.hand?.cols ?? {}
  const paymentSource = (c: Mix) => { const columns=myColumns(), take=chooseStacks(columns,c,staged()); if (take) return currentSource(columns,take); hold({}); return currentSource(columns,chooseStacks(columns,c) ?? {}) }
  const mine = () => S.players.find((p: Any) => p.id === S.me).has as Mix, black = () => S.hand?.street !== 1
  // The chips still missing for the call: the outlines in front of you.
  const lacks = (n = Math.max(0, (S.options?.call ?? 0) - ui.x), left = plus(mine(), ui.bag, -1)) => n > 0 && left.every(n => n >= 0) ? exact(left, n, black()) ?? NONE : NONE
  // A staged amount can be adjusted. Only the exact proposed payment can be said.
  function raiseRefusal(c: Mix) {
    const o = S.options, n = worth(c)
    if (!o || n <= o.call) return ''
    if (c.some((n, i) => n > mine()[i])) return T.checkChips
    const { most, why } = limit(c[0] ? 'k' : 'w')
    if (n > most) return why
    const s = S.hand.seats.find((s: Any) => s.id === S.me)
    return raiseCanBeCalled(S, S.me, c) ? '' : T.noRaise(s.bet + n)
  }
  function callPlan(laid: Mix): Mix | null {
    const o = S.options
    if (!o || !o.call || worth(laid) > o.call || (!black() && laid[0])) return null
    const left = plus(mine(), laid, -1)
    if (left.some(n => n < 0)) return null
    const rest = exact(left, o.call - worth(laid), black())
    return rest ? plus(laid, rest) : null
  }
  function callWithChange(laid: Mix): Mix | null {
    const pay = S.pay, c = pay?.c as Mix | null
    return !worth(laid) && !pay?.closing && c && S.options?.call === pay.n && worth(c) - worth(pay.back) === pay.n && c.every((n, i) => n <= mine()[i]) && (black() || !c[0]) ? c : null
  }
  function pushPlan(): Mix | null {
    if (!S.options || !black()) return null
    const seat = S.hand.seats.find((s: Any) => s.id === S.me), n = S.options.max - seat.bet
    if (n <= 0) return null
    const c = exact(mine(), n, true)
    return c && !raiseRefusal(c) ? c : null
  }
  const open = (page: string) => { ui.hands = ui.go = false; ui.page = page; box.innerHTML = sheet(); box.className = 'book'; box.style.maxHeight = aboveMe(); if (!box.open) box.show(); doc.activeElement?.closest('#box') && (doc.activeElement as HTMLElement).blur() }
  // A peek. Your hidden cards stay where they are, face down, and their near edges come up together. Do it again
  // and they drop. The others see that you're looking, as they would.
  const faces = () => (S?.hand?.seats.find((s: Any) => s.id === S.me)?.down ?? []) as (number | null)[]
  const sentHands = new Map<string, Glimpse>()
  function publishHands(again = false) {
    if (!S?.me || !newest || !online || S.v !== newest.v || !isCurrent(newest, { held: NONE, ...moment(S) })) return
    const h = ui.hand
    const held: Mix = doc.hidden || ui.sent ? NONE : h && !h.done && !h.front ? plus(ui.bag, h.c) : ui.bag
    const selection = doc.hidden || ui.sent ? {} : h&&!h.done&&!h.front ? both(staged(),h.cols) : staged()
    const source = S.stackSources && amount(selection).join()===held.join() ? currentSource(myColumns(),selection) : undefined
    const seat = S.hand?.seats.find((s: Any) => s.id === S.me)
    const up = !doc.hidden && !ui.sent && seat?.ready && !seat.folded && !S.hand.over && !S.hand.faceUp && (peel ? peel.p > 0 : ui.up)
    const lifts = up ? [...faces().keys()].filter(i => faces()[i] != null) : []
    for (const g of [{ ...moment(S), held,source,atNews:newsMoment(S) }, { ...moment(S), lifts }]) {
      if ('held' in g && !atCurrentNews(newest,g.atNews)) continue
      const key = keyOf(S.me, g), last = sentHands.get(key), empty = isEmpty(g)
      if ((JSON.stringify(last) !== JSON.stringify(g) && (!empty || last)) || (again && !empty)) {
        if (empty) sentHands.delete(key); else sentHands.set(key, g)
        if ('held' in g) shout({ t: 'hold', x: g.held, source:g.source, atNews:g.atNews, ...moment(S) })
        else shout({ t: 'look', i: g.lifts, ...moment(S) })
      }
    }
  }
  setInterval(() => publishHands(true), AGAIN)

  function peek() {
    const fresh = ui.unseen != null && ui.unseen >= 0
    ui.up = fresh || !ui.up; learn('look')
    if (fresh) { keep.set('seen', `${S.hand.no}.${ui.unseen}`); ui.unseen = -1 }
    flick(0); draw()
  }
  // When something can't go in, it does what it does at the table: the chip is picked up, somebody says why, and it's put back.
  // The words stay until you touch something else.
  const hop = (b: Any) => { const c = [...(b?.querySelectorAll('g.c') ?? [])].at(-1); if (c && !calm.matches) c.animate([{ translate: '0 0', easing: 'ease-out' }, { translate: '0 -26px', offset: 0.45, easing: 'ease-in' }, { translate: '0 0' }], { duration: 260 }); clack(220, 0.95) }
  // How much more could go in, and if it's not everything, why not.
  function limit(k: string) {
    const o = S.options, h = S.hand, no = k === 'k' && h.street === 1, left = (id: string) => S.players.find((p: Any) => p.id === id).chips
    const low = h.seats.filter((s: Any) => !s.folded && left(s.id) > 0).sort((a: Any, b: Any) => a.bet + left(a.id) - b.bet - left(b.id))[0], they = h.seats.filter((s: Any) => !s.folded && s.id !== S.me && left(s.id) > 0).sort((a: Any, b: Any) => b.bet + left(b.id) - a.bet - left(a.id))[0]
    const tight = h.street === 1 && (h.high > 0 || low.bet + left(low.id) <= 4)
    return { most: no ? 0 : Math.max(o.max - h.seats.find((s: Any) => s.id === S.me).bet, o.call), why: no ? T.noBlack : tight ? T.noAllin(low.id === S.me ? '' : esc(who(low.id)), left(low.id)) : h.high === 0 && h.street === 1 ? T.cap : they ? T.left(esc(who(they.id)), left(they.id)) : '' }
  }
  // So many off this column are now between your fingers.
  function grabbed(b: Any, n: number) {
    const k = b.dataset.arg, col = b.dataset.col, rest = plus(ui.bag, one(k), -(ui.lift[col] ?? 0)), { most, why } = limit(k)
    const m = Math.max(0, Math.min(n, +b.style.getPropertyValue('--n0'), Math.floor((most - worth(rest)) / VAL[k])))
    ui.why = m < Math.min(n, +b.style.getPropertyValue('--n0')) ? why : ''
    if (m < 1 && n > 0) hop(b)
    hold(ui.out, both({ ...ui.lift, [col]: 0 }, { [col]: m }))
  }
  const go: Any = {
    mark(c: string, b?: Any) { const n = +c, on = ui.sel.includes(n), free = [0, 1].find(i => ui.sel[i] == null); if (!on && free == null) return b?.animate([{ translate: '0 0' }, { translate: '0 -9px', offset: 0.45 }, { translate: '0 0' }], { duration: 240 }); go.put(n, on ? null : free) },
    // A card you may show goes to one of the two places, or back to its own place in your hand. If somebody lies there already, they change places.
    put(n: number, to: number | null) { const l = [ui.sel[0] ?? null, ui.sel[1] ?? null], from = l.indexOf(n); if (from >= 0) l[from] = null; if (to != null) { if (from >= 0) l[from] = l[to]; l[to] = n } ui.sel = l; ui.own = true; flick(0); draw() },
    choose() { return tell({ t: 'pick', cards: ui.sel, ...at() }) },
    peek,
    fold: () => tell({ t: 'act', move: { k: 'fold' }, ...at() }),
    check: () => tell({ t: 'act', move: { k: 'check' }, ...at() }),
    // Chips you've already put forward count towards the call, and the rest is counted out of your stacks.
    call(what?: string) {
      if (what) {
        const offered = JSON.parse(decodeURIComponent(what)), current = closingOffer()
        if (!current || JSON.stringify(current) !== JSON.stringify(offered)) { ui.why = T.noChange; draw(); return }
        return tell({ t: 'act', move: { k: 'call', c: offered.c, source: paymentSource(offered.c) }, no: offered.no, n: offered.n })
      }
      const c = callPlan(ui.bag) ?? callWithChange(ui.bag)
      if (S.options && c) return tell({ t: 'act', move: { k: 'call', c, source: paymentSource(c) }, ...at() }) },
    // A touch on the empty spots brings what's missing, when it's your turn.
    fill() { const n = S.options.call - worth(ui.fore), left = plus(mine(), ui.fore, -1), c = lacks(n, left); if (n > 0) worth(c) === n ? hold(both(ui.out, off0(c, myColumns(), ui.out))) : (root.querySelector('.keys [data-do=swap]') as Any)?.click() },
    // Up and down on the keyboard: one more, one fewer.
    add(k: string, b: Any) { if (S.options && !busy()) grabbed(b, (ui.lift[b.dataset.col] ?? 0) + Math.max(1, ui.x < S.options.call ? lacks()[KINDS.indexOf(k)] : 1)); else hop(b) },
    // One of them comes back to your stack.
    unfore(k: string) { const col = Object.keys(ui.out).filter(c => c[0] === k).sort().at(-1); if (col) hold(both(ui.out, { [col]: 1 }, -1), ui.lift) },
    stack() {
      if (!worth(wonBy(S.me)) || busy() || ui.sent) return
      ui.stacked = S.hand.no
      ui.own = true
      return tell({ t: 'stack', no: S.hand.no })
    },
    take(k: string) { const col = Object.keys(ui.lift).filter(c => c[0] === k).sort().at(-1); if (col) hold(ui.out, both(ui.lift, { [col]: 1 }, -1)); else go.unfore(k) },
    // All in, or as much as anyone could still match. It's one thing to say, so it's one press.
    push() { const c = pushPlan(); if (!c) return; const n = worth(c), s = S.hand.seats.find((s: Any) => s.id === S.me); return tell({ t: 'act', move: n > S.options.call ? { k: 'raise', to: s.bet + n, c, source: paymentSource(c) } : { k: 'call', c, source: paymentSource(c) }, ...at() }) },
    raise() { if (!S.options || ui.x <= S.options.call) return; const why = raiseRefusal(ui.bag); if (why) { ui.why = why; draw(); return } learn('bet'); return tell({ t: 'act', move: { k: 'raise', to: S.hand.seats.find((s: Any) => s.id === S.me).bet + ui.x, c: ui.bag, source: currentSource(myColumns(),staged()) }, ...at() }) },
    swap(what: string) {
      const quote = JSON.parse(decodeURIComponent(what)), columns = myColumns(), reserve = staged()
      if (!exchangeActor() || !sameQuoteActor(quote, S) || quote.no !== (S.hand?.no ?? null)) return
      const take = quote.source && checkedSource(columns, quote.c, quote.source)
      if (quote.c.some((n: number, i: number) => n > mine()[i] - ui.bag[i]) || (quote.source && (!take || quote.source.generation !== S.stackGeneration || Object.keys(both(take, reserve)).some(k => ((take[k] ?? 0) + (reserve[k] ?? 0)) > countAt(columns, k))))) { ui.why = T.noChange; draw(); return }
      return sendExchange(quote)
    },
    reset() { box.close(); return tell({ t: 'reset' }) }, deal: () => tell({ t: 'deal', v: S.v }),
    skip: (id: string) => (ui.skip === id ? tell({ t: 'skip', id, ...at() }) : soft('skip', id, 4000)), claim: (id: string) => tell({ t: 'claim', id }), ask(id: string) { ui.err = ''; ui.claim = id; draw() }, remove: (id: string) => tell({ t: 'remove', id }),
    who: (id: string) => soft('who', ui.who === id ? '' : id, 5000), hands() { ui.hands = !ui.hands; draw() }, again: () => tell({ t: 'again' }), other(on: string) { Object.assign(ui, { other: !!on, claim: '', err: '' }); draw() },
    sheet() { if (box.open) box.close(); else open('menu') },
    lang(l: Any) {
      lang = l; keep.set('lang' + slot, l)
      const url = new URL(location.href)
      if (url.searchParams.has('lang')) { url.searchParams.set('lang', l); history.replaceState(history.state, '', url) }
      draw(); if (box.open) box.innerHTML = sheet()
    },
    // The link is the room. A phone asks whom to send it to. Where it can't, the link is copied and the button says so.
    async invite() {
      const url = location.origin + '/t/' + key
      if (navigator.share && matchMedia('(pointer:coarse)').matches) try { return await navigator.share({ title: T.title, url }) } catch (e) { if ((e as Error).name === 'AbortError') return }
      if (await copy(url)) soft('copied', '1', 2400); else prompt(T.invite, url)
    },
    notme() { box.close(); return tell({ t: 'notme' }) },
    leave(sure: string) {
      if (S?.needed && !solo && !sure) { ui.go = true; return draw() }
      // The table hears it first. If it can't, it finds out by itself that you've gone.
      const w = ws, gone = far()
      ws = null
      ui.sent = true
      if (w?.readyState !== 1) { goHome(); return gone }
      w.onmessage = null; w.onclose = goHome; setTimeout(goHome, 1000)
      if (sure === '1') w.send('{"t":"leave"}')
      w.close()
      return gone
    },
    stay() { ui.go = false; draw() },
    room(k: string) { pass('via', '1'); return visit('/t/' + k) }, solo() { pass('via', '1'); return visit('/solo') },
    // Somebody with the name of a person who isn't here is most likely that person, on another phone or in another browser.
    sit() {
      const name = ui.draft.replace(/\s+/g, ' ').trim(), old = S?.players.find((p: Any) => p.name === name && !p.on)
      if (!name) { ui.err = 'name'; draw(); return }
      keep.set('name' + as0, name); wake()
      if (!old) return tell({ t: 'sit', name })
      ui.err = ''; ui.claim = old.id; (doc.activeElement as HTMLElement)?.blur(); draw()
    },
    async fresh() {
      ui.sent = true; ui.err = ''; draw()
      const r: Any = await fetch('/rooms', { method: 'POST', signal: AbortSignal.timeout(LONG) }).then(r => r.json()).catch(() => ({ no: 'net' }))
      if (r.key) { if (ui.draft.trim()) pass('sit', '1'); return go.room(r.key) } // your name is known, so you're already sitting there
      ui.sent = false; ui.err = r.no; draw()
    },
  }
  // The browser's own way back leads to the title screen, also for somebody who came straight through a link. So a place at a table is one step
  // further than the page it's on. It only means that you're not here: cards and chips stay where they are, also in the middle of a hand.
  function pass(k: string, v?: string) { try { const was = sessionStorage.getItem(k); v ? sessionStorage.setItem(k, v) : sessionStorage.removeItem(k); return was } catch { return null } }
  let going = false
  if ((key || solo) && pass('via') && !history.state) history.replaceState({ via: 1 }, '')
  const seat = () => { if (!history.state?.seat && !solo && location.protocol !== 'file:') history.pushState({ seat: 1 }, '') }
  function goHome() {
    if (going) return
    going = true
    const home = () => { if (history.state?.via) { history.back(); setTimeout(() => location.replace('/' + location.search), 600) } else location.replace('/' + location.search) }
    if (!history.state?.seat) return home()
    addEventListener('popstate', () => setTimeout(home), { once: true }); history.back() // Firefox is only there once the event is over
  }
  addEventListener('popstate', () => { if (!going && S?.me && !solo && !history.state?.seat) go.leave('back') })
  // Browsers inside chat apps often refuse the new way of copying and still know the old one.
  async function copy(text: string) {
    try { await navigator.clipboard.writeText(text); return true } catch {}
    const e = doc.createElement('textarea'), on = box.open ? box : doc.body
    e.value = text; e.readOnly = true; e.style.cssText = 'position:fixed;top:0;opacity:0;user-select:text;-webkit-user-select:text'; on.append(e); e.select(); e.setSelectionRange(0, text.length)
    try { return doc.execCommand('copy') } catch { return false } finally { e.remove() }
  }

  // ------------------------------------------------------------------ pressing
  // Whatever can be pressed goes down the moment it's touched, before anything else is worked out. Slide off it, and it comes up and
  // nothing was done. Let go on it, and it stays down until what it does is there to see. How each kind of thing looks when it's down is
  // in the styles, under .pressed, and never under :active: an iPhone may not show that on a tap.
  const PRESSABLE = 'button,a[href],[data-do]'
  const ANYTIME = /^(sheet|invite|leave|stay|ask|other|who|hands|lang|peek)$/ // possible whatever the table is doing
  const down = new Set<Any>()
  let finger: { id: number; on: Any; taken: boolean; up?: boolean } | null = null // or the mouse button
  const pressable = (e: Any) => e?.closest?.(PRESSABLE) ?? null
  const thing = (b: Any) => b.matches('.slot,.one,.won,.card,.deck,.touch') // chips, cards and the deck move only in a hand, never by themselves
  const sink = (b: Any) => {
    if (thing(b)) return
    down.add(b)
    b.classList.add('pressed')
  }
  const rise = (b: Any) => { down.delete(b); b.classList.remove('pressed') }
  // Felt, but not taken: it doesn't go down, it goes pale and rattles where it is.
  function rattle(b: Any) {
    if (thing(b)) return
    const steps = calm.matches ? [0, 0] : [0, -3, 3, -2, 2]
    b.animate([...steps.map(x => ({ translate: `${x}px 0`, opacity: 0.6 })), { translate: '0 0', opacity: 1 }], { duration: 260 })
  }
  function takes(b: Any) {
    const act = b.dataset.do
    if (down.has(b) || b.getAttribute('aria-disabled') === 'true') return false
    if (!act || ANYTIME.test(act)) return true
    if (ui.sent || (busy() && !box.contains(b))) return false
    // Nobody meant to press a button that has only just appeared under their finger.
    return !b.closest('.keys') || ui.mine || performance.now() - ui.fresh > 350
  }
  const letUp = () => {
    const exchange = finger?.taken && finger.on?.dataset.do === 'swap'
    if (finger?.taken) rise(finger.on)
    finger = null
    if (exchange) draw()
  }
  // What it does is done now. It comes up when that's there to see: at once, or when whoever was asked has answered.
  async function carryOut(b: Any) {
    sink(b)
    try { await go[b.dataset.do](b.dataset.arg, b) } finally { rise(b); if (b.dataset.do === 'swap') draw() }
  }
  addEventListener('pointerdown', e => {
    moved = false
    if (e.button) return
    letUp()
    const b = pressable(e.target)
    finger = { id: e.pointerId, on: b, taken: !!b && takes(b) }
    if (b) finger.taken ? sink(b) : rattle(b)
  }, true)
  addEventListener('pointermove', e => {
    if (!finger?.taken || finger.up || e.pointerId !== finger.id) return
    const over = !moved && pressable(doc.elementFromPoint(e.clientX, e.clientY)) === finger.on
    if (over !== down.has(finger.on)) over ? sink(finger.on) : rise(finger.on)
  }, true)
  // The click comes right after this. If none does, it wasn't one.
  addEventListener('pointerup', e => {
    const f = finger
    if (!f || e.pointerId !== f.id) return
    f.up = true
    setTimeout(() => { if (finger === f) letUp() }, 300)
  }, true)
  addEventListener('pointercancel', letUp, true)
  addEventListener('blur', letUp) // only the window's own: what had the focus loses it with every press
  doc.addEventListener('dragstart', e => e.preventDefault()) // sliding off a link takes nothing along
  doc.addEventListener('click', e => {
    const b = pressable(e.target), f = e.detail ? finger : null // a click without a finger is the keyboard's
    if (box.open && !box.contains(e.target as Node) && b?.dataset.do !== 'sheet') box.close() // a touch beside the paper puts it away, and does what it does
    if (!b) return
    if (moved) { moved = false; return letUp() } // that was the end of a drag, not a tap
    // A press counts for what was there when the finger went down.
    if (f ? !f.taken || f.on !== b : !takes(b)) { if (f?.on !== b) rattle(b); return letUp() }
    if (f) finger = null
    if (ui.why) { ui.why = ''; if (b.dataset.do !== 'add') draw() }
    if (!b.dataset.do || (e.detail && b.matches('.slot,.touch'))) return rise(b) // fingers and mouse have their own way with chips and hidden cards, below
    carryOut(b)
  })
  // You peel your hidden cards up by the edge nearest you. The edge stays under your finger, and when you let go they fall
  // flat again. A tap lifts them and leaves them up until the next tap.
  let peel: Any = null
  const bend = (p: number | null) => { for (const e of root.querySelectorAll('.sec,.sec li') as Any) p == null ? e.style.removeProperty('--p') : e.style.setProperty('--p', p.toFixed(3)); root.querySelector('.kept')?.classList.toggle('pull', !!peel?.on) }
  function lift(e: PointerEvent) {
    const b = e.button || peel ? null : (e.target as HTMLElement).closest('.touch')
    if (!b) return
    const sec = root.querySelector('.sec') as HTMLElement, card = sec.querySelector('li:last-child') as HTMLElement
    peel = { id: e.pointerId, y: e.clientY, from: ui.up ? 1 : 0, tall: card.offsetWidth * 2.8 * (+getComputedStyle(sec).getPropertyValue('--deep') || 0.435) }
    bend(peel.p = ui.up ? 0.92 : 0.1)
    publishHands()
  }
  function curl(e: PointerEvent) {
    if (!peel || e.pointerId !== peel.id) return
    const up = peel.y - e.clientY
    if (!peel.on) {
      if (Math.abs(up) < 5) return
      peel.on = true; flick(0)
      if (ui.unseen != null && ui.unseen >= 0) { keep.set('seen', `${S.hand.no}.${ui.unseen}`); ui.unseen = -1; draw() } // the new card is picked up with the others
      learn('look')
    }
    peel.up = up
    bend(peel.p = Math.max(0, Math.min(1, peel.from + up / peel.tall)))
    publishHands()
  }
  const flat = (e: PointerEvent, off = false) => {
    const g = peel
    if (!g || e.pointerId !== g.id) return
    peel = null; bend(null)
    if (!g.on) { if (!off) peek(); else publishHands(); return }
    const stay = g.from ? off || g.p > 0.65 : false
    if (stay !== !!ui.up) { ui.up = stay; draw() }
    publishHands()
  }
  function lowerEdges() {
    if (!ui.up && !peel) return
    ui.up = false; peel = null; bend(null)
  }
  function putDownHands() {
    if (grip) letGo({ pointerId: grip.id, clientX: grip.x, clientY: grip.y } as PointerEvent, true)
    const looking = ui.up || peel
    lowerEdges()
    if (looking && S?.me) draw()
  }

  // ------------------------------------------------------------------ taking hold of things
  // What your hand does with the real thing is what it does here. From a stack you take from the top: at the top it's one chip,
  // and the deeper you go, the more come with it. What's above your finger stands apart, what's below stays and goes dark. Put
  // them in the pile and it's said and done; put them with somebody who has the others and they're changed; let go anywhere else
  // and they go back. While you carry them, every place says what would happen there. A card off the deck deals, and your open
  // cards thrown into the middle are folded.
  let grip: Any = null, moved = false, over0: Any = null
  const NEAR = 9, SLIDE = 12 // the room next to where the stack parts; how far a finger slides for one more
  const flag = (v: string) => { const d = doc.documentElement.dataset; if (v) d.drag = v; else delete d.drag }
  const mineAll = () => [...root.querySelectorAll('.me .pub,.me .kept')] as Any[]
  const slotOf = (col: string) => root.querySelector(`.slot[data-col=${col}]`) as Any, count0 = (b: Any) => +b.style.getPropertyValue('--n0'), lift1 = (b: Any) => ui.lift[b.dataset.col] ?? 0
  // A stack stays a stack. Point into it and it parts right there. The chips on either side of that place, the ones you'd take or put
  // back next, have room; all others lie as they were. Once you've taken some, the stack keeps still: then you point at the next chip
  // for one more, or at the last one you took to put it back. White number: you're only pointing. Blue number: they're taken.
  const feet = (b: Any) => { const s = b.querySelector('.stack')!.getBoundingClientRect(); return { s, foot: s.top + s.width * (0.61 + RISE / 100), w: s.width as number } } // where the bottom chip's front edge is
  const highs = (all: number, n: number, w: number) => { const stay = all - n; return Array.from({ length: all }, (_, i) => (i * w * RISE) / 100 + (!n ? 0 : (i === stay - 1 && i ? 4 : 0) + (i >= stay ? (stay ? NEAR + 4 : 5) : 0) + (i > stay ? NEAR - 2 : 0))) } // how high each chip lies
  function paint(b: Any, n: number) {
    if (!b?.isConnected) return
    const all = [...b.querySelectorAll('g.c')] as Any[], up = lift1(b), o = over0?.col === b.dataset.col && over0.open, stay = all.length - n, { s, w } = feet(b), high = highs(all.length, up || n, w)
    all.forEach((g, i) => {
      g.classList.toggle('up1', i >= stay)
      g.setAttribute('style', o ? `transform:translate(${((i ? +g.dataset.r - 0.5 : 0) * 3.4 + (Math.floor(i / 5) % 2 ? 8.5 : 0)).toFixed(1)}px,${((-high[i] * 100) / w).toFixed(1)}px)` : where1(i, i ? +g.dataset.r : 0.5, i - stay))
    })
    if (n !== +b.style.getPropertyValue('--u')) clack(0, 0.35)
    b.classList.toggle('maybe', n !== up); b.classList.toggle('pick', n > 0); b.classList.toggle('open', !!o); b.style.setProperty('--u', String(n))
    b.querySelector('.tag')?.remove()
    if (n) { b.insertAdjacentHTML('beforeend', tagged(n, b.dataset.arg)); if (o) b.querySelector('.tag').style.cssText = `left:50%;bottom:${b.getBoundingClientRect().bottom - s.top + high.at(-1)! + 5}px` }
  }
  function deep(b: Any, y: number) {
    const all = count0(b), up = lift1(b), { foot, w } = feet(b), n = over0?.n
    if (up) {
      // Straight from what's there to see: a chip still in the stack comes with everything on top of it, one you've taken goes back.
      if (over0?.y != null) { if (Math.abs(y - over0.y) < 5) return up; over0.y = null }
      const high = highs(all, up, w); let i = 0
      while (i < all - 1 && foot - y > high[i + 1]) i++
      return i >= all - up ? all - i - 1 : all - i
    }
    // On the top chip's face it's one, at the foot of the stack it's all of them, and evenly in between. It sticks a little.
    const top = foot - w * (0.384 + ((all - 1) * RISE) / 100), step = (foot - 3 - top) / Math.max(1, all - 0.5), at = (y - top) / step + 1
    return n && Math.abs(at - n) < 0.68 ? n : Math.max(1, Math.min(all, Math.round(at)))
  }
  // On your turn only as many come as could go in.
  const able = (b: Any, n: number) => { if (!S.options) return n; const rest = plus(ui.bag, one(b.dataset.arg), -lift1(b)); return Math.max(Math.min(1, n), Math.min(n, Math.floor((limit(b.dataset.arg).most - worth(rest)) / VAL[b.dataset.arg]))) }
  const leave = () => { if (over0) { const b = slotOf(over0.col); over0 = null; if (b) paint(b, lift1(b)) } }
  doc.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || grip || peel) return
    const b = (e.target as HTMLElement).closest?.('.slot') as Any
    if (!b || busy()) return leave()
    if (over0?.col !== b.dataset.col) { leave(); over0 = { col: b.dataset.col, n: null, open: true } }
    const n = able(b, deep(b, e.clientY)); if (n !== over0.n || !b.classList.contains('open')) { over0.n = n; paint(b, n) }
  })
  doc.addEventListener('pointerleave', leave)

  // What these chips could do in a place, in the few words that stand there while you carry them.
  type Offer = { at: string; ok: boolean; say: string; act?: () => void; why?: string; get?: Mix; quote?: ExchangeIntent; loan?: string }
  // Somebody else gets what you carry. The pile gets that and what you'd already taken.
  const exchangeOwn = () => plus(plus(mine(), wonBy(S.me), -1), ui.fore, -1)
  // The recipient's unsaid grip is a preference only while it is still visible and verified.
  function recipientHold(p: Any) {
    const x=handSeen(p.id,holdingKey(p.id)), lift=heldLift(S,p,x)
    if(!S.stackSources || !lift || !Object.keys(lift).length || !x || !('held' in x) || !atCurrentNews(S,x.atNews) || !newest || !atCurrentNews(newest,x.atNews)) return undefined
    return {...currentSource(columnsOf(p),lift),no:x.no,n:x.n,atNews:x.atNews!,...(x.v===undefined?{}:{v:x.v})}
  }
  function exchangeReturn(p: Any, chips: Mix): Lift {
    const layout=columnsOf(p), hint=recipientHold(p), h=S.hand
    const avoid=hint ? recipientAvoid(layout,hint,S.stackGeneration,h?.no??0,h?.n??0,S.v,newsMoment(S)) : undefined
    return chooseExchangeStacks(layout,chips,avoid) ?? {}
  }
  function sendExchange(quote: ExchangeIntent) {
    const p=S.players.find((p: Any)=>p.id===quote.with), hint=p&&recipientHold(p)
    const {recipientHold:_retired,...money}=quote
    return tell({t:'exchange',...money,...(hint?{recipientHold:hint}:{})})
  }
  const looseForExchange = (h: Any) => {
    const paid = splitBets(h)
    return paid.complete ? paid.left : null
  }
  const exchangeAllowed = (quote: ExchangeIntent) => {
    if (quote.from !== S.me || quote.seq !== S.exchangeSeq || !exchangeActor()) return false
    if (quote.no !== (S.hand?.no ?? null)) return false
    if (quote.source && (quote.source.generation!==S.stackGeneration || !checkedSource(myColumns(),quote.c,quote.source))) return false
    const h = S.hand, holder = S.players.find((p: Any) => p.id === quote.with)
    if (quote.with === 'pot' && (!h || h.over || (quote.c[0] && h.street < 2 && S.players.some((p: Any) => p.id !== S.me && gives(p.has, 0))))) return false
    const has = quote.with === 'pot' ? looseForExchange(h) : holder && plus(holder.has, wonBy(holder.id), -1)
    return !!has && exchangeChoices(quote.c, has, exchangeOwn()).some(p => p.get.every((n, i) => n === quote.back[i]))
  }
  const loanRefusal = (to: string, c: Mix) => canLendWithoutStranding(S, S.me, to, c) ? '' : T.loanChange
  function offers(c: Mix, whole: Mix, fromWon?: number): Offer[] {
    const o = S.options, h = S.hand, sum = worth(c), s = h?.seats.find((s: Any) => s.id === S.me), me = S.players.find((p: Any) => p.id === S.me), pic = (c: Mix) => KINDS.map((k, i) => (c[i] ? `${c[i]} ${stack(k, 1, 4)}` : '')).filter(Boolean).join(' ')
    const swap = (at: string, has: Mix | null, by: string): Offer | null => {
      if (by === 'pot' && c[0] && h.street < 2 && S.players.some((p: Any) => p.id !== S.me && gives(p.has, 0))) return null
      const actor = exchangeActor()
      if (!actor || !has || ui.hand?.front) return null
      const t = planExchange(c, has, exchangeOwn())
      if (!t) return null
      const quote: ExchangeIntent = { ...actor, with: by, c, back: t.get, no: S.hand?.no ?? null, source:currentSource(myColumns(),carried()), ...(fromWon === undefined ? {} : { fromWon: true }) }
      return { at, ok: true, get: t.get, quote, say: `${T.change} ${pic(c)}<i>→</i>${pic(t.get)}`, act() { sendExchange(quote) } }
    }
    const why = !exchangeActor() ? '' : c.filter(n => n).length > 1 ? T.oneKind : c[2] % 10 ? T.ten : T.noChange
    const out: Offer[] = S.players.filter((p: Any) => p.id !== S.me).map((p: Any) => {
      if (p.chips < 1 && (between() || !h.seats.some((x: Any) => x.id === p.id && !x.folded))) {
        if (sum >= me.chips) return { at: p.id, ok: false, say: '' }
        const refusal = loanRefusal(p.id, c)
        return refusal ? { at: p.id, ok: false, say: refusal, why: refusal } : { at: p.id, ok: true, say: T.lend(sum + U), loan: p.id, act: () => tell({ t: 'lend', to: p.id, c, fromWon, source: currentSource(myColumns(),carried()) }) }
      }
      return swap(p.id, plus(p.has, wonBy(p.id), -1), p.id) ?? { at: p.id, ok: false, say: '', why }
    })
    let pot: Offer | null = null
    if (o) {
      const { most, why: no } = limit(whole[0] ? 'k' : 'w'), sum = worth(whole), to = s.bet + sum
      const rejection = raiseRefusal(whole)
      pot = sum < o.call && sum < me.chips ? null : sum > most || rejection ? { at: 'pot', ok: false, say: rejection || no } : { at: 'pot', ok: true, say: sum === me.chips ? `${T.allin} ${sum}${U}` : sum === o.call ? `${T.call} ${sum}${U}` : h.high ? T.raiseTo(to + U, h.high + U, to - h.high + U) : T.betGo(sum + U), act: () => tell({ t: 'act', move: sum === o.call ? { k: 'call', c: whole, source: currentSource(myColumns(),ui.hand?.front ? ui.out : both(ui.out,carried())) } : { k: 'raise', to, c: whole, source: currentSource(myColumns(),ui.hand?.front ? ui.out : both(ui.out,carried())) }, ...at() }) }
      pot ??= { at: 'pot', ok: false, say: T.short(o.call - sum + U) } // on your turn the pile is for putting in, and for nothing else
    } else if (h && !h.over) pot = swap('pot', looseForExchange(h), 'pot') ?? { at: 'pot', ok: false, say: h.turn ? esc(T.turn(who(h.turn))) : '' }
    // The cloth in front of you: there they wait until you say so.
    const most = o ? limit(whole[0] ? 'k' : 'w') : null
    if (most) out.push(worth(whole) <= most.most ? { at: 'fore', ok: true, say: `${worth(whole)}`, act() {} } : { at: 'fore', ok: false, say: '' })
    // Why somebody can't is said once, by the chips themselves, and only when it can't be done anywhere.
    return pot ? [...out, pot] : out
  }
  // Where your chips could go, they already stand as a silhouette, exactly where they'd land: on that person's stack of the same
  // colour, in their place in the pile, in front of you. Hold them over somebody who'd change them, and what you'd get lifts off that
  // stack and shows as a silhouette on yours. No words at the places: what would happen stands on the chips in your hand.
  const placeOf = (at: string) => root.querySelector(at === 'pot' ? '.pot' : `.rival[data-id="${at}"]`) as Any
  // What you'd get in an exchange, standing in your own stacks where it will stand: on top of the last stack of its colour as long as
  // that has room, then in a new one. The stacks make room for it as they would.
  function coming(box: Any, get: Mix | null) {
    for (const e of box.querySelectorAll('.soon')) e.remove()
    const has = plus(mine(),wonBy(S.me),-1), current=myColumns(), planned=get?addStacks(current,get):current
    box.setAttribute('style',shape(get?plus(has,get):has,ui.most,planned))
    if (!get) return
    KINDS.forEach((k,j) => {
      const cols=[...box.querySelectorAll(`.slot[data-arg="${k}"]`)] as Any[]
      planned[j].forEach((n,i) => {
        const r=current[j][i]??0
        if(n===r) return
        const col=cols[i]
        if(col) col.querySelector('svg').insertAdjacentHTML('beforeend',`<g class="soon">${hollow(k,count0(col),count0(col)+n-r,i+3,' data-aim')}</g>`)
        else { const next=box.children[j]; const pic=`<span class="soon">${partly(k,0,n,i+3,' data-aim')}</span>`; next?.matches('span')?next.insertAdjacentHTML('beforeend',pic):next?next.insertAdjacentHTML('beforebegin',pic):box.insertAdjacentHTML('beforeend',pic) }
      })
    })
  }
  function announce(g: Any, over = true) {
    const l = g.offers as Offer[], to = g.to as Offer | null
    for (const p of S.players) {
      const o = l.find(o => o.at === p.id && o.ok), box = p.id === S.me ? root.querySelector('.purse .stock') : placeOf(p.id)?.querySelector('.own .stock')
      if (!box) continue
      if (p.id === S.me) coming(box, over && to?.get ? to.get : null)
      else if (o || g.shown) {
        const on = over && to === o, has = plus(p.has, wonBy(p.id), -1)
        // The offered return also lifts the top chips. Some may already be lifted by their owner,
        // so draw each chip once and keep the owner's other lifts visible.
        const up = lifting(p)
        for (const [col, n] of Object.entries(on && o?.get ? exchangeReturn(p,o.get) : {}))
          up[col] = Math.max(up[col] ?? 0, n)
        box.innerHTML = stock(has, up, false, over && o ? g.c : NONE,{},columnsOf(p))
        box.classList.toggle('here', !!on)
      }
    }
    const pot = l.find(o => o.at === 'pot' && o.ok), h = root.querySelector('.pot .heap') as Any, mine = S.options && !pot?.quote && root.querySelector(`[data-k="side${S.me}"]`) as Any
    if (mine) { const s = S.hand.seats.find((s: Any) => s.id === S.me), at = ui.bag, x = ui.x; if (over && pot) { ui.bag = g.all; ui.x = worth(g.all) } mine.innerHTML = staked(s, S.hand, 1e9).replaceAll('class="ghost"', over ? 'class="ghost" data-aim' : 'class="ghost"'); ui.bag = at; ui.x = x; mine.classList.toggle('here', !!(over && to && to === pot)) }
    else if (h && S.hand && (pot || g.shown)) { h.innerHTML = heap(sides(S.hand).heap, over && pot ? g.c : NONE, 1, over && to === pot ? pot?.get ?? NONE : NONE); h.classList.toggle('here', !!(over && to && to === pot)) }
    // In front of you it shows on the very spot, on top of what's there, and the number says what would lie there then.
    const f = l.find(o => o.at === 'fore' && o.ok), spot = root.querySelector('.me .spot') as Any, on = !!(over && f && to === f)
    if (spot && (f || g.shown)) {
      const put = (ui.hand?.front ? NONE : ui.fore) as Mix, want = (over && f ? (ui.asked as Mix).map((n, i) => Math.max(n, g.c[i])) : ui.asked) as Mix, html = laid(put, want, on ? worth(put) + worth(g.c) : Math.max(ui.owe, worth(put)), over ? ' data-aim' : '')
      const mat = spot.querySelector('.need0.fore')
      if (mat) mat.innerHTML = html; else if (over) spot.insertAdjacentHTML('beforeend', `<div class="need0 fore brief">${html}</div>`)
      if (!over) spot.querySelector('.brief')?.remove()
      spot.classList.toggle('here', on)
    }
    const held0 = air.querySelector('.hold') as Any, t = held0?.querySelector('.tag')
    held0?.classList.toggle('quiet', on); held0?.classList.toggle('low', !!(over && to?.get))
    g.shown = over
    if (t && over) { t.innerHTML = to?.say || g.not?.say || g.not?.why || `${worth(g.c)}`; aside0(t) }
    reconcileChips()
  }
  // What's in your fingers, drawn from what's known about it like everything else: `ui.hand`.
  function drawHand() {
    const h = ui.hand, old = air.querySelector('.hold') as Any
    if (!h) return void old?.remove()
    let at = 0
    const cols = KINDS.flatMap((k, j) => Array.from({ length: Math.ceil(h.c[j] / 10) }, (_, i) => `<span data-k="${k}${i}" style="left:${((at++) * 0.94).toFixed(2)}em">${stack(k, Math.min(10, h.c[j] - i * 10), i + 3, '', true)}</span>`)).join(''), key = h.c.join()
    if (!old) air.insertAdjacentHTML('beforeend', '<div class="hold"></div>')
    const e = old ?? air.lastElementChild
    if (e.dataset.c !== key) { e.dataset.c = key; e.style.fontSize = h.w + 'px'; e.style.marginLeft = `${-at * 0.47 * h.w}px`; e.innerHTML = `${cols}<b class="tag" style="left:${(at * 0.47).toFixed(2)}em">${worth(h.c)}</b>` }
    e.style.transform = `translate(${h.x.toFixed(1)}px,${h.y.toFixed(1)}px)`
    aside0(e.querySelector('.tag'))
  }
  // Words above your hand stay on the screen when the hand is at its edge.
  function aside0(t: Any) { if (!t) return; t.style.marginLeft = ''; const r = t.getBoundingClientRect(), over = r.right - innerWidth + 6; if (r.left < 6) t.style.marginLeft = `${6 - r.left}px`; else if (over > 0) t.style.marginLeft = `${-over}px` }
  // Chips come up into your fingers: so many off each stack, or everything you'd laid in front of you.
  function pick0(g: Any, cols: Lift | null, x: number, y: number) {
    const c = cols ? amount(cols) : (ui.fore as Mix)
    ui.hand = { cols: cols ?? {}, front: !cols, c, x, y, w: g.w, has: mine(), visible: plus(mine(), wonBy(S.me), -1) }
    if (cols) { ui.lift = {}; ui.bag = ui.fore; ui.x = worth(ui.bag) }
    if (g.no === undefined) g.no = S.hand?.no ?? null
    g.c = c; g.all = S.options ? (cols ? plus(ui.fore, c) : c) : null
    ui.own = true; draw()
  }
  // Others go on while you carry something. What it could do is asked again whenever the table has changed.
  function refresh(g: Any) {
    if (g.S === S && g.offers) return
    g.S = S
    g.all = S.options ? (ui.hand.front ? g.c : plus(ui.fore, g.c)) : null
    g.offers = g.no !== (S.hand?.no ?? null) ? [] : offers(g.c, g.all ?? g.c, g.fromWon)
    // While over the same place, hold on to the quote originally shown.
    if (g.locked) {
      const locked = g.locked as Offer, quote = locked.quote!, keep = exchangeAllowed(quote) ? locked : { at: locked.at, ok: false, say: '', why: quote.from === S.me && quote.seq === S.exchangeSeq ? T.noChange : '' }
      g.offers = [...g.offers.filter((o: Offer) => o.at !== locked.at), keep]
    }
  }
  // A new table may change what is available, even while the pointer is still.
  function restoreOffer() {
    const g = grip
    if (!g?.shown || !ui.hand || ui.hand.done) return
    const was = g.to as Offer | null
    refresh(g)
    if (g.locked) {
      const current = g.offers.find((o: Offer) => o.at === g.locked.at)
      g.to = current?.ok ? current : null
      g.not = current?.ok ? null : current
    } else g.to = was ? g.offers.find((o: Offer) => o.ok && o.at === was.at && o.say === was.say) ?? null : null
    announce(g)
  }
  // A held offer belongs to the writer and actor that were known when it appeared.
  // Leave a grip that has not offered an exchange, and any chips on the cloth, alone.
  function cancelExchangeOffer(view: Any) {
    let changed = false
    if ((grip?.locked?.quote && (!quotedActor(view) || grip.locked.quote.from !== view.me)) || (view && grip?.from && grip.from !== view.me && ['chip', 'fore', 'won'].includes(grip.kind))) {
      ui.hand = null
      if (grip.on) { grip = null; flag('') } else stopPreparedGrip()
      moved = changed = true
    }
    if (finger?.taken && finger.on?.dataset.do === 'swap' && !sameQuoteActor(JSON.parse(decodeURIComponent(finger.on.dataset.arg)), view)) {
      rise(finger.on)
      finger.taken = false
      changed = true
    }
    return changed
  }
  function carry(e: PointerEvent) {
    const g = grip, x = e.clientX, y = e.clientY - (e.pointerType === 'mouse' ? 0 : ABOVE)
    if (g.kind === 'fold') { ui.thrown = `${e.clientX - g.x}px ${e.clientY - g.y}px`; for (const c of mineAll()) c.style.translate = ui.thrown; g.far = g.y - e.clientY > g.b.offsetHeight * 0.75; return flag(g.far ? 'fold' : 'cards') }
    if (g.kind === 'deck') { g.air.style.transform = `translate(${(g.x0 + e.clientX - g.x).toFixed(1)}px,${(g.y0 + e.clientY - g.y - (g.mouse ? 0 : ABOVE)).toFixed(1)}px)`; return flag('deck') }
    if (g.kind === 'card') return carryCard(e)
    ui.hand.x = x; ui.hand.y = y; drawHand()
    refresh(g)
    const had = g.to?.at, denied = g.not?.at
    g.to = g.not = null
    // Where the chips are decides, not where the fingertip is. Over your own chips it always means: back.
    const own = root.querySelector('.purse')!.getBoundingClientRect()
    g.home = y > own.top - (g.mouse ? 6 : 20) && x > own.left - 20
    let tip: Offer | null = null // under the fingertip: that counts when the chips themselves aren't over anything that takes them
    for (const o of g.offers as Offer[]) {
      const el = placeOf(o.at), boxes = (o.at === 'pot' ? (wide.matches ? [...root.querySelectorAll('.pot .heap,.pot .side.b,.pot .words')] : [el]) : o.at === 'fore' ? [...root.querySelectorAll('.me .lane,.me .hand')] : [...(el?.querySelectorAll('.who,.cards,.lane') ?? [])]).filter(Boolean).map((e: Any) => e.getBoundingClientRect()), pad = o.at === 'pot' ? (wide.matches ? 14 : 2) : 10, over = (y: number) => !g.home && boxes.some((r: Any) => x > r.left - pad && x < r.right + pad && y > r.top - pad && y < r.bottom + pad)
      if (over(y) && g.locked?.at === o.at) { g.to = o.ok ? o : null; g.not = o.ok ? null : o; break }
      if (over(y)) { if (o.ok) { if (!g.to || g.to === tip) g.to = o } else g.not ??= o } else if (!g.mouse && o.ok && !g.to && over(e.clientY)) g.to = tip = o
    }
    if (g.locked && g.locked.at !== (g.to ?? g.not)?.at) { g.locked = null; g.S = null }
    if (g.to?.quote && !g.locked) g.locked = g.to
    if (g.to === tip && g.not?.at === 'pot') g.to = null // the pile has said why not, so that's the answer
    if (g.to?.at !== had || g.not?.at !== denied || !root.querySelector('[data-aim]')) announce(g) // also when the table was drawn anew meanwhile
    flag('chip')
  }
  // A fingertip hides what it touches, so what it holds is above it.
  const ABOVE = 54
  // Moving down the stack, a finger grips deeper. `grip.ts` says how many it has and whether it has lifted them off.
  const EDGE = 34 // where the system's own swipe begins, at the bottom of the screen
  function deepen(g: Any, e: PointerEvent) {
    g.path.push({ x: e.clientX, y: e.clientY })
    const { count, lifted } = readGrip(g.path, g.chips, innerHeight - EDGE)
    const y = e.clientY - ABOVE
    const stack = slotOf(g.col)
    const n = stack ? Math.max(g.n, able(stack, count)) : g.n
    if (n > g.n) {
      g.n = n
      pick0(g, { [g.col]: n }, e.clientX, y)
      navigator.vibrate?.(5)
    }
    ui.hand.x = e.clientX
    ui.hand.y = y
    drawHand()
    const why = count > n ? limit(g.k).why : ''
    if (why && ui.why !== why) {
      ui.why = why
      draw()
    }
    return lifted
  }
  // The chip of the won heap that lies where you touch it, or its top one.
  function chipAt0(pile: Any, x: number, y: number) {
    const lies = [...pile.querySelectorAll('g.c')] as Any[]
    const touched = lies.filter(chip => {
      const box = chip.firstElementChild.getBoundingClientRect()
      return x > box.left && x < box.right && y > box.top && y < box.bottom
    })
    return (touched.at(-1) ?? lies.at(-1)).dataset.c as string
  }
  // It comes along, and the others go into your stacks.
  function pullFromWon(g: Any, x: number, y: number) {
    const row = KINDS.indexOf(g.k), before = myColumns()[row]
    ui.stacked = g.fromWon
    ui.own = true
    draw()
    const collected = myColumns()[row]
    const col = `${g.k}${collected.findLastIndex((n, i) => n > (before[i] ?? 0))}`
    const w = slotOf(col).querySelector('.stack')!.getBoundingClientRect().width
    Object.assign(g, { kind: 'chip', col, n: 1, w })
    pick0(g, { [col]: 1 }, x, y)
    // Everyone sees the rest go into your stacks. The act on release repeats this if the line was lost.
    shout({ t: 'stack', no: g.fromWon })
  }
  // The chips the owner pointed at, including any they have already laid out or lifted.
  function rememberGripSource(g: Any, cols: Lift) {
    const layout = myColumns()
    g.source = { me: S.me, no: S.hand?.no, generation: S.stackGeneration, columns: Object.keys(cols).map(col => ({ col, size: countAt(layout, col), out: ui.out[col] ?? 0, ...(g.mouse && g.kind === 'chip' ? { lift: ui.lift[col] ?? 0 } : {}) })) }
  }
  // Stop a prepared gesture before an invalid source leaves the table. Staged chips have their own recovery.
  function stopPreparedGrip() {
    const g = grip
    grip = null; moved = true; over0 = null; flag('')
    if (g.path) ui.hand = null
    g.interaction?.stop()
  }
  function cancelStaleGrip(layout?: StackLayout) {
    const g = grip
    if (!g || g.on) return false
    if (g.kind === 'won') {
      if (g.fromWon === S.hand?.no && wonBy(S.me)[KINDS.indexOf(g.k)]) return false
    } else {
      const source = g.source
      if (!source) return false
      const owner = S.players.find((p: Any) => p.id === S.me)
      const columns = layout ?? (owner && columnsOf(owner))
      const stale = !columns || source.me !== S.me || source.no !== S.hand?.no || source.generation !== S.stackGeneration || (g.kind === 'fore' && Object.keys(ui.out).length !== source.columns.length) || source.columns.some((s: Any) => countAt(columns, s.col) !== s.size || (ui.out[s.col] ?? 0) !== s.out || (s.lift != null && (ui.lift[s.col] ?? 0) !== s.lift))
      if (!stale) return false
    }
    stopPreparedGrip()
    return true
  }
  function take(e: PointerEvent, interaction: Any) {
    moved = false
    const b = e.button || grip ? null : ((e.target as HTMLElement).closest('.slot,.fore button,.me .fore,.me button.won,[data-do=mark],button.deck,.me .pub') as HTMLElement | null)
    const kind = !b ? '' : b.matches('.slot') ? 'chip' : b.matches('.won') ? 'won' : b.closest('.fore') ? 'fore' : b.dataset.do === 'mark' ? 'card' : b.matches('.deck') ? 'deck' : 'fold'
    if (!b || ui.sent || ui.hand || !online || busy() || (kind === 'fold' && !S.options) || (kind === 'fore' && !worth(ui.fore))) return
    const g: Any = (grip = { b, id: e.pointerId, x: e.clientX, y: e.clientY, k: b.dataset.arg, kind, from: S.me, mouse: e.pointerType === 'mouse', interaction })
    if (kind === 'fore') { g.w = b.querySelector('.stack')!.getBoundingClientRect().width; rememberGripSource(g, ui.out) }
    if (kind === 'won') { g.k = chipAt0(b, e.clientX, e.clientY); g.fromWon = S.hand.no }
    if (kind !== 'chip') return
    if (!count0(b)) return void (grip = null)
    g.col = b.dataset.col; g.w = b.querySelector('.stack')!.getBoundingClientRect().width
    if (g.mouse) {
      if (!over0) over0 = { col: g.col, n: null, open: true }
      g.n = over0.n = able(b, deep(b, e.clientY)); paint(b, g.n)
      g.cols = S.options && lift1(b) > 0 ? { ...ui.lift, [g.col]: g.n } : { [g.col]: g.n }
      rememberGripSource(g, g.cols)
      return
    }
    g.path = [{ x: e.clientX, y: e.clientY }]
    g.chips = count0(b)
    g.n = 1
    rememberGripSource(g, { [g.col]: 1 })
    pick0(g, { [g.col]: 1 }, e.clientX, e.clientY - ABOVE)
  }
  function pull(e: PointerEvent) {
    const g = grip
    if (!g || e.pointerId !== g.id) return
    if (!g.on) {
      if (cancelStaleGrip()) { draw(); return }
      if (g.path) {
        if (!deepen(g, e)) return
      } else if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < (g.mouse ? (g.kind === 'chip' ? 5 : 8) : Math.max(10, (g.w ?? 0) / 4))) return
      g.on = moved = true
      try { doc.documentElement.setPointerCapture(e.pointerId) } catch {} // outside the window it still belongs to you
      if (g.kind === 'fore') pick0(g, null, e.clientX, e.clientY)
      else if (g.kind === 'won') pullFromWon(g, e.clientX, e.clientY)
      else if (g.kind === 'chip') {
        // On your turn everything the mouse holds comes along. Otherwise it's just what you took hold of here.
        if (g.mouse) { over0 = null; pick0(g, g.cols, e.clientX, e.clientY) }
      } else if (g.kind === 'card') { const li = g.b.closest('li'); g.c = +g.k; li.classList.add('drag') }
      else if (g.kind === 'deck') {
        // The loose card on top is what you take. It's off the deck now, and it's the first one that's dealt.
        const r = g.b.getBoundingClientRect(); g.x0 = r.left + r.width / 2; g.y0 = r.top + r.height / 2
        air.insertAdjacentHTML('beforeend', `<span class="card back held2" style="width:${g.b.offsetWidth * 0.84}px">${back}</span>`); g.air = air.lastElementChild
      }
      if (g.kind === 'chip' || g.kind === 'fore') { refresh(g); announce(g) }
      flick(0)
    }
    carry(e)
  }
  // One of the four you choose from lies under your finger the whole way. The place it would land in answers.
  function carryCard(e: PointerEvent) {
    const g = grip, li = root.querySelector(`.me .cards li[data-k="c${g.c}"]`) as Any
    if (!li) return
    ui.card = { c: g.c, x: e.clientX - g.x, y: e.clientY - g.y }
    li.classList.add('drag'); li.style.translate = `${ui.card.x}px ${ui.card.y}px`
    const r = li.firstElementChild.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, all = [...root.querySelectorAll('.choosing .pub>li')] as Any[], area = root.querySelector('.choosing .pub')?.getBoundingClientRect()
    g.to = null
    if (area && y < area.bottom + r.height * 0.3 && y > area.top - r.height) g.to = all.map((l, i) => { const b = (l === li ? area : l.getBoundingClientRect()); return { i, d: Math.abs((l === li ? area.left + (i + 0.5) * (area.width / 2) : b.left + b.width / 2) - x) } }).sort((a, b) => a.d - b.d)[0]?.i ?? null
    all.forEach((l, i) => l.classList.toggle('here', i === g.to && l !== li))
    flag('card')
  }
  function letGo(e: PointerEvent, off = false) {
    const g = grip
    if (!g || e.pointerId !== g.id) return
    if (!g.on && cancelStaleGrip()) { draw(); return }
    grip = null
    if (g.path && ui.hand && !g.on) {
      // A tap lays the top chip in front of you when it's your turn. More than one that you gripped and didn't lift off stay in the stack.
      const { cols, c } = ui.hand; ui.hand = null; flag('')
      if (off || !S.options || g.n > 1) { ui.own = true; return draw() }
      const { most, why } = limit(c[0] ? 'k' : g.k)
      if (worth(ui.fore) + worth(c) > most) { ui.why = why; ui.own = true; return draw() }
      ui.why = ''; learn('bet')
      return hold(both(ui.out, cols))
    }
    if (!g.on) {
      if (!g.mouse && !off && (g.kind === 'card' || (g.kind === 'fore' && g.k))) { moved = true; return g.kind === 'card' ? go.mark(g.k, g.b) : go.unfore(g.k) } // the click that may still come is this same touch
      if (g.kind !== 'chip' || !g.b.isConnected) return
      // What you see is what you get. A second click in the same place takes one more.
      const up = lift1(g.b), n = off ? up : up && g.n === up ? up + 1 : g.n
      if (!S.options) return
      if (over0) over0.y = e.clientY
      grabbed(g.b, n)
      return
    }
    if (g.kind === 'deck') {
      // Let go anywhere but over the deck, and the cards go round, this one first. Back on the deck, nothing has happened.
      const d = g.b.isConnected && g.b.getBoundingClientRect(), a = spot(g.air)!, back0 = off || (d && a.x > d.left - 12 && a.x < d.right + 12 && a.y > d.top - 12 && a.y < d.bottom + 12)
      if (!back0) { ui.top = { e: g.air, at: a, no: S.hand?.no ?? 0, street: S.hand?.street }; setTimeout(() => { if (ui.top?.e === g.air) { g.air.remove(); ui.top = null; flag('') } }, 2500); return go.deal() }
      g.air.animate([{ transform: g.air.style.transform }, { transform: `translate(${g.x0}px,${g.y0}px)` }], { duration: 200, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'forwards' }).onfinish = () => { g.air.remove(); flag('') }
      return
    }
    flag('')
    if (g.kind === 'card') {
      const to = off ? null : g.to ?? null, was = ui.sel.indexOf(g.c)
      if (off && was >= 0) { ui.card = null; ui.own = true; return draw() }
      ui.card = null; return go.put(g.c, to)
    }
    if (g.kind === 'fold') {
      if (g.far && !off && S.options) { go.fold(); setTimeout(() => { ui.thrown = ''; for (const c of mineAll()) c.style.translate = '' }, 900); return }
      ui.thrown = ''
      for (const c of mineAll()) { const from = c.style.translate; c.style.translate = ''; c.animate([{ translate: from }, { translate: '0 0' }], { duration: 240, easing: 'cubic-bezier(.3,.7,.3,1)' }) }
      return
    }
    announce(g, false)
    ui.why = (!off && !g.to && (g.not?.why || (g.not?.at === 'pot' && g.not.say))) || ''
    const h = ui.hand, rejection = g.to?.loan ? loanRefusal(g.to.loan, g.c) : g.to?.at === 'pot' && !g.to.quote && g.all ? raiseRefusal(g.all) : '', to = off || rejection || g.no !== (S.hand?.no ?? null) || (g.to?.quote && (!exchangeActor() || !sameQuoteActor(g.to.quote, S))) ? null : g.to
    if (rejection && !off) ui.why = rejection
    if (!h) return
    // Given to somebody or put in the pile: they lie where you let go until everybody's table says so, and go on from there.
    if (to?.act && to.at !== 'fore') { h.done = true; h.until = performance.now() + 2500; setTimeout(() => { if (ui.hand === h) draw() }, 2550); return to.act() }
    ui.hand = null
    if (to?.at === 'fore' && !h.front) {
      const { most, why } = limit(g.all[0] ? 'k' : 'w')
      if (worth(g.all) <= most) { learn('bet'); return hold(both(ui.out, h.cols)) }
      ui.why ||= why
    }
    if (h.front && g.home) return hold({})
    // Anywhere else they go back to where they came from.
    ui.own = true
    if (g.fromWon != null && g.fromWon === S.hand?.no && !S.hand.over?.stacked?.includes(S.me)) return tell({ t: 'stack', no: g.fromWon })
    draw()
  }
  // Keeping hold of a pointer from the moment it goes down until it lets go, whatever happens in between, is interact.js's job.
  // What it means for chips and cards is ours.
  let broke0 = false
  interact.maxInteractions(1) // you have one hand here: a second finger does nothing
  // A long touch on something you hold is for holding it, not for the browser's menu, its magnifying glass or going back a page.
  doc.addEventListener('touchstart', e => { if (e.cancelable && (e.target as HTMLElement).closest('.slot,.fore button,.choosing button.card')) e.preventDefault() }, { passive: false })
  for (const k of ['pointerdown', 'pointercancel', 'blur']) addEventListener(k, () => { broke0 = k !== 'pointerdown' }, true)
  const as = (g: Any, e: Any) => ({ pointerId: g?.id, pointerType: g?.mouse === false ? 'touch' : 'mouse', clientX: e.clientX, clientY: e.clientY }) as PointerEvent
  const held = (what: string, down: Any, on: Any, up: Any) => interact(what).draggable({ autoScroll: false, listeners: { move: on, end: (e: Any) => up(e, broke0) } }).styleCursor(false).preventDefault('never').on('down', (e: Any) => down(e.originalEvent ?? e, e.interaction))
  held('.slot,.me .fore,.me button.won,[data-do=mark],button.deck,.me .pub', take, (e: Any) => pull(as(grip, e)), (e: Any, off: boolean) => letGo(as(grip, e), off))
  held('.touch', lift, (e: Any) => curl(as(peel, e)), (e: Any, off: boolean) => flat(as(peel, e), off))
  // The one thing it can't know: the button was let go where no page hears it. The next time the mouse comes by, what you carried goes back.
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !(e.buttons & 1)) { if (grip?.id === e.pointerId) letGo(e, true); if (peel?.id === e.pointerId) flat(e, true) } }, true)
  // Interact has already heard the event by the time it reaches the window. A tap may not have a drag end,
  // so finish any remaining grip here, before another touch can arrive. Cancellation puts it back.
  const release = (e: PointerEvent, off = false) => {
    if (grip?.id === e.pointerId) letGo(e, off)
    if (peel?.id === e.pointerId) flat(e, off)
  }
  addEventListener('pointerup', e => release(e))
  addEventListener('pointercancel', e => release(e, true))
  // Two raps with the mouse on the bare cloth in front of you are a check, as they are at home. Not with a finger: that happens by itself.
  let rap = 0, knuckle: Any = null
  doc.addEventListener('pointerdown', e => { const t = e.target as HTMLElement; knuckle = e.button || e.pointerType !== 'mouse' || t.closest('button,.cards,.stock') || !t.closest('.me') ? null : { id: e.pointerId, x: e.clientX, y: e.clientY } })
  doc.addEventListener('pointerup', e => {
    const k = knuckle
    if (k?.id !== e.pointerId || Math.hypot(e.clientX - k.x, e.clientY - k.y) > 10) return void (rap = 0)
    const now = performance.now(), twice = now - rap < 480
    rap = twice ? 0 : now
    if (twice && S?.options?.check && !ui.x && !ui.sent) go.check()
  })

  // ------------------------------------------------------------------ the keyboard
  // Space or Enter does the main thing, whatever it is right now. The buttons say which key they are.
  const KEYS: Any = { ' ': '.keys .go', Enter: '.keys .go', f: '[data-do=fold]', a: '[data-do=push]', p: '.touch' }
  addEventListener('keydown', e => {
    const el = doc.activeElement as HTMLElement | null
    if (box.open && e.key === 'Escape') return box.close()
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || el?.matches('input,a')) return
    if ((e.key === ' ' || e.key === 'Enter') && el?.matches('button') && el.matches(':focus-visible') && !el.closest('.keys')) return // someone moving about with Tab
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key, n = '1234'.indexOf(k)
    const b = (KEYS[k] ? root.querySelector(KEYS[k]) : null) as HTMLButtonElement | null
    if (b) { e.preventDefault(); moved = false; b.click() }
    else if (n >= 0 && root.querySelector('.choosing') && !(S.hand.seats.find((s: Any) => s.id === S.me)?.ready) && faces()[n] != null) go.mark(String(faces()[n]))
    else if (k === 'ArrowUp' && S?.options) { e.preventDefault(); const next = [...root.querySelectorAll<HTMLElement>('.slot[data-arg=w]')].findLast(b => count0(b) > lift1(b)); if (next) go.add('w', next) }
    else if (k === 'ArrowDown' && ui.bag[2]) { e.preventDefault(); go.take('w') }
  })
  // The ring round whatever has the focus is only for people moving about with Tab.
  addEventListener('keydown', e => { if (e.key === 'Tab') doc.documentElement.classList.add('typing') }); addEventListener('pointerdown', () => doc.documentElement.classList.remove('typing'))
  doc.addEventListener('click', () => { const el = doc.activeElement as HTMLElement | null; if (el?.matches('button') && !doc.documentElement.classList.contains('typing')) el.blur() })
  wide.addEventListener('change', () => { if (S) draw() }); addEventListener('resize', () => { if (!S && !key && !solo) draw() })
  doc.addEventListener('contextmenu', e => { if (!(e.target as HTMLElement).closest('input,dialog,a')) e.preventDefault() })
  doc.addEventListener('input', e => { ui.draft = (e.target as HTMLInputElement).value })
  doc.addEventListener('submit', e => e.preventDefault()) // the button in the form has been pressed, also when it was the keyboard's own
  draw()
  connect()
  addEventListener('storage', e => { if (!S && !key && !solo && (e.key === 'rooms' + as0 || e.key === null)) draw() })
  addEventListener('pageshow', e => { if (e.persisted && !S && !key && !solo) { draw(); void ask() } })
  if (!key && !solo) ask()
  setTimeout(() => { if (!S) { ui.slow = true; draw() } }, 900)
}
