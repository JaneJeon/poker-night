// The page is this shell, the styles, and the client function above.
//
// Everything on screen is drawn from the family's own set, from photos of it: the plain
// off-white cotton they play on, the dice chips and the aluminium
// case with black velvet. The cards are a modern casino deck: tall thin corner figures, big pips, the
// traditional two-headed court cards, and a woven blue diamond back that runs to the edge. The cotton is the table. The case is the bottom of the
// screen, where your choices are, and the three buttons are the three chips seen edge-on: black folds,
// white stays in, red puts more in. Chips, cards and buttons are matte, because the real ones are.
import { readFileSync } from 'node:fs'
import { client } from './client'
import { readGrip } from './grip'

// Single player is a program of its own in the page: the rules, the bots and the room, joined into one script (solo.ts).
const made = await Bun.build({ entrypoints: [new URL('./solo.ts', import.meta.url).pathname], target: 'browser', format: 'iife', minify: true })
if (!made.success) throw new Error(made.logs.join('\n'))
const SOLO = (await made.outputs[0].text()).replaceAll('</script', '<\\/script')

const TAPE = readFileSync(new URL('../art/tape.mp3', import.meta.url)).toString('base64'), photo = (f: string) => `url(data:image/webp;base64,${readFileSync(new URL('../art/' + f, import.meta.url)).toString('base64')})`, INTERACT = readFileSync(new URL('../lib/interact.min.js', import.meta.url), 'utf8').replace(/\n?\/\/# sourceMappingURL.*\n?$/, ''), CUTS = readFileSync(new URL('../art/cuts.json', import.meta.url), 'utf8')

export const CSS = `
:root{--ink:#17181c;--soft:#33363c;--navy:#25347c;--red:#b3202a;--pip:#b20f2a;--ivory:#ebe8dc;--velvet:#101114;--cloth:#e2e2df;
--alu:linear-gradient(#f7f8f9,#c3c7cb 14%,#eceef0 26%,#b4b9be 40%,#dfe2e5 62%,#a3a8ae 88%,#80858b)}
*{box-sizing:border-box;margin:0;padding:0}
html{height:100%;background:var(--cloth);-webkit-text-size-adjust:100%}
body{position:fixed;inset:0;overflow:clip!important;color:var(--ink);font:500 17px/1.3 "Gothic A1","Apple SD Gothic Neo","Malgun Gothic",sans-serif;word-break:keep-all;overflow:hidden;-webkit-tap-highlight-color:transparent;touch-action:manipulation;user-select:none;-webkit-user-select:none}
button,input{font:inherit;color:inherit;border:0;background:none;border-radius:0}
button{cursor:pointer}button:disabled{cursor:default}
ul,ol{list-style:none}a{color:inherit;text-underline-offset:4px}
:focus-visible{outline:none}.typing :focus-visible{outline:3px solid var(--navy);outline-offset:-4px;box-shadow:inset 0 0 0 6px #fff}
#app{height:100dvh}
/* Safari paints the area round its address bar in the colour of whatever fixed thing touches the bottom edge, so
   that is this strip and nothing else: the same as the cloth. */
#edge{position:fixed;inset:auto 0 0;height:8px;z-index:-1;pointer-events:none;background-color:#e1e1de}
.suit{width:.8em;height:.8em;vertical-align:-.06em;fill:currentColor}
.suit.r,.r>.suit{fill:var(--red)}.suit.k{fill:var(--ink)}
.chip{--c:var(--ivory);--n:var(--navy);width:1.35em;height:1.35em;vertical-align:-.32em;overflow:visible}
.chip.r{--c:#ad2330;--n:var(--ivory)}.chip.k{--c:#1d1e23;--n:var(--ivory)}
/* every chip stands on the table: --w is how wide one is */
.stack{display:block;flex:none;width:var(--w);aspect-ratio:100/69;overflow:visible;pointer-events:none}
#air{position:fixed;inset:0;z-index:8;pointer-events:none;overflow:hidden}#air>*{position:absolute;left:0;top:0}#air>.stack{--w:40px;left:-20px;top:-13.8px}#air .spin{animation:spin .5s cubic-bezier(.3,.6,.4,1)}#air .card{--cw:60px}
@keyframes spin{from{transform:rotate(-150deg)}}
.stock,.put,.bet,.more{display:flex;align-items:flex-end}.stock>*,.bet>*,.more>*{position:relative;flex:none}
.stock{--w:var(--rw,26px);gap:1px;height:calc(var(--w)*(.7 + .084*9))}.stock>*{display:flex;align-items:flex-end;gap:1px}.stock>*+*,.stock>span>*+*{margin-left:calc(var(--w)*var(--over,0)*-1)}
.deep{display:grid!important;grid-template-columns:auto 1fr;align-items:end}.deep>[data-k=w]{grid-area:1/1/2/3;z-index:1;margin-left:0!important}.deep>[data-k=k]{grid-column:1}.deep>:is([data-k=k],[data-k=r]){grid-row:1;translate:0 calc(var(--w)*-.3)}.deep>[data-k=r]{grid-column:2}
/* a number lies beside the chips it counts */
.cnt{font-style:normal;font-variant-numeric:tabular-nums;white-space:nowrap;line-height:1}
/* a stack takes the room it stands in */
.pile{height:calc(var(--w)*(.63 + .084*var(--t)));display:flex;align-items:flex-end}
/* a bet: colours set down close together, blacks a little behind */
.bet>*+*,.more>*+*,.need0>*+*{margin-left:calc(var(--w)*max(var(--snug,0),.08)*-1)}:is(.bet,.need0,.more)>.one+.one{margin-left:calc(var(--w)*(var(--snug,0)*-1) + 4px)}.bet>:nth-child(2),.more>:nth-child(2){translate:0 calc(var(--w)*.14)}
.u{--c:#f1eee3;--n:#25347c;display:inline-block;width:.86em;height:.86em;margin-left:.18em;vertical-align:-.09em;border-radius:50%;box-shadow:0 0 0 .5px #17181c80}.sum{display:inline-flex;align-items:center}.sum .u{margin-left:.22em}
.heap{position:relative;font-size:var(--w)}.heap .stack{position:absolute;left:50%;top:56%;margin:-.345em -.5em}

/* The table. --dk is how wide the deck is in front of somebody else. On a phone everyone is a row, in playing order, and you're at the bottom.
   --rw and --w1 are how wide a chip is in front of the others and in front of you, --wr and --wb the ones they and you
   have bet. None of these ever changes with what is going on. */
/* --bx is where the place for this round's bets begins, in every row and in front of you. It comes first: names, words and numbers
   make do with what's beside it. */
/* the measures everything on a phone is made of */
.cloth{
  --pad:min(14px,3.2vw);
  /* Somebody else's row: four stacks, the deck, their bet. Whatever begins on the left begins on the same line, at --pad, and whatever
     ends on the right ends at --pad from the other side. */
  --dk:min(31px,7.2vw);
  --rw:min(30px,7vw);
  --stacks:calc(var(--rw)*4 + 3px);
  --bx:calc(var(--stacks) + var(--dk) + 13px);
  --bets:calc(var(--rw)*2.1);
  --wr:var(--rw);
  --nl:24px;
  --f:min(17px,4.2vw);
  --num:min(20px,5vw);
  /* your own side: what you bet, your cards, your stacks */
  --w1:clamp(40px,7dvh,50px);
  --wb:min(33px,7.6vw,4.6dvh);
  --lh:clamp(48px,8.6dvh,62px);
  --ph:calc(var(--w1)*1.456 + 5px);
  --say:min(23px,5.6vw);
  /* the strip, the pile's band and the buttons */
  --strip:30px;
  --band:54px;
  --bar:80px;
  /* what's left in height is for cards: three rows of the others and one of your own */
  --rest:calc(100dvh - var(--strip) - var(--band) - var(--bar) - var(--lh) - var(--ph) - 13px);
  --share:.31;
  --mine:clamp(17.1vw,var(--rest)*var(--share)/1.4,(100vw - 2*var(--pad))/4.08);
}
.cloth{position:relative;isolation:isolate;height:100%;overflow:clip;display:grid;
/* the family's own white cotton, from photographs of it (art/cloth.py): the threads, repeated, over the folds of the whole cloth */
background:${photo('weave.webp')} 0 0/108px,${photo('folds.webp')} 50% 50%/cover,#fff;background-blend-mode:multiply}
@media (min-aspect-ratio:1/1){.cloth{background-image:${photo('weave.webp')},${photo('folds-wide.webp')};background-size:150px,cover}}
.cloth:not(.door){grid-template:auto minmax(0,1fr) auto calc(var(--lh) + var(--ph) + 13px + var(--mine)*1.4) auto/minmax(0,1fr)}
.n1{--share:.37}
.rivals{display:grid;grid-auto-rows:minmax(0,1fr);min-height:0}
.patch{position:relative;padding:5px var(--pad);min-width:0;min-height:0}
/* the line is dead: so is the table */
.dead>:not(.bar){filter:grayscale(1) opacity(.45)}
h2{font-weight:600}.n{font-size:var(--num);font-weight:600;color:var(--soft)}.purse .n{color:var(--ink)}.own{display:flex;align-items:flex-end;gap:7px}
.id{align-items:center;height:var(--nl)}.who h2{font-size:16px;line-height:21px;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border-radius:3px}
/* how far the hand has come: the three cards that come one by one, two open and one face down */
.round{font-size:min(20px,4.8vw);font-weight:700;line-height:1.2;white-space:nowrap}
/* who started, and the cards that made them */
.lead{flex:none;align-self:center;font-style:normal;font-size:14px;font-weight:700;line-height:1;padding:3px 6px 2px;border-radius:4px;color:var(--ink);box-shadow:inset 0 0 0 1.5px var(--ink);white-space:nowrap}.by{display:flex;align-items:center;gap:8px}.by:empty{display:none}.cards li{transition:translate .35s cubic-bezier(.3,.7,.3,1)}
.did{font-size:15.5px;line-height:20px;font-weight:500;font-style:normal;color:var(--soft);white-space:nowrap}.hand>.did{align-self:center;padding-right:6px}
/* whoever we're waiting for */
.say .by>b{line-height:1.24}.rival h2,.say .by>b{padding:.09em .34em 0;margin-left:-.34em;border-radius:.2em;transition:background-color .25s,color .25s}.on h2,.say:not(.calm) .by>b{background:var(--navy);color:#fff;justify-self:start}

.card{position:relative;display:block;width:100%;aspect-ratio:5/7;border-radius:calc(var(--cw)*.055);overflow:hidden;background:#fff;color:var(--ink);box-shadow:0 0 0 .5px #17181c42,0 1px 3px #0000003d}
.card.k{color:#101114}.card.r{color:var(--pip)}
.lift{position:absolute;inset:0}.card .cover{position:absolute;inset:0;z-index:1;box-shadow:0 1px 4px #0008}.card svg{display:block;width:100%;height:100%;fill:currentColor}
.back{box-shadow:0 0 0 1px #fdfdfb,-2px 1px 4px #000000a6}
/* once hands are compared: the cards that won move up, all the others lie in the shade, and none of them changes places */
.cards{display:flex}.cards li{position:relative;flex:0 1 var(--cw);min-width:0}.cards li>.card{width:var(--cw)}.cards li:last-child{flex-shrink:0}
.told .card{transition:filter .35s,box-shadow .35s}.told .spare .card{filter:brightness(.82) saturate(.8)}.told .key{translate:0 calc(var(--cw)*-.2)}.rival .told .key{translate:0 calc(var(--cw)*-.04)}.rival .told .spare{translate:0 calc(var(--cw)*.14)}.told .key .card{box-shadow:0 0 0 .5px #17181c42,0 7px 12px -3px #000a}
.gone .cards,.cards.gone{filter:grayscale(.55) opacity(.42)}.gone p{visibility:hidden}

/* somebody else's place: who they are and what they have, what they did this round, and their cards */
.rival{
  display:grid;
  container-type:size;
  --st:calc(var(--cw)*.33);
  --bk:calc(var(--cw)*.15);
  --gap:0px;
}
.rival .cards{width:calc(var(--cw) + var(--us)*var(--st) + var(--bs)*var(--bk))}
.rival .cards.open{--st:calc(var(--cw)*.25)}
.rival .cards li{flex:0 0 var(--st)}
.rival .cards .b{flex-basis:var(--bk)}
.rival .cards li:last-child{flex-basis:var(--cw)}
.who{position:relative;z-index:1;min-width:0}
.rival .lane{--w:var(--wr);display:flex;min-width:0}
.put{display:flex;align-items:flex-end}
.by .word{color:var(--soft);font-weight:500}
@media not all and (min-width:900px) and (min-height:560px) and (min-aspect-ratio:1/1){
/* The name and the number stand right above the stacks, and what somebody says right above their bet. */
.rival{
  --cw:min(100cqh*.714,(100cqw - var(--bx) - var(--bets) - 6px)/2.44);
  grid-template:var(--nl) calc(var(--rw)*1.46)/var(--bx) var(--bets) minmax(0,1fr);
  align-content:center;
  row-gap:2px;
  padding-block:1px;
}
.who{display:contents}
.id{grid-area:1/1/2/3;z-index:1;display:flex;align-items:flex-end}
/* A name gives way to what's said beside it, but a short one is never cut. */
.nm{
  flex:0 999999 var(--bx);
  min-width:calc(66px + var(--num)*2.2);
  display:flex;
  align-items:center;
  gap:6px;
  height:var(--nl);
  padding-right:6px;
}
.short .nm{min-width:max-content}
.nm .n,.nm .by,.short h2{flex:none}
.who .deck{grid-area:2/1;align-self:end;width:var(--dk);margin-left:calc(var(--stacks) + 7px)}
.rival .own{grid-area:2/1}
.line{flex:1 1 auto;min-width:0;min-height:var(--nl);display:flex;align-items:flex-end}
.line>:is(.word,.did){flex:1 1 auto;white-space:normal;line-height:1.1;padding-bottom:3px}
.line .word:not(.top1){font-weight:600}
.line .word.top1{font-size:var(--f)}
.line .long,.rival:not(.short) .line .word{font-size:calc(var(--f)*.88)}
.line .cost{margin:0!important}
.rival .lane{grid-area:2/2;align-self:end}
.rival .put{flex:1;min-width:0}
.rival .hand{grid-area:1/3/3/4;align-self:center;justify-self:end}
/* a very big heap is no wider than its place either */
.rival .won .heap{--w:calc(var(--wr)*.75)}
.rival .won.big .heap{--w:calc(var(--wr)*.55)}
.rival .won .long{font-size:calc(var(--f)*.8)}
/* seven open cards are wider than any hand in play, and nobody bets any more then: they take a little of the bet's place */
.rival:has(.told) :is(.line,.lane){padding-right:calc(var(--cw)*.06)}
}
/* With one or two others there's height to spare: what they say and bet comes under their stacks, and their cards get its width. */
@media (min-height:601px) and (max-aspect-ratio:1/1){
:is(.n1,.n2) .rival{
  --cw:min(100cqh*.714,(100cqw - var(--bx) - 6px)/2.5);
  grid-template:var(--nl) calc(var(--rw)*1.46) 23px calc(var(--rw)*1.2)/var(--bx) minmax(0,1fr);
}
:is(.n1,.n2) .id{display:contents}
:is(.n1,.n2) .nm{grid-area:1/1}
:is(.n1,.n2) .line{grid-area:3/1;min-height:0}
:is(.n1,.n2) .rival .lane{grid-area:4/1}
:is(.n1,.n2) .won{flex-direction:row-reverse;align-items:center;justify-content:flex-end;gap:6px;width:auto;margin:0}
:is(.n1,.n2) .rival .hand{grid-area:1/2/5/3}
}
.need0.bets{--w:var(--wr)}
.need0.bets>*+*{margin-left:calc(var(--w)*var(--over,0)*-1 + 1px)!important}
.bets .lot>.one+.one{margin-left:calc(var(--w)*var(--over,0)*-1 + 1px)}
/* what somebody has just won, as it lay in the middle */
.won{display:flex;flex-direction:column-reverse;align-items:flex-end;gap:1px;width:100%;margin-bottom:-4px}.won .heap{width:100%;height:calc(var(--rw)*1.46 + 5px - var(--f))}.won .heap .stack{top:68%}.won .word.top1{line-height:var(--f);font-size:calc(var(--f)*.9)}
.word{font-size:var(--f);font-weight:600;color:var(--ink);line-height:20px;white-space:nowrap}.word.top1{font-weight:700;color:var(--ink);font-size:calc(var(--f)*1.18)}.cnt.sum1{font-size:var(--f);font-weight:700;line-height:20px;white-space:nowrap}

.rival .hand{position:relative}.rival .cards:empty{width:0}

/* not here, or without chips. Whoever folds only loses their cards. */
.absent :is(.nm,.own){opacity:.42;transition:opacity .4s}.out h2{font-weight:500}
/* the middle: the pot, and on a phone the menu */
.pot{--cw:52px;display:grid;grid-template-columns:var(--bx) calc(var(--wr)*3) minmax(0,1fr);align-items:center;height:var(--band);padding-block:3px}.pot>:is(.heap,.deck){grid-area:1/2;justify-self:center}.words{grid-area:1/3;min-width:0;padding-left:max(26px,var(--wr)*.95)}
.heap{--w:var(--wr);height:48px;flex:none}.pot .heap{width:100%}.idle .heap{display:none}
.status{font-size:23px;font-weight:700;line-height:1.1;font-variant-numeric:tabular-nums;text-wrap:balance}.small{font-size:15px;line-height:1.25;color:var(--soft)}.small:empty,.status:empty{display:none}.small span{white-space:nowrap}

.deck{display:block;width:calc(var(--cw)*.8);flex:none;padding:0}button.deck{cursor:pointer}.deck svg{display:block;width:100%;height:auto;filter:drop-shadow(1px 2px 1.5px #0007)}.next0{transition:transform .3s cubic-bezier(.3,.7,.3,1);opacity:0}.off .next0{opacity:1;transform:translate(-30px,15px) rotate(-7deg)}.deck svg{overflow:visible}
.rival h2 button{font-weight:inherit;padding:0;text-decoration:underline;text-underline-offset:4px;text-decoration-thickness:1px;position:relative}.rival h2 button::after{content:"";position:absolute;inset:-12px -10px}.id .send{min-height:0;padding:0;font-size:inherit;line-height:1.3;position:relative}.id .send::after{content:"";position:absolute;inset:-12px -8px}.who:has([data-do=remove]){opacity:1}.who:has([data-do=remove]) .own{opacity:.42}

/* what's about the table and doesn't lie on it: each of the three has its own spot, whether the others are there or not */
.strip{
  position:relative;
  z-index:8;
  display:grid;
  grid-template-columns:minmax(0,1fr) auto auto;
  align-items:center;
  gap:20px;
  height:var(--strip);
  padding:0 var(--pad);
  font-size:17px;
}
.strip .round{grid-column:1}
.strip .send{grid-column:2}
.strip .menu{grid-column:3;color:var(--soft)}
.strip .menu svg{
  display:block;
  width:1.5em;
  height:1.5em;
  fill:none;
  stroke:currentColor;
  stroke-width:2;
  stroke-linecap:round;
}
/* a finger needs more room than the word */
.strip button{position:relative;white-space:nowrap}
.strip button::after{content:"";position:absolute;inset:-4px -10px -14px}
.send{
  font-weight:700;
  color:var(--navy);
  text-decoration:underline;
  text-underline-offset:4px;
  text-decoration-thickness:1.5px;
}
/* a place nobody has taken yet: only the outline of the chips that will stand there */
.free{pointer-events:none}.free .ghost{opacity:.17}.free .shell>path{stroke:#17181c;stroke-opacity:.42;stroke-width:2.6}.free .shell[data-k=r]>path{stroke:#a51d2a;stroke-opacity:.5}.nobody{font-size:16px;font-weight:500;color:var(--soft)}
/* the room before you sit down: your side of the table is where you say who you are */
.outside:not(.door){grid-template-rows:auto minmax(0,3fr) auto minmax(0,3.2fr) auto}.outside.full:not(.door){grid-template-rows:auto minmax(0,4fr) auto auto auto}
.seat>.rival{flex:none;height:64px;width:100%;padding:0;container-type:normal;display:block}.seat>.rival :is(.hand,.lane){display:none}
.seat{display:flex;flex-direction:column;justify-content:center;gap:10px;font-size:19px;font-weight:600}.seat form{width:100%}.seat .go,.ways .go,.ways .no,.seat .no{flex:none;min-height:61px;font-size:21px;padding:8px 22px}.seat .picks .no{min-height:53px;font-size:19px;padding:4px 18px}.seat>.send{align-self:flex-start;padding:0}.seat .langs{margin-top:2px}.seat .langs button{font-size:16px;font-weight:500}.seat .langs button[aria-pressed=true]{font-weight:700;text-decoration-thickness:2px}
.ways{display:grid;gap:10px;max-width:480px}.ways>*{text-wrap:balance;line-height:1.15}.ways .go,.ways .no{min-height:55px;padding-block:4px}

/* it's over: how it ended is only written there */
.ways .send{justify-self:start;font-weight:500;min-height:44px;text-align:left;color:var(--soft)}

/* You: whose turn it is, what you're betting, your cards and your chips. */
.me{display:grid;grid-template:var(--lh) minmax(0,1fr) auto/minmax(0,1fr);container-type:size;padding-block:4px 9px;--gap:0px}
.me>*{--c0:min((100cqh - var(--lh) - var(--ph))*.714,(100cqw - 14px)/4.08);--cw:var(--c0);--st:calc(var(--c0)*.44);--sm:calc(var(--c0)*.38)}
.lane{min-width:0}.me .lane{grid-area:1/1;display:grid;grid-template:100%/var(--bx) minmax(0,1fr);--w:var(--wb)}
.say{min-width:0;line-height:1.1;align-self:start;padding-top:2px;display:grid;gap:3px;justify-items:start}.mine{align-self:end;padding-bottom:7px}.mine .word{font-size:20px;line-height:26px}.done .mine{padding-bottom:calc(var(--c0)*.2 + 2px)}.done .me .spot{padding-bottom:calc(var(--c0)*.2)}.say .word{font-size:20px;line-height:26px;color:var(--ink);font-weight:600}.say b{font-size:var(--say);color:var(--navy);white-space:nowrap}.calm b{color:var(--soft);font-weight:500;font-size:calc(var(--say)*.87);white-space:normal;text-wrap:balance}.say small{font-size:15px;color:var(--ink)}
.spot{display:flex;align-items:stretch;min-width:0}.spot .put{align-items:center}
/* Your side of the pile, and beside it, nearer to you, what you're laying out. Once you've bet there's nothing to lay out, so the word
   stands beside your bet: over a tall one it would lie on the pile. */
.me .side{width:calc(var(--wb)*3.2 + 6px);flex:none;display:flex;align-items:flex-end;gap:6px;padding-bottom:7px}.me .need0.bets{--w:var(--wb)}.me .side>.word{line-height:20px}.me .need0.fore{--w:var(--wb);align-items:flex-end}.me .need0.fore{flex-wrap:nowrap}.me .fore>.cost{order:-1;width:0;margin:0!important;line-height:20px;overflow:visible;align-self:flex-end;translate:0 calc(var(--w)*-.69 - var(--w)*.084*(var(--high,1) - 1) - 4px)}.me .won{--w:calc(var(--wb)*.72);margin:0;align-items:center;flex-direction:row-reverse;width:auto;gap:12px}.me .won .heap{width:calc(var(--w)*3);height:calc(var(--w)*1.7)}.me .won .word{font-size:20px}
.spot .put:empty{display:none}.need0{display:flex;align-items:flex-end;--w:var(--wb);position:relative}button.need0::after{content:"";position:absolute;inset:-9px -7px}
/* chips that are still expected, and how much that is */
.cost{align-self:center;font-size:var(--f);font-weight:700;margin-left:5px!important;white-space:nowrap}.word .suit{width:.85em;height:.85em;margin-left:.2em;vertical-align:-.08em}

:is(.shell,g.soon)>path{fill:none;pointer-events:none;stroke:#17181cc4;stroke-width:3;stroke-dasharray:8 5.5}.ghost{opacity:.26}.shell[data-k=r]>path{stroke:#a51d2a}
.me .hand{grid-area:2/1;display:flex;align-items:flex-end;justify-content:space-between;position:relative}
.me .cards{flex:none;position:relative}.pub{width:calc(var(--cw) + 3*var(--st));min-height:calc(var(--cw)*1.4)}.me .cards li{flex:0 0 var(--st)}.me .sec{width:calc(var(--cw) + 2*var(--sm));box-sizing:border-box}.me .sec.two{padding-left:var(--sm)}.me .sec li{flex-basis:var(--sm)}.me .cards li:last-child{flex-basis:var(--cw)}
.me .all{--st:min(var(--cw)*.6,(100cqw - var(--cw))/6)}
.old{position:absolute!important;inset:0;z-index:20;width:var(--cw)!important;pointer-events:none}.sec button.card{cursor:pointer}
/* Your hidden cards. They lie face down, the left one on top. --l is how much of them is off the table: that much of the
   back is gone from the near side, and the same piece of the face stands up behind it, towards you. The card that lies
   underneath is the one in front once the edges are up, so every corner shows. */
@property --p{syntax:"<number>";inherits:true;initial-value:0}
.kept{position:relative;flex:none}.touch{position:absolute;inset:-14px -8px -10px;z-index:30;touch-action:none;cursor:grab;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
.sec li{--p:0;--l:calc(var(--p)*var(--deep,.435));--y:calc((1 - var(--l))*100%);transition:--p .3s cubic-bezier(.3,.75,.35,1)}.sec li.up{--p:1}.pull li,.pull .sec{transition:none!important}.pull .touch{cursor:grabbing}
/* under a mouse the edge comes up a little: this is where you take hold */
@media (hover:hover){.kept:has(.touch:hover) :is(li:not(.up,.fresh),.sec:not(:has(.up,.fresh))){--p:.09}}

.sec .back{rotate:calc((var(--i) - 2)*1.5deg);box-shadow:0 0 0 1.5px #fdfdfb,1px 1px 5px 1px #000000b8;z-index:calc(5 - var(--i));clip-path:inset(-12px -12px calc(var(--l)*100% - 12px*max(0,1 - var(--p)*25)) -12px);transition:rotate .25s,translate .25s}
/* flat, the edge is folded away below the card, where your chips and the deck are: it must never be in the way */
.sec .card{pointer-events:none}.sec .edge{position:absolute;inset:0;z-index:calc(10 + var(--i));overflow:visible;background:none;box-shadow:none;opacity:calc(var(--p)*30);transform-origin:50% calc(var(--l)*100%);transform:translateY(calc((1 - 2*var(--l))*100%)) perspective(calc(var(--cw)*5)) rotateX(var(--bend,-47deg))}
.sec .edge>svg{--r:calc(var(--cw)*.055);background:#fff;clip-path:inset(0 0 var(--y) round var(--r) var(--r) 0 0)}
.sec .edge::before,.sec .edge::after{content:"";position:absolute;inset:0 0 auto;height:calc(var(--l)*100%);border-radius:calc(var(--cw)*.055) calc(var(--cw)*.055) 0 0}.sec .edge::before{box-shadow:0 -4px 9px #000000ad,0 0 0 .5px #17181c60}.sec .edge::after{background:linear-gradient(#0000 60%,#0000001c 82%,#00000052)}
.me .faced{--sm:calc(var(--cw)*.42)}.me .faced.two{padding-left:0}.sec{position:relative;transition:--p .3s cubic-bezier(.3,.75,.35,1)}.sec:has(.up){--p:1}.sec.two{--room:var(--sm)}.sec::before{content:"";position:absolute;inset:calc((1 - var(--p)*var(--deep,.435))*100% - 6px) 7px auto calc(var(--room,0px) + 7px);height:calc(var(--p)*var(--deep,.435)*52%);background:linear-gradient(#00000094 18%,#0000);filter:blur(5px);opacity:var(--p)}
/* just dealt and not looked at yet: it lies on top, the way it landed */
.sec .fresh .back{z-index:9;rotate:7deg;translate:1px -9px}
.rival li{transition:translate .25s}
/* somebody else looking: they sit across from you, so the edge that comes up is the far one */
.b>.card{transform-origin:50% 100%;transition:transform .3s cubic-bezier(.3,.75,.35,1),box-shadow .3s}.held>.card{transform:scaleY(.86);box-shadow:0 0 0 1px #fdfdfb,0 -7px 9px -2px #000000a8}
/* While you choose, four cards are in your hand: low, at the edge nearest you, facing you, their backs to the others. On the cloth
   are two gaps for the ones you lay down. What you hold over them is still in your hand until you say so. */
.gap{border-radius:calc(var(--cw)*.055)}.gap::before{content:"";display:block;box-sizing:border-box;width:var(--cw);aspect-ratio:5/7;border-radius:calc(var(--cw)*.07);border:2px dashed #17181ca6;background:#17181c12}
.hole{pointer-events:none}.me .cards li.drag{z-index:12;rotate:0deg;transition:none;translate:0 0}.drag>.card{box-shadow:0 0 0 .5px #17181c55,0 22px 26px -8px #000a}.gap.here::before{background:#25347c2e;border-color:var(--navy)}.sel.here>.card{outline:3px solid var(--navy);outline-offset:2px}.choosing .me{z-index:6}
.fan{z-index:8;order:2}
.me .fan li{rotate:calc(var(--f)*3deg);transform-origin:50% 170%}
.fan li>.card{width:var(--fw)}
@media not all and (min-width:900px) and (min-height:560px) and (min-aspect-ratio:1/1){
/* the first button begins on the left line and the last one ends on the right one */
.keys>.go:last-child{grid-column-end:-1}
.keys>.go:only-child{grid-column:1/-1}
/* The two outlines are the first two places of your open row, and the four lie where the rest of your cards will be. The row is as
   wide as four cards from the start: an empty place adds no width of its own. */
.choosing .me .pub{width:calc(var(--cw) + var(--st))}
.fan{
  --fw:var(--cw);
  --step:min(var(--fw)*.92,(100cqw - var(--cw)*2.61 - 14px)/3);
  width:calc(var(--fw) + 3*var(--step));
  margin-right:calc(var(--cw)*.17);
}
.me .fan li{flex-basis:var(--step)}
/* the second outline lies over the first, as the second card will */
.gap:not(:last-child)::before{clip-path:inset(0 calc(var(--cw) - var(--st)) 0 0)}
}
:is(.fan,.pub) li:has(>[data-do=mark]){z-index:1}li:has(>[data-do=mark])>.back{position:absolute;inset:0;opacity:0}button.card{cursor:pointer;touch-action:none;box-shadow:0 0 0 .5px #17181c55,0 14px 20px -6px #000a,0 2px 5px #0005}
.sel{translate:0 -7px}@media (hover:hover){.fan li:hover{translate:0 -12px}}.fan li{transition:translate .2s,rotate .3s}.me .pub .ready{translate:0 -10px}
.sec [data-do=mark],.slot{touch-action:none}
.purse{grid-area:3/1;align-self:end;height:var(--ph);display:flex;align-items:flex-end;gap:9px}.purse .n{font-size:22px;font-weight:700;padding-bottom:2px}.purse .cnt:not(.n){font-size:var(--f);color:var(--soft);padding-bottom:4px;white-space:normal;max-width:3.6em;line-height:1.15}.purse .lead{align-self:flex-end;margin-bottom:5px}.me>.deck{position:absolute;right:calc(var(--pad) - 1px);bottom:11px;width:40px}
@property --w{syntax:"<length>";inherits:true;initial-value:28px}
.purse .stock{--w:var(--w1);gap:7px}
.slot{position:relative;min-width:var(--w);isolation:isolate;cursor:grab}.spare0{width:var(--w)}button.deck{cursor:grab;position:relative}button.deck::after{content:"";position:absolute;inset:-9px -11px}.me .pub{touch-action:none}.slot::before{content:"";position:absolute;inset:auto -3px -9px;height:calc(var(--w)*(.74 + .084*9) + 14px)}.slot.open{z-index:8}.slot.open::before{height:calc(var(--w)*(.74 + .084*9) + 34px)}


/* What you're taking stands apart from the stack, chip by chip, with what it's worth. What stays goes dark. */
.slot .c{transition:transform .12s cubic-bezier(.2,.7,.3,1)}.dim{fill:#1a1c22;opacity:0;transition:opacity .12s}.pick .c:not(.up1) .dim{opacity:.5}.slot.pick{z-index:6}.col{display:block}.stock>span{display:flex;align-items:flex-end;gap:1px}
.tag{position:absolute;left:50%;bottom:calc(var(--w)*(.68 + (var(--n0) - var(--u))*.084 + .24 + (var(--u) - 1)*.124) + 7px);translate:-38% 0;z-index:5;display:flex;align-items:center;padding:0 8px;border-radius:7px;background:var(--navy);color:#fff;font-size:17px;font-weight:700;line-height:26px;white-space:nowrap;pointer-events:none}
/* only pointed at, not taken yet */
.maybe .c:not(.up1) .dim{opacity:.26}.maybe .tag{background:#fff;color:var(--navy);box-shadow:inset 0 0 0 2px var(--navy)}
/* put forward, not in the pile yet */
.fore{display:flex;align-items:flex-end;gap:3px;--w:var(--w1)}.one{display:flex;align-items:flex-end;height:calc(var(--w)*(.69 + (var(--n0) - 1)*.084))}.me .fore{touch-action:none}.fore button{position:relative;cursor:grab}.fore .stack,.slot .stack,button.card>svg{pointer-events:none}.fore .cost{align-self:center}
.tag small{font-size:14px;font-weight:500;margin-left:6px}
/* While you carry chips: where they could go they already lie, as a silhouette, with what would happen beside them. */
.hold{position:absolute;left:0;top:0;--w:1em}.hold>span{position:absolute;top:-.35em}.hold .stack{--w:1em}#air .hold .stack{position:static}.hold .tag{bottom:auto;top:calc(-.9em - 38px);translate:-50% 0}.hold.low .tag{top:calc(.4em + 12px)}#air .stack,.soon{pointer-events:none}
.own,.heap,.spot{position:relative}.here .ghost{opacity:.8}.soon{align-self:flex-end}.tag i{font-style:normal;font-weight:500;margin:0 2px}.tag .stack{--w:1.25em;margin-top:-.1em}.lot{display:flex;align-items:flex-end;min-width:var(--w)}.lot>.one+.one{margin-left:calc(var(--w)*-.62)}.hold .tag{transition:opacity .1s}.hold.quiet .tag{opacity:0}
html[data-drag],html[data-drag] *{cursor:grabbing!important}html[data-drag=deck] .deck .next0{opacity:0!important}html[data-drag=fold] .keys [data-do=fold]{--face:#fff;color:#101114}#air .held2{position:absolute;translate:-50% -50%}.say small .why{color:var(--ink);font-size:inherit;white-space:normal}
.kept:has(>.touch){z-index:3}

/* What you could say or do right now. Nothing to say, nothing there. */
.bar{position:relative;z-index:7;padding:8px var(--pad) calc(12px + env(safe-area-inset-bottom));transition:opacity .2s}.bar{pointer-events:none}.bar button{pointer-events:auto}.bar.wait{opacity:0;transition:none}.bar.wait button{pointer-events:none}
.keys{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.7fr) minmax(0,1.1fr);gap:9px;min-width:0;height:60px}.keys>*{grid-row:1;grid-column:2}.keys>[data-do=invite]{grid-column:1/4;justify-self:center;padding-inline:26px}.keys .left{grid-column:1}.keys .push{grid-column:3}
/* a button is a slab: a cream one that goes on, and at most a dark one beside it. No slab, nothing to press. */
.go,.no{
  position:relative;
  isolation:isolate;
  flex:1 1 0;
  min-width:0;
  margin-bottom:-3px;
  border-bottom:3px solid #0000;
  border-radius:6px;
  padding:3px 10px;
  background:var(--edge);
  box-shadow:0 3px 9px -2px #0007;
  font-size:21px;
  font-weight:700;
  line-height:1.12;
}
/* the button itself is the front edge, 3px of it to be seen, and on it lies the face */
:is(.go,.no)::before{
  content:"";
  position:absolute;
  inset:0;
  z-index:-1;
  border-radius:inherit;
  background:var(--face);
}
.go{
  --face:linear-gradient(90deg,var(--navy) 7px,var(--ivory) 0 calc(100% - 7px),var(--navy) 0);
  --edge:linear-gradient(90deg,#16204d 7px,#b3ad96 0 calc(100% - 7px),#16204d 0);
  flex-grow:2;
  color:var(--ink);
}
.no{--face:#34363e;--edge:#1d1e23;color:#fff}
.no.push{--face:#fff;--edge:#16204d;color:var(--navy)}
.no.push::before{border:2px solid var(--navy);background-clip:padding-box}
/* pressed: the face lies on the cloth and there's no edge left to see */
:is(.go,.no):is(:active,.pressed,:disabled){transform:translateY(3px);background:none;box-shadow:none}
:is(.go,.no):disabled{filter:brightness(.72)}
.ante{display:flex;align-items:center;justify-content:center;gap:4px 14px}.ante>span{display:flex;align-items:center;gap:7px;white-space:nowrap}.ante .stack{--w:32px;width:32px}.ante i{font-style:normal;font-weight:500}.mini{width:20px;height:28px;flex:none;border-radius:2px;overflow:hidden;box-shadow:0 0 0 1px #17181c55,2px 2px 0 #fff,2px 2px 0 1px #17181c55}.mini svg{display:block;width:100%;height:100%}

.door{display:flex;flex-direction:column;overflow:auto}
.case::before,.case::after{content:"";position:absolute;inset:0 auto 0 0;width:6px;background:linear-gradient(90deg,#8d939a,#f4f6f7 30%,#b7bcc1 60%,#6f757b)}.case::after{inset:0 0 0 auto}
.case{position:relative;flex:none;background:radial-gradient(circle at 3px 4px,#ffffff17 .7px,#0000 1px) 0 0/11px 13px,radial-gradient(circle at 2px 9px,#ffffff0f .7px,#0000 1px) 0 0/17px 19px,radial-gradient(circle at 6px 2px,#ffffff14 .6px,#0000 .9px) 0 0/23px 7px,#0c0d0f;color:#fff;padding:20px 22px 0}
.case svg.open{display:block;width:calc(100% + 44px);height:clamp(37vw,100dvh - 206px - var(--k)*62px,76.9vw);clip-path:inset(0 -20px -80px);margin:16px -22px -21.6vw;position:relative;z-index:1;overflow:visible;pointer-events:none}
h1{font-size:clamp(44px,13vw,72px);font-weight:400;line-height:1.02;letter-spacing:-.045em;margin-left:-.055em}
.door .patch{padding:16px 22px;flex:none}.door .case+.form{flex:1 0 auto;justify-content:center;padding-top:calc(21.6vw + 38px)}
.form{display:flex;flex-direction:column;gap:10px;font-size:18px}.form:last-child{padding-bottom:calc(24px + env(safe-area-inset-bottom))}
form{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 8px;max-width:460px}form label{grid-column:1/3}
input{background:#fff;color:var(--ink);padding:0 14px;height:58px;font-size:22px;user-select:text;-webkit-user-select:text;min-width:0;border-radius:5px;box-shadow:inset 0 0 0 1.5px var(--ink)}
.picks{display:flex;flex-wrap:wrap;gap:10px}.picks>i{flex-basis:100%;height:0;margin-top:-10px}
.err:empty{display:none}.err{color:var(--red);font-weight:700}
.langs{display:flex;gap:18px}.case .langs{position:relative;z-index:2;box-shadow:0 20px 14px 4px #0c0d0f}.langs button{min-height:44px;font-size:18px}.langs button[aria-pressed=true]{font-weight:700;text-decoration:underline;text-decoration-thickness:3px;text-underline-offset:7px}

/* What the corner opens is a sheet of paper on the cloth, no bigger than it has to be. It lies over what opened it, and "Close" is in the
   same spot. A touch beside it puts it away too. Its middle scrolls when there's a lot to say; "Close" and the way out stay. */
dialog{
  position:fixed;
  inset:4px 8px auto auto;
  z-index:9;
  width:min(350px,100vw - 16px);
  margin:0;
  border:0;
  background:#fbfaf5;
  color:var(--ink);
  box-shadow:0 0 0 .5px #17181c38,0 2px 3px #0003,0 12px 26px -6px #0007;
}
dialog[open]{display:flex}
.paper{
  position:relative;
  flex:1;
  display:flex;
  flex-direction:column;
}
.paper>.send{
  position:absolute;
  top:0;
  right:8px;
  background:#fbfaf5;
}
.paper button:active,.send:active{background:#17181c1f}
.scrolling{
  display:grid;
  gap:2px;
  padding:6px 16px 0;
  overflow:auto;
  overscroll-behavior:contain;
}

.scores li{
  display:flex;
  justify-content:space-between;
  align-items:center;
  gap:12px;
  min-height:27px;
  font-size:17px;
  font-variant-numeric:tabular-nums;
}
.scores span{
  display:flex;
  flex-wrap:wrap;
  align-items:center;
  gap:0 10px;
}
.scores small{font-size:15px;color:var(--soft)}
.scores .send{
  min-height:27px;
  padding:0;
  font-size:15px;
  font-weight:500;
  color:var(--soft);
}
.scores .is-away{color:#74777d}
/* "Close" stands to the right of them */
.paper :is(.scores,.scores-heading){padding-right:64px}
.paper .scores-heading{
  font-size:15px;
  line-height:24px;
  text-align:right;
  color:var(--soft);
}
.loan{font-size:16px;line-height:24px}

.choices{border-top:1px solid #17181c22}
.choices>*+*{border-top:1px solid #17181c22}
.choices>button,.way-out button{
  display:block;
  width:100%;
  min-height:39px;
  font-size:17.5px;
  font-weight:700;
  text-align:left;
}
.choices :is([data-do=invite],[data-do=reset]){color:var(--navy)}
.choices button:disabled{color:#5f6268}
.side-by-side{
  display:flex;
  justify-content:space-between;
  align-items:center;
}
:is(.side-by-side,.choices) .langs{gap:14px}
:is(.side-by-side,.choices) .langs button{
  min-height:39px;
  font-size:16px;
  font-weight:500;
}
:is(.side-by-side,.choices) .langs button[aria-pressed=true]{
  font-weight:700;
  text-decoration-thickness:2px;
  text-underline-offset:5px;
}
/* stands apart */
.way-out{margin:4px 16px;border-top:3px double #17181c55}
.way-out .side-by-side button{width:auto}
.way-out small{font-size:15px;color:var(--soft)}
.way-out [data-arg="1"]{color:var(--red)}

.paper ol{padding:6px 0 10px;font-size:16px}
.paper ol li{
  display:flex;
  justify-content:space-between;
  align-items:baseline;
  gap:10px;
  padding:4px 0;
}
.paper .low{font-size:14.5px;color:var(--soft)}

/* a room that is over: how it ended, and one thing to press */
.cloth.sealed:not(.door){
  grid-template:1fr/minmax(0,380px);
  justify-content:center;
  align-items:center;
}
.sealed .patch{display:grid;gap:14px}
.sealed .scores-heading{
  display:flex;
  justify-content:space-between;
  font-size:17px;
  color:var(--soft);
}
.sealed .scores li{
  min-height:44px;
  font-size:24px;
  font-weight:600;
}
.sealed .go{
  min-height:60px;
  margin-top:10px;
  font-size:22px;
}
/* the chip case: give something, get the same back */
.swap{display:grid;grid-template-columns:1fr 1fr;gap:10px;min-height:92px;padding:10px 14px;background:#e7e7e4;border-radius:6px;font-size:19px;font-weight:700;text-align:left;box-shadow:0 3px 0 #bfc0bb}.swap span{display:flex;align-items:center;gap:12px}.swap i{--w:44px;flex:none;width:44px;padding-top:14px}.swap:disabled{color:#5f6268;font-weight:500;box-shadow:none}.swap:disabled i{opacity:.45}.swap:active{transform:translateY(3px);box-shadow:none}.need{font-size:20px;font-weight:700;color:var(--navy)}
.credit{font-size:13px;color:var(--soft)}
.eg{white-space:nowrap;font-weight:700}.eg>span{margin-left:.45em}.eg .r{color:var(--red)}

@media (max-width:799px) and (max-aspect-ratio:1/1){.keys .ante{letter-spacing:-.01em;flex-direction:column;gap:1px;padding-inline:0;font-size:min(15px,3.4vw);line-height:1.15}.keys .ante .stack{--w:26px;width:26px}.keys .push{font-size:min(19px,4.5vw);padding-inline:0}}
@media (min-width:800px) and (min-aspect-ratio:1/1){
.door{display:grid;grid-template-columns:minmax(0,min(56vw,88vh)) minmax(0,1fr);grid-template-rows:1fr auto auto auto 1fr;column-gap:2vw}
.case{grid-area:1/1/6/2;align-self:start;padding:34px 40px 0}.case svg.open{width:calc(100% + 80px);height:auto;clip-path:none;margin:2vh -40px calc(min(56vw,88vh)*-.113)}
.door .form{grid-column:2;border:0}.door .case+.form{grid-row:2;padding-top:16px}.case+.form+.form{grid-row:3}.case+.form+.form+.form{grid-row:4}h1{font-size:84px}
}
/* tablet, upright: the same rows, bigger */
@media (min-width:600px) and (max-aspect-ratio:1/1){.cloth{--pad:24px;--dk:56px;--rw:50px;--w1:80px;--wb:60px;--lh:112px;--ph:122px;--nl:36px;--f:25px;--num:31px;--say:34px;--strip:44px;--band:80px;--bar:112px}
.who h2{font-size:24px;line-height:31px}.did,.say small{font-size:22px}.word{line-height:30px}.say .word,.me .won .word,.round{font-size:29px}
.pot .heap{height:72px}.status{font-size:33px}.small{font-size:21px}.strip{font-size:24px}
.purse{gap:16px}.purse .n{font-size:32px}.purse .stock{gap:12px}.me>.deck{width:66px}
.keys{height:78px}.bar{padding-block:12px 22px}.go,.no{font-size:30px}}

/* Laptop: four sides of a table. The next player sits on your left, then across, then on your right. The pot, the person
   across from you, your bet, your cards and your buttons all stand on the same middle line. */
@media (min-width:900px) and (min-height:560px) and (min-aspect-ratio:1/1){
.cloth{--num:var(--f);--lh:clamp(96px,13vh,124px);--rw:clamp(30px,2.6vw,42px);--w1:clamp(46px,3.9vw,62px);--wr:clamp(34px,2.9vw,46px);--wb:clamp(44px,3.7vw,58px);--f:clamp(19px,1.5vw,24px);--say:clamp(26px,2.2vw,36px);--side:calc(4*var(--w1) + 96px);--free:calc(100vw - 2*var(--side) - 132px)}
.cloth:not(.door){grid-template:minmax(0,1.06fr) minmax(0,.94fr) auto auto/minmax(0,1fr) minmax(0,1.2fr) minmax(0,1fr)}
.rival .id{display:flex;position:relative;width:max-content;margin-inline:auto}.nm{display:contents}.who{grid-area:1/1}.rival .by{position:absolute;left:calc(100% + 10px);white-space:nowrap}:is(.n2 .rival:nth-child(2),.n3 .rival:nth-child(3)) .by:has(.send){left:auto;right:calc(100% + 10px)}.seat>.rival{height:100px}.rivals{display:contents}.patch{padding:12px 24px}.id{height:32px;gap:10px}.who h2{font-size:calc(var(--f)*1.02);line-height:31px;max-width:12em}.did{font-size:var(--f)}.word,.cnt.sum1{line-height:1.2}
.rival{grid-area:1/1/3/2;grid-template:auto auto 62px/auto;row-gap:10px;align-content:end;justify-content:center;justify-items:center;padding-bottom:4px;--cw:min((100cqh - 196px)*.71,25cqw,7.6vw,126px);--bk:calc(var(--cw)*.13);--gap:0px}.id{justify-content:center}.who .deck{position:absolute;right:calc(100% + 18px);bottom:0;width:clamp(52px,5.2vw,78px)}:is(.n2,.n3) .rival:nth-child(1) .deck{right:auto;left:calc(100% + 64px)}
.n2 .rival:nth-child(2),.n3 .rival:nth-child(3){grid-area:1/3/3/4}.rival h2{margin-inline:-.34em}.own{gap:9px;position:relative;width:calc(var(--rw)*4 + 3px);margin:4px auto 0}.own>*{flex:none}.rival .n{position:absolute;left:calc(100% + 9px);bottom:0;font-weight:500}
.rival .hand{grid-area:2/1;min-height:calc(var(--cw)*1.4)}.rival .hand .cards{--st:min(var(--cw)*.55,(100cqw - var(--cw)*1.45)/3)}.rival .hand .open{--st:min(var(--cw)*.55,(100cqw - var(--cw))/6)}
.won,.me .won{--w:calc(var(--rw)*.86);flex-direction:row-reverse;gap:8px;width:auto}.won .heap,.me .won .heap{grid-area:auto;width:calc(var(--w)*2.9);height:calc(var(--w)*1.7)}.won .word{line-height:1.2}.rival .hand{align-self:auto}.rival .lane{grid-area:3/1;align-self:start;justify-content:center;align-items:center;height:56px;gap:12px}.rival .put{flex-direction:row;align-items:center;justify-content:center;gap:12px}.by .word{font-size:var(--f)}
/* across from you: their cards on the middle line with their bet under them, on its way to the pot, and their chips beside them */
.cloth:is(.n1,.n3){grid-template-rows:minmax(0,1.26fr) minmax(0,.74fr) auto auto}
:is(.n1 .rival,.n3 .rival:nth-child(2)){grid-area:1/1/2/4;grid-template:auto 52px/minmax(0,1fr) auto minmax(0,1fr);gap:8px 26px;align-content:start;padding-block:12px 0;--cw:min((100cqh - 100px)*.71,8.4vw,126px)}
:is(.n1 .rival,.n3 .rival:nth-child(2)) .who{grid-area:1/1;justify-self:end;align-self:start;margin-right:44px}:is(.n1 .rival,.n3 .rival:nth-child(2)) .hand{grid-area:1/2;align-self:start;width:calc(var(--cw)*3.3);display:flex;justify-content:center}:is(.n1 .rival,.n3 .rival:nth-child(2)) .hand .cards{--st:calc(var(--cw)*.55)}:is(.n1 .rival,.n3 .rival:nth-child(2)) .hand .open{--st:calc(var(--cw)*2.3/6)}:is(.n1 .rival,.n3 .rival:nth-child(2)) .lane{grid-area:2/2;justify-self:center;align-self:start;height:52px}
.pot{--w:38px;grid-area:1/2/3/3;align-self:end;display:grid;grid-template:calc(var(--w)*1.5) calc(var(--w)*2) calc(var(--w)*1.5) auto/minmax(0,1fr) auto minmax(0,1fr);gap:4px 10px;align-items:center;justify-items:center;text-align:center;padding:0 0 calc(10px + var(--up,0px));height:auto;min-height:0;pointer-events:none}.pot>*{pointer-events:auto}.words{grid-area:4/1/5/4;display:flex;align-items:baseline;gap:14px;padding:0}.pot>:is(.heap,.deck){grid-area:2/2}.round{font-size:21px;font-weight:600}.pot .heap{--w:inherit;width:max(var(--hw),3em);height:calc(var(--w)*2)}
/* each person's side of the pile */
.side{display:flex;align-items:flex-end;gap:8px;white-space:nowrap}.side .bets{display:flex;align-items:flex-end;gap:2px;--w:inherit}.side .cost,.side .word{align-self:center}.side.t{grid-area:1/1/2/4;align-self:end}.side.b{grid-area:3/1/4/4;align-self:start}.side.l{grid-area:2/1;justify-self:end}.side.r{grid-area:2/3;justify-self:start}.side:is(.l,.r){flex-direction:column;align-items:center;gap:2px}.side .word{font-size:calc(var(--f)*1.02);line-height:1.15}.status{font-size:32px}.small{font-size:19px}
.strip{position:absolute;top:12px;right:24px;padding:0;font-size:19px}
.outside:not(.door){grid-template-rows:minmax(0,1.26fr) minmax(0,.74fr) auto auto}.seat{grid-area:3/1/4/4;width:min(480px,100%);justify-self:center;min-height:calc(min(15.4vh,var(--free)/4,150px)*1.4 + var(--lh) + 16px)}.seat form .go{min-width:0}.full .seat{grid-area:4/1/5/4;min-height:0;padding-block:0 20px;align-items:center}.full .bar{display:none}
.me{container-type:normal;grid-area:3/1/4/4;grid-template:auto auto/minmax(var(--side),1fr) auto minmax(var(--side),1fr);column-gap:36px;padding:0 24px 16px}.me,.me>*{--c0:min(15.4vh,var(--free)/4,150px);--cw:var(--c0);--cc:min(var(--c0),(var(--lh) + var(--up,0px) + var(--c0)*1.4 - 12px)/2.8);--sm:calc(var(--cw)*.36);--st:min(var(--cw) + 7px,(var(--free) - 30px - var(--cw)*2.72)/3);--gap:0px}.sec,.sec li{--deep:.36;--bend:-38deg}
.me .side{width:auto}.me .lane{display:flex;grid-area:1/2;height:var(--lh);width:0;min-width:100%;align-items:flex-end;padding-bottom:16px;gap:0}.say{width:auto;min-width:215px;align-self:flex-end;padding:0;justify-items:start;gap:5px;grid-template-rows:auto calc(var(--say)*.66*1.1);font-size:var(--say)}.choosing .me .lane{grid-area:1/1;justify-content:flex-end;align-items:flex-start;padding-top:8px;translate:calc(min(var(--free),var(--c0)*5.72 + 51px)/2 - var(--cc)) 0}.done .me .say{grid-template-rows:auto;padding-bottom:calc(var(--c0)*.2 + 2px)}.choosing .me .hand{grid-area:1/2/3/3;--cw:var(--cc);min-height:calc(var(--lh) + var(--c0)*1.4);width:min(var(--free),calc(var(--c0)*5.72 + 51px))}.choosing .me .pub{position:absolute;left:50%;top:calc(var(--up,0px)*-1);translate:-50% 0;width:calc(2*var(--cw) + 20px)}.me .pub :is(.gap,.sel){flex:0 0 calc(var(--cw) + 10px)!important}.fan{--fw:var(--cw);position:absolute!important;width:calc(var(--fw)*3.76);left:50%;bottom:-10px;translate:-50% 0}.me .fan li,.me .fan li:last-child{flex:0 0 calc(var(--fw)*.92);rotate:calc(var(--f)*4.5deg)}:is(.choosing,.done) .me .say{min-width:0}.choosing .spot{display:none}.rival:has(.told) .lane{translate:0 8px}.say small{font-size:calc(var(--say)*.66)}.spot{min-height:calc(var(--wb)*.95);gap:10px}
.me .hand{grid-area:2/2;gap:30px;width:calc(var(--cw)*2.72 + 3*var(--st) + 30px);min-height:calc(var(--cw)*1.4)}.me .all{--st:min(var(--cw)*.82,(100% - var(--cw))/6);width:100%;justify-content:center}.me .hand:has(.all){justify-content:center}
.purse{grid-area:2/3;height:auto;gap:12px}.purse .n{font-size:30px}.purse .stock{gap:9px}
.me>.deck{position:static;grid-area:2/1;justify-self:end;align-self:end;width:calc(var(--cw)*.74)}
.bar{grid-column:1/4;padding:6px 24px 20px}.keys{height:62px;display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:14px}.keys>*{grid-column:2}.keys>[data-do=fold]{grid-column:1;justify-self:end}.keys>[data-do=push]{grid-column:3;justify-self:start}.keys>.no:only-child{justify-self:center}.go,.no{flex:none;font-size:25px}.go{min-width:300px;padding:3px 34px}.no{min-width:160px;padding:3px 24px}}
@media (min-width:900px) and (min-height:560px) and (max-height:760px) and (min-aspect-ratio:1/1){.rival{grid-template-rows:auto auto 44px;row-gap:5px;--cw:min((100cqh - 150px)*.71,25cqw)}.rival .lane{height:42px}.id{height:26px}.who h2{line-height:25px}:is(.n1 .rival,.n3 .rival:nth-child(2)){grid-template-rows:auto 40px;row-gap:4px;padding-top:7px;--cw:min((100cqh - 52px)*.71,8.4vw,126px)}:is(.n1 .rival,.n3 .rival:nth-child(2)) .lane{height:40px}
.seat{min-height:calc(min(15.4vh,var(--free)/4,150px)*1.4 + 98px)}.full .seat{min-height:0}
.cloth{--lh:88px;--up:45px}.pot{--w:32px}.status{font-size:26px}.me .lane{padding-bottom:9px;gap:3px}.me{padding-bottom:10px}.keys{height:52px}.bar{padding-block:5px 14px}}
/* the keys that do the same, where there is a keyboard */
@media (hover:hover) and (pointer:fine) and (min-width:900px){.keys button::after{content:"Space";font-size:14px;font-weight:600;line-height:1;padding:3px 8px;margin-left:14px;border-radius:4px;box-shadow:inset 0 0 0 1.5px;opacity:.55;vertical-align:.2em}.keys [data-do=fold]::after{content:"F"}.keys [data-do=push]::after{content:"A"}.keys :is([data-do=skip],[data-arg=some])::after{display:none}}
/* a phone on its side: the others on the left, you on the right */
@media (max-height:559px) and (min-aspect-ratio:1/1),(max-width:899px) and (min-aspect-ratio:1/1){.cloth{--pad:12px;--dk:26px;--rw:min(24px,2.9vw);--w1:35px;--wb:30px;--lh:56px;--ph:48px;--nl:20px;--f:15px;--num:17px;--say:19px;--strip:26px;--band:42px}
.cloth:not(.door){grid-template:auto auto minmax(0,1fr) auto/minmax(0,1fr) minmax(0,1.2fr)}.strip{grid-column:1/3;font-size:15px}.rivals{grid-row:2/5}
.who h2{font-size:15px;line-height:18px}.did{font-size:14px}
.pot{padding-block:1px}.pot .heap{height:34px}.status{font-size:19px}.small{font-size:14px}
.me{padding-block:1px 4px}.say small{font-size:13.5px}.say .word,.me .won .word{font-size:17px}
.purse{gap:7px}.purse .n{font-size:18px}.purse .stock{gap:5px}.me>.deck{width:30px;bottom:5px}
.keys{height:44px}.bar{padding-block:3px calc(9px + env(safe-area-inset-bottom))}.go,.no{font-size:18px}}

/* the smallest phones */
@media (max-height:600px) and (max-aspect-ratio:1/1),(max-width:350px){.cloth{--pad:11px;--nl:20px;--f:15px;--num:18px;--say:20px;--strip:26px;--band:42px;--bar:68px}.who h2{font-size:15px;line-height:18px}.did{font-size:13.5px}.word{line-height:18px}
.strip{font-size:16px}.pot .heap{height:30px}.status{font-size:20px}.small{font-size:14px}.me{padding-block:2px 6px}.say small{font-size:13.5px}.say .word,.me .won .word{font-size:18px}.me>.deck{width:32px}
.purse{gap:7px}.purse .n{font-size:20px}.purse .stock{gap:5px}.keys{height:52px}.bar{padding-block:6px calc(10px + env(safe-area-inset-bottom))}.go,.no{font-size:19px}h1{font-size:40px}.case{padding-top:12px}.case svg.open{margin-top:6px}}
/* The keyboard is up, and in some browsers the page itself gets smaller then. Nothing matters but what you're typing. */
@media (max-height:480px) and (max-width:560px){.outside:not(.door){display:flex;flex-direction:column;justify-content:center;overflow:auto}.outside :is(.rivals,.pot,.bar),.outside>.strip{display:none}.seat{gap:6px;padding-block:8px}.seat form{grid-template-columns:minmax(0,1fr) auto}}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
`
// The chip face, measured off the family's own chips and photos of the same type: six blocks at the rim that
// narrow a little inwards; in every gap an engraved die, one square with a second groove along its outer and
// right-hand side; and twelve dashes filling a sunken ring. Matte plastic, so no shine and no drawn outline.
const at = 3.1, spots: Record<number, number[][]> = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1.05], [1, -1.05], [-1, 0], [1, 0], [-1, 1.05], [1, 1.05]] }
const die = (n: number, i: number) => `<g transform="rotate(${i * 60 + 30}) translate(0 -40.4)"><g fill="none" stroke-width="1"><path d="M-5.6-5.6H5.6V5.6H-5.6zM-3.8-7.7H5M7.7-5V3.8" stroke="#000" style="stroke-opacity:var(--e,.3)"/><path d="M-4.7 4.7V-4.7H4.7" stroke="#fff" stroke-opacity=".12" stroke-width=".7"/></g>${spots[n].map(([x, y]) => `<circle cx="${(x * at).toFixed(1)}" cy="${(y * at).toFixed(1)}" r="1.22"/>`).join('')}</g>`
const six = (f: (i: number) => string) => [0, 1, 2, 3, 4, 5].map(f).join('')
// The back, from photographs of Bee's diamond back No. 67: ropes crossing at a slant. Between two crossings a rope
// has three white blocks with hairlines between them, and every crossing is one clean white diamond.
function rope() {
  const half = 0.19, hair = 0.022, long = (1 - 2 * half) / 3
  const box = (u0: number, u1: number, v0: number, v1: number) => 'M' + [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => `${((u + v) * 3.125).toFixed(2)} ${((u - v) * 4.375).toFixed(2)}`).join('L') + 'z'
  let d = ''
  for (let i = -1; i < 3; i++) for (let j = -2; j < 2; j++) {
    d += box(i - half + hair, i + half - hair, j - half + hair, j + half - hair)
    for (let k = 0; k < 3; k++) { const a = half + k * long + hair, b = half + (k + 1) * long - hair, w = half - 0.012; d += box(i + a, i + b, j - w, j + w) + box(i - w, i + w, j + a, j + b) }
  }
  return d
}
export const ART = `<svg width="0" height="0" style="position:absolute" aria-hidden="true">
<symbol id="s0" viewBox="0 0 540 540"><path d="M204 525c26-52 45-105 48-161c3-21-9-21-11-7c-37 140-230 102-224-29c6-106 111-129 166-94c22 13 21 5 9-8c-82-91-32-209 78-211c119 7 150 133 77 207c-9 9-29 37 1 17c74-52 177 4 175 85c-4 149-186 160-225 36c-4-14-15-21-12 2c6 43 17 107 49 163z"/></symbol>
<symbol id="s1" viewBox="0 0 540 540"><path d="M163 14c63-5 96 50 103 93c4 6 6 5 7-1c4-55 53-100 98-94c75 1 120 84 107 154c-15 85-61 137-96 190c-40 55-93 134-110 172c0 0-54-82-124-178c-47-65-84-135-88-195c-4-69 24-131 103-141z"/></symbol>
<symbol id="s2" viewBox="0 0 540 540"><path d="M72 272c88-86 146-180 202-271c49 100 119 187 194 271c-81 84-143 173-194 267c-56-96-115-184-202-267z"/></symbol>
<symbol id="s3" viewBox="0 0 540 540"><path d="M251 372c0-18-14-18-14-5c-1 66-57 99-98 91c-63-12-83-74-82-111c2-113 116-197 219-342c75 131 199 234 207 335c10 135-161 185-185 28c-2-11-15-16-14 0c4 43-1 61 47 167l-127 0c28-50 45-111 47-163z"/></symbol>
<symbol id="s4" viewBox="0 0 540 540"><path d="M270 12C330 106 490 226 490 324C490 384 446 414 390 414C350 414 321 396 308 372C304 365 296 365 296 373C296 432 322 488 362 526H178C218 488 244 432 244 373C244 365 236 365 232 372C219 396 190 414 150 414C94 414 50 384 50 324C50 226 210 106 270 12z"/></symbol>
<symbol id="s5" viewBox="0 0 540 540"><path d="M270 22C337 22 388 70 388 134C388 176 368 208 338 232C330 239 335 247 345 243C358 238 374 235 390 235C455 235 505 283 505 345C505 408 455 456 390 456C345 456 310 434 292 398C288 390 282 391 283 400C288 452 312 496 350 526H190C228 496 252 452 257 400C258 391 252 390 248 398C230 434 195 456 150 456C85 456 35 408 35 345C35 283 85 235 150 235C166 235 182 238 195 243C205 247 210 239 202 232C172 208 152 176 152 134C152 70 203 22 270 22z"/></symbol>
<symbol id="s6" viewBox="0 0 540 540"><path d="M270 24C334 122 392 196 460 270C392 344 334 418 270 516C206 418 148 344 80 270C148 196 206 122 270 24z"/></symbol>
<symbol id="chip" viewBox="-50 -50 100 100"><clipPath id="disc"><circle r="49.6"/></clipPath><circle r="49.6" fill="var(--c)"/><g fill="var(--n)"><g clip-path="url(#disc)">${six(i => `<path transform="rotate(${i * 60})" d="M-7.9-51 -7.2-40.2q.1 1.3 1.4 1.3H5.8q1.3 0 1.4-1.3L7.9-51z"/>`)}</g>${[6, 2, 3, 1, 5, 4].map(die).join('')}</g><g fill="none"><circle r="31.9" stroke="#000" stroke-opacity=".1" stroke-width="3"/><circle r="31.9" stroke="var(--n)" stroke-width="2.4" stroke-dasharray="9.1 7.603" stroke-dashoffset="4.55"/><circle r="49.5" stroke="#000" stroke-opacity=".2" stroke-width=".5"/></g></symbol>
<linearGradient id="round" x2="1" y2="0"><stop stop-opacity=".22"/><stop offset=".25" stop-opacity=".13"/><stop offset=".6" stop-opacity=".13"/><stop offset="1" stop-opacity=".32"/></linearGradient>
<radialGradient id="shade"><stop stop-opacity=".5"/><stop offset=".7" stop-opacity=".36"/><stop offset="1" stop-opacity="0"/></radialGradient>
<linearGradient id="chrome" x2="0" y2="1"><stop stop-color="#fdfefe"/><stop offset=".2" stop-color="#c6cbd0"/><stop offset=".42" stop-color="#f1f3f4"/><stop offset=".58" stop-color="#a3aab0"/><stop offset=".8" stop-color="#dde0e3"/><stop offset="1" stop-color="#868d94"/></linearGradient>
<radialGradient id="rivet" cx=".38" cy=".32" r=".75"><stop stop-color="#fff"/><stop offset=".45" stop-color="#b4bac0"/><stop offset="1" stop-color="#5f656c"/></radialGradient>
<linearGradient id="alu" x2="0" y2="1"><stop stop-color="#f7f8f9"/><stop offset=".14" stop-color="#bfc3c7"/><stop offset=".22" stop-color="#eceef0"/><stop offset=".3" stop-color="#b9bdc2"/><stop offset=".36" stop-color="#d9dcdf"/><stop offset=".74" stop-color="#cdd1d4"/><stop offset=".8" stop-color="#a5aab0"/><stop offset=".88" stop-color="#eef0f1"/><stop offset="1" stop-color="#8b9096"/></linearGradient>
<pattern id="engrave" width="3.8" height="5.32" patternUnits="userSpaceOnUse" x="50" y="50"><path d="M0 0 3.8 5.32M3.8 0 0 5.32" stroke="#fff" stroke-width=".6"/></pattern>
<pattern id="weave" width="6.25" height="8.75" x="1.4" y="2.6" patternUnits="userSpaceOnUse"><path fill="#13316f" d="M0 0h6.25v8.75H0z"/><path fill="#fff" d="${rope()}"/></pattern><clipPath id="down"><path d="M70 0Q35 55 0 101V140H100V0z"/></clipPath><filter id="haze" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.7"/></filter><symbol id="ace" viewBox="0 0 100 140"><clipPath id="acep"><path d="M50 39C58.5 51 74 63 74 79C74 87 68.5 91 63 91C58.5 91 55 88.5 53 85C53 91 55.5 96.5 59.5 101H40.5C44.5 96.5 47 91 47 85C45 88.5 41.5 91 37 91C31.5 91 26 87 26 79C26 63 41.5 51 50 39z"/></clipPath><g stroke="currentColor" stroke-miterlimit="9"><path stroke-width="6.4" d="M50 39C58.5 51 74 63 74 79C74 87 68.5 91 63 91C58.5 91 55 88.5 53 85C53 91 55.5 96.5 59.5 101H40.5C44.5 96.5 47 91 47 85C45 88.5 41.5 91 37 91C31.5 91 26 87 26 79C26 63 41.5 51 50 39z"/><path stroke="#fff" stroke-width="3.4" d="M50 39C58.5 51 74 63 74 79C74 87 68.5 91 63 91C58.5 91 55 88.5 53 85C53 91 55.5 96.5 59.5 101H40.5C44.5 96.5 47 91 47 85C45 88.5 41.5 91 37 91C31.5 91 26 87 26 79C26 63 41.5 51 50 39z"/><path stroke-width="1" d="M50 39C58.5 51 74 63 74 79C74 87 68.5 91 63 91C58.5 91 55 88.5 53 85C53 91 55.5 96.5 59.5 101H40.5C44.5 96.5 47 91 47 85C45 88.5 41.5 91 37 91C31.5 91 26 87 26 79C26 63 41.5 51 50 39z"/><g clip-path="url(#acep)"><path fill="url(#engrave)" stroke="#fff" stroke-width="12.6" d="M50 39C58.5 51 74 63 74 79C74 87 68.5 91 63 91C58.5 91 55 88.5 53 85C53 91 55.5 96.5 59.5 101H40.5C44.5 96.5 47 91 47 85C45 88.5 41.5 91 37 91C31.5 91 26 87 26 79C26 63 41.5 51 50 39z"/><path fill="none" stroke-width="11.2" d="M50 39C58.5 51 74 63 74 79C74 87 68.5 91 63 91C58.5 91 55 88.5 53 85C53 91 55.5 96.5 59.5 101H40.5C44.5 96.5 47 91 47 85C45 88.5 41.5 91 37 91C31.5 91 26 87 26 79C26 63 41.5 51 50 39z"/></g></g></symbol>
<symbol id="back" viewBox="0 0 100 140"><path fill="url(#weave)" d="M0 0h100v140H0z"/></symbol>
<pattern id="bead" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1" fill="#fff"/><circle cx="1.9" cy="2" r=".8" fill="#8d9298" fill-opacity=".5"/></pattern></svg>`

export const PAGE = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>포커 한판</title><meta name="description" content="Poker night"><meta name="theme-color" content="#e4e3df"><meta property="og:image" content="https://OGHOST/art/DOOR.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:title" content="포커 한판 (Poker night)"><meta property="og:description" content="여기를 눌러 들어오세요. Tap to take your seat.">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='-50 -50 100 100'%3E%3Ccircle r='49' fill='%23b3202a'/%3E%3Ccircle r='39' fill='none' stroke='%23eeece2' stroke-width='19' stroke-dasharray='17 23.84'/%3E%3C/svg%3E">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gothic+A1:wght@400;500;700&display=swap"><link rel="preload" as="image" href="/art/ART.webp"><style>${CSS}</style></head>
<body>${ART}<div id="air" aria-hidden="true"></div><div id="app"></div><div id="edge" aria-hidden="true"></div><dialog id="box"></dialog><script type="text/plain" id="tape" data-cuts='${CUTS}'>${TAPE}</script><script>${INTERACT}</script><script>${SOLO}</script><script>window.readGrip=${readGrip}</script><script>(${client})()</script></body></html>`
