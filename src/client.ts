// Runs in the browser. The server sends the whole visible table after every change, and this
// draws it. The function is sent to the page as text, so it can't use anything from outside.
export function client() {
  type Any = any
  const interact = (window as Any).interact // lib/interact.min.js, put in the page before this
  const doc = document, query = new URLSearchParams(location.search), [, dir, link = ''] = location.pathname.split('/')
  // Where you are: in a room, at the table you have to yourself, or at the title screen. The page with one part to try is a file and has only the table.
  let key = location.protocol === 'file:' ? 'part' : dir === 't' ? link : ''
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
  const rooms = (): { key: string; who: string[]; at: number }[] => { try { return JSON.parse(keep.get('rooms' + as0) ?? '[]') } catch { return [] } }
  let lang: 'en' | 'ko' = (query.get('lang') ?? keep.get('lang' + slot) ?? navigator.languages.find(l => /^(ko|en)/.test(l)) ?? 'en').startsWith('ko') ? 'ko' : 'en'

  // ------------------------------------------------------------------ words
  const R = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A']
  const W: Any = {
    en: {
      rounds: ['', 'Round 1', 'Round 2', 'Last round'], first: 'Starts the betting', start: '1st', with: (n: Any) => `Exchange with ${n || 'the pile'}`, left: (n: Any, x: Any) => `${n} only has ${x} left`, ten: '10 whites make a red', title: 'Poker night', pot: 'Pot', opening: 'Opening the table', lost: 'Connection lost. Trying again', me: 'You', bot: (n: Any) => 'Bot ' + n,
      yourTurn: 'Your turn', youDeal: 'You deal', turn: (n: Any) => `${n}’s turn`, choose: 'Pick two', chooseGo: 'Show these two',
      change: 'Exchange', gives: (x: Any) => `Gives ${x}`, noChange: 'No change', oneKind: 'One colour at a time', lend: (x: Any) => `Lend ${x}`, lendMe: 'Someone can lend you some: they drag chips over to you', short: (x: Any) => `${x} more to call`,
      backs: (x: Any) => `You get ${x} back`, howBet: 'Take chips to bet', howRaise: 'Take chips to raise', allMine: 'You have every chip', allTheirs: (n: Any) => `${n} has every chip`,
      wait: (n: Any) => `Waiting for ${n}`, choosing: (n: Any) => `Waiting for ${n}`, 
      fold: 'Fold', check: 'Check', call: 'Call', bet: 'Bet', raise: 'Raise', allin: 'All in', cap: '4 at most to open round 1',
      raiseTo: (n: Any) => `Raise to ${n}`, betGo: (n: Any) => `Bet\u00a0${n}`, one: (n: Any) => `Take back ${n}`, peek: 'Look at your card', noBlack: 'No black in round 1', noAllin: (n: Any, x: Any) => (n ? `${n} has ${x} left. ` : '') + 'No all-ins in round 1', chip: { k: 'Black', r: 'Red', w: 'White' },
      did: { fold: 'Folded', check: 'Checked', call: 'Called', bet: 'Bet', raise: 'Raised to' }, ready: 'Ready', 
      deal: 'Deal', next: (n: Any) => `${n} deals`, won: (k: Any) => `Won ${k}`, again0: 'Next hand',
      skip: (n: Any) => `Go on without ${n}`, off: 'Offline', went: 'Left', awayTag: 'Sitting out', broke: 'Out of chips',
      name: 'Your name', noName: 'Type a name first.', resting: (n: Any) => `${n} is sitting out`, meResting: 'You’re sitting out', sit: 'Sit down', back: 'Were you here before?', full: 'All four places are taken.', notMine: (n: Any) => `I’m not ${n}`, taken: 'Someone here already has that name.',
      fresh: 'New room', solo: 'Single player', backTo: (l: string[]) => `Back to the room with ${l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' : ''}${l.at(-1)}`, backAlone: 'Back to your room', noRoom: 'That room isn’t there any more.', many: 'That’s a lot of new rooms. Try again in an hour.', noMore: 'No more rooms can be made right now.', noNet: 'No connection. Try again.', leave: 'Leave', foldLeave: 'Fold and leave', stay: 'Stay', needChips: 'Someone needs more chips first', invite: 'Send the link', areYou: (n: Any) => `Are you ${n}?`, itsMe: 'Yes, that’s me', notMe: 'No', later: 'Next hand', copied: 'Link copied',
      sheet: 'Menu', close: 'Close', now: 'Tonight', last: 'Last time', reset: 'Start over', busy: 'You can do this after the hand', rest: 'Sit out for a bit', unrest: 'Deal me back in',
      night: 'Finish for everyone', nightSure: 'Save the scores and finish? Everyone starts at 300 next time.', yes: 'Yes, finish', ranks: 'Which hand wins', suits: 'If two hands match, the suit decides', free1: (n: Any) => `Free up ${n}’s seat`,
      news: { sat: (n: Any) => `${n} sat down`, back: (n: Any) => `${n} is back`, left: (n: Any) => `${n} left`, skip: (n: Any) => `Moved on without ${n}`, night: () => 'Scores saved. Fresh chips for everyone' },
      hand(b: Any) {
        const one = ['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'jack', 'queen', 'king', 'ace'], up = (w: string) => w[0].toUpperCase() + w.slice(1)
        const s = (r: number) => one[r] + (r === 4 ? 'es' : 's'), [a, c] = b.ranks, top = one[b.run === 'wheel' ? 3 : a]
        return [`${up(one[a])} high`, `Pair of ${s(a)}`, `${up(s(a))} and ${s(c)}`, `Three ${s(a)}`, `Straight to the ${top}`, `Flush, ${one[a]} high`, `Full house, ${s(a)} over ${s(c)}`, `Four ${s(a)}`, b.run === 'top' ? 'Royal flush' : `Straight flush to the ${top}`][b.cat]
      },
      list: ['Royal flush', 'Straight flush', 'Four of a kind', 'Full house', 'Flush', 'Straight', 'Three of a kind', 'Two pair', 'One pair', 'High card'], low: 'A-2-3-4-5 is the lowest straight',
      restAfter: 'You’ll sit out after this hand', goneFold: 'You were gone, so the others folded for you', goneCheck: 'You were gone, so the others checked for you', no: 'Not yet', cols: ['Chips', 'Score'], again: (n: Any, free: Any) => `Tap again and ${n} ${free ? 'checks' : 'folds'}`,
      suitName: ['clubs', 'hearts', 'diamonds', 'spades'], card: (r: Any, s: Any) => `${r} of ${s}`,
    },
    ko: {
      rounds: ['', '첫 베팅', '두 번째 베팅', '마지막 베팅'], first: '선', start: '선', with: (n: Any) => `${n || '판돈'}에서 바꾸기`.replace(/^(?!판돈)(.*)에서/, '$1한테서'), left: (n: Any, x: Any) => `${n} 칩이 ${x}밖에 안 남았어요`, ten: '흰 칩 10개가 빨간 칩 1개예요', title: '포커 한판', pot: '판돈', opening: '들어가는 중이에요', lost: '연결이 끊겼어요. 다시 연결하는 중이에요', me: '나', bot: (n: Any) => '컴퓨터 ' + n,
      yourTurn: '내 차례', youDeal: '카드 돌릴 차례', turn: (n: Any) => `${n} 차례예요`, choose: '두 장 고르세요', chooseGo: '이 두 장 오픈',
      change: '바꾸기', gives: (x: Any) => `${x}로 바꿔요`, noChange: '바꿔 줄 칩이 없어요', oneKind: '한 가지 색만 바꿀 수 있어요', lend: (x: Any) => `${x} 빌려주기`, lendMe: '누가 칩을 끌어다 주면 다시 할 수 있어요', short: (x: Any) => `콜 하려면 ${x} 더`,
      backs: (x: Any) => `${x} 거슬러 받아요`, howBet: '칩을 집으면 베팅', howRaise: '칩을 집으면 레이즈', allMine: '칩을 다 땄어요!', allTheirs: (n: Any) => `칩은 이제 다 ${n}한테 있어요`,
      wait: (n: Any) => `${n} 오면 시작해요`, choosing: (n: Any) => `${n} 고르는 중이에요`, 
      fold: '다이', check: '체크', call: '콜', bet: '베팅', raise: '레이즈', allin: '올인', cap: '첫 베팅은 4개까지예요',
      raiseTo: (n: Any, c: Any, x: Any) => `${c}\u00a0받고\u00a0${x}\u00a0더`, betGo: (n: Any) => `베팅 ${n}`, one: (n: Any) => `${n} 도로 가져오기`, peek: '내 카드 보기', noBlack: '첫 베팅 때는 검은 칩 못 써요', noAllin: (n: Any, x: Any) => (n ? `${n} 칩이 ${x}밖에 안 남았어요. ` : '') + '첫 베팅 때는 올인 못 해요', chip: { k: '검은 칩', r: '빨간 칩', w: '흰 칩' },
      did: { fold: '다이', check: '체크', call: '콜', bet: '베팅', raise: '레이즈' }, ready: '골랐어요', 
      deal: '카드 돌리기', next: (n: Any) => `카드 돌리는 건 ${n} 차례예요`, won: (k: Any) => `${k} 땄어요`, again0: '다음 판',
      skip: (n: Any) => `${n} 빼고 계속하기`, off: '연결 끊김', went: '나갔어요', awayTag: '쉬는 중', broke: '칩 없음',
      name: '이름', noName: '이름을 적어 주세요.', resting: (n: Any) => `${n} 쉬는 중이에요`, meResting: '쉬는 중이에요', sit: '들어가기', back: '전에 앉았던 자리', full: '자리가 다 찼어요.', notMine: (n: Any) => `저 ${n} 아니에요`, taken: '이미 있는 이름이에요.',
      fresh: '방 만들기', solo: '혼자 하기', backTo: (l: string[]) => `${l.join(', ')}${/[가-힣]$/.test(l.at(-1)!) ? ((l.at(-1)!.charCodeAt(l.at(-1)!.length - 1) - 0xac00) % 28 ? '이랑' : '랑') : /([lmnbpk]|ng|tt)$/i.test(l.at(-1)!) ? '이랑' : '랑'} 하던 방`, backAlone: '만들어 둔 방', noRoom: '없어진 방이에요.', many: '방을 너무 많이 만들었어요. 한 시간쯤 있다가 다시 해 보세요.', noMore: '지금은 방을 더 만들 수 없어요.', noNet: '인터넷 연결이 안 돼요. 다시 해 보세요.', leave: '나가기', foldLeave: '다이하고 나가기', stay: '아니요, 더 할래요', needChips: '칩 떨어진 분이 칩을 더 받아야 시작해요', invite: '링크 보내기', areYou: (n: Any) => `${n} 맞으세요?`, itsMe: '네, 맞아요', notMe: '아니요', later: '다음 판부터', copied: '링크 복사했어요',
      sheet: '메뉴', close: '닫기', now: '오늘 점수', last: '지난번 점수', reset: '처음부터 다시', busy: '이번 판이 끝나면 할 수 있어요', rest: '잠깐 쉬기', unrest: '다시 들어가기',
      night: '오늘은 다 같이 그만하기', nightSure: '오늘은 다 같이 그만할까요? 점수는 적어 두고, 다음엔 다시 300씩 갖고 시작해요.', yes: '네, 그만할게요', ranks: '족보', suits: '패가 똑같으면 무늬로 따져요', free1: (n: Any) => `${n} 자리 비우기`,
      news: { sat: (n: Any) => `${n} 왔어요`, back: (n: Any) => `${n} 다시 왔어요`, left: (n: Any) => `${n} 나갔어요`, skip: (n: Any) => `${n} 빼고 계속해요`, night: () => '점수는 적어 뒀어요. 칩은 다시 300씩이에요' },
      hand(b: Any) {
        const [a, c] = b.ranks, A = R[a], C = R[c]
        const run = b.run === 'top' ? '마운틴' : b.run === 'wheel' ? '백스트레이트' : `${A} 스트레이트`
        return [`${A} 탑`, `${A} 원페어`, `${A}, ${C} 투페어`, `${A} 트리플`, run, `${A} 플러시`, `${A} 풀하우스`, `${A} 포카드`, b.run === 'top' ? '로열 스트레이트 플러시' : b.run === 'wheel' ? '백스트레이트 플러시' : `${A} 스트레이트 플러시`][b.cat]
      },
      list: ['로열 스트레이트 플러시', '스트레이트 플러시', '포카드', '풀하우스', '플러시', '스트레이트', '트리플', '투페어', '원페어', '탑 (노페어)'], low: '백스트레이트(A-2-3-4-5)는 스트레이트 중에 제일 낮아요',
      restAfter: '이번 판까지만 하고 쉬어요', goneFold: '연결이 끊긴 사이에 다이로 넘어갔어요', goneCheck: '연결이 끊긴 사이에 체크로 넘어갔어요', no: '아니요, 더 할래요', cols: ['칩', '점수'], again: (n: Any, free: Any) => `한 번 더 누르면 ${n} ${free ? '체크' : '다이'}로 넘겨요`,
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
  const court = (s: number, j: number, x: number, y: number, w: number, h: number) => `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${s * 280} ${j * 455} 280 455" preserveAspectRatio="none"><image href="/art/ART.webp" width="1120" height="1365"/></svg>`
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
      ?? `<svg x="15" y="13.7" width="70" height="112.6" viewBox="${s * 280} ${court * 455} 280 455" preserveAspectRatio="none"><image href="/art/ART.webp" width="1120" height="1365"/></svg><path d="M14.8 13.5H85.2V126.5H14.8z" fill="none" stroke="#0c2668" stroke-width="1"/>`
    return `${corner}<g transform="rotate(180 50 70)">${corner}</g>${middle}`
  }
  // Chips seen from the side, as they lie in the case. Each one is turned a little differently, and
  // its six blocks get narrower towards the edges, the way they do on the real ones.
  const INK: Any = { k: ['#222328', '#ebe8dc'], b: ['#27448f', '#ebe8dc'], g: ['#38894f', '#ebe8dc'], r: ['#ad2330', '#ebe8dc'], w: ['#ebe8dc', '#25347c'] }
  function side(k: string, n: number, thick: number, wide: number, x: number, y: number, lying = false, seed = 7) {
    const [c, b] = INK[k], half = wide / 2
    const bow = lying ? 0 : wide * 0.13
    let blocks = '', cuts = '', turn = seed * 9, dice = seed * 7919 + 17
    for (let i = 0; i < n; i++) {
      dice = (dice * 16807) % 2147483647
      turn = dice % 10 < 3 ? turn + (dice % 9) - 4 : (dice % 61) - 30
      if (turn > 30) turn -= 60; else if (turn < -30) turn += 60
      for (const a of [-60, 0, 60]) {
        const p = Math.max(-88, turn + a - 8.5), q = Math.min(88, turn + a + 8.5)
        if (q <= p) continue
        const u = half + half * Math.sin((p * Math.PI) / 180), v = half + half * Math.sin((q * Math.PI) / 180), t = i * thick
        blocks += lying ? `M${(x + t).toFixed(1)} ${(y + u).toFixed(1)}h${thick}V${(y + v).toFixed(1)}h${-thick}z` : `M${(x + u).toFixed(1)} ${(y + t - bow * Math.cos(p / 57.3)).toFixed(1)}L${(x + v).toFixed(1)} ${(y + t - bow * Math.cos(q / 57.3)).toFixed(1)}v${thick}L${(x + u).toFixed(1)} ${(y + t + thick - bow * Math.cos(p / 57.3)).toFixed(1)}z`
      }
      cuts += lying ? `M${x + i * thick} ${y}v${wide}` : `M${x} ${(y + i * thick).toFixed(1)}a${half} ${bow} 0 0 1 ${wide} 0`
    }
    const long = +(n * thick).toFixed(1), box = lying ? `M${x} ${y}h${long}v${wide}h${-long}z` : `M${x} ${y}a${half} ${bow} 0 0 1 ${wide} 0v${long}a${half} ${bow} 0 0 1 ${-wide} 0z`
    const end = lying ? '' : `<use href="#chip" x="-50" y="-50" width="100" height="100" style="--c:${c};--n:${b}" transform="translate(${x + half} ${y + long}) scale(${wide / 100} ${(bow / 50).toFixed(3)})"/>`
    return `<path d="${box}" fill="${c}"/><path d="${blocks}" fill="${b}"/><path d="${cuts}" fill="none" stroke="#000" stroke-opacity="${k === 'k' ? 0.6 : 0.3}" stroke-width=".8"/><path d="${box}" fill="url(#${lying ? 'along' : 'round'})"/>${end}`
  }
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
  type Mix = [number, number, number]
  const KINDS = ['k', 'r', 'w'], VAL: Any = { k: 50, r: 10, w: 1 }, NONE: Mix = [0, 0, 0]
  const worth = (c: Mix) => c[0] * 50 + c[1] * 10 + c[2], plus = (a: Mix, b: Mix, k = 1) => a.map((n, i) => n + k * b[i]) as Mix
  const least = (a: Mix, b: Mix) => a.map((n, i) => Math.max(0, Math.min(n, b[i]))) as Mix, more = (a: Mix, b: Mix) => a.map((n, i) => Math.max(0, n - b[i])) as Mix
  const list = (c: Mix) => c.flatMap((n, i) => Array(n).fill(KINDS[i])) as string[], one = (k: string) => KINDS.map(x => +(x === k)) as Mix
  // Counts out an exact amount from the chips someone has, biggest first, or null when they'd have to change some.
  function exact(has: Mix, n: number, black = true): Mix | null {
    const k = black ? Math.min(has[0], Math.floor(n / 50)) : 0, r = Math.min(has[1], Math.floor((n - k * 50) / 10)), w = n - k * 50 - r * 10
    return w <= has[2] ? [k, r, w] : null
  }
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
    return at.map(k => `<span class="lot" data-k="e${k}">${lot(k, real[KINDS.indexOf(k)], n(k), true, aim)}</span>`).join('') + `<b class="cost">${sum}</b>`
  }
  const missing = (c: Mix) => places(NONE, c)
  // Someone's own chips: stacks of ten, side by side, and what's left over in a last short one. In front of you every colour keeps
  // its place, even when it's gone, so red is always where red was. With many stacks they stand closer together. A chip never
  // gets smaller, and a stack never gets higher.
  const HIGH10 = 10
  const shape = (c: Mix, most = 5) => { const n = c.reduce((n, m) => n + Math.ceil(m / HIGH10), 0); return `--over:${n > most ? ((n - most) / (n - 1)).toFixed(3) : 0}` }
  // How many are being taken off each column. With only the amounts known, they come off the last column first.
  type Lift = Record<string, number>
  function lifts(c: Mix, up: Mix, tall = HIGH10): Lift {
    const out: Lift = {}
    KINDS.forEach((k, j) => { for (let i = Math.ceil(c[j] / tall) - 1, left = up[j]; i >= 0 && left > 0; i--) { const n = Math.min(left, Math.min(tall, c[j] - i * tall)); out[k + i] = n; left -= n } })
    return out
  }
  const tagged = (n: number, k: string) => `<b class="tag" data-k="tag">${n * VAL[k]}</b>`
  // `soon`: chips that would come on top.
  function stock(c: Mix, up: Lift = {}, mine = false, soon: Mix = NONE, tall = HIGH10) {
    return KINDS.map((k, j) => {
      const m = c[j] + soon[j]
      if (!m) return mine && plus(c, soon).slice(j).some(x => x) ? `<i data-k="${k}" class="spare0"></i>` : ''
      return `<span data-k="${k}">${Array.from({ length: Math.ceil(m / tall) }, (_, i) => {
        const n = Math.min(tall, m - i * tall), r = Math.max(0, Math.min(n, c[j] - i * tall)), u = up[k + i] ?? 0, pic = r < n ? partly(k, r, n, i + 3, ' data-aim') : stack(k, n, i + 3, '', mine, u)
        return mine ? `<button data-k="${k + i}" class="slot ${u ? 'pick' : ''}" data-do="add" data-arg="${k}" data-col="${k + i}" style="--n0:${n};--u:${u}" aria-label="${T.chip[k]} ${VAL[k]}, ×${n}">${pic}${u ? tagged(u, k) : ''}</button>` : `<i data-k="${k + i}" class="col ${u ? 'pick' : ''}">${pic}</i>`
      }).join('')}</span>`
    }).join('')
  }
  // The front door is the family's own case, open: black, blue, green, the cards, red, white, white.
  function box0() {
    const deck = `<g transform="translate(154 63) rotate(-3) scale(.97)"><rect width="80" height="121" rx="4.4" y="1" fill="#c9c8c1"/><path d="M1 117h78M1 119.4h78" stroke="#8f8e88" stroke-width=".5"/><clipPath id="corner"><rect width="80" height="112" rx="4.4"/></clipPath><rect width="80" height="112.6" rx="4.4" fill="#fff"/><g clip-path="url(#corner)"><svg width="80" height="112" viewBox="0 0 100 140"><use href="#back"/></svg></g></g>`
    const rivet = (x: number, y: number) => `<circle cx="${x}" cy="${y}" r="3.9" fill="url(#rivet)"/>`
    // round bar: dark edge, grey body, a bright band and a thin glint
    const tube = (d: string, w: number) => [['#656b72', 1, 0], ['#b3b9bf', 0.86, 0], ['#f7f9fa', 0.5, -0.1], ['#8e959c', 0.16, 0.2], ['#fff', 0.14, -0.22]].map(([c, k, o]: Any) => `<path d="${d}" stroke="${c}" stroke-width="${(w * k).toFixed(1)}" transform="translate(${(w * o * 0.6).toFixed(1)} ${(w * o).toFixed(1)})"/>`).join('')
    const loop = (x: number) => `M${x - 8} 246L${x - 13} 283q-1 7 6 7h14q7 0 6-7L${x + 8} 246`, grip = 'M148 222L143 270Q141 291 160 290Q195 282 230 290Q249 291 247 270L242 222'
    const latch = (x: number) => `<g fill="none">${tube(loop(x), 3.4)}</g><g transform="translate(${x})" fill="url(#chrome)" stroke="#7f868d" stroke-width=".6"><path d="M-27 215h54l-3 25h-48z"/><path d="M-11 221h22v27q0 4-4 4h-14q-4 0-4-4z"/><path d="M-11 239h22"/></g>${rivet(x - 19, 227)}${rivet(x + 19, 227)}`
    const mount = (x: number) => `<g transform="translate(${x})" fill="url(#chrome)" stroke="#7f868d" stroke-width=".6"><rect x="-14.5" y="222" width="7.5" height="29" rx="3"/><rect x="7" y="222" width="7.5" height="29" rx="3"/><path d="M-31 212h62l-4 14q-1 4-5 4h-44q-4 0-5-4z"/></g>${rivet(x - 22, 220.5)}${rivet(x + 22, 220.5)}`
    const cap = `<path d="M0 206H21l6 49H0z" fill="url(#chrome)" stroke="#7f868d" stroke-width=".6"/>${rivet(13, 230)}`, tie = 'fill="none" stroke-linecap="round" stroke="#f6f5ee" stroke-width="2"'
    return `<svg class="open" viewBox="0 0 390 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><filter id="soft" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="3.2"/></filter>
      ${side('k', 40, 4.1, 43, 11, 24, false, 3)}${side('b', 40, 4.1, 43, 58, 24, false, 8)}${side('g', 40, 4.1, 43, 105, 24, false, 5)}${deck}${side('r', 40, 4.1, 43, 242, 24, false, 4)}${side('w', 40, 4.1, 43, 289, 24, false, 9)}${side('w', 40, 4.1, 43, 336, 24, false, 2)}
      <g filter="url(#soft)" fill="none" stroke="#0b0c10" stroke-opacity=".34"><path d="M0 256H390" stroke-width="7"/><path d="${grip}" stroke-width="11" transform="translate(4 8)"/><path d="${loop(66)}${loop(324)}" stroke-width="4" transform="translate(3 5)"/><ellipse rx="19" ry="26" transform="translate(287 311) rotate(-16)" fill="#0b0c10" fill-opacity=".34"/></g>
      <rect y="206" width="390" height="50" fill="url(#alu)"/><rect y="220" width="390" height="20" fill="url(#bead)"/>${cap}<g transform="translate(390) scale(-1 1)">${cap}</g>
      ${latch(66)}${latch(324)}<path d="M270.4 286.6C265 275 253 265 239 267" ${tie}/><g fill="none" stroke-linejoin="round">${tube(grip, 12.5)}</g>${mount(147)}${mount(243)}
      <g style="--c:#ebe8dc;--n:#25347c;--e:.16"><g transform="translate(285.4 305.6) rotate(-16) scale(.72 1)" fill="#b9b6a8"><circle r="26"/></g><use href="#chip" x="-26" y="-26" width="52" height="52" transform="translate(284 305) rotate(-16) scale(.72 1) rotate(20)"/></g><ellipse cx="270.4" cy="286.6" rx="1.9" ry="2.3" fill="#6d6e66"/>
      <path d="M239 267C233 269 236 277 246 279C258 281 264 283 270.4 286.6" fill="none" stroke="#0003" stroke-width="2.2" transform="translate(.6 1.2)"/><path d="M239 267C233 269 236 277 246 279C258 281 264 283 270.4 286.6" ${tie}/></svg>`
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
  const secret = (c: number, i: number, at: number | null) => `<li data-k="c${c}" class="${c === ui.unseen ? 'fresh' : ui.up ? 'up' : ''}" style="--i:${i}"${at != null ? ` data-at="${at}"` : ''}><span class="card back">${back}</span><span class="card edge ${(c & 3) === 1 || (c & 3) === 2 ? 'r' : 'k'}" aria-hidden="true">${face(c)}</span></li>`
  // While you choose two, your four cards are in your hand: held at the edge of the table nearest you, facing you. A card is one
  // sheet of paper, so you see its face and nothing of its back, except on its way to you.
  const inHand = (c: number, i: number, at: number | null, on = false) => { return `<li data-k="c${c}" class="${on ? 'sel' : ''}" style="--f:${i}"${at != null ? ` data-at="${at}"` : ''}><span class="card back">${back}</span><button class="card ${(c & 3) === 1 || (c & 3) === 2 ? 'r' : 'k'}" data-do="mark" data-arg="${c}" aria-pressed="${on}" aria-label="${T.card(R[c >> 2], T.suitName[c & 3])}">${face(c)}</button></li>` }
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
  function heap(c: Mix, soon: Mix = NONE) {
    const at = plus(c, soon).flatMap((m, j) => Array.from({ length: Math.min(m, 84) }, (_, i) => {
      const n = i % 28, up = Math.floor(i / 28), a = n * 2.39996 + [2.6, 1.1, 0.4][j], far = 0.3 * Math.sqrt(n + [0.5, 1.4, 0.15][j])
      return { k: KINDS[j], i, not: i >= c[j], x: far * 1.15 * Math.cos(a), y: far * 0.52 * Math.sin(a), up: up * 0.2 + Math.max(0, 1.1 - far) * 0.16 + (j < 2 ? 0.3 : 0) }
    }))
    return at.sort((a, b) => a.up - b.up || a.y - b.y).map(c => `<svg class="stack ${c.not ? 'shell' : ''}" data-k="${c.k}${c.i}" viewBox="0 0 100 69" aria-hidden="true" style="transform:translate(${c.x.toFixed(2)}em,${(c.y - c.up).toFixed(2)}em)">${c.not ? partly(c.k, 0, 1, c.i + 20, ' data-aim').replace(/^<svg[^>]*>|<\/svg>$/g, '') : `<ellipse data-k="s" cx="53" cy="43" rx="57" ry="34" fill="url(#shade)"/>${coin(c.k, 0, c.i + 20, true)}`}</svg>`).join('')
  }
  const spread = (c: Mix) => Math.min(4.4, Math.max(2.2, 0.69 * Math.sqrt(Math.min(28, Math.max(...c)) + 1) + 1)).toFixed(2)
  // What is worth the same: a black and five reds, a red and ten whites, and back again.
  const SWAPS: [Mix, Mix][] = [[[1, 0, 0], [0, 5, 0]], [[0, 1, 0], [0, 0, 10]], [[0, 0, 10], [0, 1, 0]], [[0, 5, 0], [1, 0, 0]]]
  let S: Any = null, ui: Any = { order: [], sel: [], lie: null, bag: [0, 0, 0], lift: {}, fore: [0, 0, 0], why: '', skip: '', hand: 0, x: 0, need: 0, looks: {}, sure: false, end: false, sent: false, note: '', draft: keep.get('name' + as0) ?? '' }
  let online = false, seenNews = 0, wasMine = false, soon: Any = 0
  const nm = (p: Any) => (p.name === '~me' ? T.me : p.name[0] === '~' ? T.bot(p.name.slice(1)) : p.name)
  // The open cards that made somebody highest: the pair, the three, both pairs, or the one high card.
  const first = (s: Any, h: Any) => h?.street > 0 && !h.over && h.lead === s?.id
  // Next to a small row of cards there's only room for the kind of hand.
  const tag = (b: Any) => (b.cat < 4 || b.cat === 7 || lang === 'ko' ? T.hand(b) : T.list[b.cat === 8 && b.run === 'top' ? 0 : 9 - b.cat])
  const who = (id: string) => { const p = S.players.find((p: Any) => p.id === id); return p ? nm(p) : '' }
  const btn = (act: string, label: string, cls = '', arg = '', off = false) =>
    `<button data-k="${act}${arg}" class="${cls}" data-do="${act}" data-arg="${esc(arg)}"${off || ((ui.sent || lost()) && !/^(sheet|end|night0|ask|invite|leave|stay|fresh|room|solo)$/.test(act)) ? ' disabled' : ''}>${label}</button>`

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
  const count1 = (has: Mix, n: number) => { const black = S.hand.street > 1; return exact(has, n, black) ?? exact([99, 99, 99], n, black)! }
  // Everything that's bet is in the pile at once. Until the next card, what each of them put in this round stands together on their own
  // side of it, so you can see whose it is, and what they still owe stands there as an outline. If they paid with a big chip and took
  // change, other chips from the pile stand for it. (An upright phone has no room around the pile. There it's in each person's own row.)
  function sides(h: Any) {
    let heap: Mix = h?.pot ?? NONE; const side: Record<string, Mix> = {}
    if (h && (!h.over || h.over.still)) for (const s of h.seats) if (s.bet > 0) {
      const p: Mix = s.put ?? NONE, own = p.every((n, i) => n >= 0 && n <= heap[i]) && worth(p) === s.bet ? p : exact(heap, s.bet)
      if (own) { side[s.id] = own; heap = plus(heap, own, -1) }
    }
    return { heap, side }
  }
  // Somebody's chips on their side, what would come on top, and the word for it. A word about chips stands by those chips.
  function stake(id: string, real: Mix, rest: Mix, label: string) {
    const on = KINDS.map((k, j) => (real[j] + rest[j] ? `<span class="lot" data-k="e${k}">${lot(k, real[j], real[j] + rest[j])}</span>` : '')).join('')
    return (on ? `<span class="need0 bets" data-k="bets" data-side="${id}">${on}</span>` : '') + label
  }
  const cost = (n: number) => (n > 0 ? `<b class="cost" data-k="cost">${n}</b>` : '')
  function staked(s: Any, h: Any, chips: number) {
    const real = sides(h).side[s.id] ?? NONE, n = owes(s, chips), has = S.players.find((p: Any) => p.id === s.id)?.has ?? NONE
    if (s.id === S.me && S.options) { const rest: Mix = ui.x ? ui.bag : n > 0 ? lacks(n, has) : NONE; return stake(s.id, real, rest, cost(ui.x || n)) }
    return stake(s.id, real, n > 0 ? count1(has, n) : NONE, n > 0 ? cost(n) : s.folded || !s.bet ? '' : said(s, h, chips))
  }
  const spots = (c: Mix, n: number) => missing(c) + (n > 1 ? `<b class="cost">${n}</b>` : '')
  function said(s: Any, h: Any, chips: number) {
    const k = s.last?.k, now = h.just?.id === s.id, o = h.over
    if (o) {
      // What they had, and what they got for it. If two hands were the same, the suit is what decided.
      const b = o.best[s.id], tie = b && o.bySuit && o.best[o.pots[0].win].score >> 2 === b.score >> 2, won = o.gain[s.id]
      return (b ? word(`${s.id === S.me ? T.hand(b) : tag(b)}${tie ? suit(b.score & 3) : ''}`) : '') + (won ? `<b class="word top1" data-k="b2">${T.won(String(won))}</b>` : '')
    }
    if (!h.street) return ''
    if (s.folded) return now ? word(T.did.fold) : ''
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
    if (between()) return ready() && dealing() ? [dealing()] : []
    if (h.just) return [] // what they just did is said by their word and their chips
    if (h.due) return dealing() ? [dealing()] : []
    if (!h.street) return h.seats.filter((s: Any) => !s.folded && !s.ready).map((s: Any) => s.id)
    return h.turn ? [h.turn] : []
  }
  // Everyone looks at whoever they're waiting for. On a screen, that person's name is lit.
  // Who would be dealt in now.
  const ready = () => !S.all && S.players.filter((p: Any) => p.on && !p.away && p.chips > 0).length > 1
  // Chips someone has picked up and not put in yet are still theirs: they stand apart from their stack, for everyone to see.
  const lifting = (id: string): Mix => { const h = S?.hand, x = ui.held; return id === S?.me ? ui.bag : h && x?.id === id && x.no === h.no && x.n === h.n && h.turn === id ? x.x : NONE }
  // Out of chips: where the stacks stood there's room for new ones, and whoever has some can put them there.
  const EMPTY = () => partly('w', 0, 5)
  function rival(p: Any) {
    const h = S.hand, s = h?.seats.find((s: Any) => s.id === p.id), over = h?.over, best = over?.best?.[p.id], open = !!s?.down, eyes = h && ui.looks[p.id]?.no === h.no ? ui.looks[p.id].i : []
    const end = best && open ? told([...s.down, ...s.up], p.id) : null
    const cards = !s ? ''
      : (open ? s.down.map((c: number, i: number) => card(c, { ...end?.(c), at: h.faceUp ? leaves(p.id, true)(i, s.down.length - 1) : null })).join('') : backs(s.hidden, i => leaves(p.id, true)(i, s.hidden - 1), eyes)) + s.up.map((c: number, i: number) => card(c, { ...end?.(c), at: leaves(p.id, false)(i, s.up.length - 1) })).join('')
    // Why there are no cards in front of someone, or why they don't answer.
    const gone = s?.folded && h.just?.id !== p.id && !between(), broke = !p.chips && (between() || !s || s.folded)
    const did = !p.on ? (p.out ? T.went : T.off) : p.away ? T.awayTag : broke ? T.broke : h && !s && !over ? T.later : gone ? T.did.fold : ''
    const cols4 = wide.matches ? 5 : dealing() === p.id ? 3 : 4
    return `<article data-k="${p.id}" data-id="${p.id}" class="patch rival ${waiting().includes(p.id) ? 'on' : ''} ${gone ? 'out' : ''} ${!p.on || p.away || broke ? 'absent' : ''}">
      <div class="who"><div class="id" data-k="id"><h2>${esc(nm(p))}</h2><span class="by" data-k="by">${first(s, h) ? starts() : ''}${did && !end ? `<em class="did">${did}</em>` : s && !over ? aside(s, h, p.chips) : ''}</span></div>${dealing() === p.id ? (deckReady() ? deck.replace('class="deck"', 'class="deck soon"') : deck) : ''}<p class="own" data-k="own"><span class="stock" data-k="stock" style="${shape(p.has, cols4)}">${p.chips || !between() ? stock(p.has, lifts(p.has, lifting(p.id))) : EMPTY()}</span>${p.chips ? `<i class="cnt n" data-k="n">${p.chips}</i>` : ''}</p></div>
      <div class="lane"><div class="put" data-k="put">${!s ? '' : over ? said(s, h, p.chips) : wide.matches ? '' : staked(s, h, p.chips)}</div></div>
      <div class="hand"><ul class="cards ${open ? 'open' : ''} ${end ? 'told' : ''}"${best && open ? ` aria-label="${esc(T.hand(best))}"` : ''} style="--us:${s ? Math.max(0, s.up.length + (open ? s.down.length : 0) - 1) : 0};--bs:${s && !open ? s.hidden - (s.up.length ? 0 : 1) : 0}">${cards}</ul></div></article>`
  }

  // The deck: a thick block of cards. It lies with whoever deals, from the moment there is anyone at the table, all through
  // the hand, and then with whoever won.
  const dealing = () => S.dealer
  // Who starts the betting isn't a thing on the table, so it's a label and looks like one. Only what really lies on the table at home
  // is drawn as a thing.
  const starts = () => `<em class="lead" data-k="lead" title="${T.first}">${T.start}</em>`
  // What you're asked to do, by its name: a turn is something to say about the bet, and nothing else is called one.
  const task = () => (between() ? T.again0 : S.hand.due ? T.youDeal : S.hand.street ? T.yourTurn : T.choose)
  const deckReady = () => !S.landing && (between() ? ready() : S.hand.due)
  const deck = `<i class="deck" data-k="deck" aria-hidden="true"><svg viewBox="0 0 122 170"><path d="M6 144L20 166H118V24L104 6V140Z" fill="#e9e8e1"/>${Array.from({ length: 9 }, (_, i) => `<path d="M${5 + i * 1.7} ${142 + i * 2.6}H${103 + i * 1.7}V${8 + i * 2.2}" fill="none" stroke="#8d8c84" stroke-width=".8"/>`).join('')}<path d="M4 140L18.500 166.500H118.500V22L103 4" fill="none" stroke="#17181c" stroke-opacity=".5" stroke-width="1"/><svg x="2" y="2" width="102" height="142.800" viewBox="0 0 100 140"><rect width="100" height="140" rx="5" fill="#fff"/><use href="#back"/></svg><g class="next0"><path d="M3 5h102v142h-102z" fill="#000" fill-opacity=".28" transform="translate(5 4)"/><svg x="2" y="2" width="102" height="142.800" viewBox="0 0 100 140"><rect width="100" height="140" rx="5" fill="#fff"/><use href="#back"/></svg></g></svg></i>`.replace(/(\.\d*?[1-9])0+(?=\D)/g, '$1')
  // The corner is about the room and not about the table: its menu, and its link for as long as somebody else could come in.
  const menu = () => `<div class="corner" data-k="corner">${!solo && S.me && S.players.length < 4 && between() && !lost() ? btn('invite', ui.copied ? T.copied : T.invite, 'send') : ''}<button class="menu" data-k="sheet" data-do="sheet" aria-label="${T.sheet}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button></div>`
  // Everyone else's place, from the one on your left on. Before the first hand of an evening there are four places, taken or not, and
  // nobody moves when somebody sits down. From then on there are only the people who play. Without a place of your own yet, you'd get
  // the next free one, so sitting down changes nothing but your own side.
  const early = () => !solo && !S.hands && !S.hand
  function others(): Any[] {
    const at = S.players.findIndex((p: Any) => p.id === S.me), have = S.players.length, n = Math.max(early() ? 4 : 0, have + +(at < 0)), from = at < 0 ? have : at
    return Array.from({ length: n - 1 }, (_, i) => S.players[(from + 1 + i) % n] ?? null)
  }
  // A free place: the chips that will stand there are missing.
  const START: Mix = [4, 8, 20], awaited = () => KINDS.map((k, j) => Array.from({ length: Math.ceil(START[j] / 10) }, (_, i) => `<i class="col">${partly(k, 0, Math.min(10, START[j] - i * 10), i + 3)}</i>`).join('')).join('')
  const free = (i: number) => `<article data-k="free${i}" class="patch rival free" aria-hidden="true"><div class="who"><div class="id"></div><p class="own"><span class="stock">${awaited()}</span></p></div><div class="lane"></div><div class="hand"></div></article>`
  const round0 = (l: Any[]) => `<div class="rivals" data-k="rivals">${l.map((p, i) => (p ? rival(p) : free(i))).join('')}</div>`
  // The middle: the pile. After a hand it goes to whoever won.
  const pile = (): Mix => (between() ? NONE : S.hand.pot)
  function middle(status: string) {
    const h = S.hand, pot = pile(), live = !!worth(pot)
    const at = S.players.findIndex((p: Any) => p.id === S.me), n = S.players.length, side = sides(h), low = side.heap
    // Your side is the near one. The others' are where they sit.
    const around = !wide.matches || !h?.street ? '' : S.players.map((_: Any, i: number) => { const p = S.players[(Math.max(0, at) + i) % n], s = h.seats.find((s: Any) => s.id === p.id); return `<div class="side ${i ? [['t'], ['l', 'r'], ['l', 't', 'r']][n - 2]?.[i - 1] ?? 't' : 'b'}" data-k="side${p.id}">${s && !(h.over && !h.over.still) ? staked(s, h, p.chips) : ''}</div>` }).join('')
    return `<section data-k="pot" class="patch pot ${live ? '' : 'idle'}">${!live && !dealing() ? deck : ''}${around}<div class="heap" data-k="heap" style="--hw:${live ? spread(low) : 0}em">${live ? heap(low) : ''}</div>
      <div class="words"><p class="status" role="status">${status || (live ? `<b class="sum" aria-label="${T.pot} ${worth(pot)}"><span>${worth(pot)}</span></b>` : '')}</p>${h?.street && !h.over ? `<p class="round" data-k="round">${T.rounds[h.street]}</p>` : ''}<p class="small">${esc(ui.note)}</p></div>${wide.matches ? '' : menu()}</section>`
  }
  // Short of the right chips? Then one has to be changed first, and the button says what for what. It's with whoever really has them.
  const change = (x: Any) => { const pic = (c: Mix) => { const i = c.findIndex(n => n); return `${c[i] > 1 ? c[i] : ''}${stack(KINDS[i], 1, 4)}` }; return btn('swap', `<span>${T.with(who(x.who) ? esc(who(x.who)) : '')}</span><span>${pic(SWAPS[x.k][0])}<i>→</i>${pic(SWAPS[x.k][1])}</span>`, 'go ante', `${x.k} ${x.who}`) }

  // Everyone here knows the game, so nothing explains its rules. MODEL.md says what there is on the table and what can happen
  // to it. Every chip moves because someone moved it, every card because the dealer dealt it, and the only buttons are the
  // things you could say right now.
  function table() {
    const h = S.hand, over = h?.over, idle = between(), at = S.players.findIndex((p: Any) => p.id === S.me), me = S.players[at], s = h?.seats.find((s: Any) => s.id === S.me)
    const around = others(), o = S.options, mine = s && !s.folded
    if (h && ui.hand !== h.no) Object.assign(ui, { hand: h.no, sel: [], bag: NONE, lift: {}, fore: NONE, x: 0, up: false, unseen: null, street: h.street })
    // A new card comes: whatever you were holding up lies flat again.
    if (h && ui.street !== h.street) { ui.street = h.street; if (ui.up && !peel?.on) { ui.up = false; setTimeout(() => shout({ t: 'look', i: [] })) } }
    // The last card comes face down like the others, and nobody looks at it but you.
    if (mine && h.street === 3 && ui.unseen === null) ui.unseen = keep.get('seen') === `${h.no}.${s.down.at(-1)}` ? -1 : s.down.at(-1)
    if (!o) Object.assign(ui, { bag: NONE, lift: {}, fore: NONE, x: 0 })
    if (!h) Object.assign(ui, { hand: 0, sel: [], up: false })
    const rivals = round0(around)
    const now = performance.now(), late = Object.keys(S.skipIn).find(id => S.skipIn[id] <= now)
    const skip = (id: string) => { const x = h.seats.find((s: Any) => s.id === id); return btn('skip', esc(ui.skip === id ? T.again(who(id), h.street && x.bet === h.high) : T.skip(who(id))), 'go', id) }
    // `say` is the one line that says it in words. The buttons below are only ever buttons.
    let status = '', keys = '', say = '', hint = '', top = '', need = '', calling = false, gap = ''
    // Who everyone is waiting for is there to see: an empty spot, cards still in the hand, the deck. Only when it takes a while
    // is it said in words as well.
    const slow = now - ui.quiet > 7000, all = (f: (p: Any) => boolean) => S.players.filter(f).map((p: Any) => esc(nm(p))).join(', ')
    const picking = h && h.street === 0 && !h.due && !over, set = picking && s?.ready

    if (S.landing) {
      // Something is still on its way. Nothing is asked of anyone until it has come to rest.
    } else if (idle) {
      // Between two hands. The old cards stay to be looked at until whoever has the deck starts the next hand. That's one press for
      // the whole table: everyone's white goes in and the cards go round.
      const here = (f: (p: Any) => boolean) => S.players.some(f)
      if (S.all && S.players.length > 1) { say = S.all === S.me ? T.allMine : T.allTheirs(esc(who(S.all))); if (solo) keys = btn('reset', T.reset, 'go') }
      else if (me.chips < 1) { say = T.broke; if (solo) keys = btn('reset', T.reset, 'go'); else hint = T.lendMe }
      else if (S.deal) keys = btn('deal', S.hands ? T.again0 : T.deal, 'go')
      else if (S.players.length < 2) { /* the free places and the link are all there is */ }
      else if (!ready()) say = here(p => p.on && !p.away && p.chips < 1) ? T.needChips : here(p => !p.on) ? T.wait(all(p => !p.on)) : T.resting(all(p => p.away))
      else if (slow) say = T.next(esc(who(S.dealer))) // their name is lit and the deck is loose, so it's there to see
    } else if (over) {
      // The cards have turned over and lie in order. Who won is there to read, and then the pile goes over to them.
    } else if (h.due) {
      // The betting is over, or the chosen cards are up. The next card comes when the dealer deals it.
      if (S.deal) keys = btn('deal', T.deal, 'go'); else if (slow) say = esc(T.next(who(S.dealer)))
    } else if (picking) {
      const wait = h.seats.filter((x: Any) => !x.folded && !x.ready && x.id !== S.me).map((x: Any) => esc(who(x.id)))
      if (mine && !set) keys = ui.sel.length === 2 ? btn('choose', T.chooseGo, 'go') : ''
      else { say = slow && wait.length ? T.choosing(wait.join(', ')) : ''; if (late) keys = skip(late) }
    } else if (o) {
      // Only what you could say right now, and each always in the same place: fold on the left, what goes on in the middle, all in
      // on the right. You can fold even when it costs nothing to stay: then nobody ever sees your cards.
      const raise = ui.x > o.call, sum = s.bet + ui.x, first1 = S.changes?.[me.has[1] ? 1 : 0] ?? S.changes?.[1] ?? S.changes?.[0]
      if (o.call > worth(ui.fore)) gap = 'fill'
      keys = btn('fold', T.fold, 'no left')
        // Call says what it costs you, which is what the empty spots show. A raise says what it's raised to, as people do.
        + (raise ? btn('raise', me.chips === ui.x ? `${T.allin} ${ui.x}${U}` : h.high ? T.raiseTo(sum + U, h.high + U, sum - h.high + U) : T.betGo(sum + U), 'go') : o.check && !ui.x ? btn('check', T.check, 'go') : o.call && !exact(me.has, o.call, black()) && first1 ? change(first1) : btn('call', `${o.call === me.chips ? T.allin : T.call} ${o.call}${U}`, 'go'))
        + (me.chips !== ui.x && h.street > 1 && o.max && ui.x < o.max - s.bet && o.call < me.chips ? btn('push', `${T.allin} ${o.max - s.bet}${U}`, 'no push') : '')
      if (o.max && !/data-do="swap"/.test(keys) && !ui.x && !knows('bet')) hint = o.check ? T.howBet : T.howRaise
    } else {
      say = slow && h.turn && h.turn !== S.me && !h.just ? esc(T.turn(who(h.turn))) : ''
      if (late) keys = skip(late)
    }
    const best = over?.best?.[S.me]
    if (!idle && waiting().includes(S.me) && !h?.just && (keys || (picking && !set)) && !say) { say = task(); calling = true }
    if (s?.gone && !o && !(h.due && S.deal)) say = s.folded ? T.goneFold : T.goneCheck
    if (h && !over && !s && !me.away) hint = me.chips < 1 ? T.lendMe : T.later
    if (me.away && (!mine || over)) { say = T.meResting; calling = false }
    // What's expected of you lies in front of you, empty, and fills as you put chips there.
    const owe = owes(s, me.chips), put0 = ui.fore as Mix, rest = Math.max(0, owe - worth(put0)), asked0: Mix = rest && !wide.matches ? lacks(rest, plus(me.has, put0, -1)) : NONE
    const there = KINDS.filter((_, j) => put0[j] || asked0[j]); ui.order = worth(put0) ? [...ui.order, ...there.filter((k: string) => !ui.order.includes(k))] : there
    ui.asked = asked0; ui.owe = wide.matches ? 0 : owe
    if ((owe > 0 && !wide.matches) || worth(put0)) need = laid(put0, asked0, Math.max(ui.owe, worth(put0)))
    // Something just couldn't be done, and this says why, until you touch something else.
    if (ui.why) hint = `<b class="why">${ui.why}</b>`
    if (lost()) { say = T.lost; hint = ''; keys = ''; top = ''; need = ''; calling = false }

    const shown = over ? over.shown.includes(S.me) : h?.faceUp, end = best ? told([...s.up, ...s.down], S.me) : null
    // Your open cards lie on the cloth. The hidden ones are on your side until they're shown.
    // While you choose, all four are in your hand. Then two lie on the cloth, face up, for everyone to see.
    const choosing = picking && mine && !set, down = s?.down ?? []
    // Turned over, they stay where they are and only show the other side.
    const faced = shown
    const open = !mine ? '' : choosing ? [0, 1].map(i => (ui.sel[i] == null ? `<li data-k="g${i}" class="gap"></li>` : inHand(ui.sel[i], i, null, true))).join('') : s.up.map((c: number, i: number) => card(c, { ...end?.(c), at: leaves(S.me, false)(i, s.up.length - 1) })).join('')
    const kept = !mine || (over && !shown && !s.down) || choosing ? []
      // The newest lies on top. The ones under it stick out to the right, so once the edges are up you can read them all.
      // They keep their places: the empty one on the left is for the last card.
      : [...down.keys()].sort((a: number, b: number) => (b > 1 ? 1 : 0) - (a > 1 ? 1 : 0) || a - b).map((i: number) => (faced ? card(down[i], { ...end?.(down[i]), at: h.faceUp ? leaves(S.me, true)(i, down.length - 1) : null }) : secret(down[i], i > 1 ? 0 : i + 1, leaves(S.me, true)(i, down.length - 1))))
    // Between evenings the empty table shows how the last one went.
    const old = !h && S.last && !S.hands ? `<table class="old"><caption>${T.last}</caption><tbody>${S.last.rows.map((r: Any) => `<tr><th>${esc(r.name)}</th><td>${r.net > 0 ? '+' : ''}${r.net}</td></tr>`).join('')}</tbody></table>` : ''
    const dead = lost(), stays = plus(me.has, ui.fore, -1), most = ui.most = (wide.matches ? 4 : 5) - stays.filter((n, i) => !n && stays.slice(i).some(x => x)).length
    const mine0 = !s || over || picking || !h.street ? '' : s.folded ? word(T.did.fold) : aside(s, h, me.chips)
    const res = `<div class="put" data-k="put">${!s || (s.folded && !over) ? '' : picking ? '' : over ? said(s, h, me.chips) : wide.matches || owe > 0 || o ? '' : staked(s, h, me.chips)}</div>`
    return `<main class="cloth n${around.length} ${dead ? 'dead' : ''} ${choosing ? 'choosing' : over ? 'done' : ''}">${rivals}${middle(status)}
      <section data-k="me" class="patch me">
        <div class="lane" data-k="lane"><p class="say ${calling ? '' : 'calm'}" data-k="say">${say || mine0 || first(s, h) ? `<span class="by">${first(s, h) ? starts() : ''}${say ? `<b>${say}</b>` : mine0}</span>` : ''}${hint ? `<small>${hint}</small>` : ''}</p>
          <div class="spot" data-k="spot">${res}${top ? `<div class="top" data-k="top">${top}</div>` : ''}${need ? `<div class="need0 fore" data-k="need" data-do="${gap || 'wait'}">${need}</div>` : ''}</div></div>
        <div class="hand" data-k="hand">${old || (choosing ? `<ul class="cards fan" data-k="fan">${s.down.filter((c: number) => !ui.sel.includes(c)).map((c: number, i: number, l: Any) => inHand(c, i - (l.length - 1) / 2, ui.sel.length ? null : leaves(S.me, true)(i, 3))).join('')}</ul>` : '') + (open ? `<ul class="cards ${kept.length || choosing ? 'pub' : 'all'} ${end ? 'told' : ''}" data-k="pub"${best ? ` aria-label="${esc(T.hand(best))}"` : ''}>${open}</ul>` : '') + (kept.length ? `<div class="kept" data-k="kept"><ul class="cards sec ${kept.length < 3 ? 'two' : ''} ${faced ? 'faced' : ''} ${end ? 'told' : ''}" data-k="sec">${kept.join('')}</ul>${faced ? '' : `<button class="touch" data-k="touch" data-do="peek" aria-pressed="${!!ui.up}" aria-label="${ui.up ? down.map((c: number) => T.card(R[c >> 2], T.suitName[c & 3])).join(', ') : T.peek}"></button>`}</div>` : '')}</div>
        <div class="purse" data-k="purse"><div class="stock" data-k="stock" style="${shape(stays, most)}">${me.chips || !between() ? stock(stays, ui.lift, true) : EMPTY()}</div>${worth(stays) ? `<i class="cnt n" data-k="n">${worth(stays)}</i>` : ''}</div>
        ${dealing() === S.me ? (S.deal && deckReady() ? deck.replace('<i class="deck"', `<button class="deck soon" data-do="deal" aria-label="${T.deal}"`).replace(/<\/i>$/, '</button>') : deck) : ''}</section>
      <nav data-k="bar" class="bar"><div class="keys" data-k="keys">${keys}</div></nav>${wide.matches ? menu() : ''}</main>`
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
    // As many of the older rooms as there's room for, so that nothing lies below the edge.
    const high = innerHeight - (innerWidth >= 800 && innerWidth > innerHeight ? 100 : 196 + innerWidth * 0.37) - (ui.err ? 34 : 0)
    const back = rooms().slice(0, Math.max(1, Math.min(4, Math.floor(high / 62) - 2))).map(r => ['room', r.who.length ? T.backTo(r.who.map(esc)) : T.backAlone, r.key]), all = [...back, ['fresh', T.fresh, ''], ['solo', T.solo, '']]
    return `<main class="cloth door" style="--k:${all.length + (ui.err ? 0.5 : 0)}"><section class="case"><h1>${T.title}</h1><p class="langs">${tongues()}</p>${box0()}</section>
      <section class="patch form"><p class="err" role="alert">${T[({ gone: 'noRoom', many: 'many', full: 'noMore', net: 'noNet' } as Any)[ui.err]] ?? ''}</p><div class="ways">${all.map(([act, label, arg], i) => btn(act, label, i ? 'no' : 'go', arg)).join('')}</div></section></main>`
  }
  // The room before you have a place in it: who's there, what's free, and your name. The cards of a hand that's going on aren't for you yet.
  function outside() {
    const real = S
    S = { ...real, hand: null, landing: !!real.hand && !real.hand.over }
    try {
      const all = others(), full = S.players.length > 3, gone = S.players.filter((p: Any) => !p.on || p.id === S.was), me = gone.find((p: Any) => p.id === ui.claim)
      const err = lost() ? T.lost : ({ taken: T.taken, name: T.noName } as Any)[ui.err] ?? ''
      return `<main class="cloth n${Math.min(3, all.length)} outside ${full ? 'full' : ''}">${round0(all)}${middle('')}
        <section data-k="me" class="patch seat">${err ? `<p class="err" role="alert">${err}</p>` : ''}${me ? `<p>${esc(T.areYou(nm(me)))}</p><div class="picks">${btn('claim', T.itsMe, 'go', me.id)}${btn('ask', T.notMe, 'no')}</div>`
          : (full ? `<p>${T.full}</p><div class="picks">${btn('leave', T.leave, 'no')}</div>` : `<form data-do="sit"><label for="name">${T.name}</label><input id="name" maxlength="14" autocomplete="off" autocapitalize="words" enterkeyhint="go" value="${esc(ui.draft)}"><button class="go"${ui.sent || lost() ? ' disabled' : ''}>${T.sit}</button></form>`)
          + (gone.length ? `<p class="before">${T.back}</p><div class="picks">${gone.map((p: Any) => btn(p.id === S.was ? 'claim' : 'ask', esc(nm(p)), 'no', p.id)).join('')}</div>` : '')}</section>
        <nav data-k="bar" class="bar"><div class="keys" data-k="keys"></div></nav>${wide.matches ? menu() : ''}</main>`
    } finally { S = real }
  }
  const tongues = () => (['ko', 'en'] as const).map(l => `<button data-k="l${l}" data-do="lang" data-arg="${l}" aria-pressed="${lang === l}" lang="${l}">${l === 'ko' ? '한국어' : 'English'}</button>`).join('')

  function sheet() {
    const h = S.hand, inHand = h && !h.over && h.seats.some((s: Any) => s.id === S.me), me = S.players.find((p: Any) => p.id === S.me)
    const rows = [...S.players].map((p: Any) => ({ p, net: p.chips + (p.lent ?? 0) + (h && !h.over ? h.seats.find((s: Any) => s.id === p.id)?.paid ?? 0 : 0) - p.stacks * 300 })).sort((a, b) => b.net - a.net)
    const eg = ['Ts Js Qs Ks As', '5h 6h 7h 8h 9h', '9s 9d 9h 9c', 'Ks Kd Kh 4c 4s', '2d 6d 9d Jd Ad', '6c 7d 8s 9h Tc', 'Qs Qd Qc', 'Js Jh 4d 4c', 'As Ac', 'Kd']
    const mini = (s: string) => s.split(' ').map(x => { const u = 'chds'.indexOf(x[1]); return `<span class="${u === 1 || u === 2 ? 'r' : 'k'}">${x[0] === 'T' ? '10' : x[0]}${suit(u)}</span>` }).join('')
    // The menu says where you are, then what you can do that isn't part of a hand, then what there is to look up.
    const gone = S.players.filter((p: Any) => !p.on && !(h && !h.over && h.seats.some((s: Any) => s.id === p.id)))
    // Getting up costs something only while you still have cards in a hand, and then the button says what.
    const leave = ui.go ? btn('leave', T.foldLeave, 'r', '1') + btn('stay', T.stay) : btn('leave', T.leave)
    const acts = solo ? btn('reset', T.reset) + leave : !me ? leave
      : btn('invite', ui.copied ? T.copied : T.invite) + btn('away', me.away ? T.unrest : T.rest, '', me.away ? '' : '1') + leave + btn('notme', esc(T.notMine(nm(me)))) + gone.map((p: Any) => btn('remove', esc(T.free1(nm(p))), '', p.id)).join('') + (ui.end ? `<p>${T.nightSure}</p>${btn('night', T.yes, 'r')}${btn('night0', T.no)}` : btn('end', T.night, '', '', h && !h.over)) + (inHand ? `<p class="small">${T.busy}</p>` : '')
    return `<div class="sheet"><header><h2>${solo ? T.solo : T.title}</h2>${btn('sheet', T.close, 'plain')}</header>
      <div class="acts">${acts}</div>
      <h3>${T.now}</h3><table><thead><tr><td></td>${T.cols.map((c: string) => `<td>${c}</td>`).join('')}</tr></thead><tbody>${rows.map(({ p, net }) => `<tr><th>${esc(nm(p))}</th><td>${net + p.stacks * 300 - (p.lent ?? 0)}</td><td>${net > 0 ? '+' : ''}${net}</td></tr>`).join('')}</tbody></table>
      ${S.last ? `<h3>${T.last}</h3><table class="old"><tbody>${S.last.rows.map((r: Any) => `<tr><th>${esc(r.name)}</th><td></td><td>${r.net > 0 ? '+' : ''}${r.net}</td></tr>`).join('')}</tbody></table>` : ''}
      <h3>${T.ranks}</h3><ol>${T.list.map((n: string, i: number) => `<li><span>${n}</span><span class="eg">${mini(eg[i])}</span></li>`).join('')}</ol><p>${T.low}</p><p>${T.suits} <span class="eg">${[3, 2, 1, 0].map(suit).join(' &gt; ')}</span></p>
      <p class="langs">${tongues()}</p><p class="credit" lang="en">Card faces: <a href="https://code.google.com/archive/p/vectorized-playing-cards/" target="_blank" rel="noreferrer">Vectorized Playing Cards 1.3</a>, copyright 2011 Chris Aguilar, used under the <a href="https://www.gnu.org/licenses/lgpl-3.0.html" target="_blank" rel="noreferrer">LGPL 3</a>.</p></div>`
  }

  // ------------------------------------------------------------------ keeping the page in step
  // Turns new HTML into the smallest change to what's on screen, so cards slide in once and stay.
  let added: Any[] = []
  function morph(from: Any, to: Any) {
    if (from.nodeType !== to.nodeType || from.nodeName !== to.nodeName) { from.replaceWith(to); added.push(to); return }
    if (from.nodeType === 3) { if (from.data !== to.data) from.data = to.data; return }
    for (const a of [...from.attributes]) if (!to.hasAttribute(a.name) && a.name !== 'open') from.removeAttribute(a.name)
    for (const a of [...to.attributes]) if (from.getAttribute(a.name) !== a.value && !(a.name === 'value' && from.nodeName === 'INPUT')) from.setAttribute(a.name, a.value)
    const old = new Map([...from.childNodes].filter((n: Any) => n.dataset?.k).map((n: Any) => [n.dataset.k, n]))
    let at = from.firstChild
    for (const next of [...to.childNodes] as Any[]) {
      const same: Any = next.dataset?.k ? old.get(next.dataset.k) : at && !at.dataset?.k ? at : null
      if (same) { if (same === at) at = at.nextSibling; else from.insertBefore(same, at); morph(same, next) } else { from.insertBefore(next, at); added.push(next) }
    }
    while (at) { const n = at.nextSibling; at.remove(); at = n }
  }
  // ------------------------------------------------------------------ things moving on the table
  // Where everything was before a change and after it. Whatever moved, slides: chips from your stacks to the
  // cloth, from the cloth to the pot and from the pot to the winner; cards out of the deck and back to it.
  const spot = (e: Any) => { const r = e?.getBoundingClientRect(); return r && { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width } }
  // A place chips can be: where it is, and every chip lying in it.
  const place = (e: Any): Any => e && { at: spot(e), chips: [...e.querySelectorAll('g.c:not(.up1)'), ...e.querySelectorAll('g.c.up1')].map((c: Any) => ({ k: c.dataset.c, e: c, ...spot(c.firstElementChild)! })) } // its body: the pattern on it reaches further in the browser's sums
  const cardsOf = (id: string, box: Any) => [...(id === S.me ? root.querySelectorAll('.me .cards li:not(.gap)') : box?.querySelectorAll('.cards li') ?? [])] as Any[]
  function lie() {
    const h = S?.hand, on: Any = { heap: place(root.querySelector('.pot .heap')), deck: spot(root.querySelector('.deck')) }, has: Any = {}
    for (const p of S.players) {
      const box = root.querySelector(`[data-k="${p.id === S.me ? 'me' : p.id}"]`)
      has[p.id] = p.has
      on[p.id] = { box, lane: spot(box?.querySelector('.lane')), has: place(box?.querySelector('.stock')), fore: place(box?.querySelector('.fore')), bets: place(root.querySelector(`[data-side="${p.id}"]`)), side: new Map(cardsOf(p.id, box).map((l: Any) => [l.dataset.k, !l.firstElementChild.matches('.back') || !!l.querySelector('button')])), cards: new Map(cardsOf(p.id, box).map((l: Any) => [l.dataset.k, spot(l.firstElementChild)])) }
    }
    return { fore: ui.fore as Mix, no: h?.no ?? null, idle: between() && !S.landing, heap: pile(), sides: sides(h).side, just: h?.just, street: h?.street, paid: !!h?.over && !h.over.still, on, has, folded: Object.fromEntries((h?.seats ?? []).map((s: Any) => [s.id, s.folded])), gain: h?.over?.gain ?? {} }
  }
  const calm = matchMedia('(prefers-reduced-motion:reduce)'), air = doc.getElementById('air')!
  let fresh = new Set<Any>(), landed = 0
  // With Reduce Motion on, nothing flies: things fade in where they end up, at the same moments and with the same sounds.
  const move = (e: Any, frames: Any, o: Any) => (calm.matches ? e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, delay: (o.delay ?? 0) + o.duration * 0.4, fill: 'backwards' }) : e.animate(frames, o))
  const hide = (e: Any, ms: number) => ms > 0 && e.animate([{ opacity: 0 }, { opacity: 0 }], { duration: ms })
  // Things move the way they do on a table: whole. What someone picks up is one stack for each colour, and it slides from where
  // it was to where it's going, all at once and never more than one thing after another. What's drawn there already stays
  // hidden until it arrives, so nothing is ever in two places, or in none.
  type Trip = { wait?: number; ms?: number; from?: Any; in?: boolean }
  function toss(from: Any, to: Any, c: Mix, o: Trip = {}) {
    const n = worth(c) ? c.reduce((a, b) => a + b) : 0
    if (!from || !to || !n) return
    const near = (l: Any) => l.at?.fix ?? l.chips?.at(-1)?.w, wait = o.wait ?? 0
    let last0 = 0
    KINDS.forEach((k, j) => {
      if (!c[j]) return
      let end = 0
      const src = (from.chips ?? []).filter((x: Any) => x.k === k), dst = (to.chips ?? []).filter((x: Any) => x.k === k), mine = dst.filter((x: Any) => fresh.has(x.e))
      const w = near(from) ?? near(to) ?? 26, w1 = near(to) ?? w, heapy = !!mine[0]?.e.closest('.heap')
      for (let i = 0, left = c[j]; left > 0 && i < 4; i++, left -= 10) {
        const m = i === 3 ? Math.min(10, left) : Math.min(10, left), side = i * 0.95
        const a = o.from ? { x: o.from.x + (j - 1) * w * 0.5 + side * w, y: o.from.y, w: o.from.w } : src[Math.max(0, src.length - c[j] + i * 10)] ?? { x: from.at.x + (j - 1) * w * 0.7 + side * w, y: from.at.y + w * 0.12, w }
        const b = heapy || o.in ? { x: to.at.x + (j - 1) * w1 * (o.in ? 0.2 : 0.75), y: to.at.y + w1 * 0.1, w: w1 } : mine[i * 10] ?? dst.at(-1) ?? { x: to.at.x + (j - 1) * w1 * 0.9 + side * w1, y: to.at.y + w1 * 0.12, w: w1 }
        const ms = o.ms ?? Math.round(Math.min(820, Math.max(420, 360 + Math.hypot(b.x - a.x, b.y - a.y) * 0.62)))
        if (!calm.matches) {
          air.insertAdjacentHTML('beforeend', stack(k, m, i + 5, '', true))
          const e = air.lastElementChild!, put = (p: Any) => `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) scale(${(p.w / 40).toFixed(3)})`
          e.animate([{ transform: put(a) }, { transform: put(b) }], { duration: ms, delay: wait, easing: 'cubic-bezier(.4,.05,.2,1)', fill: 'both' }).onfinish = () => e.remove()
        }
        end = Math.max(end, wait + ms)
      }
      // A stack pushed into the pot falls over: the chips roll from where it stopped to where they lie.
      for (const x of mine.slice(0, c[j])) {
        fresh.delete(x.e); const svg = x.e.parentNode, shade = svg.firstElementChild
        hide(x.e, end); if (fresh.delete(shade)) hide(shade, end)
        if (heapy && !calm.matches) svg.animate([{ translate: `${to.at.x - x.x}px ${to.at.y - x.y}px` }, { translate: '0 0' }], { duration: 260, delay: end, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'backwards' })
      }
      last0 = Math.max(last0, end)
    })
    const end = last0
    landed = Math.max(landed, end)
    hear(to.at.x)
    // On its own it lands on the cloth. On top of others it clicks.
    const cloth = !o.in && !to.chips?.some((x: Any) => !fresh.has(x.e))
    if (n < 2) clack(end - 20, 0.95, cloth); else clatter(end - 20, end, n, cloth)
    to.due = Math.max(to.due ?? 0, end)
  }
  // The whole pot, or somebody's part of it, pushed over to them just as it lies.
  function shove(from: Any, to: Any, c: Mix, wait: number) {
    if (!from?.at || !to?.at || !worth(c)) return
    const w = from.chips?.[0]?.w ?? 40, w1 = to.chips?.[0]?.w ?? w, ms = 950
    if (!calm.matches) {
      air.insertAdjacentHTML('beforeend', `<div class="heap" style="--w:${w}px;--hw:${spread(c)}em">${heap(c)}</div>`)
      const e = air.lastElementChild as HTMLElement, put = (p: Any, k: number) => `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-50%) scale(${k.toFixed(3)})`
      e.animate([{ opacity: 1 }, { opacity: 1, offset: 0.98 }, { opacity: 0, offset: 0.981 }, { opacity: 0 }], { duration: ms, delay: wait, fill: 'both' }); e.animate([{ transform: put(from.at, 1) }, { transform: put(to.at, w1 / w) }], { duration: ms, delay: wait, easing: 'cubic-bezier(.45,.05,.25,1)', fill: 'both' }).onfinish = () => e.remove()
    }
    // Once it's there, the chips go up into their stacks.
    // Only as many as came: a stack that's drawn anew because it grew was already there.
    let n = 0
    const came = KINDS.flatMap((k, j) => (c[j] ? (to.chips ?? []).filter((x: Any) => x.k === k && fresh.has(x.e)).slice(-c[j]) : []))
    for (const x of came) {
      const shade = x.e.parentNode.firstElementChild, u = 100 / x.w, late = wait + ms - 20, more1 = (n++ % 12) * 14
      hide(x.e, late); hide(shade, wait + ms + 200)
      if (!calm.matches) x.e.animate([{ translate: `${((to.at.x - x.x) * 0.55 + (n % 5 - 2) * 7) * u}px ${((to.at.y - x.y) * 0.5 + (n % 3) * 5) * u}px` }, { translate: '0 0' }], { duration: 330, delay: late + more1, easing: 'cubic-bezier(.3,.6,.3,1)', fill: 'backwards' })
    }
    to.due = wait + ms - 20; hear(to.at.x); landed = Math.max(landed, wait + ms + 420); clatter(wait + 120, wait + ms - 150, 14, true); clatter(wait + ms, wait + ms + 380, 40)
  }
  // Stacks set down out of the case, one after the other.
  function drop(all: Any[], wait = 0) {
    all.forEach((e, i) => {
      const at = wait + i * 130, ms = at + 260
      move(e, [{ opacity: 0, translate: '0 -34px' }, { opacity: 0, translate: '0 -34px', offset: at / ms }, { opacity: 1, offset: Math.min(0.99, (at + 60) / ms) }, { opacity: 1, translate: '0 0' }], { duration: ms, easing: 'cubic-bezier(.3,.2,.4,1)' })
      hear(spot(e)?.x); clatter(ms - 40, ms, 8, true)
    })
  }
  // Cards going back, face down, to whoever has the deck.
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
    const dealing = now.no !== null && now.no !== was.no, cleared = now.no === null && was.no !== null, deck = (cleared ? now.on.deck : was.on.deck) ?? now.on.deck ?? now.on.heap.at
    fresh = new Set(added.flatMap(n => (n.querySelectorAll ? [n, ...n.querySelectorAll('g.c,.stack>ellipse')] : [])).filter(e => e.matches('g.c,.stack>ellipse')))
    landed = 0
    let lag = 0
    if (dealing || cleared) {
      // The old cards go back first, and only then do the new ones come out.
      const old = Object.values(was.on).flatMap((p: Any) => (p?.cards ? [...p.cards.values()] : []))
      if (old.length) { hear(deck.x); muck(old, deck); sweep(60); sweep(330); if (old.length > 14) sweep(560); landed = 620 + old.length * 26; lag = dealing ? 760 : 0 }
      if (dealing) riffle(lag)
    }
    // What someone's stack gained and lost. A chip goes from a person to the pile, from the pile to a person, or from one to the other.
    const own: Any = {}, pot = plus(now.heap, was.heap, -1)
    for (const { id } of S.players) if (was.on[id]?.box && now.on[id] && was.has[id]) own[id] = plus(now.has[id], was.has[id], -1) // not someone who has only just sat down
    const swapped = new Set<string>()
    for (const id in own) {
      const here = was.on[id], there = now.on[id], gone = more(NONE, own[id]), came = more(own[id], NONE), by = id === S.me ? ui.from : null
      const other = worth(gone) && worth(came) && !(worth(least(more(pot, NONE), gone)) || worth(least(more(NONE, pot), came))) ? Object.keys(own).find(x => x !== id && own[x].every((n: number, j: number) => n === -own[id][j])) : ''
      if (now.paid && !was.paid) {
        // Everyone has seen who won, and now the pile goes over to them. What nobody could match goes back the way it came.
        if (worth(came)) shove(was.on.heap, there.has, came, 0)
      } else if (other) {
        // Two people change chips with each other: both hands move at once.
        if (swapped.has(id)) continue
        swapped.add(other)
        toss(here.has, now.on[other].has, gone, { from: by }); toss(was.on[other].has, there.has, came)
      } else {
        // Into the pile, and if there's change, out of it again in the same move.
        const near = id === S.me && !by ? least(was.fore, gone) : NONE
        const into = worth(more(plus(now.sides[id] ?? NONE, was.sides[id] ?? NONE, -1), NONE)) && there.bets ? there.bets : now.on.heap
        if (worth(near)) toss(here.fore, into, near)
        if (worth(gone)) toss(here.has, into, more(gone, near), { from: by })
        if (worth(came)) worth(pot) || worth(gone) || worth(was.heap) ? toss(was.on.heap.chips.length ? was.on.heap : now.on.heap, there.has, came, { wait: worth(gone) ? 260 : 0 }) : drop([...there.box.querySelectorAll('.stock .stack')].filter((e: Any) => [...e.querySelectorAll('g.c')].some((c: Any) => fresh.has(c))))
      }
      const ahead = id === S.me && !worth(gone) && !worth(came) && !ui.laid ? plus(now.fore, was.fore, -1) : NONE
      if (worth(more(ahead, NONE))) toss(here.has, there.fore, more(ahead, NONE), { ms: 320 })
      if (worth(more(NONE, ahead))) toss(here.fore, there.has, more(NONE, ahead), { ms: 260 })
      if (now.folded[id] && !was.folded[id] && !dealing) { hear(there.at?.x ?? spot(there.box)?.x); muck([...here.cards.values()], deck); sweep(60); flick(470) }
    }
    // The next card comes, and what stood on the sides goes into the heap it was already touching.
    if (!now.paid && !dealing && !cleared) for (const id in was.sides) if (!now.sides[id] && was.on[id]?.bets) toss(was.on[id].bets, now.on.heap, was.sides[id], { ms: 300 })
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
        if (!a || !z || li.dataset.at) continue
        const far = Math.hypot(a.x - z.x, a.y - z.y) > 1.5, flip = before != null && before !== up
        if (!far && !flip) continue
        const at = (p: number, d: number) => `translate(${((a.x - z.x) * p).toFixed(1)}px,${((a.y - z.y) * p).toFixed(1)}px) scale(${(1 + (a.w / z.w - 1) * p).toFixed(3)}) perspective(800px) rotateY(${d}deg)`, ms = flip ? 560 : 420
        if (flip && !calm.matches) {
          const c = +k.slice(1), red = (c & 3) === 1 || (c & 3) === 2
          li.insertAdjacentHTML('beforeend', `<span class="card old ${before ? (red ? 'r' : 'k') : 'back'}">${before ? face(c) : back}</span>`)
          li.lastElementChild!.animate([{ opacity: 1 }, { opacity: 1 }], { duration: ms / 2 }).onfinish = (x: Any) => x.target.effect.target.remove()
          for (const e of [...li.children].slice(0, -1)) hide(e, ms / 2)
        }
        move(li, flip ? [{ transform: at(1, 0), easing: 'ease-in' }, { transform: at(0.5, 90), offset: 0.499, easing: 'linear' }, { transform: at(0.5, -90), offset: 0.5, easing: 'ease-out' }, { transform: at(0, 0) }] : [{ transform: at(1, 0) }, { transform: at(0, 0) }], { duration: ms, easing: flip ? 'linear' : 'cubic-bezier(.3,.7,.3,1)' })
        landed = Math.max(landed, ms); if (flip) { hear(z.x); flick(ms * 0.55 + Math.random() * 90) }
      }
    }
    let n = 0, last = 0
    for (const e of added.flatMap(n => (n.querySelectorAll ? [n, ...n.querySelectorAll('.cards li')] : []))) {
      if (!e.matches('.cards li:not(.gap)')) continue
      if (turned.has(e)) continue
      const at = e.dataset.at && +e.dataset.at + lag, c = e.firstElementChild, me = spot(e)!, id = e.closest('.rival')?.dataset.k ?? S.me
      if (at) {
        const mine4 = e.querySelector('button'), from = { transform: `translate(${deck.x - me.x}px,${deck.y - me.y}px) rotate(-50deg) scale(${Math.min(1, deck.w / me.w).toFixed(2)})`, opacity: 0 }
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
    // A number counts the chips it lies next to, so it changes when they arrive and not before.
    const nums = [...S.players.map((p: Any) => [now.on[p.id]?.box?.querySelector('.own .n,.purse .n'), was.has[p.id] && worth(was.has[p.id]), worth(now.has[p.id]), now.on[p.id]?.has?.due]), [root.querySelector('.sum span'), worth(was.heap), worth(now.heap), now.on.heap?.due]] as Any[]
    for (const [e, a, z, at] of nums) {
      if (e && a != null && z > a && at) { const run = (e.dataset.run = String(performance.now())); e.textContent = a; setTimeout(() => { if (e.dataset.run === run) { e.textContent = z; delete e.dataset.run } }, at) }
    }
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
  function draw() {
    T = W[lang]
    doc.documentElement.lang = lang
    const seated = S?.me && S.players.some((p: Any) => p.id === S.me), t = doc.createElement('div')
    t.innerHTML = !S ? (key || solo ? `<main class="cloth door"><p class="patch">${ui.slow ? T.opening : ''}</p></main>` : title()) : seated ? table() : outside()
    const was = ui.lie && Object.assign(ui.lie, { on: lie().on })
    const own = ui.own
    added = []
    morph(root, Object.assign(t, { id: 'app' }))
    if (over0) { const b = slotOf(over0.col); if (b) paint(b, over0.n = Math.min(over0.n ?? 1, count0(b))); else over0 = null }
    if (seated) for (const e of root.querySelectorAll('.lane') as Any) snug(e)
    const lies = seated ? lie() : null
    // If a movement ever goes wrong, the table itself must still be right.
    if (was && lies && !doc.hidden) { try { rest(settle(was, lies).cards, was) } catch (e) { console.error(e) } ui.from = null }
    // Sitting down: your chips come out of the case.
    else if (seated && !doc.hidden) for (const b of root.querySelectorAll('.stock')) drop([...b.querySelectorAll('.stack')].filter(e => added.some(n => n.contains(e))), 150)
    ui.lie = lies
    if (peel) bend(peel.p)
    if (seated) settled()
    if (box.open && S?.hand && !S.hand.over && ui.sheet !== S.hand.no) box.close()
    if (box.open && S) { const d = doc.createElement('dialog'); d.id = 'box'; d.innerHTML = sheet(); morph(box, d) }
    const live = !!(seated && !S.hand?.just && waiting().includes(S.me))
    doc.title = live ? '● ' + task() : T.title
    // A button that has only just appeared takes no taps for a moment, so nobody presses it by accident.
    const now = performance.now(), bar = `${S?.hand?.street ? S.hand.n : ''} ${ui.skip} ${[...root.querySelectorAll('.keys [data-k]')].map((b: Any) => b.dataset.k.replace(/^(call|raise|check)$/, 'go').replace(/^(push|fold)$/, 'side'))}`
    if (bar !== ui.bar) { ui.bar = bar; ui.fresh = now; ui.mine = !!own; for (const b of root.querySelectorAll('.keys>*')) b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out" }) }
    if (live && !wasMine) navigator.vibrate?.(60) // silent: nothing rings at a real table when it's your turn
    wasMine = live
    clearTimeout(soon)
    const still0 = S && `${S.v} ${S.hand?.just?.id} ${!!S.landing}`
    if (still0 !== ui.stand) { ui.stand = still0; ui.quiet = now }
    const next = Math.min(...[...Object.values(S?.skipIn ?? {}), ui.quiet + 7050, 0].map(Number).filter(n => n > now && n < now + 6e5))
    if (next < Infinity) soon = setTimeout(draw, next - now + 60)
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
    const raw = atob(doc.getElementById('tape')!.textContent!), buf = Uint8Array.from(raw, c => c.charCodeAt(0)).buffer
    tape = await new Promise((yes, no) => audio.decodeAudioData(buf, yes, no))
    const d = tape.getChannelData(0)
    let i = 0
    while (i < d.length && Math.abs(d[i]) < 0.35) i++
    zero = i / tape.sampleRate - 0.05
  }
  // Nothing at a real table sounds the same twice. There are many recordings of every kind of knock, they come in a new order
  // each time, and each is played a little faster or slower, brighter or duller, louder or softer, from where it happens on the table.
  const CUTS: Any = JSON.parse(doc.getElementById('tape')!.dataset.cuts!), bags: Any = {}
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
  // The table right after someone's move, before the turn passes on.
  function acted(a: Any, did: Any): Any {
    return { ...a, options: null, skipIn: {}, deal: false, players: a.players.map((p: Any) => (p.id === did.id ? { ...p, chips: p.chips - worth(did.c) + worth(did.back), has: plus(plus(p.has, did.c, -1), did.back) } : p)), hand: { ...a.hand, pot: plus(plus(a.hand.pot, did.c), did.back, -1), just: did, turn: null, next: null, fresh: false, high: Math.max(a.hand.high, did.bet), by: did.k === 'bet' || did.k === 'raise' ? did.id : a.hand.by, seats: a.hand.seats.map((x: Any) => (x.id === did.id ? { ...x, last: did, bet: did.bet, put: plus(plus(x.put ?? NONE, did.c), did.back, -1), ...(did.k === 'fold' ? { folded: true, ...(did.id === a.me ? {} : { up: [], hidden: 0 }) } : {}) } : x)) } }
  }
  function play(m: Any) {
    const a = newest?.hand, b = m.hand, same = a && b && a.no === b.no
    const still = { options: null, pay: null, skipIn: {}, deal: false, landing: true }
    // Nobody decided anything: chips were changed, or someone's connection came or went.
    if (same && a.n === b.n && a.street === b.street && a.due === b.due && !!a.over === !!b.over) { newest = m; if (beat) steps[steps.length - 1] = [m, 0, steps.at(-1)?.[2]]; else { S = m; draw() } return }
    // Not looking, a new hand, or something missed: go straight to how things are.
    if (doc.hidden || !same || a.over || b.street > a.street + 1 || b.n > a.n + 2) {
      clearTimeout(beat); steps = []
      // A new hand: the whites go in, the old cards go back, the new ones come round, and nothing is asked of anyone before they've landed.
      if (newest && !doc.hidden && !same && b?.changed?.length && !b.street) {
        const has = Object.fromEntries(newest.players.map((p: Any) => [p.id, p.has]))
        for (const { id, change: x } of b.changed) if (has[id] && has[x.who]) { has[id] = plus(plus(has[id], x.give, -1), x.get); has[x.who] = plus(plus(has[x.who], x.get, -1), x.give) }
        steps.push([{ ...newest, ...still, players: newest.players.map((p: Any) => ({ ...p, has: has[p.id], chips: worth(has[p.id]) })) }, 1100])
      }
      if (newest && !doc.hidden && !same && b && !b.street && !b.over) steps.push([{ ...m, ...still }, 500 + b.seats.length * 4 * DEAL + 640 + (a ? 760 : 0)])
    } else {
      const did = b.did, gone = b.seats.filter((s: Any) => !s.folded)
      // The table as it was before the pile went to anyone.
      let last = newest
      if (a.street > 0 && did && b.n > a.n) steps.push([(last = acted(newest, did)), did.allin ? 1700 : PACE[did.k] - (did.id === m.me ? 250 : 0)])
      const kept = { ...m, ...still, players: m.players.map((p: Any) => { const x = last.players.find((q: Any) => q.id === p.id); return x ? { ...p, chips: x.chips, has: x.has } : p }) }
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
    const [m, ms] = steps.shift()!
    S = m
    // Between two moves the light still passes from one person to the other.
    const hold = ms || (steps.length ? 550 : 0)
    beat = hold ? setTimeout(() => { beat = 0; next() }, steps.length > 3 ? hold * 0.6 : hold) : 0
    draw()
  }

  // ------------------------------------------------------------------ talking to the table
  let ws: Any = null, tries = 0, dead: Any = 0, deadAt = 0
  // What you said last, until the table has answered. If the line breaks in between, it's said again on the next one. Each has a name of
  // its own, so the table never does it twice.
  let asking: Any = null
  // Lines break all the time and are back at once: a phone changes masts, the server is replaced. That's nobody's business unless it lasts.
  const PATIENCE = 2000, lost = () => !online && performance.now() - ui.gone > PATIENCE
  const tell = (m: Any) => {
    asking = { ...m, i: Math.random().toString(36).slice(2), at: performance.now() }
    ui.sent = true
    if (ws?.readyState === 1) ws.send(JSON.stringify(asking))
    draw()
    check(2500) // an answer has to come back, or the line is dead and the table says so
  }
  function connect() {
    if ((!key && !solo) || (ws && ws.readyState < 2)) return
    const w: Any = (ws = solo ? (window as Any).solo(() => keep.get('solo' + as0), (t: string) => keep.set('solo' + as0, t)) : new WebSocket(`${location.protocol === 'http:' ? 'ws' : 'wss'}://${location.host}/ws/${key}?me=${token}`))
    setTimeout(() => { if (w.readyState === 0) w.close() }, 8000)
    w.onmessage = (e: MessageEvent) => {
      clearTimeout(dead); dead = 0
      const m = JSON.parse(e.data)
      if (m.hi) return
      if (m.held) { ui.held = m.held; if (S?.hand) draw(); return }
      if (m.look) { ui.looks[m.look.id] = m.look; if (S?.hand) draw(); return }
      if (m.no) { ui.err = m.no; ui.sent = false; asking = null; return }
      const t = performance.now(), again = !online
      online = true; tries = 0
      if (asking && (m.got === undefined || m.got === asking.i || (again && t - asking.at > 15e3))) asking = null
      else if (asking && again) w.send(JSON.stringify(asking))
      remember(m)
      for (const k in m.skipIn) m.skipIn[k] += t
      if (m.me) Object.assign(ui, { err: '', claim: '' })
      ui.sent = !!asking
      if (m.news && m.news.n !== seenNews) {
        const say = seenNews && m.news.who !== m.me && T.news[m.news.k]
        seenNews = m.news.n
        if (say) { const p = m.players.find((p: Any) => p.id === m.news.who); ui.note = say(p ? nm(p) : ''); setTimeout(() => { ui.note = ''; draw() }, 4500) }
      }
      play(m)
      wake()
    }
    w.onclose = (e: CloseEvent) => {
      if (w !== ws) return
      if (e.code === 4404) return nowhere()
      cut()
      setTimeout(connect, tries++ ? Math.min(5000, 150 * 2 ** tries) : Math.random() * 120)
    }
  }
  const cut = () => { if (online) { ui.gone = performance.now(); setTimeout(draw, PATIENCE + 50) } online = false }
  // There is no such room, or not any more. So you're at the title screen, and it says so.
  function nowhere() {
    keep.set('rooms' + as0, JSON.stringify(rooms().filter(r => r.key !== key)))
    clearTimeout(beat); steps = []; beat = 0; newest = null
    ws = null; key = ''; S = null; online = false; asking = null; Object.assign(ui, { err: 'gone', sent: false, lie: null }); if (box.open) box.close()
    history.replaceState(null, '', '/' + location.search)
    draw()
  }
  function remember(m: Any) {
    if (!m.me || !key || location.protocol === 'file:') return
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
  addEventListener('offline', () => check(1200))
  let lock: Any = null
  const wake = async () => {
    if (!S?.me || doc.visibilityState !== 'visible' || (lock && !lock.released)) return
    lock = { released: false } // stands in while the browser answers
    try { lock = await (navigator as Any).wakeLock.request('screen') } catch { lock = null }
  }
  doc.addEventListener('visibilitychange', () => { if (doc.visibilityState === 'visible') { tries = 0; connect(); check(2500); wake(); if (audio?.state !== 'running') audio?.resume().catch(() => {}) } })

  const at = () => ({ no: S.hand?.no, n: S.hand?.n }), fades: Any = {}, soft = (k: string, v: Any, ms: number) => { ui[k] = v; draw(); clearTimeout(fades[k]); fades[k] = setTimeout(() => { ui[k] = ''; draw() }, ms) }
  const shout = (m: Any) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)) }
  // What's between your fingers, column by column. Given only as amounts, it comes off the last column first.
  // Part of it may already lie in front of you.
  const hold = (bag: Mix, lift?: Lift, fore: Mix = least(ui.fore, bag)) => { ui.own = true; Object.assign(ui, { bag, fore, lift: lift ?? lifts(plus(mine(), fore, -1), plus(bag, fore, -1)), x: worth(bag) }); navigator.vibrate?.(8); shout({ t: 'hold', x: bag }); draw() }
  const busy = () => performance.now() < still
  const mine = () => S.players.find((p: Any) => p.id === S.me).has as Mix, black = () => S.hand?.street !== 1
  // The chips still missing for the call: the outlines in front of you.
  const lacks = (n = Math.max(0, (S.options?.call ?? 0) - ui.x), left = plus(mine(), ui.bag, -1)) => { return exact(left, n, black()) ?? exact([99, 99, 99], n, black())! }
  const open = (page: string) => { ui.end = ui.go = false; ui.page = page; ui.sheet = S.hand?.over ? 0 : S.hand?.no; box.innerHTML = sheet(); box.className = 'book'; if (!box.open) box.showModal(); box.scrollTop = 0 }
  // A peek. Your hidden cards stay where they are, face down, and their near edges come up together. Do it again
  // and they drop. The others see that you're looking, as they would.
  const faces = () => (S.hand?.seats.find((s: Any) => s.id === S.me)?.down ?? []) as number[], looking = (on: boolean) => shout({ t: 'look', i: on ? faces().map((_, i) => i) : [] })
  function peek() {
    const fresh = ui.unseen != null && ui.unseen >= 0
    ui.up = fresh || !ui.up; learn('look')
    if (fresh) { keep.set('seen', `${S.hand.no}.${ui.unseen}`); ui.unseen = -1 }
    looking(ui.up); flick(0); draw()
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
    hold(plus(rest, one(k), m), { ...ui.lift, [col]: m })
  }
  const go: Any = {
    mark(c: string, b: Any) { const n = +c, on = ui.sel.includes(n); if (!on && ui.sel.filter((x: Any) => x != null).length > 1) return b.animate([{ translate: '0 0' }, { translate: '0 -9px', offset: 0.45 }, { translate: '0 0' }], { duration: 240 }); ui.sel = on ? ui.sel.filter((x: number) => x !== n) : [...ui.sel, n]; ui.own = true; flick(0); draw() },
    choose() { tell({ t: 'pick', cards: ui.sel, ...at() }) },
    peek,
    fold: () => tell({ t: 'act', move: { k: 'fold' }, ...at() }),
    check: () => tell({ t: 'act', move: { k: 'check' }, ...at() }),
    // Chips you've already put forward count towards the call, and the rest is counted out of your stacks.
    call() { const o = S.options, rest = ui.x && exact(plus(mine(), ui.bag, -1), o.call - ui.x, black()); tell({ t: 'act', move: { k: 'call', ...(rest ? { c: plus(rest, ui.bag) } : {}) }, ...at() }) },
    wait() {}, // what you'll owe is already there, but it isn't your turn yet
    // A touch on the empty spots brings what's missing.
    fill() { const n = S.options.call - worth(ui.fore), left = plus(mine(), ui.fore, -1), c = lacks(n, left); if (n > 0) c.every((n, i) => n <= left[i]) ? hold(plus(ui.fore, c), {}, plus(ui.fore, c)) : (root.querySelector('.keys [data-do=swap]') as Any)?.click() },
    // Up and down on the keyboard: one more, one fewer.
    add(k: string, b: Any) { if (S.options && !busy()) grabbed(b, (ui.lift[b.dataset.col] ?? 0) + Math.max(1, ui.x < S.options.call ? lacks()[KINDS.indexOf(k)] : 1)); else hop(b) },
    // One of them comes back to your stack.
    unfore(k: string) { hold(plus(ui.bag, one(k), -1), ui.lift, plus(ui.fore, one(k), -1)); clack(60, 0.8) },
    take(k: string) { const n = ui.bag[KINDS.indexOf(k)]; if (n) hold(plus(ui.bag, one(k), -1)) },
    // All in, or as much as anyone could still match. It's one thing to say, so it's one press.
    push() { const s = S.hand.seats.find((s: Any) => s.id === S.me); for (let n = S.options.max - s.bet; n > 0; n--) { const c = exact(mine(), n, black()); if (c) return tell({ t: 'act', move: n > S.options.call ? { k: 'raise', to: s.bet + n, c } : { k: 'call', c }, ...at() }) } },
    raise() { learn('bet'); tell({ t: 'act', move: { k: 'raise', to: S.hand.seats.find((s: Any) => s.id === S.me).bet + ui.x, c: ui.bag }, ...at() }) },
    swap(what: string) { const [k, who] = what.split(' '); hold(NONE); tell({ t: 'swap', k: +k, with: who }) },
    reset() { box.close(); tell({ t: 'reset' }) }, deal: () => tell({ t: 'deal', v: S.v }),
    skip: (id: string) => (ui.skip === id ? tell({ t: 'skip', id, ...at() }) : soft('skip', id, 4000)), claim: (id: string) => tell({ t: 'claim', id }), ask(id: string) { ui.err = !id && S.players.some((p: Any) => p.name === ui.draft.trim()) ? 'taken' : ''; ui.claim = id; draw() }, remove: (id: string) => tell({ t: 'remove', id }),
    away(on: string) {
      box.close()
      if (on && S.hand && !S.hand.over && S.hand.seats.some((s: Any) => s.id === S.me && !s.folded)) soft('note', T.restAfter, 4500)
      tell({ t: 'away', on: !!on })
    },
    end() { ui.end = true; draw(); box.querySelector('[data-do=night]')?.scrollIntoView({ block: 'center' }) }, night() { ui.end = false; box.close(); tell({ t: 'night' }) }, night0() { ui.end = false; draw() },
    sheet() { if (box.open) box.close(); else open('menu') },
    lang(l: Any) { lang = l; keep.set('lang' + slot, l); draw(); if (box.open) box.innerHTML = sheet() },
    // The link is the room. A phone asks whom to send it to. Where it can't, the link is copied and the button says so.
    async invite() {
      const url = location.origin + '/t/' + key
      if (navigator.share && matchMedia('(pointer:coarse)').matches) try { return await navigator.share({ title: T.title, url }) } catch (e) { if ((e as Error).name === 'AbortError') return }
      if (await copy(url)) soft('copied', '1', 2400); else prompt(T.invite, url)
    },
    notme() { box.close(); tell({ t: 'notme' }) },
    leave(sure: string) {
      if (S?.needed && !solo && !sure) { ui.go = true; draw(); box.querySelector('[data-do=stay]')?.scrollIntoView({ block: 'nearest' }); return }
      // The table hears it first. If it can't, it finds out by itself that you've gone.
      const w = ws, off = () => location.assign('/' + location.search); ws = null
      if (w?.readyState !== 1) return off()
      w.onmessage = null; w.onclose = off; setTimeout(off, 1000)
      if (S?.me && !solo) w.send('{"t":"leave"}')
      w.close()
    },
    stay() { ui.go = false; draw() },
    room: (k: string) => location.assign(`/t/${k}${location.search}`), solo: () => location.assign('/solo' + location.search),
    async fresh() {
      ui.sent = true; ui.err = ''; draw()
      const r: Any = await fetch('/rooms', { method: 'POST' }).then(r => r.json()).catch(() => ({ no: 'net' }))
      if (r.key) return go.room(r.key)
      ui.sent = false; ui.err = r.no; draw()
    },
  }
  // Browsers inside chat apps often refuse the new way of copying and still know the old one.
  async function copy(text: string) {
    try { await navigator.clipboard.writeText(text); return true } catch {}
    const e = doc.createElement('textarea'), on = box.open ? box : doc.body
    e.value = text; e.readOnly = true; e.style.cssText = 'position:fixed;top:0;opacity:0;user-select:text;-webkit-user-select:text'; on.append(e); e.select(); e.setSelectionRange(0, text.length)
    try { return doc.execCommand('copy') } catch { return false } finally { e.remove() }
  }
  doc.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest('[data-do]:not(form)') as HTMLButtonElement | null
    if (e.target === box) return box.close()
    if (b?.closest('.keys') && (busy() || (/^(deal|skip|choose|fold|check|call|push|raise|away|swap)$/.test(b.dataset.do!) && performance.now() - ui.fresh < 350 && !ui.mine))) return
    if (moved) { moved = false; return } // that was the end of a drag, not a tap
    if (b && !b.disabled && ui.why) { ui.why = ''; if (b.dataset.do !== 'add') draw() }
    if (b?.matches('.slot') && e.detail) return // fingers and mouse have their own way with chips, below
    if (b && !b.disabled && !(b.dataset.do === 'peek' && e.detail)) go[b.dataset.do!](b.dataset.arg, b)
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
  }
  function curl(e: PointerEvent) {
    if (!peel || e.pointerId !== peel.id) return
    const up = peel.y - e.clientY
    if (!peel.on) {
      if (Math.abs(up) < 5) return
      peel.on = true; flick(0)
      if (ui.unseen != null && ui.unseen >= 0) { keep.set('seen', `${S.hand.no}.${ui.unseen}`); ui.unseen = -1; draw() } // the new card is picked up with the others
      learn('look'); looking(true)
    }
    peel.up = up
    bend(peel.p = Math.max(0, Math.min(1, peel.from + up / peel.tall)))
  }
  const flat = (e: PointerEvent, off = false) => {
    const g = peel
    if (!g || e.pointerId !== g.id) return
    peel = null; bend(null)
    if (!g.on) return void (off || peek())
    const stay = g.from ? off || g.p > 0.65 : false
    if (stay !== !!ui.up) { ui.up = stay; draw() }
    looking(stay)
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
  type Offer = { at: string; ok: boolean; say: string; act?: () => void; why?: string; get?: Mix }
  // What you'd get for them, from what's really there. When it could be more than one thing, it's what you're shortest of.
  function trade(c: Mix, has: Mix) {
    if (c.filter(n => n).length !== 1) return
    const [k, r, w] = c, own = plus(mine(), c, -1), all: { get: Mix; by: number[] }[] = [] // by: which of SWAPS, one after the other
    const times = (k: number, n: number) => Array(n).fill(k) as number[]
    if (k) { all.push({ get: [0, 5 * k, 0], by: times(0, k) }); if (k === 1) all.push({ get: [0, 4, 10], by: [0, 1] }) }
    if (r) { all.push({ get: [0, 0, 10 * r], by: times(1, r) }); if (r % 5 === 0) all.push({ get: [r / 5, 0, 0], by: times(3, r / 5) }) }
    if (w && w % 10 === 0) all.push({ get: [0, w / 10, 0], by: times(2, w / 10) })
    const short = (get: Mix) => Math.min(...get.map((n, i) => (n ? own[i] / [4, 8, 20][i] : 9)))
    return all.filter(x => x.get.every((n, i) => has[i] >= n)).sort((a, b) => short(a.get) - short(b.get))[0]
  }
  // Somebody else gets what you carry. The pile gets that and what you'd already taken.
  function offers(c: Mix, whole: Mix): Offer[] {
    const o = S.options, h = S.hand, sum = worth(c), s = h?.seats.find((s: Any) => s.id === S.me), me = S.players.find((p: Any) => p.id === S.me), pic = (c: Mix) => KINDS.map((k, i) => (c[i] ? `${c[i]} ${stack(k, 1, 4)}` : '')).filter(Boolean).join(' ')
    const swap = (at: string, has: Mix, by: string): Offer | null => { const t = trade(c, has); return t ? { at, ok: true, get: t.get, say: `${T.change} ${pic(c)}<i>→</i>${pic(t.get)}`, act() { for (const k of t.by.slice(0, -1)) shout({ t: 'swap', k, with: by }); tell({ t: 'swap', k: t.by.at(-1), with: by }) } } : null }
    const why = c.filter(n => n).length > 1 ? T.oneKind : c[2] % 10 ? T.ten : T.noChange
    const out: Offer[] = S.players.filter((p: Any) => p.id !== S.me).map((p: Any) => {
      if (p.chips < 1 && (between() || !h.seats.some((x: Any) => x.id === p.id && !x.folded))) return sum < me.chips ? { at: p.id, ok: true, say: T.lend(sum + U), act: () => tell({ t: 'lend', to: p.id, c }) } : { at: p.id, ok: false, say: '' }
      return swap(p.id, p.has, p.id) ?? { at: p.id, ok: false, say: '', why }
    })
    let pot: Offer | null = null
    if (o) {
      const { most, why: no } = limit(whole[0] ? 'k' : 'w'), sum = worth(whole), to = s.bet + sum
      pot = sum < o.call && sum < me.chips ? null : sum > most ? { at: 'pot', ok: false, say: no } : { at: 'pot', ok: true, say: sum === me.chips ? `${T.allin} ${sum}${U}` : sum === o.call ? `${T.call} ${sum}${U}` : h.high ? T.raiseTo(to + U, h.high + U, to - h.high + U) : T.betGo(sum + U), act: () => tell({ t: 'act', move: sum === o.call ? { k: 'call', c: whole } : { k: 'raise', to, c: whole }, ...at() }) }
      pot ??= { at: 'pot', ok: false, say: T.short(o.call - sum + U) } // on your turn the pile is for putting in, and for nothing else
    } else if (h && !h.over) pot = swap('pot', h.pot, 'pot') ?? { at: 'pot', ok: false, say: h.turn ? esc(T.turn(who(h.turn))) : '' }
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
    const has = plus(S.players.find((p: Any) => p.id === S.me).has, ui.fore, -1)
    box.setAttribute('style', shape(get ? plus(has, get) : has, ui.most))
    if (get) KINDS.forEach((k, j) => {
      let left = get[j]; const cols = [...box.querySelectorAll(`.slot[data-arg="${k}"]`)] as Any[], top = cols.at(-1), r = has[j] - (cols.length - 1) * HIGH10
      if (top && left && r < HIGH10) { const n = Math.min(HIGH10, r + left); top.querySelector('svg').insertAdjacentHTML('beforeend', `<g class="soon">${hollow(k, r, n, cols.length + 2, ' data-aim')}</g>`); left -= n - r }
      const next = box.children[j] // each colour has its place, and a new stack of it stands last in there
      for (; left > 0; left -= HIGH10) { const pic = `<span class="soon">${partly(k, 0, Math.min(HIGH10, left), 3, ' data-aim')}</span>`; top || next?.matches('span') ? next.insertAdjacentHTML('beforeend', pic) : next ? next.insertAdjacentHTML('beforebegin', pic) : box.insertAdjacentHTML('beforeend', pic) }
    })
  }
  function announce(g: Any, over = true) {
    const l = g.offers as Offer[], to = g.to as Offer | null
    for (const p of S.players) {
      const o = l.find(o => o.at === p.id && o.ok), box = p.id === S.me ? root.querySelector('.purse .stock') : placeOf(p.id)?.querySelector('.own .stock')
      if (!box) continue
      if (p.id === S.me) coming(box, over && to?.get ? to.get : null)
      else if (o || g.shown) { const on = over && to === o; box.innerHTML = stock(p.has, on && o?.get ? lifts(p.has, o.get) : {}, false, over && o ? g.c : NONE); box.classList.toggle('here', !!on) }
    }
    const pot = l.find(o => o.at === 'pot' && o.ok), h = root.querySelector('.pot .heap') as Any, mine = S.options && wide.matches && root.querySelector(`[data-k="side${S.me}"]`) as Any
    if (mine) { const s = S.hand.seats.find((s: Any) => s.id === S.me), at = ui.bag, x = ui.x; if (over && pot) { ui.bag = g.all; ui.x = worth(g.all) } mine.innerHTML = staked(s, S.hand, 1e9).replaceAll('class="ghost"', over ? 'class="ghost" data-aim' : 'class="ghost"'); ui.bag = at; ui.x = x; mine.classList.toggle('here', !!(over && to && to === pot)) }
    else if (h && S.hand && (pot || g.shown)) { h.innerHTML = heap(sides(S.hand).heap, over && pot ? g.c : NONE); h.classList.toggle('here', !!(over && to && to === pot)) }
    // In front of you it shows on the very spot, on top of what's there, and the number says what would lie there then.
    const f = l.find(o => o.at === 'fore' && o.ok), spot = root.querySelector('.me .spot') as Any, on = !!(over && f && to === f)
    if (spot && (f || g.shown)) {
      const put = g.kind === 'fore' && over ? plus(ui.fore, g.c, -1) : ui.fore, want = (over && f ? (ui.asked as Mix).map((n, i) => Math.max(n, g.c[i])) : ui.asked) as Mix, html = laid(put, want, on ? worth(put) + worth(g.c) : Math.max(ui.owe, worth(put)), over ? ' data-aim' : '')
      const mat = spot.querySelector('.need0')
      if (mat) mat.innerHTML = html; else if (over) spot.insertAdjacentHTML('beforeend', `<div class="need0 fore brief">${html}</div>`)
      if (!over) spot.querySelector('.brief')?.remove()
      spot.classList.toggle('here', on)
    }
    g.air?.classList.toggle('quiet', on)
    g.shown = over
    g.air?.classList.toggle('low', !!(over && to?.get))
    const t = g.air?.querySelector('.tag'); if (t && over) t.innerHTML = to?.say || `${worth(g.c)}`
  }
  function lift0(g: Any, c: Mix) {
    let at = 0
    const cols = KINDS.flatMap((k, j) => Array.from({ length: Math.ceil(c[j] / 10) }, (_, i) => `<span style="left:${((at++) * 0.94).toFixed(2)}em">${stack(k, Math.min(10, c[j] - i * 10), i + 5, '', true)}</span>`)).join('')
    air.insertAdjacentHTML('beforeend', `<div class="hold" style="font-size:${g.w}px">${cols}<b class="tag" style="left:${(at * 0.47).toFixed(2)}em">${worth(c)}</b></div>`)
    g.air = air.lastElementChild; g.air.style.marginLeft = `${-at * 0.47 * g.w}px`
    g.offers = offers(c, g.all ?? c); announce(g)
  }
  function carry(e: PointerEvent) {
    const g = grip, x = e.clientX, y = e.clientY - (e.pointerType === 'mouse' ? 0 : 38)
    if (g.kind === 'fold') { for (const c of mineAll()) c.style.translate = `${e.clientX - g.x}px ${e.clientY - g.y}px`; g.far = g.y - e.clientY > g.b.offsetHeight * 0.75; return flag(g.far ? 'fold' : 'cards') }
    g.at = { x, y, w: g.w }
    g.air.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`
    if (g.kind === 'deck') return flag('deck')
    const had = g.to?.at
    g.to = g.not = null
    // Over your own chips it always means: back.
    const own = root.querySelector('.purse')!.getBoundingClientRect()
    g.home = e.clientY > own.top - 6 && e.clientX > own.left - 20
    for (const o of g.offers as Offer[]) {
      const el = placeOf(o.at), boxes = (o.at === 'pot' ? (wide.matches ? [...root.querySelectorAll('.pot .heap,.pot .side.b,.pot .words')] : [el]) : o.at === 'fore' ? [...root.querySelectorAll('.me .lane,.me .hand')] : [...(el?.querySelectorAll('.who,.cards,.lane') ?? [])]).filter(Boolean).map((e: Any) => e.getBoundingClientRect()), pad = o.at === 'pot' ? (wide.matches ? 14 : 2) : 10, into = !g.home && boxes.some((r: Any) => x > r.left - pad && x < r.right + pad && y > r.top - pad && y < r.bottom + pad)
      if (into && !g.to) { if (o.ok) g.to = o; else g.not ??= o }
    }
    if (g.to?.at !== had || !root.querySelector('[data-aim]')) announce(g) // also when the table was drawn anew meanwhile
    flag('chip')
  }
  function take(e: PointerEvent) {
    moved = false
    const b = e.button || grip ? null : ((e.target as HTMLElement).closest('.slot,.fore button,[data-do=mark],button.deck,.me .pub') as HTMLElement | null)
    const kind = !b ? '' : b.matches('.slot') ? 'chip' : b.dataset.do === 'unfore' ? 'fore' : b.dataset.do === 'mark' ? 'card' : b.matches('.deck') ? 'deck' : 'fold'
    if (!b || ui.sent || !online || busy() || (kind === 'fold' && !S.options)) return
    grip = { b, id: e.pointerId, x: e.clientX, y: e.clientY, low: e.clientY, k: b.dataset.arg, kind, mouse: e.pointerType === 'mouse' }
    if (kind !== 'chip') return
    const up = lift1(b), o = S.options, s = b.querySelector('.stack')!.getBoundingClientRect(), owed = o && ui.x < o.call ? Math.min(count0(b) - up, lacks()[KINDS.indexOf(grip.k)]) : 0
    // Under a finger you can't see what you point at, so there it starts with the chip you'd want first: what's still missing for the
    // call, or just the next one. Slide down the stack for more, back up for fewer.
    grip.taken = !grip.mouse && up && e.clientY < feet(b).foot - s.width * ((count0(b) - up) * RISE / 100 + 0.62)
    if (grip.mouse && !over0) over0 = { col: b.dataset.col, n: null, open: true }
    grip.first = grip.n = grip.taken ? up : grip.mouse ? able(b, deep(b, e.clientY)) : able(b, Math.min(count0(b), up + (owed || 1))); if (over0) over0.n = grip.n
    paint(b, grip.n)
  }
  function pull(e: PointerEvent) {
    const g = grip
    if (!g || e.pointerId !== g.id) return
    if (!g.on) {
      const dx = e.clientX - g.x, dy = e.clientY - g.y
      if (g.kind === 'chip' && !g.mouse) {
        // Down the stack for more, back up for fewer. Away from it, and they come along.
        if (!g.taken) { const m = able(g.b, Math.min(count0(g.b), g.first + Math.max(0, Math.trunc(dy / SLIDE)))); if (m !== g.n) { g.n = m; paint(g.b, m) } }
        if (g.taken ? Math.hypot(dx, dy) < 8 : dy > -14 && Math.abs(dx) < 26) return
      } else if (Math.hypot(dx, dy) < (g.kind === 'chip' ? 5 : 8)) return
      // One of the four you choose from: push it forward, or pull it back.
      if (g.kind === 'card') { if (Math.abs(dy) < 14) return; const on = ui.sel.includes(+g.k); grip = null; moved = true; if (on === dy > 0) go.mark(g.k, g.b); return }
      g.on = moved = true
      try { doc.documentElement.setPointerCapture(e.pointerId) } catch {} // outside the window it still belongs to you
      if (g.kind === 'fore') { g.k = g.b.dataset.arg; g.n = +g.b.dataset.n; g.c = plus(NONE, one(g.k), g.n); g.all = ui.bag; g.took = {}; g.tops = [...g.b.querySelectorAll('g.c')]; g.w = g.b.querySelector('.stack')!.getBoundingClientRect().width; lift0(g, g.c) } else if (g.kind === 'chip') {
        // On your turn everything between your fingers comes along. Otherwise it's just what you took hold of here.
        const col = g.b.dataset.col, mine1 = S.options && lift1(g.b) > 0, take: Lift = mine1 ? { ...ui.lift, [col]: g.n } : { [col]: g.n }
        g.all = S.options ? plus(plus(ui.bag, one(g.k), -lift1(g.b)), one(g.k), g.n) : null
        g.c = NONE; for (const k in take) g.c = plus(g.c, one(k[0]), take[k])
        g.tops = Object.keys(take).filter(k => take[k]).flatMap(k => [...slotOf(k).querySelectorAll('g.c')].slice(-take[k]))
        g.w = g.b.querySelector('.stack')!.getBoundingClientRect().width; g.took = take
        lift0(g, g.c)
        over0 = null
        for (const k in take) { const b = slotOf(k); paint(b, take[k]); b.classList.remove('pick', 'maybe'); b.querySelector('.tag')?.remove() }
      } else if (g.kind === 'deck') { air.insertAdjacentHTML('beforeend', `<span class="card back held2" style="width:${g.b.offsetWidth * 0.84}px">${back}</span>`); g.air = air.lastElementChild }
      flick(0)
    }
    for (const t of g.tops ?? []) if (t.isConnected) t.style.visibility = 'hidden'
    carry(e)
  }
  function letGo(e: PointerEvent, off = false) {
    const g = grip
    if (!g || e.pointerId !== g.id) return
    grip = null
    if (!g.on) {
      if (g.kind !== 'chip' || !g.b.isConnected) return
      // What you see is what you get. A second click in the same place, or a tap on ones you've taken, takes one more.
      const up = lift1(g.b), n = off ? up : g.taken || (g.mouse && up && g.n === up) ? up + 1 : g.n
      if (!g.mouse) over0 = null
      // Chips stay between your fingers only while you can put them in. Otherwise you can still carry them somewhere.
      if (!S.options) { if (!g.mouse) paint(g.b, 0); return }
      if (over0) over0.y = e.clientY
      grabbed(g.b, n)
      return
    }
    flag('')
    if (g.kind === 'deck') { g.air.remove(); return void (off || go.deal()) }
    if (g.kind === 'fold') {
      if (g.far && !off && S.options) { go.fold(); setTimeout(() => { for (const c of mineAll()) c.style.translate = '' }, 900); return }
      for (const c of mineAll()) { const from = c.style.translate; c.style.translate = ''; c.animate([{ translate: from }, { translate: '0 0' }], { duration: 240, easing: 'cubic-bezier(.3,.7,.3,1)' }) }
      return
    }
    announce(g, false)
    ui.why = (!off && !g.to && (g.not?.why || (g.not?.at === 'pot' && g.not.say))) || ''
    const show = () => { for (const t of g.tops) t.style.visibility = '' }, wait = !off && g.to?.at === 'fore'
    if (!off && g.to?.act && !wait) { show(); ui.from = g.at; g.air.remove(); if (g.to.at === 'pot') hold(NONE); return g.to.act() }
    // On the cloth in front of you: there they lie, still yours, until you push them in. More than could go in goes back.
    if (wait && worth(g.all) <= limit(g.all[0] ? 'k' : 'w').most) { show(); g.air.remove(); clatter(0, 40, 3, true); const left = { ...ui.lift }; for (const k in g.took) delete left[k]; const had = ui.fore as Mix; ui.laid = true; hold(g.all, left, g.kind === 'fore' ? ui.fore : plus(ui.fore, g.c)); ui.laid = false
      // From where you let go to its spot is only a nudge.
      KINDS.forEach((k, j) => { const e = g.c[j] && (!had[j] || g.kind === 'fore') && root.querySelector(`.me .lot[data-k=e${k}]`), r = e && e.getBoundingClientRect(); if (r) move(e, [{ transform: `translate(${g.at.x - r.left - r.width / 2}px,${g.at.y - r.bottom + r.width * 0.3}px)` }, { transform: 'none' }], { duration: 150, easing: 'cubic-bezier(.3,.7,.3,1)' }) })
      return
    }
    if (wait && S.options) ui.why ||= limit(g.all[0] ? 'k' : 'w').why
    const r = (g.b.isConnected ? g.b : root.querySelector('.purse'))!.getBoundingClientRect(), mine1 = g.kind === 'fore'
    g.air.animate([{ transform: g.air.style.transform }, { transform: `translate(${r.left + r.width / 2}px,${r.top + g.w * 0.3}px)` }], { duration: 230, easing: 'cubic-bezier(.3,.6,.3,1)', fill: 'both' }).onfinish = () => { g.air.remove(); show(); clack(0, 0.8); if (mine1 && g.home) return hold(plus(ui.bag, g.c, -1), ui.lift, plus(ui.fore, g.c, -1)); const left = { ...ui.lift }; if (g.home) for (const k in g.took) delete left[k]; const c = KINDS.map(k => Object.keys(left).filter(x => x[0] === k).reduce((n, x) => n + left[x], 0)) as Mix; hold(plus(c, ui.fore), left, ui.fore) }
  }
  // Keeping hold of a pointer from the moment it goes down until it lets go, whatever happens in between, is interact.js's job.
  // What it means for chips and cards is ours.
  let broke0 = false
  for (const k of ['pointerdown', 'pointercancel', 'blur']) addEventListener(k, () => { broke0 = k !== 'pointerdown' }, true)
  const as = (g: Any, e: Any) => ({ pointerId: g?.id, pointerType: g?.mouse === false ? 'touch' : 'mouse', clientX: e.clientX, clientY: e.clientY }) as PointerEvent
  const held = (what: string, down: Any, on: Any, up: Any) => interact(what).draggable({ autoScroll: false, listeners: { move: on, end: (e: Any) => up(e, broke0) } }).styleCursor(false).preventDefault('never').on('down', (e: Any) => down(e.originalEvent ?? e))
  held('.slot,.fore button,[data-do=mark],button.deck,.me .pub', take, (e: Any) => pull(as(grip, e)), (e: Any, off: boolean) => letGo(as(grip, e), off))
  held('.touch', lift, (e: Any) => curl(as(peel, e)), (e: Any, off: boolean) => flat(as(peel, e), off))
  // The one thing it can't know: the button was let go where no page hears it. The next time the mouse comes by, what you carried goes back.
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !(e.buttons & 1)) { if (grip?.id === e.pointerId) letGo(e, true); if (peel?.id === e.pointerId) flat(e, true) } }, true)
  // A tap isn't a drag.
  addEventListener('pointerup', e => setTimeout(() => { if (grip?.id === e.pointerId) letGo(e); if (peel?.id === e.pointerId) flat(e) }))
  // Two raps on the bare cloth in front of you are a check, as they are at home.
  let rap = 0, knuckle: Any = null
  doc.addEventListener('pointerdown', e => { const t = e.target as HTMLElement; knuckle = e.button || t.closest('button,.cards,.stock') || !t.closest('.me') ? null : { id: e.pointerId, x: e.clientX, y: e.clientY } })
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
    if (box.open || e.metaKey || e.ctrlKey || e.altKey || e.repeat || el?.matches('input,a')) return
    if ((e.key === ' ' || e.key === 'Enter') && el?.matches('button') && el.matches(':focus-visible') && !el.closest('.keys')) return // someone moving about with Tab
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key, n = '1234'.indexOf(k)
    const b = (KEYS[k] && !busy() ? root.querySelector(KEYS[k]) : null) as HTMLButtonElement | null
    if (b) { e.preventDefault(); if (!b.disabled) { moved = false; b.click() } }
    else if (n >= 0 && root.querySelector('.choosing') && !(S.hand.seats.find((s: Any) => s.id === S.me)?.ready)) go.mark(String(faces()[n]))
    else if (k === 'ArrowUp' && S?.options) { e.preventDefault(); const l = root.querySelectorAll('.slot[data-arg=w]'); if (l.length) go.add('w', l[l.length - 1]) }
    else if (k === 'ArrowDown' && ui.bag[2]) { e.preventDefault(); go.take('w') }
  })
  // The ring round whatever has the focus is only for people moving about with Tab.
  addEventListener('keydown', e => { if (e.key === 'Tab') doc.documentElement.classList.add('typing') }); addEventListener('pointerdown', () => doc.documentElement.classList.remove('typing'))
  doc.addEventListener('click', () => { const el = doc.activeElement as HTMLElement | null; if (el?.matches('button') && !doc.documentElement.classList.contains('typing')) el.blur() })
  wide.addEventListener('change', () => { if (S) draw() }); addEventListener('resize', () => { if (!S && !key && !solo) draw() })
  doc.addEventListener('contextmenu', e => { if ((e.target as HTMLElement).closest('.kept')) e.preventDefault() })
  doc.addEventListener('input', e => { ui.draft = (e.target as HTMLInputElement).value })
  // Somebody with the name of a person who isn't here is most likely that person, on another phone or in another browser.
  doc.addEventListener('submit', e => {
    e.preventDefault()
    const name = ui.draft.replace(/\s+/g, ' ').trim(), old = S?.players.find((p: Any) => p.name === name && !p.on)
    if (!name) { ui.err = 'name'; draw(); return }
    keep.set('name' + as0, name); wake()
    if (old) { ui.err = ''; ui.claim = old.id; (doc.activeElement as HTMLElement)?.blur(); draw() } else tell({ t: 'sit', name })
  })
  draw()
  connect()
  setTimeout(() => { if (!S) { ui.slow = true; draw() } }, 900)
}
