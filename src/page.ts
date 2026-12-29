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
.stock{--w0:var(--rw,26px);--hh:44px;--w:min(var(--w0),calc(var(--hh)/(.72 + .064*var(--tall,9))));gap:1px;height:calc(var(--w)*(.7 + .064*var(--tall,9)))}.stock>*{display:flex;align-items:flex-end;gap:1px}
/* a number lies beside the chips it counts */
.cnt{font-style:normal;font-variant-numeric:tabular-nums;white-space:nowrap;line-height:1}
/* a stack takes the room it stands in */
.pile{height:calc(var(--w)*(.63 + .064*var(--t)));display:flex;align-items:flex-end}
/* a bet: colours set down close together, blacks a little behind */
.bet>*+*,.more>*+*{margin-left:calc(var(--w)*-.08)}.bet>:nth-child(2),.more>:nth-child(2){translate:0 calc(var(--w)*.14)}
.heap{position:relative;font-size:var(--w)}.heap .stack{position:absolute;left:50%;top:56%;margin:-.345em -.5em}

/* The table. On a phone everyone is a row, in playing order, and you're at the bottom. */
.cloth{position:relative;height:100%;overflow:clip;background:var(--cotton,var(--cloth)) 0 0/256px;display:grid;grid-template:minmax(0,var(--r,0fr)) auto minmax(0,3.2fr) auto/minmax(0,1fr)}
.n1{--r:1.5fr}.n2{--r:2.2fr}.n3{--r:3fr}
.rivals{display:grid;grid-auto-rows:minmax(0,1fr);min-height:0}
.patch{position:relative;padding:5px 14px;min-width:0;min-height:0}
/* the line is dead: so is the table */
.dead>:not(.bar){filter:grayscale(1) opacity(.45)}
/* One cloth, evenly lit. Nothing about the game is ever told by the colour of the table or by fading somebody out. */
.cloth:not(.door){background:var(--cotton,var(--cloth)) 0 0/256px}
h2{font-weight:700}.who h2{font-size:16px;line-height:20px;max-width:30vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.n{font-size:17px;font-weight:500}.own{display:flex;align-items:flex-end;gap:6px}
.did{font-size:15.5px;line-height:20px;font-weight:500}

.card{position:relative;display:block;width:100%;aspect-ratio:5/7;border-radius:calc(var(--cw)*.055);overflow:hidden;background:#fff;color:var(--ink);box-shadow:0 0 0 .5px #17181c42,0 1px 3px #0000003d}
.card.k{color:#101114}.card.r{color:var(--pip)}
.lift{position:absolute;inset:0}.card .cover{position:absolute;inset:0;z-index:1;box-shadow:0 1px 4px #0008}.card svg{display:block;width:100%;height:100%;fill:currentColor}
.back{box-shadow:0 0 0 1px #fdfdfb,-2px 1px 4px #000000a6}
/* once hands are compared: the two cards that don't count are pushed aside, below the five that do */
.me .cards:has(.spare) li{translate:0 calc(var(--cw)*-.09)}.me .cards .spare{translate:0 calc(var(--cw)*.08)!important}.rival .cards:has(.spare) li{translate:0 calc(var(--cw)*-.02)}.rival .cards .spare{translate:0 calc(var(--cw)*.09)!important}
.cards{display:flex}.cards li{position:relative;flex:0 1 var(--cw);min-width:0}.cards li>.card{width:var(--cw)}.cards li:last-child{flex-shrink:0}
.gone .cards,.cards.gone{filter:grayscale(.55) opacity(.42)}.gone p{visibility:hidden}

/* somebody else's place: who they are and what they have, what they did this round, and their cards */
.rival{--rw:26px;display:grid;grid-template-columns:auto minmax(0,1fr) auto;column-gap:8px;align-items:center;container-type:size;--cw:min(100cqh*.714,var(--fit,14.6cqw));--st:calc(var(--cw)*.33);--bk:calc(var(--cw)*.15)}
.n2 .rival{--fit:15.5cqw}
/* only one other person: their cards get a row of their own */
.n1 .rival{grid-template:auto minmax(0,1fr)/auto minmax(0,1fr);row-gap:8px;--cw:min((100cqh - 74px)*.714,20cqw)}.n1 .rival .hand{grid-area:2/1/3/3}.n1 .rival .deck{right:auto;left:0}
.who{min-width:0;max-width:44cqw;position:relative;z-index:1}.rival .cards{width:calc(var(--cw) + var(--us)*var(--st) + var(--bs)*var(--bk))}.rival .cards.open{--st:calc(var(--cw)*.27)}.rival .cards li{flex:0 0 var(--st)}.rival .cards .b{flex-basis:var(--bk)}.rival .cards li:last-child{flex-basis:var(--cw)}
/* what they say is level with their name, and what they bet is level with their chips */
.rival .lane{--w:25px;--tall:9;display:flex;justify-content:flex-end;align-items:flex-end;gap:6px;min-width:0;height:calc(20px + var(--rw)*1.28)}
.put{display:flex;align-items:center;justify-content:center}.rival .put{flex-direction:column;align-items:flex-end;justify-content:flex-start;height:100%}.rival .put>:not(.word){margin-top:auto}.rival .did{align-self:flex-start;white-space:nowrap}.rival .lane{position:relative}.rival .top{position:absolute;right:0;bottom:0}.rival .lane:has(.pend) .lies{margin-right:calc(var(--w)*2.9)}
.word,.cnt.sum1{font-size:17px;font-weight:700;line-height:20px;white-space:nowrap}.word.now{color:var(--navy)}.lies{display:flex;align-items:center;gap:6px}
.rival .bet:has(>:nth-child(4):not(.one))>*+*{margin-left:calc(var(--w)*-.32)}.bet .one+.one{margin-left:calc(var(--w)*-.6)}.bet .one:nth-child(even){translate:0 calc(var(--w)*.13)}
.rival .hand{position:relative}.rival .deck{position:absolute;right:0;top:50%;translate:0 -50%}.rival .cards:empty{width:34px}

.pot{display:flex;gap:14px;align-items:center;min-height:62px;padding-block:3px}.words{flex:1}
.heap{--w:27px;height:48px;width:var(--hw);flex:none}.idle .heap{display:none}
/* the case, open beside the pot, for changing chips */
.trunk{flex:none;display:grid;justify-items:center;gap:1px;min-width:62px;min-height:56px;align-content:center;font-size:14px;line-height:1.1;font-weight:500}.trunk svg{width:58px;height:auto;filter:drop-shadow(0 1.5px 1.5px #0006)}.trunk:active svg{translate:0 1px}
.deck{display:block;width:34px;align-self:center;padding:0}button.deck{cursor:pointer}.deck svg{display:block;width:100%;height:auto;filter:drop-shadow(1px 2px 1.5px #0007)}
.words{display:flex;flex-wrap:wrap;align-items:center;gap:0 12px;min-width:0}.words .status{flex:none;max-width:100%}.words .small{min-width:0;text-wrap:balance}.lab{font-size:.68em;font-weight:500;color:var(--soft)}.status{font-size:23px;font-weight:700;line-height:1.15;font-variant-numeric:tabular-nums;text-wrap:balance}.small{font-size:15px;line-height:1.25;color:var(--soft)}.small:empty{display:none}.small span{white-space:nowrap}
.form a,.sheet p a{display:inline-block;padding:11px 0}.credit a{padding:0!important}.plain{min-height:48px;min-width:52px;padding:0 4px;text-decoration:underline;text-underline-offset:5px;text-decoration-thickness:1px}

/* You: what you've bet, your cards, your name and your chips. */
.me{display:grid;grid-template:42px minmax(0,1fr) auto/auto minmax(0,1fr);column-gap:10px;container-type:size;padding-block:4px 9px}
.me .lane{grid-area:1/1/2/3;display:flex;align-items:center;gap:14px;min-width:0;--w:28px}
.say{flex:1;min-width:0;line-height:1.1;display:flex;align-items:baseline;flex-wrap:wrap;gap:0 9px}.say b{font-size:20px;color:var(--navy)}.calm b{color:var(--ink)}.say small{font-size:14.5px;color:var(--soft)}.me .put{gap:8px}.me .deck{align-self:center;margin-inline:auto;width:52px}.me .put:empty,.top:empty{display:none}
/* open cards on the left, your secret ones on the right, face down until you touch them */
.me .hand{--cw:min(100cqh*.714 - 97px,(100cqw - 2px - var(--both)*20px)/(1 + var(--both) + var(--g)*.44 + var(--m)*.38));--st:calc(var(--cw)*.44);--sm:calc(var(--cw)*.38)}.rival .hand{--cw:inherit;--st:inherit}
.me .hand{grid-area:2/1/3/3;display:flex;align-items:flex-end;justify-content:space-between}
.me .cards{flex:none;width:calc(var(--cw) + var(--g)*var(--st))}.me .cards li{flex:0 0 var(--st)}.me .sec{width:calc(var(--cw) + var(--m)*var(--sm))}.me .sec li{flex-basis:var(--sm)}.me .cards li:last-child{flex-basis:var(--cw)}
.me .all{--st:min(var(--cw)*.6,(100cqw - var(--cw))/max(1,var(--g)))}
.old{position:absolute!important;inset:0;z-index:20;width:var(--cw)!important;pointer-events:none}.sec button.card{cursor:pointer}
/* Your hidden cards. They lie face down, the left one on top. --l is how much of them is off the table: that much of the
   back is gone from the near side, and the same piece of the face stands up behind it, towards you. The card that lies
   underneath is the one in front once the edges are up, so every corner shows. */
@property --p{syntax:"<number>";inherits:true;initial-value:0}
.kept{position:relative;flex:none}.touch{position:absolute;inset:-14px -8px -10px;z-index:30;touch-action:manipulation;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
.sec li{--p:0;--l:calc(var(--p)*var(--deep,.45));--y:calc((1 - var(--l))*100%);transition:--p .3s cubic-bezier(.3,.75,.35,1)}.sec li.up{--p:1}
.sec .back{z-index:calc(5 - var(--i));clip-path:inset(-9px -9px calc(var(--l)*100% - 9px*(1 - var(--p))) -9px);transition:rotate .25s,translate .25s}
.sec .edge{position:absolute;inset:0;z-index:calc(10 + var(--i));overflow:visible;background:none;box-shadow:none;opacity:calc(var(--p)*30);transform-origin:50% calc(var(--l)*100%);transform:translateY(calc((1 - 2*var(--l))*100%)) perspective(calc(var(--cw)*5)) rotateX(-34deg)}
.sec .edge>svg{--r:calc(var(--cw)*.055);background:#fff;clip-path:inset(0 0 var(--y) round var(--r) var(--r) 0 0)}
.sec .edge::before,.sec .edge::after{content:"";position:absolute;inset:0 0 auto;height:calc(var(--l)*100%);border-radius:calc(var(--cw)*.055) calc(var(--cw)*.055) 0 0}.sec .edge::before{box-shadow:0 -2px 7px #0008,0 0 0 .5px #17181c60}.sec .edge::after{background:linear-gradient(#0000 60%,#0000001c 82%,#00000052)}
.sec{position:relative;transition:--p .3s cubic-bezier(.3,.75,.35,1)}.sec:has(.up){--p:1}.sec::before{content:"";position:absolute;inset:calc((1 - var(--p)*var(--deep,.45))*100% - 6px) 7px auto;height:calc(var(--p)*var(--deep,.45)*52%);background:linear-gradient(#00000094 18%,#0000);filter:blur(5px);opacity:var(--p)}
/* just dealt and not looked at yet: it lies on top, the way it landed */
.sec .fresh .back{z-index:9;rotate:7deg;translate:1px -9px}
.rival li{transition:translate .25s}.rival .b:has(~.sent):not(.sent){translate:-13px}.sent{translate:0 5px}
/* somebody else looking: they sit across from you, so the edge that comes up is the far one */
.b>.card{transform-origin:50% 100%;transition:transform .3s cubic-bezier(.3,.75,.35,1),box-shadow .3s}.b>.card::after{content:"";position:absolute;inset:0;opacity:0;transition:opacity .3s;background:linear-gradient(#ffffff80,#ffffff26 17%,#0000002b 27%,#0000 42%)}.held>.card{transform:scaleY(1.075);box-shadow:0 0 0 1px #fdfdfb,0 -4px 6px -2px #0008}.held>.card::after{opacity:1}.choosing .sec li{transition:translate .2s cubic-bezier(.3,.7,.3,1.2)}
.choosing .me .hand{--cw:min(100cqh*.714 - 97px,(100cqw - 24px)/4)}.choosing .kept{width:100%}.choosing .me .sec{width:100%;justify-content:space-between}.choosing .me .sec li{flex:0 0 var(--cw)}
.choosing .me .hand{align-items:flex-end;padding-bottom:7px}.sec li:has([aria-pressed=true]){translate:0 -18px}.sec li [aria-pressed=true]{box-shadow:0 0 0 .5px #17181c42,0 12px 14px -3px #0008}
.purse{grid-area:3/1/4/3;align-self:end;height:78px;display:flex;align-items:flex-end;gap:9px}.purse .n{font-size:22px;font-weight:700;padding-bottom:2px}
@property --w{syntax:"<length>";inherits:true;initial-value:28px}
.purse .stock{--w0:50px;--hh:82px;gap:7px}
.slot{min-width:var(--w);isolation:isolate}.slot::before{content:"";position:absolute;inset:auto -3px -9px;height:86px}
.me .old{max-width:420px;margin:4px 0}caption{text-align:left;font-size:16px;color:var(--soft);padding-bottom:4px}

/* chips in your fingers: they float, with their shadow well below them */
.pend{display:flex;--w:46px;padding-right:2px}.rival .pend{--w:27px;padding-top:7px}.pend>span{flex:none;width:var(--w)}.pend>*+*{margin-left:calc(var(--w)*(var(--lap) - 1))}.pend button{flex:none;width:var(--w);margin-block:-8px;padding-block:8px}
.pend.held0{gap:2px;--w:34px;align-items:flex-end}.pend.held0>*+*{margin-left:0}.pend.held0 button{margin-block:0;padding-block:0}.rival .pend.held0{--w:20px;gap:0;padding-top:0}
.pend .c{translate:0 -6px}.pend ellipse[data-k=s]{translate:0 7px}

/* the near edge: brushed aluminium, then black, with what you can press */
.bar{position:relative;z-index:1;color:#fff;display:grid;grid-template:"keys menu" 60px/minmax(0,1fr) auto;gap:14px;padding:16px 12px calc(10px + env(safe-area-inset-bottom));background:var(--alu) 0 0/100% 8px no-repeat,var(--velvet);box-shadow:0 -2px 6px #0003}
.keys{grid-area:keys;display:flex;gap:9px;min-width:0}
.menu{grid-area:menu;min-width:58px;padding:0 8px;font-size:16px;font-weight:700;color:#fff;border-radius:6px;box-shadow:inset 0 0 0 1.5px #ffffff59}.menu:active{background:#ffffff26}
/* a button is a slab: a cream one that goes on, and at most a dark one beside it that doesn't. No slab, nothing to press. */
.go,.no{min-width:0;padding:3px 10px;font-size:21px;font-weight:700;line-height:1.12;border-radius:6px;flex:1 1 auto}
.go{color:var(--ink);background:linear-gradient(var(--navy) 0 0) 0 0/7px 100% no-repeat,linear-gradient(var(--navy) 0 0) 100% 0/7px 100% no-repeat,var(--ivory);box-shadow:0 3px 0 #8f8c7f;flex-grow:1.9}.go small{display:inline;margin-left:7px;font-size:22px;font-weight:700}
.no{color:#fff;background:#34363e;box-shadow:0 3px 0 #1d1e23}.top .no{flex:none;height:36px;font-size:17px;padding:0 16px}.top .no::after{content:"";position:absolute;inset:-6px}.top .no{position:relative}
:is(.go,.no):active,:is(.go,.no):disabled{transform:translateY(3px);box-shadow:none}:is(.go,.no):disabled{filter:brightness(.72)}
.ante{display:flex;align-items:center;justify-content:center;gap:9px}.ante .stack{--w:32px;width:32px}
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
@media (min-width:600px) and (max-aspect-ratio:1/1){.patch{padding-inline:24px}.who h2{font-size:24px}.n{font-size:25px}.did,.say small{font-size:21px}
.rival{--rw:40px}.rival .stock{--hh:70px}.rival .lane,.rival .pend{--w:40px}.who h2,.word,.did,.cnt.sum1{line-height:30px}.rival .lane{height:calc(30px + var(--rw)*1.28)}.word,.cnt.sum1{font-size:25px}.deck{width:52px}
.pot{min-height:96px;gap:24px}.heap{--w:40px;height:72px}.status{font-size:32px}.small{font-size:20px}.trunk{font-size:19px}.trunk svg{width:88px}
.me{grid-template-rows:62px minmax(0,1fr) auto}.me .lane{--w:44px}.say b{font-size:28px}.me .hand,.choosing .me .hand{--cw:min(100cqh*.714 - 168px,(100cqw - 40px)/5.1)}.choosing .me .sec{justify-content:center;gap:22px}.purse{height:122px;gap:16px}.purse .n{font-size:32px}.purse .stock{--w0:80px;--hh:126px;gap:12px}.slot::before{height:128px}.pend{--w:70px}.me .deck{width:90px}
.bar{grid-template-rows:78px;padding:22px 24px 18px}.menu{font-size:23px;padding:0 18px}.go,.no,.go small{font-size:30px}.top .no{height:52px;font-size:24px}}

/* laptop: four sides of a table. The next player sits on your left, then across, then on your right, and the pot is in the middle. */
@media (min-width:900px) and (min-height:560px) and (min-aspect-ratio:1/1){
.cloth{--w1:clamp(50px,4.6vw,76px);--edge:max(24px,(100vw - 1280px)/2)}.sec,.sec li{--deep:.36}
.cloth:not(.door){grid-template:minmax(0,1.12fr) minmax(0,.86fr) minmax(0,1.95fr) auto/minmax(0,1fr) minmax(0,1.24fr) minmax(0,1fr)}
.rivals{display:contents}.patch{padding:12px 24px}.who h2{font-size:21px}.n{font-size:21px}.did{font-size:20px}.word,.cnt.sum1{font-size:22px}
.rival{grid-area:1/1/3/2;grid-template:auto auto 56px/auto!important;row-gap:9px;align-content:end;justify-content:center;justify-items:center;padding-bottom:6px;--cw:min((100cqh - 184px)*.71,26cqw,132px);--bk:calc(var(--cw)*.13)}
.n1 .rival,.n3 .rival:nth-child(2){grid-area:1/2/2/3;grid-template:minmax(0,1fr) 48px/auto auto!important;column-gap:26px;padding-block:10px 0;--cw:min((100cqh - 60px)*.71,21cqw,132px)}
.n2 .rival:nth-child(2),.n3 .rival:nth-child(3){grid-area:1/3/3/4}
.rival,.rival .hand .cards{--st:min(var(--cw)*.55,(100cqw - var(--cw)*1.45)/3)}.rival .hand .open{--st:min(var(--cw)*.6,(100cqw - var(--cw))/6)}:is(.n1 .rival,.n3 .rival:nth-child(2)) .hand .cards{--st:min(var(--cw)*.55,(100cqw - 215px - var(--cw)*1.45)/3)}:is(.n1 .rival,.n3 .rival:nth-child(2)) .hand .open{--st:min(var(--cw)*.6,(100cqw - 215px - var(--cw))/6)}
.who{max-width:100cqw}.who h2{text-align:center;padding-bottom:3px}.own{gap:9px;justify-content:center}.rival{--rw:clamp(30px,2.7vw,42px)}.who h2,.word,.did,.cnt.sum1{line-height:1.2}.rival .stock{--hh:66px;gap:2px}
.rival .hand{grid-area:2/1;min-height:calc(var(--cw)*1.4);display:flex;width:100cqw;justify-content:center}.rival .deck{position:static;translate:none;width:calc(var(--cw)*.8);align-self:flex-start}.rival .hand:has(.deck) .cards{display:none}.rival .lane{grid-area:3/1;--w:38px;align-self:start;height:52px}.rival .lane,.rival .put{flex-direction:row;gap:12px;justify-content:center;align-items:center}.rival .put>:not(.word){margin-top:0}.rival .top{position:static}.rival .lane:has(.pend) .lies{margin-right:0}.rival .did{align-self:center}.who h2{max-width:none}
/* with no cards in front of them, the word moves up to where the cards were */
.rival:has(.cards:empty) .word{translate:0 calc(var(--cw)*-1.15)}
:is(.n1 .rival,.n3 .rival:nth-child(2)) .hand{grid-area:1/2;width:auto;min-width:calc(var(--cw)*1.4)}:is(.n1 .rival,.n3 .rival:nth-child(2)) .lane{grid-area:2/2}
.pot{grid-area:2/2/3/3;flex-direction:column;justify-content:center;gap:4px;text-align:center;padding:0}.words{flex:none;justify-content:center;flex-direction:column;max-width:250px}.rival .pend{--w:42px}.heap{--w:40px;width:230px;height:82px}.status{font-size:27px}.small{font-size:18px}.n2 .pot{grid-area:1/2/3/3}
.pot .deck,.trunk{position:absolute;top:50%;translate:0 -50%}.pot .deck{width:50px;right:calc(50% + 128px)}.trunk{left:calc(50% + 122px);font-size:16px}.trunk svg{width:84px}
.me{--side:calc(5*var(--w1) + 104px);grid-area:3/1/4/4;grid-template:minmax(66px,1fr) auto/minmax(0,1fr) var(--side);column-gap:32px;padding:4px var(--edge) 16px}.me .lane{grid-area:1/1/2/2;align-self:end;height:44px;margin-bottom:20px;gap:26px;--w:40px}.say b{font-size:26px}.say small{font-size:18px}
.me .hand,.choosing .me .hand{grid-area:2/1;min-height:min((100cqh - 90px),205px);justify-content:space-between;padding:0;--in:calc(100cqw - var(--side) - 32px);--cw:min((100cqh - 90px)*.71,(var(--in) - var(--both)*34px)/(1 + var(--both) + var(--g)*.8 + var(--m)*.36),146px);--sm:calc(var(--cw)*.36);--st:min(var(--cw) + 7px,(var(--in) - var(--both)*(34px + var(--cw) + var(--m)*var(--sm)) - var(--cw))/max(1,var(--g)))}.me .all{--st:min(var(--cw) + 7px,(var(--in) - var(--cw))/max(1,var(--g)))}
.choosing .me .hand{--cw:min((100cqh - 90px)*.71,(var(--in) - 48px)/4,146px)}.choosing .kept{width:auto}.choosing .me .sec{width:calc(var(--cw)*4 + 48px)}
.me .deck{width:min(118px,(100cqh - 100px)*.6);align-self:flex-end;margin-left:0}
.purse{grid-area:2/2;height:auto;gap:12px;justify-self:end}.purse .n{font-size:28px}.purse .stock{--w0:var(--w1);--hh:120px;gap:9px}.slot::before{height:120px}.pend{--w:60px}.top .no{height:44px;font-size:20px;padding:0 20px}
.bar{grid-column:1/4;grid-template:"keys menu" 62px/minmax(0,640px) auto;justify-content:space-between;padding:19px var(--edge) 14px}.keys{gap:14px}.menu{justify-self:end;font-size:18px;min-width:84px;align-self:center;height:48px}.go,.no,.go small{font-size:24px}.me .old{width:420px}}
@media (min-width:900px) and (min-height:560px) and (max-height:700px) and (min-aspect-ratio:1/1){.who h2,.n{font-size:18px}.word,.cnt.sum1{font-size:19px}.rival{grid-template-rows:auto auto 38px!important;row-gap:4px;--cw:min((100cqh - 128px)*.71,23cqw)}.rival .lane{--w:30px;height:36px}.rival{--rw:26px}.rival .stock{--hh:36px}.n1 .rival,.n3 .rival:nth-child(2){grid-template-rows:minmax(0,1fr) 36px!important;--cw:min((100cqh - 46px)*.71,17cqw)}
.heap{--w:30px;height:60px;width:180px}.pot .deck{width:40px;right:calc(50% + 100px)}.trunk{left:calc(50% + 96px);font-size:15px}.trunk svg{width:66px}.pot{gap:0}.status{font-size:23px}.me{grid-template-rows:minmax(48px,1fr) auto;padding-block:2px 10px}.me .lane{height:36px;margin-bottom:12px}.me .hand{min-height:calc(100cqh - 78px)!important}.me .hand,.choosing .me .hand{--cw:min((100cqh - 78px)*.71,(var(--in) - var(--both)*34px)/(1 + var(--both) + var(--g)*.8 + var(--m)*.36))}.choosing .me .hand{--cw:min((100cqh - 78px)*.71,(var(--in) - 48px)/4)}.pend{--w:50px}.purse .n{font-size:24px}.bar{grid-template-rows:54px;padding-block:16px 10px}}
/* a phone on its side: the others on the left, you on the right */
@media (max-height:559px) and (min-aspect-ratio:1/1),(max-width:899px) and (min-aspect-ratio:1/1){
.cloth:not(.door){grid-template:auto minmax(0,1fr) auto/minmax(0,1fr) minmax(0,1.2fr)}.rivals{grid-row:1/4;border-right:1px solid #17181c1f}
.rival{column-gap:6px;padding-inline:12px;--fit:16cqw}.rival .lane,.rival .pend{--w:21px}.rival{--rw:21px}.rival .stock{--hh:34px}.who h2{font-size:15px}.n{font-size:15px}.word,.cnt.sum1{font-size:15px}.did{font-size:14px}.deck{width:24px}
.pot{min-height:40px;padding-block:1px;gap:10px}.heap{--w:20px;height:34px}.status{font-size:19px}.small{font-size:14px}.trunk{grid-auto-flow:column;align-items:center;gap:6px;min-height:38px;font-size:14px}.trunk svg{width:42px}
.me{grid-template-rows:32px minmax(0,1fr) auto;padding-block:1px 4px}.me .lane{--w:23px;gap:10px}.say b{font-size:17px}.say small{font-size:13.5px}.me .hand,.choosing .me .hand{--cw:min(100cqh*.714 - 70px,(100cqw - 40px)/4.2)}.choosing .me .sec{justify-content:flex-start;gap:12px}.sec li:has([aria-pressed=true]){translate:0 -11px}.me .deck{width:40px}
.purse{height:46px;gap:7px}.purse .n{font-size:18px}.purse .stock{--w0:35px;--hh:48px;gap:5px}.slot::before{height:54px}.pend{--w:36px}.top .no{height:28px;font-size:15px;padding:0 12px}
.bar{grid-template-rows:44px;padding:11px 12px calc(7px + env(safe-area-inset-bottom));background-size:100% 5px,auto}.go,.no,.go small{font-size:18px}.menu{font-size:15px}}

/* the smallest phones */
@media (max-height:600px) and (max-aspect-ratio:1/1),(max-width:350px){.patch{padding-inline:11px}.rival h2,.rival .word,.rival .did{line-height:17px}.who h2{font-size:15px}.rival .lane{height:calc(17px + var(--rw)*1.28)}.n{font-size:15.5px}.did{font-size:13.5px}.word,.cnt.sum1{font-size:15.5px}
.rival{column-gap:6px;padding-block:3px}.rival{--rw:23px}.rival .stock{--hh:33px}.rival .lane,.rival .pend{--w:22px;gap:2px}.rival .put{gap:3px}
.pot{min-height:52px;gap:10px}.heap{--w:22px;height:38px}.status{font-size:20px}.small{font-size:14.5px}.trunk{min-height:50px;font-size:13.5px}.trunk svg{width:50px}.me{grid-template-rows:34px minmax(0,1fr) auto;padding-block:2px 6px}.me .lane{--w:25px}.say b{font-size:18px}.say small{font-size:13px}.me .hand{--cw:min(100cqh*.714 - 86px,(100cqw - 2px - var(--both)*16px)/(1 + var(--both) + var(--g)*.44 + var(--m)*.38))}.choosing .me .hand{--cw:min(100cqh*.714 - 86px,(100cqw - 18px)/4)}.sec li:has([aria-pressed=true]){translate:0 -15px}.me .deck{width:44px}
.purse{height:60px;gap:7px}.purse .n{font-size:20px}.purse .stock{--w0:44px;--hh:62px;gap:5px}.pend{--w:40px}.top .no{height:32px;font-size:15.5px}.bar{grid-template-rows:52px;padding:13px 10px calc(8px + env(safe-area-inset-bottom));column-gap:10px}.go,.no,.go small{font-size:19px}.menu{font-size:15px;min-width:52px}h1{font-size:40px}.case{padding-top:12px}.case svg.open{margin-top:6px}}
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
