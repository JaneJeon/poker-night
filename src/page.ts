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
.cloth{--rw:25px;--w1:50px;--wr:27px;--wb:38px;--f:17px;--say:23px;position:relative;isolation:isolate;height:100%;overflow:clip;display:grid;
/* the family's own white cotton, from photographs of it (art/cloth.py): the threads, repeated, over the folds of the whole cloth */
background:${photo('weave.webp')} 0 0/108px,${photo('folds.webp')} 50% 50%/cover,#fff;background-blend-mode:multiply}
@media (min-aspect-ratio:1/1){.cloth{background-image:${photo('weave.webp')},${photo('folds-wide.webp')};background-size:150px,cover}}
.cloth:not(.door){grid-template:minmax(0,var(--r,0fr)) auto minmax(0,3.2fr) auto/minmax(0,1fr)}
.n1{--r:1.5fr}.n2{--r:2.2fr}.n3{--r:3fr}
.rivals{display:grid;grid-auto-rows:minmax(0,1fr);min-height:0}
.patch{position:relative;padding:5px 14px;min-width:0;min-height:0}
/* the line is dead: so is the table */
.dead>:not(.bar){filter:grayscale(1) opacity(.45)}
h2{font-weight:600}.n{font-size:var(--f);font-weight:500;color:var(--soft)}.purse .n{color:var(--ink)}.own{display:flex;align-items:flex-end;gap:7px}
.id{display:flex;align-items:center;gap:7px;height:22px}.who h2{font-size:16px;line-height:21px;max-width:30vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border-radius:3px}
/* how far the hand has come: the three cards that come one by one, two open and one face down */
.round{display:flex;align-items:center;gap:7px;font-size:15px;font-weight:500;line-height:1.25;white-space:nowrap;margin-top:3px}
/* who started, and the cards that made them */
.lead{flex:none;align-self:center;font-style:normal;font-size:14px;font-weight:700;line-height:1;padding:3px 6px 2px;border-radius:4px;color:var(--ink);box-shadow:inset 0 0 0 1.5px var(--ink);white-space:nowrap}.by{display:flex;align-items:center;gap:8px}.by:empty{display:none}.cards li{transition:translate .35s cubic-bezier(.3,.7,.3,1)}
.did{font-size:15.5px;line-height:20px;font-weight:500;font-style:normal;color:var(--soft);white-space:nowrap}.hand>.did{align-self:center;padding-right:6px}
/* whoever we're waiting for */
.say .by>b{line-height:1.24}.rival h2,.say .by>b{padding:.09em .34em 0;margin-left:-.34em;border-radius:.2em;transition:background-color .25s,color .25s}.on h2,.me .say:not(.calm) .by>b{background:var(--navy);color:#fff;justify-self:start}

.card{position:relative;display:block;width:100%;aspect-ratio:5/7;border-radius:calc(var(--cw)*.055);overflow:hidden;background:#fff;color:var(--ink);box-shadow:0 0 0 .5px #17181c42,0 1px 3px #0000003d}
.card.k{color:#101114}.card.r{color:var(--pip)}
.lift{position:absolute;inset:0}.card .cover{position:absolute;inset:0;z-index:1;box-shadow:0 1px 4px #0008}.card svg{display:block;width:100%;height:100%;fill:currentColor}
.back{box-shadow:0 0 0 1px #fdfdfb,-2px 1px 4px #000000a6}
/* once hands are compared: the cards that won move up, all the others lie in the shade, and none of them changes places */
.cards{display:flex}.cards li{position:relative;flex:0 1 var(--cw);min-width:0}.cards li>.card{width:var(--cw)}.cards li:last-child{flex-shrink:0}
.told .card{transition:filter .35s,box-shadow .35s}.told .spare .card{filter:brightness(.82) saturate(.8)}.told .key{translate:0 calc(var(--cw)*-.2)}.rival .told .key{translate:0 calc(var(--cw)*-.04)}.rival .told .spare{translate:0 calc(var(--cw)*.14)}.told .key .card{box-shadow:0 0 0 .5px #17181c42,0 7px 12px -3px #000a}
.gone .cards,.cards.gone{filter:grayscale(.55) opacity(.42)}.gone p{visibility:hidden}

/* somebody else's place: who they are and what they have, what they did this round, and their cards */
.rival{display:grid;grid-template-columns:auto minmax(0,1fr) auto;column-gap:8px;align-items:center;container-type:size;--cw:min(100cqh*.714,var(--fit,14.6cqw));--st:calc(var(--cw)*.33);--bk:calc(var(--cw)*.15);--gap:0px}
.n2 .rival{--fit:15.5cqw}
/* only one other person: their cards get a row of their own */
.n1 .rival{grid-template:auto minmax(0,1fr)/auto minmax(0,1fr);row-gap:8px;--cw:min((100cqh - 78px)*.714,20cqw)}.n1 .rival .hand{grid-area:2/1/3/3}
.who{min-width:0;position:relative;z-index:1}.who .deck{position:absolute;left:0;bottom:1px;width:var(--dk,36px)}.who:has(>.deck){padding-left:calc(var(--dk,36px) + 9px)}.rival .cards{width:calc(var(--cw) + var(--us)*var(--st) + var(--bs)*var(--bk))}.rival .cards.open{--st:calc(var(--cw)*.27)}.rival .cards li{flex:0 0 var(--st)}.rival .cards .b{flex-basis:var(--bk)}.rival .cards li:last-child{flex-basis:var(--cw)}
/* what they say is level with their name, and what they bet is level with their chips */
.rival .lane{--w:var(--wr);--tall:9;position:relative;display:flex;justify-content:flex-start;align-items:flex-end;gap:6px;min-width:0;height:calc(22px + var(--rw)*1.28)}
.put{display:flex;align-items:center;justify-content:center}.rival .put{flex-direction:column;align-items:flex-start;justify-content:flex-end;height:100%;width:100%}.rival .put>.word{align-self:flex-end}.rival .put>.word.top1:last-child,.rival .put>.bets~*{align-self:flex-start;margin:0!important}.by .word{font-weight:500;color:var(--soft);font-size:15.5px}.rival .put>.lies{margin-top:auto}.rival .put>.word:first-child{margin-bottom:auto}.rival .top{position:absolute;right:0;bottom:0}.rival .lies{margin-right:var(--held,0px)}
.word{font-size:var(--f);font-weight:600;color:var(--ink);line-height:20px;white-space:nowrap}.word.top1{font-weight:700;color:var(--ink);font-size:calc(var(--f)*1.18)}.cnt.sum1{font-size:var(--f);font-weight:700;line-height:20px;white-space:nowrap}.lies{display:flex;align-items:center;gap:6px}.rival .need0{--w:var(--wr)}

.rival .hand{position:relative}.rival .cards:empty{width:30px}

/* not here, or without chips. Whoever folds only loses their cards. */
.absent .who{opacity:.42;transition:opacity .4s}.out h2{font-weight:500}
/* the middle: the pot, and on a phone the menu */
.pot{--cw:52px;display:flex;justify-content:center;gap:12px;align-items:center;min-height:76px;padding-block:3px}.words{flex:0 1 auto;min-width:0}.pot>.corner{position:absolute;right:14px}
.heap{--w:27px;height:48px;width:var(--hw);flex:none}.idle .heap{display:none}
.status{font-size:23px;font-weight:700;line-height:1.1;font-variant-numeric:tabular-nums;text-wrap:balance}.small{font-size:15px;line-height:1.25;color:var(--soft)}.small:empty,.status:empty{display:none}.small span{white-space:nowrap}

.menu{flex:none;min-width:44px;height:48px;display:flex;align-items:center;justify-content:center;gap:8px;margin-right:-8px;color:#33363cb0}.menu svg{width:27px;height:27px;stroke:currentColor;stroke-width:2.1;stroke-linecap:round}
.deck{display:block;width:calc(var(--cw)*.8);flex:none;padding:0}button.deck{cursor:pointer}.deck svg{display:block;width:100%;height:auto;filter:drop-shadow(1px 2px 1.5px #0007)}.next0{transition:transform .3s cubic-bezier(.3,.7,.3,1);opacity:0}.off .next0{opacity:1;transform:translate(-30px,15px) rotate(-7deg)}.deck svg{overflow:visible}
.sheet p a{display:inline-block;padding:11px 0}.credit a{padding:0!important}.plain{min-height:48px;min-width:52px;padding:0 4px;text-decoration:underline;text-underline-offset:5px;text-decoration-thickness:1px}

/* the room's own corner: its menu, and its link while there's a free place */
.corner{display:flex;align-items:center;gap:6px;z-index:6}.send{min-height:48px;padding:0 8px;font-size:17px;font-weight:700;color:var(--navy);text-decoration:underline;text-underline-offset:5px;text-decoration-thickness:1.5px;white-space:nowrap}
.pot:has(.send){justify-content:flex-start}.pot:has(.send) .words{max-width:calc(100% - 172px)}
/* a place nobody has taken yet: only the outline of the chips that will stand there */
.free{pointer-events:none}.free .ghost{display:none}.free .shell>path,.seat .shell>path{stroke:#17181c;stroke-opacity:.42;stroke-width:2.6}.free .shell[data-k=r]>path,.seat .shell[data-k=r]>path{stroke:#a51d2a;stroke-opacity:.5}
/* the room before you sit down: your side of the table is where you say who you are */
.outside:not(.door){grid-template-rows:minmax(0,3fr) auto minmax(0,3.2fr) auto}.outside.full:not(.door){grid-template-rows:minmax(0,4fr) auto auto auto}
.seat{display:flex;flex-direction:column;justify-content:center;gap:10px;font-size:19px;font-weight:600}.seat form{width:100%}.seat .go,.ways .go,.ways .no,.seat .no{flex:none;min-height:58px;font-size:21px;padding:8px 22px}.seat .picks .no{min-height:50px;font-size:19px;padding:4px 18px}.before{margin-top:8px;font-size:17px;font-weight:500;color:var(--soft)}
.ways{display:grid;gap:10px;max-width:480px}.ways>*{text-wrap:balance;line-height:1.15}.ways .go,.ways .no{min-height:52px;padding-block:4px}

/* You: whose turn it is, what you're betting, your cards and your chips. */
.me{display:grid;grid-template:48px minmax(0,1fr) auto/minmax(0,1fr);container-type:size;padding-block:4px 9px;--cw:min(100cqh*.714 - 102px,(100cqw - 14px)/4.08);--st:calc(var(--cw)*.44);--sm:calc(var(--cw)*.38);--gap:0px}
.me>*{--cw:min(100cqh*.714 - 102px,(100cqw - 14px)/4.08)}
.lane{min-width:0}.me .lane{grid-area:1/1;display:flex;align-items:center;gap:10px;--w:var(--wb)}.me .say b{margin-left:0}
@media (max-aspect-ratio:1/1){.me .put>.bets{--w:var(--wr)}}.done .me .say{width:auto}.done .me .say:empty{display:none}.say{flex:none;width:43%;min-width:0;line-height:1.1;align-self:flex-start;padding-top:2px;display:grid;gap:2px}.say b{font-size:var(--say);color:var(--navy);white-space:nowrap}.calm b{color:var(--soft);font-weight:500;font-size:calc(var(--say)*.87);white-space:normal;text-wrap:balance}.say small{font-size:15px;color:var(--ink)}
.spot{display:flex;align-items:flex-end;gap:6px;flex:1;min-width:0}.spot .put{gap:8px}.spot .put:empty,.top:empty{display:none}.need0{display:flex;align-items:flex-end;--w:var(--wb);position:relative}button.need0::after{content:"";position:absolute;inset:-9px -7px}.put:has(.bet)+.top:not(:empty){margin-left:calc(var(--wb)*-.35)}.spot .top0{--wr:var(--wb)}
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

.sec .back{rotate:calc((var(--i) - 1)*1.5deg);box-shadow:0 0 0 1.5px #fdfdfb,1px 1px 5px 1px #000000b8;z-index:calc(5 - var(--i));clip-path:inset(-12px -12px calc(var(--l)*100% - 12px*max(0,1 - var(--p)*25)) -12px);transition:rotate .25s,translate .25s}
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
.gap{border-radius:calc(var(--cw)*.055)}.me .pub .gap,.me .pub .sel{flex:0 0 calc(var(--cw) + 10px)!important}.gap::before{content:"";display:block;width:var(--cw);aspect-ratio:5/7;border-radius:calc(var(--cw)*.07);border:2px dashed #17181ca6;background:#17181c12}
.choosing .me{z-index:6}.choosing .pub{width:calc(2*var(--cw) + 20px)}.choosing .me .hand{justify-content:center}
.fan{--fw:min(calc(var(--cw)*1.06),calc((100vw - 18px)/4.46));position:absolute!important;left:50%;bottom:var(--low,-150px);translate:-50% 0;z-index:8}.me .fan li,.me .fan li:last-child{flex:0 0 calc(var(--fw)*.92);rotate:calc(var(--f)*4.5deg);transform-origin:50% 170%}.fan li>.card{width:var(--fw)}
:is(.fan,.pub) li:has(>[data-do=mark]){z-index:1}li:has(>[data-do=mark])>.back{position:absolute;inset:0;opacity:0}button.card{cursor:pointer;touch-action:none;box-shadow:0 0 0 .5px #17181c55,0 14px 20px -6px #000a,0 2px 5px #0005}
.sel{translate:0 -7px}@media (hover:hover){.fan li:hover{translate:0 -12px}}.fan li{transition:translate .2s,rotate .3s}.me .pub .ready{translate:0 -10px}
.sec [data-do=mark],.slot{touch-action:none}
.purse{grid-area:3/1;align-self:end;height:78px;display:flex;align-items:flex-end;gap:9px}.purse .n{font-size:22px;font-weight:700;padding-bottom:2px}.me>.deck{position:absolute;right:14px;bottom:11px;width:40px}
@property --w{syntax:"<length>";inherits:true;initial-value:28px}
.purse .stock{--w:var(--w1);gap:7px}
.slot{position:relative;min-width:var(--w);isolation:isolate;cursor:grab}.spare0{width:var(--w)}button.deck{cursor:grab;position:relative}button.deck::after{content:"";position:absolute;inset:-9px -11px}.me .pub{touch-action:none}.slot::before{content:"";position:absolute;inset:auto -3px -9px;height:calc(var(--w)*(.74 + .084*9) + 14px)}.slot.open{z-index:8}.slot.open::before{height:calc(var(--w)*(.74 + .084*9) + 34px)}
.me .old{max-width:420px;margin:4px 0}caption{text-align:left;font-size:16px;color:var(--soft);padding-bottom:4px}

/* What you're taking stands apart from the stack, chip by chip, with what it's worth. What stays goes dark. */
.slot .c{transition:transform .12s cubic-bezier(.2,.7,.3,1)}.dim{fill:#1a1c22;opacity:0;transition:opacity .12s}.pick .c:not(.up1) .dim{opacity:.5}.slot.pick{z-index:6}.col{display:block}.stock>span{display:flex;align-items:flex-end;gap:1px}
.tag{position:absolute;left:50%;bottom:calc(var(--w)*(.68 + (var(--n0) - var(--u))*.084 + .24 + (var(--u) - 1)*.124) + 7px);translate:-38% 0;z-index:5;display:flex;align-items:center;padding:0 8px;border-radius:7px;background:var(--navy);color:#fff;font-size:17px;font-weight:700;line-height:26px;white-space:nowrap;pointer-events:none}
/* only pointed at, not taken yet */
.maybe .c:not(.up1) .dim{opacity:.26}.maybe .tag{background:#fff;color:var(--navy);box-shadow:inset 0 0 0 2px var(--navy)}
/* put forward, not in the pile yet */
.fore{display:flex;align-items:flex-end;gap:3px;--w:var(--w1)}.one{display:flex;align-items:flex-end;height:calc(var(--w)*(.69 + (var(--n0) - 1)*.084))}.fore button{position:relative;cursor:grab;touch-action:none}.fore .stack{pointer-events:none}.fore .cost{align-self:center}
.tag small{font-size:14px;font-weight:500;margin-left:6px}
/* While you carry chips: where they could go they already lie, as a silhouette, with what would happen beside them. */
.hold{position:absolute;left:0;top:0;--w:1em}.hold>span{position:absolute;top:-.35em}.hold .stack{--w:1em}#air .hold .stack{position:static}.hold .tag{bottom:auto;top:calc(-.9em - 38px);translate:-50% 0}.hold.low .tag{top:calc(.4em + 12px)}#air .stack,.soon{pointer-events:none}
.own,.heap,.spot{position:relative}.here .ghost{opacity:.8}.soon{align-self:flex-end}.tag i{font-style:normal;font-weight:500;margin:0 2px}.tag .stack{--w:1.25em;margin-top:-.1em}.lot{display:flex;align-items:flex-end;min-width:var(--w)}.lot>.one+.one{margin-left:calc(var(--w)*-.62)}.hold .tag{transition:opacity .1s}.hold.quiet .tag{opacity:0}
html[data-drag],html[data-drag] *{cursor:grabbing!important}html[data-drag=fold] .keys [data-do=fold]{background:#fff;color:#101114}#air .held2{position:absolute;translate:-50% -50%}.say small .why{color:var(--ink);font-size:inherit;white-space:normal}
.kept:has(>.touch){z-index:3}

/* What you could say or do right now. Nothing to say, nothing there. */
.bar{position:relative;z-index:7;padding:8px 12px calc(12px + env(safe-area-inset-bottom));transition:opacity .2s}.bar{pointer-events:none}.bar button{pointer-events:auto}.bar.wait{opacity:0;transition:none}.bar.wait button{pointer-events:none}
.keys{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.7fr) minmax(0,1.1fr);gap:9px;min-width:0;height:60px}.keys>*{grid-row:1;grid-column:2}.keys .left{grid-column:1}.keys .push{grid-column:3}
/* a button is a slab: a cream one that goes on, and at most a dark one beside it. No slab, nothing to press. */
.go,.no{min-width:0;padding:3px 10px;font-size:21px;font-weight:700;line-height:1.12;border-radius:6px;flex:1 1 0}
.go{color:var(--ink);background:linear-gradient(var(--navy) 0 0) 0 0/7px 100% no-repeat,linear-gradient(var(--navy) 0 0) 100% 0/7px 100% no-repeat,var(--ivory);box-shadow:0 3px 0 #8f8c7f,0 6px 9px -2px #0007;flex-grow:2}
.no{color:#fff;background:#34363e;box-shadow:0 3px 0 #1d1e23,0 6px 9px -2px #0007}.no.push{color:var(--navy);background:#fff;box-shadow:inset 0 0 0 2px var(--navy),0 3px 0 #16204d,0 6px 9px -2px #0007}.top .no{position:relative;flex:none;height:36px;font-size:17px;padding:0 16px}.top .no::after{content:"";position:absolute;inset:-6px}
:is(.go,.no):active,:is(.go,.no):disabled{transform:translateY(3px);box-shadow:none}:is(.go,.no):disabled{filter:brightness(.72)}
.ante{display:flex;align-items:center;justify-content:center;gap:4px 14px}.ante>span{display:flex;align-items:center;gap:7px;white-space:nowrap}.ante .stack{--w:32px;width:32px}.ante i{font-style:normal;font-weight:500}.mini{width:20px;height:28px;flex:none;border-radius:2px;overflow:hidden;box-shadow:0 0 0 1px #17181c55,2px 2px 0 #fff,2px 2px 0 1px #17181c55}.mini svg{display:block;width:100%;height:100%}

.door{display:flex;flex-direction:column;overflow:auto}
.case::before,.case::after{content:"";position:absolute;inset:0 auto 0 0;width:6px;background:linear-gradient(90deg,#8d939a,#f4f6f7 30%,#b7bcc1 60%,#6f757b)}.case::after{inset:0 0 0 auto}
.case{position:relative;flex:none;background:radial-gradient(circle at 3px 4px,#ffffff17 .7px,#0000 1px) 0 0/11px 13px,radial-gradient(circle at 2px 9px,#ffffff0f .7px,#0000 1px) 0 0/17px 19px,radial-gradient(circle at 6px 2px,#ffffff14 .6px,#0000 .9px) 0 0/23px 7px,#0c0d0f;color:#fff;padding:20px 22px 0}
.case svg.open{display:block;width:calc(100% + 44px);height:clamp(37vw,100dvh - 206px - var(--k)*62px,76.9vw);clip-path:inset(0 -20px -80px);margin:16px -22px -21.6vw;position:relative;z-index:1;overflow:visible;pointer-events:none}
h1{font-size:clamp(44px,13vw,72px);font-weight:400;line-height:1.02;letter-spacing:-.045em;margin-left:-.055em}
.door .patch{padding:16px 22px;flex:none}.door .case+.form{padding-top:calc(21.6vw + 38px)}
.form{display:flex;flex-direction:column;gap:10px;font-size:18px}.form:last-child{padding-bottom:calc(24px + env(safe-area-inset-bottom))}
form{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 8px;max-width:460px}form label{grid-column:1/3}
input{background:#fff;color:var(--ink);padding:0 14px;height:58px;font-size:22px;user-select:text;-webkit-user-select:text;min-width:0;border-radius:5px;box-shadow:inset 0 0 0 1.5px var(--ink)}
.picks{display:flex;flex-wrap:wrap;gap:10px}
.err:empty{display:none}.err{color:var(--red);font-weight:700}
.langs{display:flex;gap:18px}.case .langs{position:relative;z-index:2;box-shadow:0 20px 14px 4px #0c0d0f}.langs button{min-height:44px;font-size:18px}.langs button[aria-pressed=true]{font-weight:700;text-decoration:underline;text-decoration-thickness:3px;text-underline-offset:7px}

dialog{border:0;margin:auto auto 0;width:100%;max-width:560px;max-height:88dvh;background:#fff;color:var(--ink);overflow:auto;user-select:text}
dialog::backdrop{background:#101114a6}dialog.trade::backdrop{background:none}dialog.trade{box-shadow:0 0 0 1px #17181c40,0 -6px 26px #0005}
.sheet{padding:10px 20px calc(26px + env(safe-area-inset-bottom));display:grid;gap:12px}
.sheet header{position:sticky;top:0;z-index:1;margin:-10px -20px 0;padding:10px 20px 6px;background:#fff;display:flex;justify-content:space-between;align-items:center}.sheet h2{font-size:26px}.sheet h3{font-size:19px;margin-top:10px}
table{width:100%;border-collapse:collapse;font-size:20px;font-variant-numeric:tabular-nums}th{text-align:left;font-weight:700}td{text-align:right;width:25%}tr+tr>*{border-top:1px solid #cfd0cd}th,td{padding:8px 0}thead td{padding:0;font-size:15px;color:var(--soft)}.old{font-size:17px}
.acts{display:grid;gap:2px}.acts button,.link{min-height:52px;padding:8px 14px;background:#e7e7e4;text-align:left;font-weight:700}.link{display:flex;align-items:center;text-decoration:none}.acts button.r{background:var(--red);color:#fff}.acts button:disabled{color:#5f6268;font-weight:500}.acts p{padding:6px 14px}
.sheet ol li{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:5px 0}
/* the chip case: give something, get the same back */
.swap{display:grid;grid-template-columns:1fr 1fr;gap:10px;min-height:92px;padding:10px 14px;background:#e7e7e4;border-radius:6px;font-size:19px;font-weight:700;text-align:left;box-shadow:0 3px 0 #bfc0bb}.swap span{display:flex;align-items:center;gap:12px}.swap i{--w:44px;flex:none;width:44px;padding-top:14px}.swap:disabled{color:#5f6268;font-weight:500;box-shadow:none}.swap:disabled i{opacity:.45}.swap:active{transform:translateY(3px);box-shadow:none}.need{font-size:20px;font-weight:700;color:var(--navy)}
.credit{font-size:13px;color:var(--soft)}
.eg{white-space:nowrap;font-weight:700}.eg>span{margin-left:.45em}.eg .r{color:var(--red)}

@media (max-width:799px) and (max-aspect-ratio:1/1){.done .rival h2{max-width:23vw}.rival .own{padding-top:3px}.rival .word.top1{font-size:var(--f)}.keys .ante{letter-spacing:-.01em;flex-direction:column;gap:1px;padding-inline:0;font-size:16px;line-height:1.1}.keys .ante .stack{--w:26px;width:26px}.keys .push{font-size:19px;padding-inline:0}}
@media (min-width:800px) and (min-aspect-ratio:1/1){
.door{display:grid;grid-template-columns:minmax(0,min(56vw,88vh)) minmax(0,1fr);grid-template-rows:1fr auto auto auto 1fr;column-gap:2vw}
.case{grid-area:1/1/6/2;align-self:start;padding:34px 40px 0}.case svg.open{width:calc(100% + 80px);height:auto;clip-path:none;margin:2vh -40px calc(min(56vw,88vh)*-.113)}
.door .form{grid-column:2;border:0}.door .case+.form{grid-row:2;padding-top:16px}.case+.form+.form{grid-row:3}.case+.form+.form+.form{grid-row:4}h1{font-size:84px}
dialog{margin:auto}dialog.trade{position:fixed;inset:auto 20px 100px auto;margin:0;width:430px;z-index:7;box-shadow:0 0 0 1px #17181c40,0 10px 30px #0006}}
/* tablet, upright: the same rows, bigger */
@media (min-width:600px) and (max-aspect-ratio:1/1){.cloth{--dk:56px;--rw:40px;--w1:80px;--wr:46px;--wb:60px;--f:25px;--say:34px}.patch{padding-inline:24px}
.who h2{font-size:24px;line-height:31px}.id{height:32px}.did,.say small{font-size:22px}.word,.cnt.sum1{line-height:30px}.rival .lane{height:calc(32px + var(--rw)*1.28)}
.pot{min-height:96px;gap:24px}.heap{--w:40px;height:72px}.status{font-size:33px}.small{font-size:21px}.menu svg{width:38px;height:38px}
.me{grid-template-rows:74px minmax(0,1fr) auto}.me,.me>*{--cw:min(100cqh*.714 - 170px,(100cqw - 40px)/4.4)}.purse{height:122px;gap:16px}.purse .n{font-size:32px}.purse .stock{gap:12px}.me>.deck{width:66px;right:24px}
.keys{height:78px}.bar{padding:12px 24px 22px}.go,.no{font-size:30px}.top .no{height:52px;font-size:24px}}

/* Laptop: four sides of a table. The next player sits on your left, then across, then on your right. The pot, the person
   across from you, your bet, your cards and your buttons all stand on the same middle line. */
@media (min-width:900px) and (min-height:560px) and (min-aspect-ratio:1/1){
.cloth{--rw:clamp(30px,2.6vw,42px);--w1:clamp(46px,3.9vw,62px);--wr:clamp(34px,2.9vw,46px);--wb:clamp(44px,3.7vw,58px);--f:clamp(19px,1.5vw,24px);--say:clamp(26px,2.2vw,36px);--side:calc(4*var(--w1) + 96px);--free:calc(100vw - 2*var(--side) - 132px)}
.cloth:not(.door){grid-template:minmax(0,1.06fr) minmax(0,.94fr) auto auto/minmax(0,1fr) minmax(0,1.2fr) minmax(0,1fr)}
.rival .id{position:relative;width:max-content;margin-inline:auto}.rival .by{position:absolute;left:calc(100% + 10px)}.rivals{display:contents}.patch{padding:12px 24px}.id{height:32px;gap:10px}.who h2{font-size:calc(var(--f)*1.02);line-height:31px;max-width:12em}.did{font-size:var(--f)}.word,.cnt.sum1{line-height:1.2}
.rival{grid-area:1/1/3/2;grid-template:auto auto 62px/auto;row-gap:10px;align-content:end;justify-content:center;justify-items:center;padding-bottom:4px;--cw:min((100cqh - 196px)*.71,25cqw,8.4vw,126px);--bk:calc(var(--cw)*.13);--gap:0px}.id{justify-content:center}.who .deck{left:auto;right:calc(100% + 18px);bottom:0;width:calc(var(--cw)*.62)}.who:has(>.deck){padding-left:0}:is(.n2,.n3) .rival:nth-child(1) .deck{right:auto;left:calc(100% + 18px)}
.n2 .rival:nth-child(2),.n3 .rival:nth-child(3){grid-area:1/3/3/4}.own{gap:9px;justify-content:center}
.rival .hand{grid-area:2/1;min-height:calc(var(--cw)*1.4)}.rival .hand .cards{--st:min(var(--cw)*.55,(100cqw - var(--cw)*1.45)/3)}.rival .hand .open{--st:min(var(--cw)*.55,(100cqw - var(--cw))/6)}
.rival .lane{grid-area:3/1;align-self:start;justify-content:center;align-items:center;height:56px;gap:12px}.rival .put{flex-direction:row;align-items:center;justify-content:center;gap:12px}.rival .put>.word,.rival .put>.word.top1:last-child{align-self:center}.by .word{font-size:var(--f)}.rival .put>.lies{margin-top:0}.rival .put>.word:first-child{margin-bottom:0}.rival .top{position:static}.rival .lies{margin-right:0}
/* across from you: their cards on the middle line with their bet under them, on its way to the pot, and their chips beside them */
.cloth:is(.n1,.n3){grid-template-rows:minmax(0,1.26fr) minmax(0,.74fr) auto auto}
:is(.n1 .rival,.n3 .rival:nth-child(2)){grid-area:1/1/2/4;grid-template:auto 52px/minmax(0,1fr) auto minmax(0,1fr);gap:8px 26px;align-content:start;padding-block:12px 0;--cw:min((100cqh - 74px)*.71,8.4vw,126px)}
:is(.n1 .rival,.n3 .rival:nth-child(2)) .who{grid-area:1/1;justify-self:end;align-self:center}:is(.n1 .rival,.n3 .rival:nth-child(2)) .hand{grid-area:1/2;align-self:start;width:calc(var(--cw)*3.3);display:flex;justify-content:center}:is(.n1 .rival,.n3 .rival:nth-child(2)) .hand .cards{--st:calc(var(--cw)*.55)}:is(.n1 .rival,.n3 .rival:nth-child(2)) .hand .open{--st:calc(var(--cw)*2.3/6)}:is(.n1 .rival,.n3 .rival:nth-child(2)) .lane{grid-area:2/2;justify-self:center;align-self:start;height:52px}
.pot{--w:42px;grid-area:1/2/3/3;align-self:end;display:grid;grid-template:calc(var(--w)*1.5) calc(var(--w)*2) calc(var(--w)*1.5) auto/minmax(0,1fr) auto minmax(0,1fr);gap:4px 10px;align-items:center;justify-items:center;text-align:center;padding:0 0 10px;min-height:0;pointer-events:none}.pot>*{pointer-events:auto}.words{grid-area:4/1/5/4;display:flex;align-items:baseline;gap:14px}.round{justify-content:center;font-size:19px;margin:0}.fan{--low:-188px}.heap{--w:inherit;grid-area:2/2;width:max(var(--hw),3em);height:calc(var(--w)*2)}
/* each person's side of the pile */
.side{display:flex;align-items:flex-end;gap:8px;white-space:nowrap}.side .bets{display:flex;align-items:flex-end;gap:2px;--w:inherit}.side .cost,.side .word{align-self:center}.side.t{grid-area:1/1/2/4;align-self:end}.side.b{grid-area:3/1/4/4;align-self:start}.side.l{grid-area:2/1;justify-self:end}.side.r{grid-area:2/3;justify-self:start}.side:is(.l,.r){flex-direction:column;align-items:center;gap:2px}.side .word{font-size:calc(var(--f)*1.02);line-height:1.15}.status{font-size:32px}.small{font-size:19px}
.corner{position:absolute;top:14px;right:16px}.menu{margin:0;min-width:48px}.menu svg{width:32px;height:32px}.send{font-size:19px}.pot:has(.send){justify-content:initial}.pot:has(.send) .words{max-width:none}
.outside:not(.door){grid-template-rows:minmax(0,1.26fr) minmax(0,.74fr) auto auto}.seat{grid-area:3/1/4/4;width:min(480px,100%);justify-self:center;min-height:calc(min(15.4vh,var(--free)/4.46,150px)*1.4 + clamp(96px,13vh,124px) + 16px)}.seat form .go{min-width:0}.full .seat{grid-area:4/1/5/4;min-height:0;padding-block:0 20px;align-items:center}.full .bar{display:none}
.full .rival:nth-child(4){grid-area:3/1/4/4;grid-template:auto/auto;padding-block:0 26px}.full .rival:nth-child(4) :is(.hand,.lane){display:none}
.me{container-type:normal;grid-area:3/1/4/4;grid-template:auto auto/minmax(var(--side),1fr) auto minmax(var(--side),1fr);column-gap:36px;padding:0 24px 16px}.me,.me>*{--cw:min(15.4vh,var(--free)/4.46,150px);--sm:calc(var(--cw)*.36);--st:min(var(--cw) + 7px,(var(--free) - 30px - var(--cw)*2.72)/3);--gap:0px}.sec,.sec li{--deep:.36;--bend:-38deg}
.me .lane{grid-area:1/2;height:clamp(96px,13vh,124px);width:0;min-width:100%;align-items:flex-end;padding-bottom:16px;gap:0}.say{width:auto;min-width:215px;align-self:flex-end;padding:0;justify-items:start;gap:5px;grid-template-rows:auto calc(var(--say)*.66*1.1);font-size:var(--say)}.choosing .me .lane{justify-content:center}:is(.choosing,.done) .me .say{min-width:0}.choosing .spot{display:none}.rival:has(.told) .lane{translate:0 8px}.say small{font-size:calc(var(--say)*.66)}.spot{min-height:calc(var(--wb)*.95);gap:10px}
.me .hand{grid-area:2/2;gap:30px;width:calc(var(--cw)*2.72 + 3*var(--st) + 30px);min-height:calc(var(--cw)*1.4)}.me .all{--st:min(var(--cw)*.82,(100% - var(--cw))/6);width:100%;justify-content:center}.me .hand:has(.all){justify-content:center}
.purse{grid-area:2/3;height:auto;gap:12px}.purse .n{font-size:30px}.purse .stock{gap:9px}.top .no{height:44px;font-size:20px;padding:0 20px}
.me>.deck{position:static;grid-area:2/1;justify-self:end;align-self:end;width:calc(var(--cw)*.74)}.me .old{width:420px}
.bar{grid-column:1/4;padding:6px 24px 20px}.keys{height:62px;display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:14px}.keys>*{grid-column:2}.keys>[data-do=fold]{grid-column:1;justify-self:end}.keys>[data-do=push]{grid-column:3;justify-self:start}.keys>.no:only-child{justify-self:center}.go,.no{flex:none;font-size:25px}.go{min-width:300px;padding:3px 34px}.no{min-width:160px;padding:3px 24px}}
@media (min-width:900px) and (min-height:560px) and (max-height:760px) and (min-aspect-ratio:1/1){.rival{grid-template-rows:auto auto 44px;row-gap:5px;--cw:min((100cqh - 150px)*.71,25cqw)}.rival .lane{height:42px}.id{height:26px}.who h2{line-height:25px}:is(.n1 .rival,.n3 .rival:nth-child(2)){grid-template-rows:auto 40px;row-gap:4px;padding-top:7px;--cw:min((100cqh - 52px)*.71,8.4vw,126px)}:is(.n1 .rival,.n3 .rival:nth-child(2)) .lane{height:40px}
.seat{min-height:calc(min(15.4vh,var(--free)/4.46,150px)*1.4 + 98px)}.full .seat{min-height:0}
.pot{--w:32px}.status{font-size:26px}.me .lane{height:88px;padding-bottom:9px;gap:3px}.me{padding-bottom:10px}.keys{height:52px}.bar{padding-block:5px 14px}}
/* the keys that do the same, where there is a keyboard */
@media (hover:hover) and (pointer:fine) and (min-width:900px){.keys button::after{content:"Space";font-size:14px;font-weight:600;line-height:1;padding:3px 8px;margin-left:14px;border-radius:4px;box-shadow:inset 0 0 0 1.5px;opacity:.55;vertical-align:.2em}.keys [data-do=fold]::after{content:"F"}.keys [data-do=push]::after{content:"A"}.keys :is([data-do=skip],[data-arg=some])::after{display:none}}
/* a phone on its side: the others on the left, you on the right */
@media (max-height:559px) and (min-aspect-ratio:1/1),(max-width:899px) and (min-aspect-ratio:1/1){.cloth{--dk:29px;--rw:21px;--w1:35px;--wr:24px;--wb:30px;--f:15px;--say:19px}
.cloth:not(.door){grid-template:auto minmax(0,1fr) auto/minmax(0,1fr) minmax(0,1.2fr)}.rivals{grid-row:1/4}
.rival{column-gap:6px;padding-inline:12px;--fit:15cqw}.who h2{font-size:15px}.did{font-size:14px}
.pot{min-height:42px;padding-block:1px;gap:10px}.heap{--w:20px;height:34px}.status{font-size:19px}.small{font-size:14px}.words{display:flex;align-items:center;gap:12px}.menu{height:42px}
.me{grid-template-rows:34px minmax(0,1fr) auto;padding-block:1px 4px}.me,.me>*{--cw:min(100cqh*.714 - 62px,(100cqw - 14px)/4.08)}.say small{font-size:13.5px}
.purse{height:46px;gap:7px}.purse .n{font-size:18px}.purse .stock{gap:5px}.top .no{height:28px;font-size:15px;padding:0 12px}.me>.deck{width:30px;bottom:5px}
.keys{height:44px}.bar{padding:3px 12px calc(9px + env(safe-area-inset-bottom))}.go,.no{font-size:18px}}

/* the smallest phones */
@media (max-height:600px) and (max-aspect-ratio:1/1),(max-width:350px){.cloth{--dk:32px;--rw:23px;--w1:44px;--wr:26px;--wb:33px;--f:15.5px;--say:20px}.patch{padding-inline:11px}.who h2{font-size:15px;line-height:18px}.id{height:19px}.did{font-size:13.5px}.word,.cnt.sum1{line-height:18px}
.rival{column-gap:6px;padding-block:3px}.rival .lane{height:calc(19px + var(--rw)*1.28)}
.pot{min-height:54px;gap:9px}.heap{--w:22px;height:38px}.status{font-size:20px}.small{font-size:14px}.me{grid-template-rows:40px minmax(0,1fr) auto;padding-block:2px 6px}.me,.me>*{--cw:min(100cqh*.714 - 84px,(100cqw - 12px)/4.08)}.say small{font-size:13.5px}.me>.deck{width:32px;right:11px}
.purse{height:60px;gap:7px}.purse .n{font-size:20px}.purse .stock{gap:5px}.top .no{height:32px;font-size:15.5px}.keys{height:52px}.bar{padding:6px 10px calc(10px + env(safe-area-inset-bottom))}.go,.no{font-size:19px}h1{font-size:40px}.case{padding-top:12px}.case svg.open{margin-top:6px}}
/* The keyboard is up, and in some browsers the page itself gets smaller then. Nothing matters but what you're typing. */
@media (max-height:480px) and (max-width:560px){.outside:not(.door){display:flex;flex-direction:column;justify-content:center;overflow:auto}.outside :is(.rivals,.pot,.bar),.outside>.corner{display:none}.seat{gap:6px;padding-block:8px}.seat form{grid-template-columns:minmax(0,1fr) auto}}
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
<body>${ART}<div id="air" aria-hidden="true"></div><div id="app"></div><div id="edge" aria-hidden="true"></div><dialog id="box"></dialog><script type="text/plain" id="tape" data-cuts='${CUTS}'>${TAPE}</script><script>${INTERACT}</script><script>${SOLO}</script><script>(${client})()</script></body></html>`
