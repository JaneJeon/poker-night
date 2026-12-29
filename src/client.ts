// Runs in the browser. The server sends the whole visible table after every change, and this
// draws it. The function is sent to the page as text, so it can't use anything from outside.
export function client() {
  type Any = any
  const doc = document, [, , key, sub] = location.pathname.split('/'), practice = sub === 'practice'
  const query = new URLSearchParams(location.search)
  const keep = {
    get(k: string) { try { return localStorage.getItem(k) } catch { return null } },
    set(k: string, v: string) { try { localStorage.setItem(k, v) } catch {} },
  }
  // ?as=2 lets two people share one browser, each in their own tab.
  const slot = 'me' + (query.get('as') ?? '')
  const token = keep.get(slot) ?? [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('')
  keep.set(slot, token)
  let lang: 'en' | 'ko' = (query.get('lang') ?? keep.get('lang' + slot) ?? navigator.languages.find(l => /^(ko|en)/.test(l)) ?? 'en').startsWith('ko') ? 'ko' : 'en'

  // ------------------------------------------------------------------ words
  const R = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A']
  const W: Any = {
    en: {
      title: 'Family poker', pot: 'Pot', opening: 'Opening the table', lost: 'Connection lost. Trying again', me: 'You', bot: (n: Any) => 'Bot ' + n,
      yourTurn: 'Your turn', turn: (n: Any) => `${n}’s turn`, choose: 'Pick two cards to show', other2: 'The other two stay hidden', chooseGo: 'Show these two',
      ready0: 'Ready to play?', ready4: 'Ready for the next hand?', nextOne: 'Next hand', change: 'Change', ante: 'Put in 1 white', inn: 'In', dealGo: (n: Any) => `Deal without ${n}`, dealSure: (n: Any) => `Tap again to leave out ${n}`, start1: (n: Any, b: Any) => `${n} starts <span>(${b.toLowerCase()})</span>`, start0: (b: Any) => `You start <span>(${b.toLowerCase()})</span>`, newCard: 'New card. Hold it to look', undo: 'Tap them to take them back',
      swap: 'Change chips', give: (x: Any) => `Give ${x}`, get: (x: Any) => `Get ${x}`, waitIn: (n: Any) => `Waiting for ${n}`, need: (n: Any) => `You can’t pay exactly ${n} with the chips you have. Change some first`, some: (n: Any, k: Any) => `${n} ${{ k: 'black', r: 'red', w: 'white' }[k as 'k']}`,
      wait: (n: Any) => `Waiting for ${n}`, choosing: (n: Any) => `Waiting for ${n}`, rounds: ['Choosing', 'Round 1', 'Round 2', 'Last round'],
      fold: 'Fold', sure: 'Fold anyway?', free: 'Checking is free', check: 'Check', call: 'Call', bet: 'Bet', raise: 'Raise', allin: 'All in', most: 'Max', cap: 'Opening bet: 4 at most',
      raiseTo: (n: Any) => `Raise to ${n}`, betGo: (n: Any) => `Bet\u00a0${n}`, one: (n: Any) => `Take back ${n}`, howBet: 'Tap your chips to bet', howOpen: 'Tap your chips to bet, up to 4', howRaise: (n: Any) => `To raise, tap more than ${n}`, peek: 'Look at your card', look: 'Hold a hidden card to look at it', noBlack: 'No black chips in round 1', noAllin: (n: Any, x: Any) => (n ? `${n} has ${x} left. ` : '') + 'No all-ins in round 1', chip: { k: 'Black', r: 'Red', w: 'White' },
      did: { fold: 'Folded', check: 'Checked', call: 'Called', bet: 'Bet', raise: 'Raised\u00a0to' }, dealer: 'Dealer', ready: 'Ready', picking: 'Choosing',
      deal: 'Deal the cards', yourDeal: 'Your turn to deal', next: (n: Any) => `${n}’s turn to deal`, won: (n: Any, k: Any) => `${n} won the pot, ${k}`, iWon: (k: Any) => `You won the pot, ${k}`, allFold: 'Everyone else folded',
      suit: 'Same hand, so the suit decides', main: 'Main pot', side: 'Side pot', show: 'Show my cards',
      skip: (n: Any) => `Go on without ${n}`, off: 'Offline', awayTag: 'Sitting out', broke: 'Out of chips',
      name: 'Your name', noName: 'Type a name first.', resting: (n: Any) => `${n} is sitting out`, meResting: 'You’re sitting out', sit: 'Sit down', back: 'Already have a seat?', iam: (n: Any) => `I’m ${n}`, full: 'All four seats are taken.', taken: 'Someone here already has that name.',
      solo: 'Practice against bots', family: 'Go to the family table', needOne: 'Waiting for one more person', needChips: 'Someone needs more chips first', start: 'Ready when you are', invite: 'Send the link', areYou: (n: Any) => `Are you ${n}?`, itsMe: 'Yes, that’s me', notMe: 'No', later: 'Next hand', just: (n: Any, d: Any) => (d.allin ? `${n} is all in` : `${n} ${{ fold: 'folded', check: 'checked', call: 'called', bet: 'bet', raise: 'raised' }[d.k as 'bet']}`), copied: 'Link copied',
      sheet: 'Menu', close: 'Close', now: 'Tonight', last: 'Last time', more: 'Take 300 more chips', busy: 'You can do this after the hand', rest: 'Sit out for a bit', unrest: 'Deal me back in',
      night: 'Finish for everyone', nightSure: 'Save the scores and finish? Everyone starts at 300 next time.', yes: 'Yes, finish', ranks: 'Which hand wins', suits: 'If two hands match, the suit decides', free1: (n: Any) => `Free up ${n}’s seat`,
      news: { sat: (n: Any) => `${n} sat down`, back: (n: Any) => `${n} is back`, stack: (n: Any) => `${n} took 300 more`, swap: (n: Any) => `${n} changed chips`, skip: (n: Any) => `Moved on without ${n}`, night: () => 'Scores saved. Fresh chips for everyone' },
      hand(b: Any) {
        const one = ['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'jack', 'queen', 'king', 'ace'], up = (w: string) => w[0].toUpperCase() + w.slice(1)
        const s = (r: number) => one[r] + (r === 4 ? 'es' : 's'), [a, c] = b.ranks, top = one[b.run === 'wheel' ? 3 : a]
        return [`${up(one[a])} high`, `Pair of ${s(a)}`, `${up(s(a))} and ${s(c)}`, `Three ${s(a)}`, `Straight to the ${top}`, `Flush, ${one[a]} high`, `Full house, ${s(a)} over ${s(c)}`, `Four ${s(a)}`, b.run === 'top' ? 'Royal flush' : `Straight flush to the ${top}`][b.cat]
      },
      list: ['Royal flush', 'Straight flush', 'Four of a kind', 'Full house', 'Flush', 'Straight', 'Three of a kind', 'Two pair', 'One pair', 'High card'], low: 'A-2-3-4-5 is the lowest straight',
      leads: (r: Any, n: Any, b: Any) => `${r}: ${n === T.me ? 'you start' : n + ' starts'}, ${b.toLowerCase()} showing`, nextUp: (n: Any) => `Next: ${n}`, youNext: 'You’re next',
      total: (n: Any, all: Any) => `${n} more`, nextHand: 'You’re in from the next hand', cardsUp: 'Cards up', restAfter: 'You’ll sit out after this hand', before: (n: Any, k: Any, b: Any) => `Last hand: ${n} won ${k}${b ? ` (${b.toLowerCase()})` : ''}`, goneFold: 'You were gone, so the others folded for you', goneCheck: 'You were gone, so the others checked for you', iDid: (t: Any, k: Any) => (k === 'allin' ? `You’re all in${t}` : `You ${t.toLowerCase()}`), newOne: 'new card', returned: (n: Any, k: Any) => `${n} also got back ${k} that nobody matched`, no: 'Not yet', cols: ['Chips', 'Score'], practice: 'A practice game. Nothing counts',
      again: (n: Any, free: Any) => `Tap again and ${n} ${free ? 'checks' : 'folds'}`,
      suitName: ['clubs', 'hearts', 'diamonds', 'spades'], card: (r: Any, s: Any) => `${r} of ${s}`,
    },
    ko: {
      title: '가족 포커', pot: '판돈', opening: '들어가는 중이에요', lost: '연결이 끊겼어요. 다시 연결 중', me: '나', bot: (n: Any) => '컴퓨터 ' + n,
      yourTurn: '내 차례', turn: (n: Any) => `${n} 차례`, choose: '보여줄 두\u00a0장을 고르세요', other2: '나머지 두 장은 나만 봐요', chooseGo: '이 두 장 공개',
      ready0: '시작할까요?', ready4: '다음 판 할까요?', nextOne: '다음 판', change: '바꾸기', ante: '흰 칩 1개 내기', inn: '냈어요', dealGo: (n: Any) => `${n} 빼고 카드 돌리기`, dealSure: (n: Any) => `한 번 더 누르면 ${n} 빼고 돌려요`, start1: (n: Any, b: Any) => `${n}부터 <span>(${b})</span>`, start0: (b: Any) => `나부터 <span>(${b})</span>`, newCard: '새 카드예요. 누르고 있으면 보여요', undo: '다시 누르면 돌아와요',
      swap: '칩 바꾸기', give: (x: Any) => `${x} 내고`, get: (x: Any) => `${x} 받기`, waitIn: (n: Any) => `${n} 기다리는 중`, need: (n: Any) => `지금 칩으로는 딱 ${n}만큼 못 내요. 먼저 칩을 바꾸세요`, some: (n: Any, k: Any) => `${{ k: '검은', r: '빨간', w: '흰' }[k as 'k']} 칩 ${n}개`,
      wait: (n: Any) => `${n} 오면 시작해요`, choosing: (n: Any) => `${n}만 고르면 돼요`, rounds: ['카드 고르기', '첫 번째 베팅', '두 번째 베팅', '마지막 베팅'],
      fold: '다이', sure: '그래도 다이', free: '체크하면 칩을 안 내도 돼요', check: '체크', call: '콜', bet: '베팅', raise: '레이즈', allin: '올인', most: '최대', cap: '먼저 걸 때는 흰 칩 4개까지',
      raiseTo: (n: Any, c: Any, x: Any) => `${c}\u00a0받고\u00a0${x}\u00a0더`, betGo: (n: Any) => `베팅 ${n}`, one: (n: Any) => `${n} 빼기`, howBet: '베팅하려면 칩을 누르세요', howOpen: '베팅은 칩을 누르세요. 4개까지', howRaise: (n: Any) => `더 올리려면 ${n}보다 많이 누르세요`, peek: '내 카드 보기', look: '가려진 카드를 누르고 있으면 보여요', noBlack: '첫 번째 베팅에는 검은 칩을 안 써요', noAllin: (n: Any, x: Any) => (n ? `${n} 칩이 ${x}개 남았어요. ` : '') + '첫 번째 베팅에서는 올인을 안 해요', chip: { k: '검은 칩', r: '빨간 칩', w: '흰 칩' },
      did: { fold: '다이', check: '체크', call: '콜', bet: '베팅', raise: '레이즈' }, dealer: '선', ready: '골랐어요', picking: '고르는 중',
      deal: '카드 돌리기', yourDeal: '내가 카드 돌릴 차례', next: (n: Any) => `${n} 카드 돌릴 차례`, won: (n: Any, k: Any) => `${n} 승리, 판돈 ${k}`, iWon: (k: Any) => `이겼어요! 판돈 ${k}`, allFold: '나머지 모두 다이',
      suit: '같은 패라서 무늬로 결정', main: '판돈', side: '추가 판돈', show: '내 카드 보여주기',
      skip: (n: Any) => `${n} 빼고 계속하기`, off: '연결 끊김', awayTag: '쉬는 중', broke: '칩 없음',
      name: '이름', noName: '이름을 적어 주세요.', resting: (n: Any) => `${n} 쉬는 중`, meResting: '쉬는 중이에요', sit: '자리에 앉기', back: '앉던 자리가 있으면 누르세요', iam: (n: Any) => `${n} 자리`, full: '자리가 다 찼어요.', taken: '이미 있는 이름이에요.',
      solo: '컴퓨터와 연습하기', family: '가족 포커로 가기', needOne: '한 명만 더 오면 시작해요', needChips: '칩 없는 사람이 칩을 받아야 시작해요', start: '시작할 수 있어요', invite: '가족 초대하기', areYou: (n: Any) => `${n} 맞으세요?`, itsMe: '네, 맞아요', notMe: '아니요', later: '다음 판부터', just: (n: Any, d: Any) => `${n} ${d.allin ? T.allin : { fold: '다이', check: '체크', call: '콜', bet: '베팅', raise: '레이즈' }[d.k as 'bet']}`, copied: '링크를 복사했어요',
      sheet: '메뉴', close: '닫기', now: '오늘 점수', last: '지난번', more: '칩 300개 더 받기', busy: '이번 판이 끝나면 할 수 있어요', rest: '잠시 쉬기', unrest: '다시 들어가기',
      night: '다 같이 끝내고 점수 저장', nightSure: '점수를 저장하고 오늘은 끝낼까요? 다음엔 모두 300개로 시작해요.', yes: '네, 끝낼게요', ranks: '족보', suits: '패가 똑같으면 무늬로 결정해요', free1: (n: Any) => `${n} 자리 비우기`,
      news: { sat: (n: Any) => `${n} 왔어요`, back: (n: Any) => `${n} 다시 왔어요`, stack: (n: Any) => `${n} 칩 300개 더 받았어요`, swap: (n: Any) => `${n} 칩을 바꿨어요`, skip: (n: Any) => `${n} 빼고 계속해요`, night: () => '점수를 저장했어요. 모두 300개로 시작해요' },
      hand(b: Any) {
        const [a, c] = b.ranks, A = R[a], C = R[c]
        const run = b.run === 'top' ? '마운틴' : b.run === 'wheel' ? '백스트레이트' : `${A} 스트레이트`
        return [`${A} 탑`, `${A} 원페어`, `${A}, ${C} 투페어`, `${A} 트리플`, run, `${A} 플러시`, `${A} 풀하우스`, `${A} 포카드`, b.run === 'top' ? '로열 스트레이트 플러시' : b.run === 'wheel' ? '백스트레이트 플러시' : `${A} 스트레이트 플러시`][b.cat]
      },
      list: ['로열 스트레이트 플러시', '스트레이트 플러시', '포카드', '풀하우스', '플러시', '스트레이트', '트리플', '투페어', '원페어', '탑 (노페어)'], low: '백스트레이트(A-2-3-4-5)는 가장 낮은 스트레이트예요',
      leads: (r: Any, n: Any, b: Any) => `${r}: ${n}부터 (보이는\u00a0패\u00a0${b})`, nextUp: (n: Any) => `다음은 ${n}`, youNext: '다음은 나',
      total: (n: Any, all: Any) => `총 ${all}`, nextHand: '다음 판부터 함께해요', cardsUp: '카드 공개', restAfter: '이번 판까지만 하고 쉬어요', before: (n: Any, k: Any, b: Any) => `지난 판: ${n} +${k}${b ? ` (${b})` : ''}`, goneFold: '연결이 끊겨서 다른 사람들이 다이로 넘겼어요', goneCheck: '연결이 끊겨서 다른 사람들이 체크로 넘겼어요', iDid: (t: Any, k: Any) => (k === 'allin' ? `나: 올인${t}` : `나: ${t}`), newOne: '새 카드', returned: (n: Any, k: Any) => `${n} 남은 ${k}은 돌려받아요`, no: '아니요', cols: ['칩', '점수'], practice: '연습이에요. 점수는 안 남아요',
      again: (n: Any, free: Any) => `한 번 더 누르면 ${n} ${free ? '체크' : '다이'}`,
      suitName: ['클로버', '하트', '다이아몬드', '스페이드'], card: (r: Any, s: Any) => `${s} ${r}`,
    },
  }
  let T = W[lang]

  // ------------------------------------------------------------------ drawing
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
  const small = matchMedia('(max-width:899px),(max-height:519px)')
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
  const RISE = 6.4, seen = new Map<string, string>()
  function coin(k: string, i: number, seed: number, faced: boolean) {
    const id = `${k}${i}.${seed}.${faced}`
    if (seen.has(id)) return seen.get(id)!
    const [c, b] = INK[k], roll = (n: number) => { const x = Math.sin((i + 1) * 12.9898 * n + seed * 78.233 + k.charCodeAt(0) * 3.7 + n) * 43758.5453; return x - Math.floor(x) }
    const turn = Math.floor(roll(1) * 60), dx = i ? (roll(2) - 0.5) * 3.4 : 0
    const p = (d: number, y: number) => `${(50 - 49.6 * Math.cos(d / 57.2958)).toFixed(1)} ${(31 + y + 30 * Math.sin(d / 57.2958)).toFixed(1)}`
    let blocks = ''
    for (let j = 0; j < 4; j++) {
      const m = turn + j * 60, a = Math.max(0, m - 8.4 - roll(3 + j)), z = Math.min(180, m + 8.4 + roll(7 + j))
      if (z > a) blocks += `M${p(a, 0)}L${p((a + z) / 2, 0)}L${p(z, 0)}L${p(z, RISE)}L${p((a + z) / 2, RISE)}L${p(a, RISE)}z`
    }
    const body = `M0 31v${RISE}a50 30 0 0 0 100 0v${-RISE}`
    const out = `<g class="c" data-c="${k}" data-k="${i}" transform="translate(${dx.toFixed(1)} ${-i * RISE})"><path d="${body}a50 30 0 0 0 -100 0z" fill="${c}"/><path d="${blocks}" fill="${b}"/><path d="${body}a50 30 0 0 1 -100 0z" fill="url(#round)"/><path d="M2.4 ${40 + RISE - 0.4}A50 30 0 0 0 97.6 ${40 + RISE - 0.4}" fill="none" stroke="#000" stroke-opacity="${k === 'k' ? 0.8 : 0.3}" stroke-width=".9"/>${faced ? `<g transform="translate(50 31) scale(1 .6)"><g class="spin" style="--c:${c};--n:${b}${k === 'w' ? ';--e:.17' : ''}"><use href="#chip" x="-50" y="-50" width="100" height="100" transform="rotate(${90 - turn})"/></g></g>` : ''}</g>`
    seen.set(id, out)
    return out
  }
  const stack = (k: string, n: number, seed = 1, style = '') => `<svg class="stack" data-k="${k}${seed}" viewBox="0 0 100 69" aria-hidden="true"${style ? ` style="${style}"` : ''}><ellipse data-k="s" cx="53" cy="43" rx="57" ry="34" fill="url(#shade)"/>${Array.from({ length: n }, (_, i) => coin(k, i, seed, i > n - 3)).join('')}</svg>`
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
  // Someone's own chips, stacked ten high, and every colour to the same height. More chips make more stacks, and only
  // when there's no more room do they all grow taller.
  const piles = (c: Mix) => { let tall = 10; while (c.some(n => n > tall * 4) || c.reduce((n, m) => n + Math.ceil(m / tall), 0) > 5) tall++; return tall }
  const high = (c: Mix) => { const tall = piles(c); return Math.max(9, ...c.map(m => Math.min(m, tall) - 1 + (m > tall ? 3 : 0))) }
  function stock(c: Mix, slots?: (k: string, chips: string, n: number) => string) {
    const tall = piles(c)
    return KINDS.map((k, j) => {
      const m = c[j], cols = Math.ceil(m / tall), order = [1, 3, 0, 2].filter(i => i < cols)
      const chips = m ? `<span class="wall" data-k="wall" style="--c:${cols};--t:${Math.min(m, tall) - 1 + (cols > 1 ? 3 : 0)}">${order.map(i => stack(k, Math.min(tall, m - i * tall), i + 3, `--i:${i}`)).join('')}</span>` : ''
      return !m ? '' : slots ? slots(k, chips, m) : `<span data-k="${k}">${chips}</span>`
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
    return `<svg class="open" viewBox="0 0 390 300" aria-hidden="true"><filter id="soft" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="3.2"/></filter>
      ${side('k', 40, 4.1, 43, 11, 24, false, 3)}${side('b', 40, 4.1, 43, 58, 24, false, 8)}${side('g', 40, 4.1, 43, 105, 24, false, 5)}${deck}${side('r', 40, 4.1, 43, 242, 24, false, 4)}${side('w', 40, 4.1, 43, 289, 24, false, 9)}${side('w', 40, 4.1, 43, 336, 24, false, 2)}
      <g filter="url(#soft)" fill="none" stroke="#0b0c10" stroke-opacity=".34"><path d="M0 256H390" stroke-width="7"/><path d="${grip}" stroke-width="11" transform="translate(4 8)"/><path d="${loop(66)}${loop(324)}" stroke-width="4" transform="translate(3 5)"/><ellipse rx="19" ry="26" transform="translate(287 311) rotate(-16)" fill="#0b0c10" fill-opacity=".34"/></g>
      <rect y="206" width="390" height="50" fill="url(#alu)"/><rect y="220" width="390" height="20" fill="url(#bead)"/>${cap}<g transform="translate(390) scale(-1 1)">${cap}</g>
      ${latch(66)}${latch(324)}<path d="M270.4 286.6C265 275 253 265 239 267" ${tie}/><g fill="none" stroke-linejoin="round">${tube(grip, 12.5)}</g>${mount(147)}${mount(243)}
      <g style="--c:#ebe8dc;--n:#25347c;--e:.16"><g transform="translate(285.4 305.6) rotate(-16) scale(.72 1)" fill="#b9b6a8"><circle r="26"/></g><use href="#chip" x="-26" y="-26" width="52" height="52" transform="translate(284 305) rotate(-16) scale(.72 1) rotate(20)"/></g><ellipse cx="270.4" cy="286.6" rx="1.9" ry="2.3" fill="#6d6e66"/>
      <path d="M239 267C233 269 236 277 246 279C258 281 264 283 270.4 286.6" fill="none" stroke="#0003" stroke-width="2.2" transform="translate(.6 1.2)"/><path d="M239 267C233 269 236 277 246 279C258 281 264 283 270.4 286.6" ${tie}/></svg>`
  }
    // `at` is when a card leaves the dealer's hand, in milliseconds. Cards already on the table have none.
  function card(c: number, o: { spare?: boolean; tap?: boolean; on?: boolean; at?: number | null } = {}) {
    const s = c & 3, red = s === 1 || s === 2 ? ' r' : ' k', label = T.card(R[c >> 2], T.suitName[s])
    const cls = `card${red}`
    return `<li data-k="c${c}"${o.spare ? ' class="spare"' : ''}${o.at != null ? ` data-at="${o.at}"` : ''}>${o.tap ? `<button class="${cls}" data-do="mark" data-arg="${c}" aria-pressed="${!!o.on}" aria-label="${label}">${face(c)}</button>` : `<span class="${cls}" role="img" aria-label="${label}">${face(c)}</span>`}</li>`
  }
  const back = '<svg viewBox="0 0 100 140" aria-hidden="true"><use href="#back"/></svg>'
  // One of your own secret cards: face down, or turned over in your hand while you look.
  const secret = (c: number, seen: boolean, at: number | null) => `<li data-k="c${c}" class="${seen ? 'held' : c === ui.unseen ? 'fresh' : ''}"${at != null ? ` data-at="${at}"` : ''}><button class="card ${seen ? ((c & 3) === 1 || (c & 3) === 2 ? 'r' : 'k') : 'back'}" data-do="peek" data-arg="${c}" aria-label="${seen ? T.card(R[c >> 2], T.suitName[c & 3]) : T.peek}">${seen ? face(c) : back}</button></li>`
  const backs = (n: number, at: (i: number) => number | null, sent = false, eyes: number[] = []) => Array.from({ length: n }, (_, i) => `<li class="b ${sent && i > 1 ? 'sent' : eyes.includes(i) ? 'held' : ''}" data-k="b${i}"${at(i) != null ? ` data-at="${at(i)}"` : ''}><span class="card back">${back}</span></li>`).join('')
  // One card at a time, clockwise from whoever the round starts with, as at the table.
  function leaves(id: string, down: boolean) {
    const h = S.hand, live = h.seats.filter((s: Any) => !s.folded), from = live.findIndex((s: Any) => s.id === h.first), n = live.length
    const pos = (live.findIndex((s: Any) => s.id === id) - from + n) % n
    return (i: number, last: number) => (h.over || h.hold ? null : h.street === 0 ? 1000 + (i * n + pos) * 75 : i === last && down === (h.street === 3) ? 900 + pos * 260 : null)
  }
  // A bet as it lies in front of someone: a few chips lie loose, more than that are stacked by colour.
  const laid = (c: Mix) => { const l = list(c); return l.length < 6 ? l.map((k, i) => `<span class="one" data-k="${k}${l.slice(0, i).filter(x => x === k).length}">${stack(k, 1, i * 3 + 2)}</span>`).join('')
    : c.flatMap((m, j) => Array.from({ length: Math.ceil(m / 10) }, (_, i) => `<span data-k="${KINDS[j]}${i}">${stack(KINDS[j], Math.min(10, m - i * 10), j * 4 + i + 5)}</span>`)).join('') }
  // The pot: everyone's chips pushed together, lying as they fell. The highest ones are in the middle.
  function heap(c: Mix) {
    const all = c.flatMap((m, j) => Array.from({ length: Math.min(m, 24) }, (_, i) => [KINDS[j], i] as [string, number])).sort((a, b) => a[1] - b[1] || 'wrk'.indexOf(a[0]) - 'wrk'.indexOf(b[0])), N = all.length, tight = N < 6 ? 0.46 : 0.3 * Math.min(1, Math.sqrt(20 / N)), edge = tight * Math.sqrt(N)
    const at = all.map(([k, i], j) => {
      const a = j * 2.39996 + 0.7, far = tight * Math.sqrt(j)
      return { k, i, x: far * 1.12 * Math.cos(a), y: far * 0.5 * Math.sin(a), up: Math.max(0, edge - far) * (N < 6 ? 0 : 0.36 + N / 140) }
    }), low = Math.max(0, Math.max(...at.map(c => c.y - c.up)) - 0.6)
    return at.sort((a, b) => a.y - a.up * 0.2 - (b.y - b.up * 0.2)).map(c => `<svg class="stack" data-k="${c.k}${c.i}" viewBox="0 0 100 69" aria-hidden="true" style="transform:translate(${c.x.toFixed(2)}em,${(c.y - c.up - low).toFixed(2)}em)"><ellipse data-k="s" cx="53" cy="43" rx="57" ry="34" fill="url(#shade)"/>${coin(c.k, 0, c.i + 20, true)}</svg>`).join('')
  }
  // What the case gives for what.
  const SWAPS: [Mix, Mix][] = [[[1, 0, 0], [0, 5, 0]], [[0, 1, 0], [0, 0, 10]], [[0, 0, 10], [0, 1, 0]], [[0, 5, 0], [1, 0, 0]]]
  let S: Any = null, ui: Any = { sel: [], lie: null, bag: [0, 0, 0], why: '', skip: '', hand: 0, x: 0, need: 0, looks: {}, sure: false, end: false, sent: false, note: '', draft: '' }
  let online = false, seenNews = 0, wasMine = false, soon: Any = 0
  const nm = (p: Any) => (p.name === '~me' ? T.me : p.name[0] === '~' ? T.bot(p.name.slice(1)) : p.name)
  // Next to a small row of cards there's only room for the kind of hand.
  const tag = (b: Any) => (b.cat < 4 || b.cat === 7 || lang === 'ko' ? T.hand(b) : T.list[b.cat === 8 && b.run === 'top' ? 0 : 9 - b.cat])
  const who = (id: string) => { const p = S.players.find((p: Any) => p.id === id); return p ? nm(p) : '' }
  const btn = (act: string, label: string, cls = '', arg = '', off = false) =>
    `<button data-k="${act}${arg}" class="${cls}" data-do="${act}" data-arg="${esc(arg)}"${off || ((ui.sent || !online) && !/sheet|case|end|night0|ask/.test(act)) ? ' disabled' : ''}>${label}</button>`

  // Once hands are compared, the five that count lie together and the other two are pushed aside.
  // They're laid out the way people do it: pairs and threes first, then from high to low.
  const sorted = (cards: number[], five?: number[]) => {
    if (!five) return cards
    const many = (c: number) => five.filter(x => x >> 2 === c >> 2).length, low = five.every(c => [12, 0, 1, 2, 3].includes(c >> 2)) && five.every(c => many(c) === 1)
    const at = (c: number) => (low && c >> 2 === 12 ? -1 : c >> 2)
    return [...[...five].sort((a, b) => many(b) - many(a) || at(b) - at(a) || b - a), ...cards.filter(c => !five.includes(c)).sort((a, b) => b - a)]
  }
  // What someone's open cards make: that decides who starts.
  function showing(up: number[]) {
    const many = [...new Set(up.map(c => c >> 2))].map(r => [up.filter(c => c >> 2 === r).length, r]).sort((a, b) => b[0] - a[0] || b[1] - a[1]), [n, two] = [many[0][0], many[1]?.[0] === 2]
    return { cat: n === 4 ? 7 : n === 3 ? 3 : n === 2 ? (two ? 2 : 1) : 0, ranks: many.map(m => m[1]) }
  }
  // Little reminders come back every evening until you've done the thing once that evening. Weeks can pass between games.
  const today = new Date().toDateString(), knows = (k: string) => keep.get(k) === today, learn = (k: string) => keep.set(k, today)
  const quiet = (a: string, b = '') => `<p class="quiet"><b>${a}</b>${b ? `<small>${b}</small>` : ''}</p>`

  // In front of everyone is one spot for what they did last, in plain words, together with the chips it took.
  // It stays until they act again or the round ends.
  const word = (t: string, cls = 'word') => `<b class="sum1 ${cls}" data-k="b1">${t}</b>`
  const spotted = (s: Any, h: Any, chips: number) => {
    const my = (t: string, k = '') => (s.id === S.me ? T.iDid(t, k) : k ? T.allin.replace(' ', '\u00a0') + t : t)
    const lie = s.bet && !h.over ? `<span class="bet" data-k="bet">${laid(s.put)}</span>` : ''
    if (s.folded) return lie + word(my(T.did.fold), 'word rest')
    if (h.over || h.hold) return ''
    if (h.street === 0) return s.ready && s.id !== S.me ? word(T.ready) : ''
    if (s.bet) return lie + word(s.last?.allin ? my(` ${s.bet}`, 'allin') : my(`${T.did[s.last?.k] ?? ''} ${s.bet}`), 'two')
    return s.last?.k === 'check' ? word(my(T.did.check)) : chips < 1 ? word(my('', 'allin'), 'word rest') : ''
  }
  // Between hands: whoever has put their white in has it lying in front of them.
  const isIn = (id: string) => !S.hand && S.in.includes(id), white = () => `<span class="bet" data-k="bet">${laid([0, 0, 1])}</span>${word(T.inn)}`
  const due = () => S.players.filter((p: Any) => p.on && !p.away && p.chips > 0 && !S.in.includes(p.id))
  // Chips someone has picked up and not bet yet float in front of them, for everyone to see.
  const lifting = (id: string): Mix => { const h = S?.hand, x = ui.held; return id === S?.me ? ui.bag : h && x?.id === id && x.no === h.no && x.n === h.n && h.turn === id ? x.x : NONE }
  const floating = (c: Mix, mine = false) => { const l = list(c); return `<div class="pend" data-k="pend" style="--lap:${Math.min(mine ? 0.62 : 0.5, (mine ? 2.5 : 1.7) / Math.max(1, l.length - 1)).toFixed(3)}">${l.map((k, i) => { const n = `${k}${l.slice(0, i).filter(y => y === k).length}`, pic = stack(k, 1, i * 3 + 2); return mine ? `<button data-k="${n}" data-do="take" data-arg="${k}" aria-label="${T.one(VAL[k])}">${pic}</button>` : `<span data-k="${n}">${pic}</span>` }).join('')}</div>` }
  function rival(p: Any) {
    const h = S.hand, s = h?.seats.find((s: Any) => s.id === p.id), over = h?.over, betting = h && !over && !h.hold, wait = h ? [] : due()
    const turn = h ? betting && (h.street === 0 ? s && !s.folded && !s.ready : h.turn === p.id || h.just?.id === p.id) : wait.length ? wait.includes(p) : S.in.length > 1 && S.dealer === p.id
    const best = (over ?? h?.hold)?.best?.[p.id], open = !!s?.down, five = over && best?.cards, gain = over?.gain[p.id], up = lifting(p.id), eyes = h && ui.looks[p.id]?.no === h.no ? ui.looks[p.id].i : []
    const cards = !s ? '' : five && open ? sorted([...s.down, ...s.up], five).map(c => card(c, { spare: !five.includes(c) })).join('')
      : (open ? s.down.map((c: number) => card(c)).join('') : backs(s.hidden, i => leaves(p.id, true)(i, s.hidden - 1), h.street === 0 && !over && s.ready, eyes)) + s.up.map((c: number, i: number) => card(c, { at: leaves(p.id, false)(i, s.up.length - 1) })).join('')
    const did = !p.on ? T.off : p.away ? T.awayTag : best && open ? esc(tag(best)) : h && !s && !over && p.chips ? T.later : !p.chips && !(h && !over && s && !s.folded) && !isIn(p.id) ? T.broke : ''
    // On a phone a long name, a long number or a rich stack needs a little more of the row, and the cards give it up.
    const left = p.chips - worth(up), wide = Math.min(108, [...nm(p)].reduce((n, c) => n + (c > '\u1100' ? 18.5 : 10.6), 0)) + String(left).length * 11.6 + 12
    const extra = Math.round(Math.min(46, Math.max(0, wide - 114)))
    return `<article data-k="${p.id}" style="--more:${extra}px" class="patch rival ${turn ? 'live' : ''} ${s?.folded || (h && !s) || !p.on || p.away ? 'out' : ''} ${gain ? 'won' : ''}">
      <div class="who"><h2><span>${esc(nm(p))}</span><b class="n">${left}</b></h2><span class="stock" data-k="stock" style="--tall:${high(p.has)}">${stock(plus(p.has, up, -1))}</span></div>
      <div class="lane"><div class="put" data-k="put">${did && !isIn(p.id) ? '' : isIn(p.id) ? white() : s ? spotted(s, h, p.chips) : ''}</div><div class="top" data-k="top">${worth(up) ? floating(up) : ''}</div>${did ? `<p class="did">${did}</p>` : ''}</div>
      <div class="hand"><ul class="cards ${open ? 'open' : ''}" style="--us:${s ? Math.max(0, s.up.length + (open ? s.down.length : 0) - 1) : 0};--bs:${s && !open ? s.hidden - (s.up.length ? 0 : 1) : 0}">${cards}</ul></div></article>`
  }

  // The deck: a thick block of cards in the middle of the table. Every card comes from it and goes back to it.
  const deck = `<svg viewBox="0 0 122 170"><path d="M6 144L20 166H118V24L104 6V140Z" fill="#e9e8e1"/>${Array.from({ length: 9 }, (_, i) => `<path d="M${5 + i * 1.7} ${142 + i * 2.6}H${103 + i * 1.7}V${8 + i * 2.2}" fill="none" stroke="#8d8c84" stroke-width=".8"/>`).join('')}<path d="M4 140L18.500 166.500H118.500V22L103 4" fill="none" stroke="#17181c" stroke-opacity=".5" stroke-width="1"/><svg x="2" y="2" width="102" height="142.800" viewBox="0 0 100 140"><rect width="100" height="140" rx="5" fill="#fff"/><use href="#back"/></svg></svg>`.replace(/(\.\d*?[1-9])0+(?=\D)/g, '$1')
  function middle(status: string, small = '') {
    const h = S.hand, live = h && !h.over
    return `<section data-k="pot" class="patch pot ${live ? '' : 'idle'}"><div class="heap" data-k="heap">${live ? heap(h.pot) : ''}</div>
      <div class="words"><p class="status" role="status">${status || `<span class="lab">${T.pot}</span> <b class="sum">${worth(h.pot)}</b>`}</p><p class="small">${ui.note ? esc(ui.note) : small}</p></div>${S.deal && !h && !due().length ? `<button class="deck" data-k="deck" data-do="deal" aria-label="${T.deal}">${deck}</button>` : `<i class="deck" data-k="deck" aria-hidden="true">${deck}</i>`}</section>`
  }

  // Everything here has to make sense to someone who knows the family's game and has never seen this page. So the
  // meaning is carried by a real thing doing what it does on a table, or by a plain word. Light and size only help.
  // Nobody's chips move unless they move them, a peek lasts as long as you hold the card, and one line always
  // says whose turn it is.
  function table() {
    const h = S.hand, over = h?.over, at = S.players.findIndex((p: Any) => p.id === S.me), me = S.players[at], s = h?.seats.find((s: Any) => s.id === S.me)
    const around = S.players.map((_: Any, i: number) => (at + i) % S.players.length).slice(1), o = S.options, mine = s && !s.folded
    if (h && ui.hand !== h.no) Object.assign(ui, { hand: h.no, sel: s?.pick ?? [], bag: NONE, x: 0, sure: false, eyes: [], known: null, unseen: null })
    // The last card comes face down like the others, and nobody turns it over but you. Until you have, the name of
    // your hand doesn't give it away.
    if (mine && h.street > 0 && h.street < 3 && S.mine) ui.known = S.mine
    if (mine && h.street === 3 && ui.unseen === null) ui.unseen = keep.get('seen') === `${h.no}.${s.down.at(-1)}` ? -1 : s.down.at(-1)
    if (!o) Object.assign(ui, { bag: NONE, x: 0, sure: false })
    if (!h) Object.assign(ui, { hand: 0, sel: [], eyes: [] })
    const rivals = `<div class="rivals" data-k="rivals">${around.map((i: number) => rival(S.players[i])).join('')}</div>`
    const now = performance.now(), late = Object.keys(S.skipIn).find(id => S.skipIn[id] <= now)
    const skip = (id: string) => { const x = h.seats.find((s: Any) => s.id === id); return btn('skip', esc(ui.skip === id ? T.again(who(id), h.street && x.bet === h.high) : T.skip(who(id))), 'no', id) }
    // `say` is the one place that tells you who everyone is waiting for. The buttons below are only ever buttons.
    let status = '', small = '', keys = '', say = '', hint = '', top = '', calling = false
    const names = (l: Any[]) => l.map((p: Any) => esc(nm(p))).join(', '), all = (f: (p: Any) => boolean) => names(S.players.filter(f))
    const picking = h && h.street === 0 && !over, set = picking && s?.ready && ui.sel.length === 2 && ui.sel.every((c: number) => s.pick.includes(c))
    const joined = isIn(S.me), pot = me.chips < 1 && !S.practice ? btn('stack', T.more, 'go') : btn('ante', `${T.ante}${stack('w', 1, 4)}`, 'go ante')
    const fresh = ui.unseen != null && ui.unseen >= 0, z = S.prev, won = z && S.players.find((p: Any) => p.id === z.who), before = won ? esc(T.before(nm(won), z.n, z.best && T.hand(z.best))) : S.practice ? T.practice : ''

    if (!h) {
      // Between hands. Everyone puts in their own white, and once at least two have, the last winner deals.
      const wait = due(), else1 = wait.filter((p: Any) => p.id !== S.me)
      status = S.hands ? T.nextOne : T.title
      small = before
      if (!joined) { say = S.hands ? T.ready4 : T.ready0; calling = true; keys = pot }
      else if (S.in.length < 2 && !else1.length) say = S.players.length < 2 ? T.needOne : all(p => p.on && !p.away && p.chips < 1) ? T.needChips : all(p => !p.on) ? T.wait(all(p => !p.on)) : T.resting(all(p => p.away))
      else if (S.deal) { say = else1.length ? T.waitIn(names(else1)) : T.yourDeal; calling = !else1.length; keys = !else1.length ? btn('deal', T.deal, 'go') : S.practice ? '' : btn('deal', ui.skip === 'deal' ? T.dealSure(names(else1)) : T.dealGo(names(else1)), 'no', 'some') }
      else say = else1.length ? T.waitIn(names(else1)) : T.next(esc(who(S.dealer)))
      if (!S.practice && S.players.length < 2) { say = T.needOne; calling = false; keys = btn('invite', T.invite, 'go') } else if (!S.practice && S.players.length < 4 && !S.hands && !joined) top = btn('invite', T.invite, 'no')
    } else if (over) {
      const won = Object.keys(over.gain).sort((a, b) => over.gain[b] - over.gain[a]), best = over.gain[S.me] ? S.me : over.pots[0].win
      status = best === S.me ? T.iWon(over.gain[best]) : esc(T.won(who(best), over.gain[best]))
      small = !over.showdown ? '' : over.bySuit ? `${T.suit} ${[3, 2, 1, 0].map(suit).join(' &gt; ')}` : won.filter(id => id !== best).map(id => `${esc(who(id))}\u00a0+${over.gain[id]}`).join(', ')
      if (!small && over.back) small = T.returned(over.back.id === S.me ? T.me : esc(who(over.back.id)), over.back.n)
      say = T.ready4; calling = true
      if (mine && !over.shown.includes(S.me)) top = btn('show', T.show, 'no')
      keys = pot
    } else if (picking) {
      small = before
      const wait = h.seats.filter((x: Any) => !x.folded && !x.ready && x.id !== S.me).map((x: Any) => esc(who(x.id)))
      if (mine && !set) { say = ui.why || T.choose; calling = true; hint = ui.why || ui.sel.length ? '' : T.other2; keys = ui.sel.length === 2 ? btn('choose', T.chooseGo, 'go') : '' }
      else { say = wait.length ? T.choosing(wait.join(', ')) : ''; if (late) keys = skip(late) }
    } else if (!h.hold) {
      small = T.rounds[h.street]
      // Whoever shows the best cards starts, and until they've done something it says so.
      if (h.fresh && h.lead && !h.just && !h.run && S.players.find((p: Any) => p.id === h.lead)?.chips) { const b = T.hand({ ...showing(h.seats.find((x: Any) => x.id === h.lead).up), run: '' }); small += `. ${h.lead === S.me ? T.start0(b) : T.start1(esc(who(h.lead)), b)}` }
      if (o) {
        const all = me.chips === ui.x, raise = ui.x > o.call
        say = ui.why || (ui.sure ? T.free : T.yourTurn); calling = true
        hint = ui.why || ui.sure ? '' : ui.x ? T.undo : fresh ? T.newCard : o.max ? (h.high ? T.howRaise(o.call) : h.street < 3 ? T.howOpen : T.howBet) : ''
        keys = btn('fold', ui.sure ? T.sure : T.fold, 'no') + (raise ? btn('raise', all ? `${T.allin} ${ui.x}` : h.high ? T.raiseTo(s.bet + ui.x, o.call, ui.x - o.call) : T.betGo(ui.x), 'go') : o.check ? btn('check', T.check, 'go') : btn('call', o.call === me.chips ? `${T.allin} ${o.call}` : `${T.call} ${o.call}`, 'go'))
        // Chips you've picked up but not bet yet float over the table. Tap one and it goes back.
        top = ui.x ? floating(ui.bag, true) : o.max - h.high > 9 && h.street > 1 ? btn('push', (me.chips + s.bet === o.max ? T.allin : T.most) + '...', 'no') : ''
      } else {
        const turn = h.just?.id ?? h.turn
        say = turn && turn !== S.me ? esc(T.turn(who(turn))) : ''
        if (late) keys = skip(late)
      }
    }
    if (s?.gone && !o) say = s.folded ? T.goneFold : T.goneCheck
    if (!hint && !o && mine && !over && !picking && !h.hold) hint = fresh ? T.newCard : knows('look') ? '' : T.look
    if (h && !over && !s && !me.away) { hint = T.later; if (!late && me.chips < 1 && !S.practice) keys = btn('stack', T.more, 'go') }
    if (me.away && (!mine || over)) { say = T.meResting; calling = false }
    if (!online && now - ui.gone > 900) { say = T.lost; hint = ''; keys = ''; top = ''; calling = false }

    const best = (over ?? h?.hold)?.best?.[S.me] ?? (over && !over.showdown ? null : fresh ? ui.known : S.mine), five = over?.showdown && best?.cards, shown = over ? over.shown.includes(S.me) : h?.hold?.me
    // Your open cards lie on the cloth. The hidden ones are on your side until they're shown.
    const open = !mine || picking ? [] : five ? sorted([...s.up, ...s.down], five).map(c => card(c, { spare: !five.includes(c) })) : [...(shown ? s.down.map((c: number) => card(c)) : []), ...s.up.map((c: number, i: number) => card(c, { at: leaves(S.me, false)(i, s.up.length - 1) }))]
    const kept = !mine || shown || five ? [] : s.down.map((c: number, i: number) => { const at = leaves(S.me, true)(i, s.down.length - 1); return picking ? card(c, { tap: true, on: ui.sel.includes(c), at }) : secret(c, ui.eyes.includes(c), at) })
    // Between evenings the empty table shows how the last one went.
    const old = !h && S.last && !S.hands ? `<table class="old"><caption>${T.last}</caption><tbody>${S.last.rows.map((r: Any) => `<tr><th>${esc(r.name)}</th><td>${r.net > 0 ? '+' : ''}${r.net}</td></tr>`).join('')}</tbody></table>` : ''
    const dead = !online && now - ui.gone > 900, live = calling || (h?.just?.id === S.me && !over), room = o?.max ? o.max - s.bet - ui.x : 0, name = best && mine ? esc(T.hand(best)) + (fresh && !over ? ` + ${T.newOne}` : '') : ''
    const state = (!over && (s?.folded || (h && !s))) || me.away ? 'out' : '', left = plus(me.has, ui.bag, -1)
    return `<main class="cloth n${around.length} ${dead ? 'dead' : ''} ${picking && mine ? 'choosing' : over ? 'done' : ''}">${rivals}${middle(status, small)}
      <section data-k="me" class="patch me ${live ? 'live' : ''} ${over?.gain[S.me] ? 'won' : ''} ${state}">
        <div class="lane" data-k="lane"><p class="say ${calling ? '' : 'calm'}" data-k="say">${say ? `<b>${say}</b>` : ''}${hint ? `<small>${hint}</small>` : ''}</p><div class="put" data-k="put">${joined ? white() : s && !(s.folded && s.gone) ? spotted(s, h, me.chips) : ''}</div><div class="top" data-k="top">${top}</div></div>
        <div class="hand" data-k="hand" style="--g:${Math.max(0, open.length - 1)};--m:${Math.max(0, kept.length - 1)};--both:${open.length && kept.length ? 1 : 0}">${old || (open.length ? `<ul class="cards ${kept.length ? 'pub' : 'all'}" data-k="pub">${open.join('')}</ul>` : '') + (kept.length ? `<ul class="cards sec" data-k="sec">${kept.join('')}</ul>` : '')}</div>
        <div class="who" data-k="who"><h2><span>${esc(nm(me))}</span><b class="n">${worth(left)}</b></h2><p class="name" data-k="name">${name}</p></div>
        <div class="purse ${o?.max && !dead ? 'free' : ''}" data-k="purse"><div class="stock" data-k="stock" style="--tall:${high(me.has)}">${stock(left, (k, chips, n) => `<button data-k="${k}" class="slot ${o?.max && ((k === 'k' && h.street === 1) || room < VAL[k]) ? 'shut' : ''}" data-do="add" data-arg="${k}"${o?.max && !dead ? '' : ' disabled'} aria-label="${T.chip[k]} ${VAL[k]}, ×${n}">${chips}</button>`)}</div></div></section>
      <nav data-k="bar" class="bar"><div class="keys" data-k="keys">${keys}</div><div class="side" data-k="side">${btn('case', `${chip('w')}${T.change}`, 'menu')}${btn('sheet', T.sheet, 'menu')}</div></nav></main>`
  }

  function join() {
    const gone = S.players.filter((p: Any) => !p.on || p.id === S.was), claim = gone.find((p: Any) => p.id === ui.claim)
    return `<main class="cloth door"><section class="case"><h1>${T.title}</h1><p class="langs">${tongues()}</p>${box0()}</section>
      <section class="patch form"><p class="err" role="alert">${S && !online ? T.lost : ui.err === 'taken' ? T.taken : ui.err === 'full' ? T.full : ui.err === 'name' ? T.noName : ''}</p>${S.players.length < 4 ? `<form data-do="sit"><label for="name">${T.name}</label><input id="name" maxlength="14" autocomplete="off" enterkeyhint="go" required value="${esc(ui.draft)}"><button class="r">${T.sit}</button></form>` : `<p>${T.full}</p>`}</section>
      ${gone.length ? `<section class="patch form"><p>${claim ? esc(T.areYou(nm(claim))) : T.back}</p><div class="picks">${claim ? btn('claim', T.itsMe, 'w', claim.id) + btn('ask', T.notMe, 'k') : gone.map((p: Any) => btn(p.id === S.was ? 'claim' : 'ask', esc(T.iam(nm(p))), 'w', p.id)).join('')}</div></section>` : ''}
      <section class="patch form"><a href="/t/${key}/practice">${T.solo}</a></section></main>`
  }
  const tongues = () => (['ko', 'en'] as const).map(l => `<button data-k="l${l}" data-do="lang" data-arg="${l}" aria-pressed="${lang === l}" lang="${l}">${l === 'ko' ? '한국어' : 'English'}</button>`).join('')

  // The chip case. You hand something in and get the same worth back, and you do it yourself.
  function swaps() {
    const me = S.players.find((p: Any) => p.id === S.me), h = S.hand, inHand = h && !h.over && h.seats.some((s: Any) => s.id === S.me)
    const side = (c: Mix, verb: (x: string) => string) => { const i = c.findIndex(n => n), k = KINDS[i]; return `<span><i>${stack(k, c[i], 5)}</i>${verb(T.some(c[i], k))}</span>` }
    return `<div class="sheet case1"><header><h2>${T.swap}</h2>${btn('sheet', T.close, 'plain')}</header>${ui.need ? `<p class="need">${T.need(ui.need)}</p>` : ''}
      ${SWAPS.map(([a, b], i) => (ui.need && i > 1 ? '' : `<button data-k="s${i}" class="swap" data-do="swap" data-arg="${i}"${a.every((n, j) => me.has[j] >= n) && online && !ui.sent ? '' : ' disabled'}>${side(a, T.give)}${side(b, T.get)}</button>`)).join('')}
      ${me.chips < 300 && !S.practice && !inHand ? `<div class="acts">${btn('stack', T.more)}</div>` : ''}</div>`
  }

  function sheet() {
    if (ui.page === 'case') return swaps()
    const h = S.hand, inHand = h && !h.over && h.seats.some((s: Any) => s.id === S.me), me = S.players.find((p: Any) => p.id === S.me)
    const rows = [...S.players].map((p: Any) => ({ p, net: p.chips + (S.in.includes(p.id) ? 1 : 0) + (h && !h.over ? h.seats.find((s: Any) => s.id === p.id)?.paid ?? 0 : 0) - p.stacks * 300 })).sort((a, b) => b.net - a.net)
    const eg = ['Ts Js Qs Ks As', '5h 6h 7h 8h 9h', '9s 9d 9h 9c', 'Ks Kd Kh 4c 4s', '2d 6d 9d Jd Ad', '6c 7d 8s 9h Tc', 'Qs Qd Qc', 'Js Jh 4d 4c', 'As Ac', 'Kd']
    const mini = (s: string) => s.split(' ').map(x => { const u = 'chds'.indexOf(x[1]); return `<span class="${u === 1 || u === 2 ? 'r' : 'k'}">${x[0] === 'T' ? '10' : x[0]}${suit(u)}</span>` }).join('')
    return `<div class="sheet"><header><h2>${T.sheet}</h2>${btn('sheet', T.close, 'plain')}</header>
      <h3>${T.now}</h3><table><thead><tr><td></td>${T.cols.map((c: string) => `<td>${c}</td>`).join('')}</tr></thead><tbody>${rows.map(({ p, net }) => `<tr><th>${esc(nm(p))}</th><td>${net + p.stacks * 300}</td><td>${net > 0 ? '+' : ''}${net}</td></tr>`).join('')}</tbody></table>
      ${S.last ? `<h3>${T.last}</h3><table class="old"><tbody>${S.last.rows.map((r: Any) => `<tr><th>${esc(r.name)}</th><td></td><td>${r.net > 0 ? '+' : ''}${r.net}</td></tr>`).join('')}</tbody></table>` : ''}
      ${S.practice ? `<p><a href="/t/${key}">${T.family}</a></p>` : `<div class="acts">${me.chips < 300 ? btn('stack', T.more, '', '', inHand) : ''}${S.players.length < 4 ? btn('invite', T.invite) : ''}${btn('away', me.away ? T.unrest : T.rest, '', me.away ? '' : '1')}${ui.end ? `<p>${T.nightSure}</p>${btn('night', T.yes, 'r')}${btn('night0', T.no)}` : btn('end', T.night, '', '', h && !h.over)}
        ${S.players.filter((p: Any) => !p.on && !(h && !h.over && h.seats.some((s: Any) => s.id === p.id))).map((p: Any) => btn('remove', esc(T.free1(nm(p))), '', p.id)).join('')}${inHand ? `<p class="small">${T.busy}</p>` : ''}</div>`}
      <h3>${T.ranks}</h3><ol>${T.list.map((n: string, i: number) => `<li><span>${n}</span><span class="eg">${mini(eg[i])}</span></li>`).join('')}</ol><p>${T.low}</p><p>${T.suits} <span class="eg">${[3, 2, 1, 0].map(suit).join(' &gt; ')}</span></p>
      <p class="langs">${tongues()}</p><p class="credit" lang="en">Card faces: <a href="https://code.google.com/archive/p/vectorized-playing-cards/" target="_blank" rel="noreferrer">Vectorized Playing Cards 1.3</a>, copyright 2011 Chris Aguilar, used under the <a href="https://www.gnu.org/licenses/lgpl-3.0.html" target="_blank" rel="noreferrer">LGPL 3</a>.</p></div>`
  }

  // The cotton: threads of slightly uneven thickness, one way and the other. Woven once when the page
  // opens and kept as a picture, so it costs nothing while you play.
  try {
    const N = 512, c = doc.createElement('canvas'), g = c.getContext('2d')!, px = g.createImageData((c.width = N), (c.height = N))
    const thread = () => { // a soft wobble that joins up at the edges, so the tiles don't show
      const p = [7, 11, 17, 26, 39].map(f => [f, Math.random() * 6.3, Math.random()]), own = Math.random() * 5 - 2.5
      return Float32Array.from({ length: N }, (_, i) => own + p.reduce((t, [f, a, w]) => t + w * 1.5 * Math.sin((i / N) * 6.2832 * f + a), 0))
    }
    const warp = Array.from({ length: N / 2 }, thread), weft = Array.from({ length: N / 2 }, thread)
    for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i += 4) {
      const over = ((x >> 1) + (y >> 1)) & 1, v = 225 + (over ? warp[x >> 1][y] * 1.5 + weft[y >> 1][x] * 0.4 : weft[y >> 1][x] * 1.5 + warp[x >> 1][y] * 0.4) + ((x & y & 1) ? -5 : 1) + Math.random() * 3
      px.data[i] = v; px.data[i + 1] = v; px.data[i + 2] = v - 3; px.data[i + 3] = 255
    }
    g.putImageData(px, 0, 0)
    doc.documentElement.style.setProperty('--cotton', `url(${c.toDataURL()})`)
  } catch {} // without it the table is simply plain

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
  const place = (e: Any) => e && { at: spot(e), chips: [...e.querySelectorAll('g.c')].map((c: Any) => ({ k: c.dataset.c, e: c, ...spot(c)! })) }
  const cardsOf = (id: string, box: Any) => [...(id === S.me ? root.querySelectorAll('.me .cards li') : box?.querySelectorAll('.cards li') ?? [])] as Any[]
  function lie() {
    const h = S?.hand, on: Any = { heap: place(root.querySelector('.heap')), deck: spot(root.querySelector('.deck')), case: spot(root.querySelector('[data-do=case]')) }
    const has: Any = {}, put: Any = {}, pend: Any = {}
    for (const p of S.players) {
      const box = root.querySelector(`[data-k="${p.id === S.me ? 'me' : p.id}"]`), s = h?.seats.find((s: Any) => s.id === p.id)
      pend[p.id] = lifting(p.id); has[p.id] = plus(p.has, pend[p.id], -1); put[p.id] = s && !h.over ? s.put : isIn(p.id) ? [0, 0, 1] : NONE
      on[p.id] = { box, put: place(box?.querySelector('.put')), has: place(box?.querySelector('.stock')), pend: place(box?.querySelector('.top')), side: new Map(p.id === S.me ? cardsOf(p.id, box).map((l: Any) => [l.dataset.k, !l.firstElementChild.matches('.back')]) : []), cards: new Map(cardsOf(p.id, box).map((l: Any) => [l.dataset.k, spot(l.firstElementChild)])) }
    }
    return { no: h?.no ?? null, heap: h && !h.over ? h.pot : NONE, just: h?.just, street: h?.street, done: !!h?.over, up: !!h?.hold, on, has, put, pend, folded: Object.fromEntries((h?.seats ?? []).map((s: Any) => [s.id, s.folded])), chips: Object.fromEntries(S.players.map((p: Any) => [p.id, p.chips])), got: h?.over?.got ?? {}, back: h?.over?.back ?? h?.back }
  }
  const calm = matchMedia('(prefers-reduced-motion:reduce)'), air = doc.getElementById('air')!
  let fresh = new Set<Any>(), landed = 0
  // With Reduce Motion on, nothing flies: things fade in where they end up, at the same moments and with the same sounds.
  const move = (e: Any, frames: Any, o: Any) => (calm.matches ? e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, delay: (o.delay ?? 0) + o.duration * 0.4, fill: 'backwards' }) : e.animate(frames, o))
  const hide = (e: Any, ms: number) => ms > 0 && e.animate([{ opacity: 0 }, { opacity: 0 }], { duration: ms })
  // Chips leave from the top of where they were and come down exactly where the page has drawn them. The
  // drawn chip stays hidden until the moving one lands on it.
  function toss(from: Any, to: Any, c: Mix, o: { wait?: number; gap?: number; own?: boolean; slow?: number } = {}) {
    const kinds = list(c).reverse(), n = kinds.length
    if (!from || !to || !n) return
    const src = [...(from.chips ?? [])].reverse(), dst = (to.chips ?? []).filter((c: Any) => fresh.has(c.e))
    const pick = (l: Any[], k: string) => { const i = l.findIndex(c => c.k === k); return i < 0 ? null : l.splice(i, 1)[0] }
    const near = to.chips?.at(-1)?.w || from.chips?.at(-1)?.w || 24, few = n < 7
    kinds.slice(0, 48).forEach((k, i) => {
      const a = pick(src, k) ?? { ...from.at, w: near }, b = pick(dst, k), z = b ?? { ...((to.chips ?? []).filter((c: Any) => c.k === k).at(-1) ?? to.at), w: near }
      const far = Math.hypot(z.x - a.x, z.y - a.y), ms = (o.own ? Math.min(300, 170 + far * 0.4) : Math.min(560, 400 + far * 0.4)) * (o.slow ?? 1), delay = (o.wait ?? 0) + i * (o.gap ?? (few ? 70 : 26))
      if (!calm.matches) {
        air.insertAdjacentHTML('beforeend', `<svg class="stack" viewBox="0 0 100 69">${coin(k, 0, i + 40, true)}</svg>`)
        const e = air.lastElementChild!, lift = few ? 24 : 6, put = (p: Any, up = 0) => `translate(${p.x.toFixed(1)}px,${(p.y - up).toFixed(1)}px) scale(${(p.w / 40).toFixed(3)})`
        const mid = { x: a.x + (z.x - a.x) * 0.55, y: a.y + (z.y - a.y) * 0.55, w: Math.max(a.w, z.w) * (few ? 1.22 : 1) }
        e.animate([{ transform: put(a), easing: 'cubic-bezier(.35,.1,.6,.9)' }, { transform: put(mid, lift), offset: 0.52, easing: 'cubic-bezier(.3,.3,.5,1)' }, { transform: put(z) }], { duration: ms, delay, fill: 'both' }).onfinish = () => e.remove()
      }
      if (b) {
        fresh.delete(b.e); hide(b.e, delay + ms)
        const shade = b.e.parentNode.firstElementChild // a new stack has no shadow until its first chip is down
        if (fresh.delete(shade)) hide(shade, delay + ms)
      }
      landed = Math.max(landed, delay + ms)
      if (few) clack(delay + ms, 0.95)
    })
    // A handful of chips makes one sound, the way a real handful does, and not a row of clicks.
    if (!few) rake((o.wait ?? 0) + 150)
  }
  // Chips set down out of the case, one on another.
  function drop(chips: Any[], wait = 0) {
    const l = chips.filter(e => e.matches('g.c'))
    l.forEach((e, i) => {
      const at = wait + i * 26, ms = at + 190
      move(e, [{ opacity: 0, translate: '0 -46px' }, { opacity: 0, translate: '0 -46px', offset: at / ms }, { opacity: 1, offset: Math.min(0.99, (at + 40) / ms) }, { opacity: 1, translate: '0 0' }], { duration: ms, easing: 'linear' })
    })
    if (l.length) rake(wait + 60)
  }
  // Cards going back, face down, to whoever has the deck.
  function muck(cards: Any[], to: Any) {
    if (!to || calm.matches) return
    cards.forEach((c, i) => {
      air.insertAdjacentHTML('beforeend', `<span class="card back"><svg viewBox="0 0 100 140"><use href="#back"/></svg></span>`)
      const e = air.lastElementChild as HTMLElement
      e.style.width = c.w + 'px'
      e.animate([{ transform: `translate(${c.x}px,${c.y}px) translate(-50%,-50%)` }, { transform: `translate(${to.x}px,${to.y}px) translate(-50%,-50%) rotate(${(i % 5) * 14 - 30}deg) scale(${(to.w / c.w).toFixed(2)})`, opacity: 1, offset: 0.92 }, { transform: `translate(${to.x}px,${to.y}px) translate(-50%,-50%) scale(${(to.w / c.w).toFixed(2)})`, opacity: 0 }], { duration: 620, delay: i * 26, easing: 'cubic-bezier(.4,.1,.4,1)', fill: 'both' }).onfinish = () => e.remove()
    })
  }
  // A number that counts along while the chips arrive.
  function count(e: Any, from: number, to: number, wait: number, ms: number) {
    const t0 = performance.now(), step = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - t0 - wait) / ms))
      if (e.dataset.run !== String(t0)) return
      e.textContent = Math.round(from + (to - from) * p)
      if (p < 1) requestAnimationFrame(step); else delete e.dataset.run
    }
    e.dataset.run = String(t0); e.textContent = from
    requestAnimationFrame(step)
  }
  function settle(was: Any, now: Any) {
    const deck = now.on.deck ?? now.on.heap.at, dealing = now.no !== null && now.no !== was.no, cleared = now.no === null && was.no !== null
    fresh = new Set(added.flatMap(n => (n.querySelectorAll ? [n, ...n.querySelectorAll('g.c,.stack>ellipse')] : [])).filter(e => e.matches('g.c,.stack>ellipse')))
    landed = 0
    const middle = (l: Any) => ({ at: l.on.heap.at, chips: l.on.heap.chips })
    if (dealing || cleared) {
      const old = Object.values(was.on).flatMap((p: Any) => (p?.cards ? [...p.cards.values()] : []))
      if (old.length) { muck(old, deck); flick(40); flick(220); flick(420) }
      if (dealing) riffle(0)
    }
    for (const { id } of S.players) {
      const here = was.on[id], there = now.on[id]
      if (!here?.box || !there || !was.has[id]) continue // someone who has only just sat down
      const a = was.put[id], b = now.put[id]
      // Chips that lay there already stay in view, however the pile is drawn now.
      if (there.put && here.put) { const left = here.put.chips.map((c: Any) => c.k); for (const c of there.put.chips) { const i = left.indexOf(c.k); if (i >= 0 && fresh.has(c.e)) { left.splice(i, 1); fresh.delete(c.e); fresh.delete(c.e.parentNode.firstElementChild) } } }
      // What someone's own stacks gained and lost, once everything they pushed in or got back is accounted for.
      let own = plus(plus(now.has[id], was.has[id], -1), plus(now.pend[id], was.pend[id], -1))
      if (dealing) toss(here.put, now.on.heap, a, { wait: 250 })
      else if (now.no !== null && was.no !== null && (now.street !== was.street || (now.done || now.up) !== (was.done || was.up))) {
        const back = now.back?.id === id && !was.up ? least(now.back.c, a) : NONE
        toss(here.put, now.on.heap, more(a, back), { gap: 14 })
        if (now.back?.id === id && !was.up) { toss(worth(back) ? here.put : middle(was), there.has, now.back.c); own = plus(own, now.back.c, -1) }
        if (now.done && !was.done) own = plus(own, now.got[id] ?? NONE, -1)
        const straight = more(NONE, own) // pushed in and swept up before this screen could show it
        toss(here.has, now.on.heap, straight); own = plus(own, straight)
      } else {
        const d = plus(b, a, -1), out = more(d, NONE)
        if (worth(out)) {
          // First what comes off the stacks, then the chips that were already in the air, so a raise looks like a raise.
          const air = least(was.pend[id], out), rest = more(out, air), n0 = landed
          toss(here.has, there.put, rest)
          toss(here.pend, there.put, air, { wait: worth(rest) ? landed - n0 + 170 : 0 })
          own = plus(own, out)
          const sum = there.box.querySelector('.sum1')
          if (sum) { hide(sum, landed - 40); move(sum, [{ scale: 1.5 }, { scale: 1 }], { duration: 260, delay: landed - 40, easing: 'ease-out', fill: 'backwards' }) }
        } else {
          toss(here.has, there.pend, more(now.pend[id], was.pend[id]), { own: true })
          toss(here.pend, there.has, more(was.pend[id], now.pend[id]), { own: true })
          if (worth(more(NONE, d))) { toss(here.put, there.has, more(NONE, d)); own = plus(own, d) } // took their white back
        }
      }
      // Anything left over went to the case or came out of it: chips changed, or three hundred more.
      const gone = more(NONE, own), came = more(own, NONE)
      if (worth(gone) || worth(came)) {
        const far = { at: id === S.me ? now.on.case : { x: -40, y: there.has.at.y, w: 24 } }
        toss(here.has, far, gone)
        toss(far, there.has, came, { wait: worth(gone) ? 420 : 0, gap: 40 })
      }
      if (now.folded[id] && !was.folded[id] && !dealing) { muck([...here.cards.values()], deck); flick(40); flick(420) }
    }
    if (now.done && !was.done) {
      const wait = Math.max(landed + 180, 620), mid = landed ? { at: now.on.heap.at, chips: was.on.heap.chips } : was.on.heap
      for (const id in now.got) {
        const first = wait + 380
        toss(mid, now.on[id].has, now.got[id], { wait, gap: Math.min(30, 700 / Math.max(1, list(now.got[id]).length)), slow: 1.35 })
        for (const n of now.on[id].box.querySelectorAll('.n')) count(n, now.chips[id] - worth(now.got[id]), now.chips[id], first, Math.max(300, landed - first))
        for (const e of now.on[id].box.querySelectorAll('.lane em')) hide(e, first)
        hide(root.querySelector('.pot .words'), wait + 200)
      }
      // The heap waits for the last hand to be seen before it moves.
      for (const c of was.on.heap.chips) { air.insertAdjacentHTML('beforeend', `<svg class="stack" viewBox="0 0 100 69">${coin(c.k, 0, 20, true)}</svg>`); const e = air.lastElementChild!; e.animate([{ transform: `translate(${c.x}px,${c.y}px) scale(${c.w / 40})` }, { transform: `translate(${c.x}px,${c.y}px) scale(${c.w / 40})` }], { duration: wait + 40, fill: 'both' }).onfinish = () => e.remove() }
    }
    const sum = root.querySelector('.sum') as Any, held = worth(was.heap), full = worth(now.heap)
    if (sum && full > held && landed) count(sum, held, full, landed * 0.45, landed * 0.55)
    // A check is a rap on the table: that person's things jump, twice, and the word lands.
    if (now.just && now.just !== was.just && now.just.k === 'check') {
      const box = now.on[now.just.id].box
      if (!calm.matches) for (const e of box.querySelectorAll('.who,.purse,.hand .cards')) e.animate([{ translate: '0 0', easing: 'ease-out' }, { translate: '0 -9px', offset: 0.22, easing: 'ease-in' }, { translate: '0 0', offset: 0.42, easing: 'ease-out' }, { translate: '0 -6px', offset: 0.62, easing: 'ease-in' }, { translate: '0 0', offset: 0.8 }, { translate: '0 0' }], { duration: 520 })
      const word = box.querySelector('.word')
      if (word) move(word, [{ scale: 1.6, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 240, delay: 190, easing: 'ease-in', fill: 'backwards' })
      knock(210); knock(410, 1)
    }
    for (const id in now.on) {
      const old = was.on[id]?.cards
      if (!old || dealing || cleared) continue
      for (const li of now.on[id].box ? cardsOf(id, now.on[id].box) : []) {
        const a = old.get(li.dataset.k), z = now.on[id].cards.get(li.dataset.k)
        if (a && z && !li.dataset.at && Math.hypot(a.x - z.x, a.y - z.y) > 1.5) move(li.firstElementChild, [{ transform: `translate(${a.x - z.x}px,${a.y - z.y}px) scale(${a.w / z.w})` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.3,.7,.3,1)' })
      }
    }
    // You lift one of your hidden cards to look at it: the edge nearest you comes up. Let go and it drops back.
    if (!dealing && !cleared) for (const li of cardsOf(S.me, null)) {
      const k = li.dataset.k, before = was.on[S.me]?.side.get(k), up = now.on[S.me].side.get(k), c = +k.slice(1)
      if (before == null || before === up) continue
      // The last card: the back comes away slowly, from the bottom up, so you see it bit by bit.
      if (ui.slow === c && !calm.matches) {
        li.firstElementChild.insertAdjacentHTML('beforeend', back.replace('<svg', '<svg class="cover"'))
        li.firstElementChild.lastElementChild.animate([{ transform: 'none' }, { transform: 'translateY(-30%)', offset: 0.45 }, { transform: 'translateY(-101%)' }], { duration: 1300, easing: 'ease-in-out', fill: 'both' }).onfinish = (x: Any) => x.target.effect.target.remove()
        flick(80); continue
      }
      const mine = !!li.closest('.sec'), turn = (d: number) => (mine ? `perspective(700px) rotateX(${d}deg)` : `perspective(700px) rotateY(${d}deg)`)
      if (!calm.matches) {
        li.insertAdjacentHTML('beforeend', `<span class="card old ${before ? ((c & 3) === 1 || (c & 3) === 2 ? 'r' : 'k') : 'back'}">${before ? face(c) : back}</span>`)
        li.lastElementChild.animate([{ transform: turn(0) }, { transform: turn(before ? -90 : 90) }], { duration: 100, easing: 'ease-in', fill: 'both' }).onfinish = (x: Any) => x.target.effect.target.remove()
      }
      move(li.firstElementChild, [{ transform: turn(before ? 90 : -90) }, { transform: turn(0) }], { duration: 130, delay: 100, easing: 'ease-out', fill: 'backwards' })
      flick(before ? 60 : 20)
    }
    let n = 0, last = 0
    for (const e of added.flatMap(n => (n.querySelectorAll ? [n, ...n.querySelectorAll('.cards li')] : []))) {
      if (!e.matches('.cards li')) continue
      const at = e.dataset.at, c = e.firstElementChild, me = spot(e)!, id = e.closest('.rival')?.dataset.k ?? S.me
      if (at) {
        move(c, [{ transform: `translate(${deck.x - me.x}px,${deck.y - me.y}px) rotate(-50deg) scale(.4)`, opacity: 0 }, { opacity: 1, offset: 0.12 }, { transform: 'none' }], { duration: 400, delay: +at, easing: 'cubic-bezier(.2,.75,.3,1)', fill: 'backwards' })
        last = Math.max(last, +at + 400)
        if (n++ < 20) flick(+at + 300)
      } else if (id !== S.me && !was.on[id]?.cards.has(e.dataset.k)) { move(c, [{ transform: 'rotateY(90deg)' }, { transform: 'none' }], { duration: 340, easing: 'ease-out' }); if (!n++) flick(60) }
    }
    // Nobody can read their hand before the last card is down.
    if (last) for (const e of root.querySelectorAll('.me .name')) hide(e, last)
  }

  const root = doc.getElementById('app')!, box = doc.getElementById('box') as HTMLDialogElement
  function draw() {
    T = W[lang]
    doc.documentElement.lang = lang
    const seated = S?.me && S.players.some((p: Any) => p.id === S.me), t = doc.createElement('div')
    t.innerHTML = !S ? `<main class="cloth door"><p class="patch">${T.opening}</p></main>` : seated ? table() : join()
    const was = ui.lie && Object.assign(ui.lie, { on: lie().on })
    added = []
    morph(root, Object.assign(t, { id: 'app' }))
    const lies = seated ? lie() : null
    // If a movement ever goes wrong, the table itself must still be right.
    if (was && lies && !doc.hidden) { try { settle(was, lies) } catch (e) { console.error(e) } }
    // Sitting down: your chips come out of the case.
    else if (seated && !doc.hidden) for (const b of root.querySelectorAll('.stock')) drop([...b.querySelectorAll('g.c')].filter(e => added.some(n => n.contains(e))), 150)
    ui.lie = lies
    if (box.open && ui.page !== 'case' && S.hand && !S.hand.over && ui.sheet !== S.hand.no) box.close()
    if (box.open && seated) { const d = doc.createElement('dialog'); d.id = 'box'; d.innerHTML = sheet(); morph(box, d) }
    doc.getElementById('edge')!.className = seated ? 'dark' : ''
    const live = !!(S?.options || root.querySelector('.choosing .me.live') || (S?.me && !S.hand && S.deal && !due().length))
    doc.title = live ? '● ' + T.yourTurn : T.title
    // A button that has only just appeared takes no taps for a moment, so nobody presses it by accident.
    const now = performance.now(), bar = `${S?.hand?.n} ${ui.sure} ${ui.skip} ${[...root.querySelectorAll('.keys [data-k]')].map((b: Any) => b.dataset.k.replace(/^(call|raise|check)$/, 'go'))}`
    if (bar !== ui.bar) { ui.bar = bar; ui.fresh = now; for (const b of root.querySelectorAll('.keys>*')) b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out" }) }
    if (live && !wasMine) navigator.vibrate?.(60) // silent: nothing rings at a real table when it's your turn
    wasMine = live
    clearTimeout(soon)
    const next = Math.min(...[...Object.values(S?.skipIn ?? {}), 0].map(Number).filter(n => n > now && n < now + 6e5))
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
  function sound(i: number, ms: number, loud: number, long = 0.24) {
    when(() => {
      const src = audio.createBufferSource(), g = audio.createGain()
      src.buffer = tape; src.playbackRate.value = 0.95 + Math.random() * 0.1; g.gain.value = loud
      src.connect(g).connect(audio.destination)
      src.start(audio.currentTime + ms / 1000, Math.max(0, zero + 0.25 + i * 0.25), long)
    })
  }
  const any = (n: number) => Math.floor(Math.random() * n)
  function clack(ms: number, loud: number) {
    const at = performance.now() + ms
    if (Math.abs(at - lastClack) < 16) return
    lastClack = at
    sound(any(8), ms, loud * 0.5)
  }
  const flick = (ms: number) => sound(8 + any(4), ms, 0.32), riffle = (ms: number) => sound(12, ms, 0.4, 1)
  const knock = (ms: number, second = 0) => sound(16 + second, ms, 0.8), rake = (ms: number) => (any(2) ? sound(18, ms, 0.5, 0.95) : sound(22, ms, 0.5, 0.7))

  // ------------------------------------------------------------------ keeping a human pace
  // At a table one thing happens at a time: someone acts, everyone sees it, and only then is it the next
  // person's turn. So nothing is drawn the moment it arrives. It waits in line, and every move gets its own moment.
  type Step = [Any, number, boolean?]
  let steps: Step[] = [], beat: Any = 0, newest: Any = null
  // Long enough to see it happen and take it in, even while half listening to someone on the phone.
  const PACE: Any = { check: 1200, fold: 1350, call: 1400, bet: 1500, raise: 1900 }
  // The table right after someone's move, before the turn passes on.
  function acted(a: Any, did: Any): Any {
    return { ...a, options: null, skipIn: {}, players: a.players.map((p: Any) => (p.id === did.id ? { ...p, chips: p.chips - worth(did.c), has: plus(p.has, did.c, -1) } : p)), hand: { ...a.hand, just: did, turn: null, next: null, fresh: false, high: Math.max(a.hand.high, did.bet), seats: a.hand.seats.map((x: Any) => (x.id === did.id ? { ...x, last: did, bet: did.bet, put: plus(x.put, did.c), ...(did.k === 'fold' ? { folded: true, ...(did.id === a.me ? {} : { up: [], hidden: 0 }) } : {}) } : x)) } }
  }
  function play(m: Any) {
    // Once your white is in, the last hand is over for you: its cards go back and the table is empty again.
    if (m.hand?.over && m.in.includes(m.me)) m.hand = null
    // Until then you're still looking at the last hand, so nothing of the next one shows in it yet.
    else if (m.hand?.over) { for (const p of m.players) if (m.in.includes(p.id)) { p.chips++; p.has = plus(p.has, [0, 0, 1]) } m.in = [] }
    const a = newest?.hand, b = m.hand, same = a && b && a.no === b.no
    const still = { options: null, skipIn: {} }
    // Nothing moved: someone's connection came or went, say.
    if (same && a.n === b.n && a.street === b.street && !!a.over === !!b.over) { newest = m; if (beat) steps[steps.length - 1] = [m, 0, steps.at(-1)?.[2]]; else { S = m; draw() } return }
    // Not looking, a new hand, or something missed: go straight to how things are.
    if (doc.hidden || !same || a.over || b.street > a.street + (b.over ? 9 : 1) || b.n > a.n + 2) { clearTimeout(beat); steps = [] }
    else {
      const did = b.did
      if (a.street > 0 && did && b.n > a.n) steps.push([acted(newest, did), did.allin ? 2100 : PACE[did.k] - (did.id === m.me ? 250 : 0) + (b.over || b.street > a.street ? 200 : 0)])
      if (b.over?.showdown) {
        // One hand at a time, from whoever led the betting. Yours comes up in its turn too.
        const order = b.seats.map((s: Any) => s.id), from = order.indexOf(a.lead ?? b.lead), turn = [...order.slice(from), ...order.slice(0, from)].filter((id: string) => b.over.shown.includes(id))
        const left = b.seats.filter((s: Any) => !s.folded), before = m.players.map((p: Any) => ({ ...p, chips: p.chips - (b.over.gain[p.id] ?? 0), has: plus(p.has, b.over.got[p.id] ?? NONE, -1) })), pot = Object.values(b.over.got).reduce((a: Any, c: Any) => plus(a, c), NONE)
        for (let n = a.street + 1; n <= 3 && b.street > a.street; n++) steps.push([{ ...m, ...still, dealer: newest.dealer, mine: null, players: before, hand: { ...b, pot, over: null, turn: null, next: null, fresh: false, run: true, street: n, high: 0, back: b.over.back, seats: b.seats.map((s: Any) => (s.folded ? s : { ...s, bet: 0, put: NONE, last: null, up: s.up.slice(0, n < 2 ? 3 : 4), hidden: n < 3 ? 2 : 3, down: s.id === m.me ? s.down.slice(0, n < 3 ? 2 : 3) : null })) } }, 1500 + left.length * 260])
        const up = (shown: string[]) => ({ ...m, ...still, dealer: newest.dealer, mine: b.over.best[m.me], players: before, hand: { ...b, pot, over: null, turn: null, back: b.over.back, hold: { best: b.over.best, me: shown.includes(m.me) }, seats: b.seats.map((s: Any) => (s.id === m.me || shown.includes(s.id) ? s : { ...s, hidden: s.folded ? 0 : s.down?.length ?? s.hidden, down: null })) } })
        steps.push([up([]), 900])
        turn.forEach((_: string, i: number) => steps.push([up(turn.slice(0, i + 1)), 1150]))
      }
      // A new card for everyone: first it lands (and you turn up your last one), then someone is asked to act.
      if (!b.over && b.street > a.street) steps.push([{ ...m, ...still, hand: { ...b, turn: null, next: null } }, 1150 + b.seats.filter((s: Any) => !s.folded).length * 260])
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
  let ws: WebSocket | null = null, tries = 0, dead: Any = 0, deadAt = 0
  const tell = (m: Any) => {
    if (ws?.readyState !== 1) return
    ws.send(JSON.stringify(m))
    ui.sent = true
    draw()
    check(2500) // an answer has to come back, or the line is dead and the table says so
  }
  function connect() {
    if (ws && ws.readyState < 2) return
    const w = (ws = new WebSocket(`${location.protocol === 'http:' ? 'ws' : 'wss'}://${location.host}/ws/${key}${practice ? '/practice' : ''}?me=${token}`))
    w.onmessage = e => {
      clearTimeout(dead); dead = 0
      const m = JSON.parse(e.data)
      if (m.hi) return
      if (m.held) { ui.held = m.held; if (S?.hand) draw(); return }
      if (m.look) { ui.looks[m.look.id] = m.look; if (S?.hand) draw(); return }
      if (m.no) { ui.err = m.no; ui.sent = false; return }
      online = true; tries = 0
      const t = performance.now()
      for (const k in m.skipIn) m.skipIn[k] += t
      if (m.me) ui.err = ''
      ui.sent = false
      if (m.news && m.news.n !== seenNews) {
        const say = seenNews && m.news.who !== m.me && T.news[m.news.k]
        seenNews = m.news.n
        if (say) { const p = m.players.find((p: Any) => p.id === m.news.who); ui.note = say(p ? nm(p) : ''); setTimeout(() => { ui.note = ''; draw() }, 4500) }
      }
      play(m)
      wake()
    }
    w.onclose = () => {
      if (w !== ws) return
      if (online) { ui.gone = performance.now(); setTimeout(draw, 950) }
      online = false; ui.sent = false
      draw()
      setTimeout(connect, Math.min(5000, 400 * 2 ** tries++))
    }
  }
  // A phone can come back to a connection that looks open but isn't, so ask and expect an answer.
  function check(within: number) {
    if (ws?.readyState !== 1) return
    const w = ws
    w.send('{"t":"hi"}')
    const by = performance.now() + within
    if (dead && deadAt <= by) return
    clearTimeout(dead); deadAt = by
    dead = setTimeout(() => { dead = 0; if (w === ws) { ws = null; w.close(); if (online) ui.gone = performance.now(); online = false; draw(); connect(); setTimeout(draw, 950) } }, within)
  }
  setInterval(() => check(3000), 4000)
  // Phones drop the connection in the background, so check the moment someone comes back.
  addEventListener('online', connect)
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
  const hold = (bag: Mix) => { Object.assign(ui, { bag, x: worth(bag) }); navigator.vibrate?.(8); shout({ t: 'hold', x: bag }); draw() }
  const mine = () => S.players.find((p: Any) => p.id === S.me).has as Mix, black = () => S.hand?.street !== 1
  // Short of the right chips? Nothing is changed behind your back: the case opens and says what you need.
  const lack = (n: number) => { ui.need = n; open('case') }
  const open = (page: string) => { ui.end = false; ui.page = page; ui.sheet = S.hand?.over ? 0 : S.hand?.no; box.innerHTML = sheet(); if (!box.open) box.showModal(); box.scrollTop = 0 }
  // A peek lasts as long as your finger stays on the card. A quick tap gives a short look. Then it's face down again.
  let eye: Any = null, letGo = 0
  const seen0 = () => shout({ t: 'look', i: ui.eyes.map((c: number) => S.hand.seats.find((s: Any) => s.id === S.me).down.indexOf(c)) })
  function lift(c: number) {
    if (eye?.c === c && !eye.down) return
    clearTimeout(eye?.timer)
    const first = ui.unseen === c
    eye = { c, until: performance.now() + (first ? 2300 : 900) }
    ui.eyes = [c]; learn('look'); ui.slow = first ? c : null
    seen0(); draw(); ui.slow = null
    // The name of your hand waits until the whole card has been seen.
    if (first) setTimeout(() => { if (ui.unseen !== c) return; ui.unseen = -1; keep.set('seen', `${S.hand?.no}.${c}`); draw() }, 1300)
  }
  function lower() {
    if (!eye || eye.down) return
    const now = eye; now.down = true; letGo = performance.now()
    now.timer = setTimeout(() => { if (eye !== now) return; eye = null; ui.eyes = []; if (S.hand) seen0(); draw() }, Math.max(0, now.until - letGo))
  }
  // The one way of saying no: the thing itself shakes its head.
  const rock = (b: Any) => b?.animate([0, -4, 4, -3, 3, 0].map(x => ({ translate: `${x}px 0` })), { duration: 240 })
  const go: Any = {
    mark(c: string, b: Any) { const n = +c, on = ui.sel.includes(n); if (!on && ui.sel.length > 1) return rock(b); ui.sel = on ? ui.sel.filter((x: number) => x !== n) : [...ui.sel, n]; flick(0); draw() },
    choose: () => tell({ t: 'pick', cards: ui.sel, ...at() }),
    peek(v: string) { if (!eye && performance.now() - letGo > 400) { lift(+v); lower() } }, // from a keyboard or a screen reader
    fold() {
      if (S.options?.check && !ui.sure) return soft('sure', true, 3500)
      tell({ t: 'act', move: { k: 'fold' }, ...at() })
    },
    check: () => tell({ t: 'act', move: { k: 'check' }, ...at() }),
    // Chips you've already put forward count towards the call, and the rest is counted out of your stacks.
    call() { const o = S.options, rest = exact(plus(mine(), ui.bag, -1), o.call - ui.x, black()); if (rest) tell({ t: 'act', move: { k: 'call', c: plus(rest, ui.bag) }, ...at() }); else lack(o.call) },
    // A tap on one of your stacks picks up one chip. It lies on your side until you bet it. A stack you can't use
    // right now shakes and says why.
    add(k: string, b: Any) {
      const o = S.options, n = VAL[k], no = k === 'k' && S.hand?.street === 1, room = o?.max ? o.max - S.hand.seats.find((s: Any) => s.id === S.me).bet - ui.x : 0
      if (o && !no && room >= n) { ui.sure = false; ui.why = ''; return hold(plus(ui.bag, one(k))) }
      if (o) {
        rock(b)
        // In round 1 the limit is whatever keeps everyone from going all in, so name the person it depends on.
        const h = S.hand, left = (id: string) => S.players.find((p: Any) => p.id === id).chips
        const low = h.seats.filter((s: Any) => !s.folded && left(s.id) > 0).sort((a: Any, b: Any) => a.bet + left(a.id) - b.bet - left(b.id))[0]
        const tight = h.street === 1 && (h.high > 0 || low.bet + left(low.id) <= 4)
        return soft('why', no ? T.noBlack : tight ? T.noAllin(low.id === S.me ? '' : esc(nm(S.players.find((p: Any) => p.id === low.id))), left(low.id)) : h.high === 0 && h.street < 3 ? T.cap : '', 2600)
      }
    },
    take(k: string) { hold(plus(ui.bag, one(k), -1)) },
    // All in, or as much as anyone could match. It only picks the chips up: the button below is what bets them.
    push() { const n = S.options.max - S.hand.seats.find((s: Any) => s.id === S.me).bet, c = exact(mine(), n, black()); if (c) hold(c); else lack(n) },
    raise() { tell({ t: 'act', move: { k: 'raise', to: S.hand.seats.find((s: Any) => s.id === S.me).bet + ui.x, c: ui.bag }, ...at() }) },
    ante() { if (mine()[2]) tell({ t: 'ante' }); else lack(1) },
    case() { ui.need = 0; open('case') },
    swap(i: string) { hold(NONE); box.close(); tell({ t: 'swap', k: +i }) },
    deal: (some = '') => (some && ui.skip !== 'deal' ? soft('skip', 'deal', 4000) : tell({ t: 'deal' })), show: () => tell({ t: 'show' }), stack() { box.close(); tell({ t: 'stack' }) },
    skip: (id: string) => (ui.skip === id ? tell({ t: 'skip', id }) : soft('skip', id, 4000)), claim: (id: string) => tell({ t: 'claim', id }), ask(id: string) { ui.claim = id; draw() }, remove: (id: string) => tell({ t: 'remove', id }),
    away(on: string) {
      box.close()
      if (on && S.hand && !S.hand.over && S.hand.seats.some((s: Any) => s.id === S.me && !s.folded)) soft('note', T.restAfter, 4500)
      tell({ t: 'away', on: !!on })
    },
    end() { ui.end = true; draw(); box.querySelector('[data-do=night]')?.scrollIntoView({ block: 'center' }) }, night() { ui.end = false; box.close(); tell({ t: 'night' }) }, night0() { ui.end = false; draw() },
    sheet() { if (box.open) box.close(); else open('menu') },
    lang(l: Any) { lang = l; keep.set('lang' + slot, l); draw(); if (box.open) box.innerHTML = sheet() },
    async invite() {
      const url = location.origin + '/t/' + key
      try { if (navigator.share) await navigator.share({ title: W.ko.title, url }); else { await navigator.clipboard.writeText(url); ui.note = T.copied; draw(); setTimeout(() => { ui.note = ''; draw() }, 3000) } } catch {}
    },
  }
  doc.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest('[data-do]:not(form)') as HTMLButtonElement | null
    if (e.target === box) return box.close()
    if (b?.closest('.keys') && /^(deal|ante|stack|show|skip|choose|fold|check|call|away)$/.test(b.dataset.do!) && performance.now() - ui.fresh < 350) return
    if (b && !b.disabled) go[b.dataset.do!](b.dataset.arg, b)
  })
  // Holding a card. Slide to the next one and you look at that instead.
  const under = (e: PointerEvent) => (doc.elementFromPoint(e.clientX, e.clientY)?.closest('[data-do=peek]') ?? null) as HTMLElement | null
  let finger = -1
  doc.addEventListener('pointerdown', e => { const b = under(e); if (b && e.button === 0) { finger = e.pointerId; lift(+b.dataset.arg!) } })
  doc.addEventListener('pointermove', e => { if (e.pointerId !== finger || !eye) return; const b = under(e); if (b && +b.dataset.arg! !== eye.c) lift(+b.dataset.arg!) })
  for (const k of ['pointerup', 'pointercancel'] as const) doc.addEventListener(k, e => { if (e.pointerId === finger) { finger = -1; lower() } })
  // The ring round whatever has the focus is for people using a keyboard.
  addEventListener('keydown', () => doc.documentElement.classList.add('typing')); addEventListener('pointerdown', () => doc.documentElement.classList.remove('typing'))
  doc.addEventListener('contextmenu', e => { if ((e.target as HTMLElement).closest('.sec')) e.preventDefault() })
  doc.addEventListener('input', e => { ui.draft = (e.target as HTMLInputElement).value })
  doc.addEventListener('submit', e => { e.preventDefault(); tell({ t: 'sit', name: ui.draft }); wake() })
  draw()
  connect()
}
