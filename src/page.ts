// The page is this shell, the styles, and the client function above.
//
// Everything on screen is drawn from the family's own set, from Jane's photos of it: the plain
// off-white cotton they play on, the dice chips and the aluminium
// case with black velvet. The cards are a modern casino deck: tall thin corner figures, big pips, the
// traditional two-headed court cards, and a woven blue diamond back that runs to the edge. The cotton is the table. The case is the bottom of the
// screen, where your choices are, and the three buttons are the three chips seen edge-on: black folds,
// white stays in, red puts more in. Chips, cards and buttons are matte, because the real ones are.
import { readFileSync } from 'node:fs'
import { client } from './client'

const TAPE = readFileSync(new URL('../art/tape.mp3', import.meta.url)).toString('base64')

export const CSS = `
:root{--ink:#17181c;--soft:#494d54;--navy:#25347c;--red:#b3202a;--pip:#b20f2a;--ivory:#ebe8dc;--velvet:#101114;--cloth:#e2e2df;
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
   that is this strip and nothing else: the same black as your side of the table. */
#edge{position:fixed;inset:auto 0 0;height:8px;z-index:9;pointer-events:none;background-color:#e1e1de}#edge.dark{background-color:#0c0d10}
.suit{width:.8em;height:.8em;vertical-align:-.06em;fill:currentColor}
.suit.r,.r>.suit{fill:var(--red)}.suit.k{fill:var(--ink)}
.chip{--c:var(--ivory);--n:var(--navy);width:1.35em;height:1.35em;vertical-align:-.32em;overflow:visible}
.chip.r{--c:#ad2330;--n:var(--ivory)}.chip.k{--c:#1d1e23;--n:var(--ivory)}
/* every chip stands on the table: --w is how wide one is */
.stack{display:block;flex:none;width:var(--w);aspect-ratio:100/69;overflow:visible;pointer-events:none}
#air{position:fixed;inset:0;z-index:8;pointer-events:none;overflow:hidden}#air>*{position:absolute;left:0;top:0}#air .stack{--w:40px;left:-20px;top:-13.8px}#air .spin{animation:spin .5s cubic-bezier(.3,.6,.4,1)}#air .card{--cw:60px}
@keyframes spin{from{transform:rotate(-150deg)}}
.stock,.put,.bet,.more{display:flex;align-items:flex-end}.stock>*,.bet>*,.more>*{position:relative;flex:none}
.stock{--w0:30px;--hh:44px;--w:min(var(--w0),calc(var(--hh)/(.72 + .064*var(--tall,9))));gap:1px}.who .stock{height:43px}
.wall{position:relative;display:block;--lap:.44;width:calc(var(--w)*(1 - var(--lap) + var(--lap)*var(--c)));height:calc(var(--w)*(.69 + .064*var(--t)))}.wall .stack{position:absolute;bottom:0;left:calc(var(--w)*var(--lap)*var(--i))}.wall .stack[style*="i:1"],.wall .stack[style*="i:3"]{bottom:calc(var(--w)*.2)}
/* a bet: colours set down close together, blacks a little behind */
.bet>*+*,.more>*+*{margin-left:calc(var(--w)*-.08)}.bet>:nth-child(2),.more>:nth-child(2){translate:0 calc(var(--w)*.14)}
.heap{position:relative;font-size:var(--w)}.heap .stack{position:absolute;left:50%;top:56%;margin:-.345em -.5em}

/* The table. On a phone everyone is a row, in playing order, and you're at the bottom. */
.cloth{position:relative;height:100%;overflow:clip;background:var(--cotton,var(--cloth)) 0 0/256px;display:grid;grid-template:minmax(0,var(--r,0fr)) auto minmax(0,3.2fr) auto/minmax(0,1fr)}
.n1{--r:1.5fr}.n2{--r:2.2fr}.n3{--r:3fr}
.rivals{display:grid;grid-auto-rows:minmax(0,1fr);min-height:0}
.patch{position:relative;padding:5px 14px;min-width:0;min-height:0}
.rival+.rival,.pot,.me{border-top:1px solid #17181c1f}
/* the line is dead: so is the table */
.dead>:not(.bar){filter:grayscale(1) opacity(.45)}
/* the light is on whoever the table is waiting for */
.cloth:not(.door){background:linear-gradient(#17181c26,#17181c26),var(--cotton,var(--cloth)) 0 0/256px}.live{background:var(--cotton,var(--cloth)) 0 0/256px}.live h2 span{color:var(--navy)}
h2{font-size:19px;font-weight:700;line-height:1.2;white-space:nowrap;display:flex;align-items:baseline;gap:7px;min-width:0}h2 span{overflow:hidden;text-overflow:ellipsis}
.who h2{width:max-content;max-width:calc(var(--who) + 6px)}.who h2 span{max-width:108px}.n{font-size:20px;font-weight:700;font-variant-numeric:tabular-nums;line-height:1.15}
.did{font-size:15.5px;line-height:1.15;font-weight:500;text-align:center;text-wrap:balance}
.out :is(h2,.n,.did){color:var(--soft);font-weight:500}.out .stock{opacity:.5}

.card{position:relative;display:block;width:100%;aspect-ratio:5/7;border-radius:calc(var(--cw)*.055);overflow:hidden;background:#fff;color:var(--ink);box-shadow:0 0 0 .5px #17181c42,0 1px 3px #0000003d}
.card.k{color:#101114}.card.r{color:var(--pip)}
.lift{position:absolute;inset:0}.card .cover{position:absolute;inset:0;z-index:1;box-shadow:0 1px 4px #0008}.card svg{display:block;width:100%;height:100%;fill:currentColor}
.back{box-shadow:0 0 0 1px #fdfdfb,-2px 1px 4px #000000a6}
/* once hands are compared: the two cards that don't count are pushed aside, below the five that do */
.cards .spare{translate:0 calc(var(--cw)*.2)}.rival .cards:has(.spare) li{translate:0 calc(var(--cw)*-.02)}.rival .cards .spare{translate:0 calc(var(--cw)*.09)!important}
.cards{display:flex}.cards li{position:relative;flex:0 1 var(--cw);min-width:0}.cards li>.card{width:var(--cw)}.cards li:last-child{flex-shrink:0}
.gone .cards,.cards.gone{filter:grayscale(.55) opacity(.42)}.gone p{visibility:hidden}

/* somebody else's place: who they are and what they have, what they did this round, and their cards */
.rival{display:grid;grid-template-columns:var(--who) minmax(0,1fr) auto;column-gap:6px;align-items:center;container-type:size;--cw:min(100cqh*.714,var(--fit,17cqw));--who:calc(112px + var(--more,0px));--st:calc(var(--cw)*.31);--bk:calc(var(--cw)*.26)}
.n1 .rival{--fit:22cqw}.n2 .rival{--fit:19cqw}
.who{min-width:0;position:relative;z-index:1}.rival .cards{width:calc(var(--cw) + var(--us)*var(--st) + var(--bs)*var(--bk))}.rival .cards.open{--st:calc(var(--cw)*.27)}.rival .cards li{flex:0 0 var(--st)}.rival .cards .b{flex-basis:var(--bk)}.rival .cards li:last-child{flex-basis:var(--cw)}
.rival .lane{--w:28px;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:3px;min-width:0}
.put{display:flex;align-items:center;justify-content:center}.rival .put{flex-direction:column;gap:4px}
.sum1{font-size:22px;font-weight:700;line-height:1;font-variant-numeric:tabular-nums;white-space:nowrap}.word{font-size:20px}.rest{font-weight:500;color:var(--soft)}.rival .two{white-space:normal;width:min-content;text-align:center;font-size:18px;line-height:1.08;margin-top:5px}
.rival .bet:has(>:nth-child(4):not(.one))>*+*{margin-left:calc(var(--w)*-.32)}.bet .one+.one{margin-left:calc(var(--w)*-.6)}.bet .one:nth-child(even){translate:0 calc(var(--w)*.13)}

.pot{display:grid;grid-template-columns:auto minmax(0,1fr) auto;column-gap:12px;align-items:center;min-height:50px;padding-block:3px}
.heap{--w:26px;height:44px;width:98px}.idle .heap{width:0;margin-right:-12px}
.deck{display:block;width:34px;align-self:center;padding:0}button.deck{cursor:pointer}.deck svg{display:block;width:100%;height:auto;filter:drop-shadow(1px 2px 1.5px #0007)}
.words{display:flex;flex-wrap:wrap;align-items:center;gap:0 12px;min-width:0}.words .status{flex:none;max-width:100%}.words .small{min-width:0;text-wrap:balance}.lab{font-size:.68em;font-weight:500;color:var(--soft)}.status{font-size:23px;font-weight:700;line-height:1.15;font-variant-numeric:tabular-nums;text-wrap:balance}.small{font-size:15px;line-height:1.25;color:var(--soft)}.small:empty{display:none}.small span{white-space:nowrap}
.form a,.sheet p a{display:inline-block;padding:11px 0}.credit a{padding:0!important}.plain{min-height:48px;min-width:52px;padding:0 4px;text-decoration:underline;text-underline-offset:5px;text-decoration-thickness:1px}

/* You: what you've bet, your cards, your name and your chips. */
.me{display:grid;grid-template:42px minmax(0,1fr) auto/minmax(0,1fr) auto;column-gap:10px;container-type:size;padding-block:4px 9px}
.me .lane{grid-area:1/1/2/3;display:flex;align-items:center;gap:14px;min-width:0;--w:28px}
.say{flex:1;min-width:0;line-height:1.1;display:flex;align-items:baseline;flex-wrap:wrap;gap:0 9px}.say b{font-size:20px;color:var(--navy)}.calm b{color:var(--ink)}.say small{font-size:14.5px;color:var(--soft)}.me .put{gap:8px}.me .put:empty,.top:empty{display:none}
/* open cards on the left, your secret ones on the right, face down until you touch them */
.me .hand{--cw:min(100cqh*.714 - 97px,(100cqw - 2px - var(--both)*20px)/(1 + var(--both) + var(--g)*.31 + var(--m)*.41));--st:calc(var(--cw)*.31);--sm:calc(var(--cw)*.41)}.rival .hand{--cw:inherit;--st:inherit}
.me .hand{grid-area:2/1/3/3;display:flex;align-items:flex-end;justify-content:space-between}
.me .cards{flex:none;width:calc(var(--cw) + var(--g)*var(--st))}.me .cards li{flex:0 0 var(--st)}.me .sec{width:calc(var(--cw) + var(--m)*var(--sm))}.me .sec li{flex-basis:var(--sm)}.me .cards li:last-child{flex-basis:var(--cw)}
.me .all{--st:min(var(--cw)*.6,(100cqw - var(--cw))/max(1,var(--g)))}
.old{position:absolute!important;inset:0;width:var(--cw)!important;pointer-events:none}.sec button.card{cursor:pointer}
/* your hidden cards are held, not tapped, so the phone must not take a long press for something else */
.sec button.card{touch-action:none;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}.sec button.card *{pointer-events:none}
/* just dealt and not looked at yet: it lies the way it landed, not squared up with the others */
.fresh{rotate:7deg;translate:1px -9px;z-index:1}
.rival li{transition:translate .25s}.rival .b:has(~.sent):not(.sent){translate:-13px}.sent{translate:0 5px}
.held{translate:0 -12px;scale:1.09;z-index:2}.held>.card{box-shadow:0 0 0 .5px #17181c42,0 15px 16px -5px #000000a6}.sec li{transition:translate .2s cubic-bezier(.3,.7,.3,1.2),scale .2s,rotate .2s}
.choosing .me .hand{--cw:min(100cqh*.714 - 97px,(100cqw - 24px)/4)}.choosing .me .sec{width:100%;justify-content:space-between}.choosing .me .sec li{flex:0 0 var(--cw)}
.choosing .me .hand{align-items:flex-end;padding-bottom:7px}.sec li:has([aria-pressed=true]){translate:0 -18px}.sec li [aria-pressed=true]{box-shadow:0 0 0 .5px #17181c42,0 12px 14px -3px #0008}
.me .who{grid-area:3/1;align-self:center;min-width:0}.me .who h2,.me .who h2 span{max-width:100%}.me h2{font-size:21px}.me .n{font-size:25px}.name small{font-size:.9em}.name{font-size:16.5px;line-height:1.2;color:var(--soft);min-height:1.2em}
.purse{grid-area:3/2;align-self:end;height:78px;display:flex;align-items:flex-end}
@property --w{syntax:"<length>";inherits:true;initial-value:28px}
.purse .stock{--w0:30px;--hh:82px;gap:3px;transition:--w .26s cubic-bezier(.3,.7,.3,1.2),gap .26s}.purse.free .stock{--w0:54px;gap:9px}
.slot{min-width:var(--w);isolation:isolate}.slot::before{content:"";position:absolute;inset:auto -4px -9px;height:86px}.slot:not(:has(.stack)){height:var(--w)}
.purse.free .shut{--w:30px;translate:0 2px}.me .old{max-width:420px;margin:4px 0}caption{text-align:left;font-size:16px;color:var(--soft);padding-bottom:4px}

/* chips in your fingers: they float, with their shadow well below them */
.pend{display:flex;--w:46px;padding-right:2px}.rival .pend{--w:27px;padding-top:7px}.pend>span{flex:none;width:var(--w)}.pend>*+*{margin-left:calc(var(--w)*(var(--lap) - 1))}.pend button{flex:none;width:var(--w);margin-block:-8px;padding-block:8px}
.pend .c{translate:0 -6px}.pend ellipse[data-k=s]{translate:0 7px}

/* the near edge: brushed aluminium, then black, with what you can press */
.bar{position:relative;z-index:1;color:#fff;display:grid;grid-template:"keys menu" 60px/minmax(0,1fr) auto;gap:10px;padding:16px 12px calc(10px + env(safe-area-inset-bottom));background:var(--alu) 0 0/100% 8px no-repeat,var(--velvet);box-shadow:0 -2px 6px #0003}
.keys{grid-area:keys;display:flex;gap:9px;min-width:0}
.side{grid-area:menu;align-self:stretch;display:grid;grid-template-rows:1fr 1fr;justify-items:center;margin-block:-7px}.menu{min-height:0;min-width:54px;padding:0 2px;font-size:15px;line-height:1.1;white-space:nowrap;color:#ffffffc4;text-decoration:underline;text-underline-offset:5px;text-decoration-thickness:1px}
/* a button is a slab: a cream one that goes on, and at most a dark one beside it that doesn't. No slab, nothing to press. */
.go,.no{min-width:0;padding:3px 12px;font-size:22px;font-weight:700;line-height:1.12;border-radius:6px;flex:1 1 0}
.go{color:var(--ink);background:linear-gradient(var(--navy) 0 0) 0 0/7px 100% no-repeat,linear-gradient(var(--navy) 0 0) 100% 0/7px 100% no-repeat,var(--ivory);box-shadow:0 3px 0 #8f8c7f;flex-grow:1.9}.go small{display:inline;margin-left:7px;font-size:22px;font-weight:700}
.no{color:#fff;background:#34363e;box-shadow:0 3px 0 #1d1e23}.top .no{flex:none;height:36px;font-size:17px;padding:0 16px}.top .no::after{content:"";position:absolute;inset:-6px}.top .no{position:relative}
:is(.go,.no):active,:is(.go,.no):disabled{transform:translateY(3px);box-shadow:none}:is(.go,.no):disabled{filter:brightness(.72)}
.menu .chip{margin-right:4px;text-decoration:none;display:inline-block}.ante{display:flex;align-items:center;justify-content:center;gap:9px}.ante .stack{--w:32px;width:32px}
.quiet{flex:1;align-self:center;text-align:center;font-size:19px;line-height:1.2;text-wrap:balance}.quiet b{font-weight:500}

.door{display:flex;flex-direction:column;overflow:auto}
.case::before,.case::after{content:"";position:absolute;inset:0 auto 0 0;width:6px;background:linear-gradient(90deg,#8d939a,#f4f6f7 30%,#b7bcc1 60%,#6f757b)}.case::after{inset:0 0 0 auto}
.case{position:relative;flex:none;background:radial-gradient(circle at 3px 4px,#ffffff17 .7px,#0000 1px) 0 0/11px 13px,radial-gradient(circle at 2px 9px,#ffffff0f .7px,#0000 1px) 0 0/17px 19px,radial-gradient(circle at 6px 2px,#ffffff14 .6px,#0000 .9px) 0 0/23px 7px,#0c0d0f;color:#fff;padding:20px 22px 0}
.case svg.open{display:block;width:calc(100% + 44px);margin:16px -22px -21.6vw;position:relative;z-index:1;overflow:visible;pointer-events:none}
h1{font-size:clamp(44px,13vw,72px);font-weight:400;line-height:1.02;letter-spacing:-.045em;margin-left:-.055em}
.door .patch{padding:16px 22px;flex:none}.door .case+.form{padding-top:calc(21.6vw + 22px)}
.form{display:flex;flex-direction:column;gap:10px;font-size:18px}.form:last-child{padding-bottom:calc(24px + env(safe-area-inset-bottom))}
form{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 8px;max-width:460px}form label{grid-column:1/3}
input{background:#fff;color:var(--ink);padding:0 14px;height:58px;font-size:22px;user-select:text;-webkit-user-select:text;min-width:0;border-radius:5px;box-shadow:inset 0 0 0 1.5px var(--ink)}
form button,.picks button{--c:var(--navy);height:58px;padding:0 24px;font-weight:700;color:#fff;border-radius:5px;background:var(--c)}.picks{display:flex;flex-wrap:wrap;gap:8px}.picks button{--c:var(--navy)}.picks .no{--c:#34363e}.picks :is(.go,.no),form .go{flex:none;box-shadow:none;font-size:20px}
.err:empty{display:none}.err{color:var(--red);font-weight:700}
.langs{display:flex;gap:18px}.langs button{min-height:44px;font-size:18px}.langs button[aria-pressed=true]{font-weight:700;text-decoration:underline;text-decoration-thickness:3px;text-underline-offset:7px}

dialog{border:0;margin:auto auto 0;width:100%;max-width:560px;max-height:88dvh;background:#fff;color:var(--ink);overflow:auto;user-select:text}
dialog::backdrop{background:#101114a6}
.sheet{padding:10px 20px calc(26px + env(safe-area-inset-bottom));display:grid;gap:12px}
.sheet header{position:sticky;top:0;z-index:1;margin:-10px -20px 0;padding:10px 20px 6px;background:#fff;display:flex;justify-content:space-between;align-items:center}.sheet h2{font-size:26px}.sheet h3{font-size:19px;margin-top:10px}
table{width:100%;border-collapse:collapse;font-size:20px;font-variant-numeric:tabular-nums}th{text-align:left;font-weight:700}td{text-align:right;width:25%}tr+tr>*{border-top:1px solid #cfd0cd}th,td{padding:8px 0}thead td{padding:0;font-size:15px;color:var(--soft)}.old{font-size:17px}
.acts{display:grid;gap:2px}.acts button{min-height:52px;padding:8px 14px;background:#e7e7e4;text-align:left;font-weight:700}.acts button.r{background:var(--red);color:#fff}.acts button:disabled{color:#5f6268;font-weight:500}.acts p{padding:6px 14px}
.sheet ol li{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:5px 0}
/* the chip case: give something, get the same back */
.swap{display:grid;grid-template-columns:1fr 1fr;gap:10px;min-height:92px;padding:10px 14px;background:#e7e7e4;border-radius:6px;font-size:19px;font-weight:700;text-align:left;box-shadow:0 3px 0 #bfc0bb}.swap span{display:flex;align-items:center;gap:12px}.swap i{--w:44px;flex:none;width:44px;padding-top:14px}.swap:disabled{color:#5f6268;font-weight:500;box-shadow:none}.swap:disabled i{opacity:.45}.swap:active{transform:translateY(3px);box-shadow:none}.need{font-size:20px;font-weight:700;color:var(--navy)}
.credit{font-size:13px;color:var(--soft)}
.eg{white-space:nowrap;font-weight:700}.eg>span{margin-left:.45em}.eg .r{color:var(--red)}

@media (min-width:800px) and (min-aspect-ratio:1/1){
.door{display:grid;grid-template-columns:minmax(0,min(56vw,88vh)) minmax(0,1fr);grid-template-rows:1fr auto auto auto 1fr;column-gap:2vw}
.case{grid-area:1/1/6/2;align-self:start;padding:34px 40px 0}.case svg.open{width:calc(100% + 80px);margin:2vh -40px calc(min(56vw,88vh)*-.113)}
.door .form{grid-column:2;border:0}.door .case+.form{grid-row:2;padding-top:16px}.case+.form+.form{grid-row:3}.case+.form+.form+.form{grid-row:4}h1{font-size:84px}
dialog{margin:auto}}
/* tablet, upright: the same rows, bigger */
@media (min-width:600px) and (max-aspect-ratio:1/1){.rival .stock{height:68px;--hh:70px}.rival .pend{--w:40px}h2,.me h2{font-size:27px}.n,.me .n{font-size:30px}.did,.say small,.name{font-size:21px}.rival .stock{--w0:44px}.patch{padding-inline:24px}
.rival{--who:190px;--fit:16cqw}.rival .lane{--w:42px}.sum1{font-size:32px}.word{font-size:29px}.pot{min-height:84px}.heap{--w:40px;height:72px;width:160px}.status{font-size:32px}.small{font-size:20px}
.me{grid-template-rows:62px minmax(0,1fr) auto}.me .lane{--w:44px}.say b{font-size:28px}.me .hand,.choosing .me .hand{--cw:min(100cqh*.714 - 168px,(100cqw - 40px)/5.1)}.choosing .me .sec{justify-content:center;gap:22px}.purse{height:122px}.purse .stock{--w0:46px;--hh:126px}.purse.free .stock{--w0:82px;gap:14px}.slot::before{height:128px}.pend{--w:70px}
.bar{grid-template-rows:78px;padding:22px 24px 18px}.menu{font-size:21px}.go,.no,.go small{font-size:30px}.top .no{height:52px;font-size:24px}.quiet{font-size:27px}}

/* laptop: four sides of a table. The next player sits on your left, then across, then on your right, and the pot is in the middle. */
@media (min-width:900px) and (min-height:560px) and (min-aspect-ratio:1/1){
.cloth:not(.door){grid-template:minmax(0,1.12fr) minmax(0,.86fr) minmax(0,1.95fr) auto/minmax(0,1fr) minmax(0,1.24fr) minmax(0,1fr)}
.rivals{display:contents}.rival,.pot,.me{border:0!important}.patch{padding:12px 24px}
.rival{grid-area:1/1/3/2;grid-template:auto auto 62px/auto!important;row-gap:8px;align-content:end;justify-content:center;justify-items:center;padding-bottom:6px;--cw:min((100cqh - 158px)*.71,23cqw,118px);--st:min(var(--cw)*.62,(100cqw - var(--cw)*1.4)/3);--bk:calc(var(--cw)*.2)}
.n1 .rival,.n3 .rival:nth-child(2){grid-area:1/2/2/3;grid-template:minmax(0,1fr) 50px/auto auto!important;column-gap:22px;padding-block:10px 0;--cw:min((100cqh - 54px)*.71,18cqw,118px);--st:min(var(--cw)*.62,(100cqw - 160px - var(--cw)*1.4)/3)}
.n2 .rival:nth-child(2),.n3 .rival:nth-child(3){grid-area:1/3/3/4}.rival .hand .open{--st:min(var(--cw)*.6,(100cqw - var(--cw))/6)}.n1 .rival .open,.n3 .rival:nth-child(2) .open{--st:min(var(--cw)*.6,(100cqw - 160px - var(--cw))/6)}
.rival .hand{grid-area:2/1;min-height:calc(var(--cw)*1.4);display:flex;width:100cqw;justify-content:center}.rival .lane{grid-area:3/1;--w:42px;align-self:start;height:58px}.rival .who{display:flex;align-items:center;justify-content:center;gap:18px;max-width:100cqw}.did{font-size:20px}.rival .lane,.rival .put{flex-direction:row;gap:12px}
.n1 .rival .hand,.n3 .rival:nth-child(2) .hand{grid-area:1/2;width:auto}.n1 .rival .lane,.n3 .rival:nth-child(2) .lane{grid-area:2/2}.n1 .rival .who,.n3 .rival:nth-child(2) .who{display:block;width:max-content}
.live{background:none}.live::before{content:"";position:absolute;inset:-8% -5%;z-index:0;pointer-events:none;background:var(--cotton,var(--cloth)) 0 0/256px;-webkit-mask:radial-gradient(closest-side,#000 58%,#0000);mask:radial-gradient(closest-side,#000 58%,#0000)}.live>*{position:relative;z-index:1}.me.live::before{inset:-8% 8% -30%}
h2{font-size:24px}.n{font-size:26px}.rival .stock{--w0:clamp(32px,2.9vw,44px);--hh:66px;gap:2px}.rival .stock{height:auto;min-height:54px}.who h2{max-width:none}.who h2 span{max-width:9em}.sum1{font-size:30px}.word{font-size:27px}
.pot{grid-area:2/2/3/3;display:flex;flex-direction:column;justify-content:center;gap:2px;text-align:center;padding:0}.deck{width:50px;position:absolute;right:calc(50% + 108px);top:50%;translate:0 -56%}.rival .pend{--w:44px;padding:0}.heap,.idle .heap{--w:42px;width:240px;height:86px;margin:0}.idle .heap{height:0}.idle .deck{position:static;translate:none;margin-top:8px}.words{justify-content:center;flex-wrap:wrap}.status{font-size:30px}.small{font-size:18px}.n2 .pot{grid-area:1/2/3/3}
.me{--side:clamp(190px,18cqw,280px);grid-area:3/1/4/4;grid-template:60px minmax(0,1fr)/minmax(var(--side),1fr) auto minmax(var(--side),1fr);column-gap:36px;padding-block:4px 16px}.me .lane{grid-area:1/1/2/4;justify-content:center;gap:26px;--w:44px}.say{flex:none}.say b{font-size:26px}.say small{font-size:18px}
.me .hand,.choosing .me .hand{grid-area:2/2;gap:34px;padding:0;--in:calc(100cqw - 2*var(--side) - 72px);--cw:min((100cqh - 100px)*.71,(var(--in) - 60px)/(1 + var(--both) + var(--g)*.5 + var(--m)*.5),142px);--st:min(var(--cw) + 7px,(var(--in) - 60px - (1 + var(--both))*var(--cw))/max(1,var(--g) + var(--m)));--sm:max(var(--cw)*.5,min(var(--cw) + 16px,(var(--in) - 60px - (1 + var(--both))*var(--cw))/max(1,var(--g) + var(--m))))}.me .all{--st:min(var(--cw) + 7px,(var(--in) - var(--cw))/max(1,var(--g)))}
.choosing .me .sec{width:calc(var(--cw) + var(--m)*var(--sm))}.choosing .me .sec li{flex-basis:var(--sm)}
.me .who{grid-area:2/1;align-self:end;justify-self:end;text-align:right;padding-bottom:14px}.me .who h2{font-size:28px;justify-content:flex-end}.me .n{font-size:32px}.name{font-size:21px}
.purse{grid-area:2/3;height:auto;padding-bottom:10px}.purse .stock{--w0:46px;--hh:120px;gap:4px}.purse.free .stock{--w0:clamp(56px,4.8vw,74px);gap:13px}.slot::before{height:120px}.pend{--w:60px}.top .no{height:44px;font-size:20px;padding:0 20px}
.bar{grid-column:1/4;grid-template:". keys menu" 62px/minmax(0,1fr) minmax(0,640px) minmax(0,1fr);padding:19px 24px 14px}.keys{gap:14px}.menu{justify-self:end;font-size:19px}.go,.no,.go small{font-size:24px}.quiet{font-size:22px}.me .old{width:420px}}
@media (min-width:900px) and (min-height:560px) and (max-height:700px) and (min-aspect-ratio:1/1){.rival{grid-template-rows:auto auto 40px!important;row-gap:4px;--cw:min((100cqh - 96px)*.71,23cqw)}.rival .lane{--w:32px;height:36px}.rival .stock{--w0:32px;--hh:44px;min-height:38px}.n1 .rival,.n3 .rival:nth-child(2){grid-template-rows:minmax(0,1fr) 38px!important;--cw:min((100cqh - 42px)*.71,18cqw)}.sum1{font-size:25px}
.heap,.idle .heap{--w:30px;height:62px}.idle .heap{height:0}.deck{width:40px}.pot{gap:0}.status{font-size:25px}.me{grid-template-rows:46px minmax(0,1fr);padding-block:2px 10px}.me .hand,.choosing .me .hand{--cw:min((100cqh - 78px)*.71,(var(--in) - 60px)/(1 + var(--both) + var(--g)*.5 + var(--m)*.5))}.pend{--w:50px}.bar{grid-template-rows:54px;padding-block:16px 10px}}
/* a phone on its side: the others on the left, you on the right */
@media (max-height:559px) and (min-aspect-ratio:1/1),(max-width:899px) and (min-aspect-ratio:1/1){
.cloth:not(.door){grid-template:auto minmax(0,1fr) auto/minmax(0,1fr) minmax(0,1.2fr)}.rivals{grid-row:1/4;border-right:1px solid #17181c1f}
.rival{--who:calc(98px + var(--more,0px));column-gap:4px;padding-inline:12px;--fit:18cqw}.rival .lane{--w:21px;translate:-3px}.rival .stock{--w0:25px}.sum1{font-size:19px}.word{font-size:17px}h2,.n,.me h2,.me .n{font-size:17px}.did{font-size:14px}
.pot{min-height:36px;padding-block:1px}.heap{--w:20px;width:80px;height:32px}.status{font-size:19px}.small{font-size:14px}
.me{grid-template-rows:32px minmax(0,1fr) auto;padding-block:1px 4px}.me .lane{--w:23px;gap:10px}.say b{font-size:17px}.say small{font-size:13.5px}.me .hand,.choosing .me .hand{--cw:min(100cqh*.714 - 70px,(100cqw - 40px)/4.2)}.choosing .me .sec{justify-content:flex-start;gap:12px}.sec li:has([aria-pressed=true]){translate:0 -11px}
.me .who{display:flex;align-items:baseline;gap:12px}.name{font-size:15px}.purse{height:44px}.purse .stock{--w0:24px;--hh:50px}.purse.free .stock{--w0:40px;gap:7px}.slot::before{height:56px}.pend{--w:36px}.top .no{height:28px;font-size:15px;padding:0 12px}
.bar{grid-template-rows:44px;padding:11px 12px calc(7px + env(safe-area-inset-bottom));background-size:100% 5px,auto}.go,.no,.go small{font-size:18px}.quiet{font-size:16px}.menu{font-size:15px}.side{grid-template:auto/auto auto;column-gap:12px;align-items:center}}

/* the smallest phones */
@media (max-height:600px) and (max-aspect-ratio:1/1),(max-width:350px){.rival .stock{height:35px;--hh:36px}h2,.n,.me h2{font-size:17px}.me .n{font-size:20px}.did{font-size:13.5px}.patch{padding-inline:11px}.rival{--who:calc(97px + var(--more,0px));column-gap:4px;padding-block:3px}.rival .stock{--w0:25px}.rival .lane{--w:23px;gap:2px}.sum1{font-size:18px}.word{font-size:17px}
.pot{min-height:38px}.heap{--w:21px;width:82px;height:35px}.status{font-size:20px}.small,.name{font-size:14.5px}.me{grid-template-rows:34px minmax(0,1fr) auto;padding-block:2px 6px}.me .lane{--w:25px}.say b{font-size:18px}.say small{font-size:13px}.me .hand{--cw:min(100cqh*.714 - 86px,(100cqw - 2px - var(--both)*16px)/(1 + var(--both) + var(--g)*.31 + var(--m)*.41))}.choosing .me .hand{--cw:min(100cqh*.714 - 86px,(100cqw - 18px)/4)}.sec li:has([aria-pressed=true]){translate:0 -15px}
.purse{height:60px}.purse .stock{--w0:26px;--hh:64px}.purse.free .stock{--w0:45px;gap:7px}.pend{--w:40px}.top .no{height:32px;font-size:15.5px}.bar{grid-template-rows:52px;padding:13px 10px calc(8px + env(safe-area-inset-bottom))}.go,.no,.go small{font-size:20px}.quiet{font-size:17px}h1{font-size:40px}.case{padding-top:12px}.case svg.open{margin-top:6px}}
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
<title>가족 포커</title><meta name="description" content="Family poker"><meta name="theme-color" content="#e4e3df"><meta property="og:image" content="https://OGHOST/art/DOOR.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:title" content="가족 포커 (Family poker)"><meta property="og:description" content="여기를 눌러 자리에 앉으세요. Tap to take your seat.">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='-50 -50 100 100'%3E%3Ccircle r='49' fill='%23b3202a'/%3E%3Ccircle r='39' fill='none' stroke='%23eeece2' stroke-width='19' stroke-dasharray='17 23.84'/%3E%3C/svg%3E">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gothic+A1:wght@400;500;700&display=swap"><link rel="preload" as="image" href="/art/ART.webp"><style>${CSS}</style></head>
<body>${ART}<div id="air" aria-hidden="true"></div><div id="app"></div><div id="edge" aria-hidden="true"></div><dialog id="box"></dialog><script type="text/plain" id="tape">${TAPE}</script><script>(${client})()</script></body></html>`
