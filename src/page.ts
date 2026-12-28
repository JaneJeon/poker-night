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

const TAPE = readFileSync('art/tape.mp3').toString('base64')

export const CSS = `
:root{--ink:#17181c;--soft:#494d54;--navy:#25347c;--red:#b3202a;--pip:#b20f2a;--ivory:#ebe8dc;--velvet:#101114;--cloth:#e4e3df;
--alu:linear-gradient(#f7f8f9,#c3c7cb 14%,#eceef0 26%,#b4b9be 40%,#dfe2e5 62%,#a3a8ae 88%,#80858b)}
*{box-sizing:border-box;margin:0;padding:0}
html{height:100%;background:var(--cloth);-webkit-text-size-adjust:100%}
body{position:fixed;inset:0;overflow:clip!important;color:var(--ink);font:500 17px/1.3 "Gothic A1","Apple SD Gothic Neo","Malgun Gothic",sans-serif;word-break:keep-all;overflow:hidden;-webkit-tap-highlight-color:transparent;touch-action:manipulation;user-select:none;-webkit-user-select:none}
button,input{font:inherit;color:inherit;border:0;background:none;border-radius:0}
button{cursor:pointer}button:disabled{cursor:default}
ul,ol{list-style:none}a{color:inherit;text-underline-offset:4px}
:focus-visible{outline:3px solid var(--navy);outline-offset:-4px;box-shadow:inset 0 0 0 6px #fff}
#app{height:100dvh}
#lost:not(:empty){position:fixed;inset:auto 0 0;z-index:9;min-height:88px;padding:10px 16px calc(10px + env(safe-area-inset-bottom));display:grid;place-content:center;font-size:18px;background:var(--red);color:#fff;text-align:center}
.suit{width:.8em;height:.8em;vertical-align:-.06em;fill:currentColor}
.suit.r,.r>.suit{fill:var(--red)}.suit.k{fill:var(--ink)}
.chip{--c:var(--ivory);--n:var(--navy);width:1.35em;height:1.35em;vertical-align:-.32em;overflow:visible}
.chip.r{--c:#ad2330;--n:var(--ivory)}.chip.k{--c:#1d1e23;--n:var(--ivory)}
/* every chip stands on the table: --w is how wide one is */
.stack{display:block;flex:none;width:var(--w);aspect-ratio:100/69;overflow:visible;pointer-events:none}
#air{position:fixed;inset:0;z-index:8;pointer-events:none;overflow:hidden}#air>*{position:absolute;left:0;top:0}#air .stack{--w:40px;left:-20px;top:-13.8px}#air .spin{animation:spin .5s cubic-bezier(.3,.6,.4,1)}#air .card{--cw:60px}
@keyframes spin{from{transform:rotate(-150deg)}}
.stock,.put,.bet,.more{display:flex;align-items:flex-end}.stock>*,.bet>*,.more>*{position:relative;flex:none}
.stock{--w:30px;gap:1px}.who .stock{height:43px}
.wall{position:relative;display:block;--lap:.44;width:calc(var(--w)*(1 - var(--lap) + var(--lap)*var(--c)));height:calc(var(--w)*(.69 + .07*var(--t)))}.wall .stack{position:absolute;bottom:0;left:calc(var(--w)*var(--lap)*var(--i))}.wall .stack[style*="i:1"],.wall .stack[style*="i:3"]{bottom:calc(var(--w)*.2)}
/* a bet: colours set down close together, blacks a little behind */
.bet>*+*,.more>*+*{margin-left:calc(var(--w)*-.08)}.bet>:nth-child(2),.more>:nth-child(2){translate:0 calc(var(--w)*.14)}
.heap{position:relative;font-size:var(--w)}.heap .stack{position:absolute;left:50%;top:56%;margin:-.345em -.5em}
.lane em{font-style:normal;font-weight:700;font-size:20px;line-height:1.3;color:var(--red);white-space:nowrap}

/* The table. On a phone everyone is a row, in playing order, and you're at the bottom. */
.cloth{position:relative;height:100%;overflow:clip;background:var(--cotton,var(--cloth)) 0 0/256px;display:grid;grid-template:minmax(0,var(--r,0fr)) auto minmax(0,3.15fr) auto/minmax(0,1fr)}
.n1{--r:1fr}.n2{--r:2fr}.n3{--r:3fr}
.rivals{display:grid;grid-auto-rows:minmax(0,1fr);min-height:0}
.patch{position:relative;padding:7px 14px;min-width:0;min-height:0}
.rival+.rival,.pot,.me{border-top:1px solid #17181c1f}
/* the light is on whoever the table is waiting for */
.live{background:#fffffff2}.live h2 span,.live .say b{color:var(--navy)}
h2{font-size:19px;font-weight:700;line-height:1.2;white-space:nowrap;display:flex;align-items:center;gap:9px;min-width:0}h2 span{overflow:hidden;text-overflow:ellipsis}
.deck{flex:none;position:relative;width:16px;height:22px;margin-block:-1px 1px;rotate:-7deg;border-radius:1.5px;box-shadow:0 0 0 .5px #17181c90,1px 1px 0 .3px #f4f3ee,1.6px 1.8px 0 .5px #8b8b86,2.2px 2.6px 0 .3px #f4f3ee,2.8px 3.6px 3px #0007}.deck svg{display:block;width:100%;height:100%;border-radius:inherit}
.who h2{align-items:baseline;gap:7px;width:max-content;max-width:calc(var(--who) + 40px)}.who h2 span{max-width:108px}.n{font-size:20px;font-weight:700;font-variant-numeric:tabular-nums;line-height:1.15}
.rival .did{font-size:13.5px;line-height:1.15;min-height:0;white-space:normal;text-align:center;text-wrap:balance}.did{font-size:15px;min-height:1.3em;color:var(--soft);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.out{background:#17181c0f}.out :is(h2,.n,.did){color:var(--soft);font-weight:500}

.card{position:relative;display:block;width:100%;aspect-ratio:5/7;border-radius:calc(var(--cw)*.055);overflow:hidden;background:#fff;color:var(--ink);box-shadow:0 0 0 .75px #17181c80,0 1px 3px #0000003d}
.card.r{color:var(--pip)}
.card .cover{position:absolute;inset:0;z-index:1;box-shadow:0 1px 4px #0008}.card svg{display:block;width:100%;height:100%;fill:currentColor}
.back{box-shadow:0 0 0 .75px #ffffffa6,-1px 1px 4px #00000070}
.dim::after{content:"";position:absolute;inset:0;background:#b9b9b38c}
.cards{display:flex}.cards li{position:relative;flex:0 1 var(--cw);min-width:0}.cards li>.card{width:var(--cw)}.cards li:last-child{flex-shrink:0}
.gone .cards,.cards.gone{filter:grayscale(.55) opacity(.42)}.gone p{visibility:hidden}

.rival{display:grid;grid-template-columns:var(--who) minmax(0,1fr) auto;column-gap:8px;align-items:center;container-type:size;--cw:min(100cqh*.714,17.6cqw);--who:112px;--bet:64px;--room:calc(100cqw - var(--who) - var(--bet) - 16px);--st:min(var(--cw)*.78,(var(--room) - var(--cw)*1.37)/3);--st7:min(var(--cw)*.7,(var(--room) - var(--cw))/6)}
.who{min-width:0;position:relative;z-index:1}.rival .cards{flex:none;width:calc(var(--cw)*(1.19 + .09*var(--b)) + (var(--u) - 1)*var(--st))}.rival .open{width:calc(var(--cw) + (var(--u) - 1)*var(--st7))}.rival .fan{width:calc(var(--cw)*(.7 + .3*var(--b)))}.rival .cards li:not(:last-child){flex:0 0 var(--st)}.rival .open li:not(:last-child){flex-basis:var(--st7)}
/* face-down cards are squared up and tucked under the first open one */
.rival .b{flex:0 0 calc(var(--cw)*.09)!important}.rival .b:has(+li:not(.b)){flex-basis:calc(var(--cw)*.28)!important}.fan .b{flex-basis:calc(var(--cw)*.3)!important}.rival .b:last-child{flex-basis:var(--cw)!important}
.rival .lane{--w:27px;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:3px}

.pot{display:grid;grid-template-columns:auto minmax(0,1fr) auto;column-gap:14px;align-items:center;min-height:72px;padding-block:5px}
.heap{--w:30px;height:60px;width:112px}.idle .heap{width:0;margin-right:-14px}
.status{font-size:23px;font-weight:700;line-height:1.15;font-variant-numeric:tabular-nums;text-wrap:balance}.status small{font-size:15px;font-weight:500}.small{font-size:14.5px;line-height:1.25;color:var(--soft)}.small:empty{display:none}
.form a,.sheet p a{display:inline-block;padding:11px 0}.credit a{padding:0!important}.plain{min-height:48px;min-width:52px;padding:0 4px;text-decoration:underline;text-underline-offset:5px;text-decoration-thickness:1px}

/* You: your bet in front, then your cards, then your own chips beside your name. */
.me{display:grid;grid-template:44px minmax(0,1fr) auto/minmax(0,1fr) auto;column-gap:10px;container-type:size;--w:36px;padding-block:6px 8px}
.me .lane{grid-area:1/1/2/3;display:flex;align-items:center;gap:12px;min-width:0}
.me .put{align-items:center;transition:translate .24s cubic-bezier(.3,.6,.3,1);translate:0 -3px}.me .put.held{translate:0 3px}.put b{font-size:20px;line-height:1;margin-left:7px;font-variant-numeric:tabular-nums}.more{margin-left:13px}
.put button{position:relative}.put button::after{content:"";position:absolute;inset:-16px -4px -10px}
.say{flex:1;min-width:0;line-height:1.15}.say b{display:block;font-size:20px}.say small{font-size:14.5px;color:var(--soft)}
.push{position:relative;flex:none;min-height:44px;padding:0 4px;font-size:18px;font-weight:700;text-decoration:underline;text-underline-offset:5px}
.rows,.four,.old{grid-area:2/1/3/3}.choosing .four,.me>.old{grid-row:1/3}
.rows{display:flex;gap:14px;min-height:0;align-items:center;--cw:min(27cqw,(100cqh - 142px)*.71);--step:min(var(--cw) + 4px,(100cqw - 14px - 2*var(--cw))/var(--k))}
.c5{--k:3}.c6{--k:4}.c7{--k:5}.g2{--g:1}.g3{--g:2}.g4{--g:3}.g5{--g:4}.g6{--g:5}.g7{--g:6}
.rows .cards{width:calc(var(--g)*var(--step) + var(--cw))}.rows li{flex:0 0 var(--step)}.rows li:last-child{flex-basis:var(--cw)}
.rows:has(.g7){--step:min(var(--cw) + 4px,(100cqw - var(--cw))/6)}
.rows p{font-size:13.5px;line-height:18px;margin-top:2px;color:var(--soft);white-space:nowrap}
.four{justify-content:center;align-items:center;gap:8px;--cw:min(23cqw,(100cqh - 122px)*.7)}
.four .card{transition:transform .16s}.four button[aria-pressed=true]{transform:translateY(-20px)}
.tag{position:absolute;inset:auto 0 -6px;text-align:center;font-size:16px;color:var(--navy)}
.won :is(.rows,.hand) li:not(:has(.dim)){translate:0 -5px}
.name{grid-area:3/1/4/2;align-self:end;min-width:0;padding-bottom:12px}.name .did{font-size:17px;line-height:1.18;white-space:normal}
.mychips{grid-area:3/2/4/3;position:relative;z-index:1;display:flex;align-items:flex-end;gap:12px}.mychips .n{font-size:25px;margin-bottom:22px}
.mychips .stock{--w:43px;gap:7px;height:66px}
.slot{min-width:var(--w);padding-bottom:15px;isolation:isolate}.slot::before{content:"";position:absolute;inset:auto -4px -4px;height:74px}
.slot>b{position:absolute;inset:auto 0 -1px;font-size:13px;line-height:15px;font-weight:500;color:var(--soft)}.slot:not(:has(.stack)){height:45px}.slot:not(:has(.stack))::after{content:"";position:absolute;inset:auto 8% 18px;aspect-ratio:100/60;border-radius:50%;background:#17181c12}
.slot.shut{opacity:.4}

.look{position:absolute;inset:auto 0 84px;z-index:3;padding:14px 14px 18px;background:var(--cotton,var(--cloth)) 0 0/256px;border-top:1px solid #17181c40;box-shadow:0 -6px 24px #0006;container-type:inline-size;animation:rise .18s ease-out}.look .rows{--cw:min(34cqw,200px,(100vh - 190px)*.71);--step:min(var(--cw) + 4px,(100cqw - var(--cw))/var(--g));margin-top:8px}.look .g4{--g:3}[data-do=look]{cursor:pointer}
@keyframes rise{from{transform:translateY(24px);opacity:0}}
.me .old{max-width:420px;margin:6px 0;align-self:center}caption{text-align:left;font-size:16px;color:var(--soft);padding-bottom:4px}

/* the near edge: brushed aluminium, then velvet, with what you can do or who it's waiting for */
.bar{position:relative;display:flex;gap:8px;min-height:calc(84px + env(safe-area-inset-bottom));padding:17px 8px calc(8px + env(safe-area-inset-bottom));background:var(--alu) 0 0/100% 10px no-repeat,var(--velvet);box-shadow:0 -2px 6px #0003}
.bar button{--n:var(--ivory);flex:1 1 0;min-width:0;padding:4px 14px;font-size:22px;font-weight:700;line-height:1.1;border-radius:5px;color:#fff;background:linear-gradient(var(--n) 0 0) 0 0/9px 100% no-repeat,linear-gradient(var(--n) 0 0) 100% 0/9px 100% no-repeat,var(--c)}
.bar small{display:block;font-size:14px;font-weight:500}
.bar .k{--c:#2a2b31}.bar .w{--c:var(--ivory);--n:var(--navy);color:var(--ink)}.bar .r{--c:var(--red)}
.bar button:active{transform:translateY(2px)}
.bar button:disabled{color:#ffffffb0;--c:#33353b;--n:#5b5e66}
.quiet{flex:1;align-self:center;text-align:center;font-size:20px;line-height:1.25;color:#fff}.quiet b{font-weight:500}.quiet small{font-size:16px;color:#ffffffb5}

.door{display:flex;flex-direction:column;overflow:auto}
.case::before,.case::after{content:"";position:absolute;inset:0 auto 0 0;width:6px;background:linear-gradient(90deg,#8d939a,#f4f6f7 30%,#b7bcc1 60%,#6f757b)}.case::after{inset:0 0 0 auto}
.case{position:relative;flex:none;background:radial-gradient(circle at 3px 4px,#ffffff17 .7px,#0000 1px) 0 0/11px 13px,radial-gradient(circle at 2px 9px,#ffffff0f .7px,#0000 1px) 0 0/17px 19px,radial-gradient(circle at 6px 2px,#ffffff14 .6px,#0000 .9px) 0 0/23px 7px,#0c0d0f;color:#fff;padding:20px 22px 0}
.case svg.open{display:block;width:calc(100% + 44px);margin:16px -22px -21.6vw;position:relative;z-index:1;overflow:visible;pointer-events:none}
h1{font-size:clamp(44px,13vw,72px);font-weight:400;line-height:1.02;letter-spacing:-.045em}
.door .patch{padding:16px 22px;flex:none}.door .case+.form{padding-top:calc(21.6vw + 22px)}
.form{display:flex;flex-direction:column;gap:10px;font-size:18px}.form:last-child{padding-bottom:calc(24px + env(safe-area-inset-bottom))}
form{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 0;max-width:460px}form label{grid-column:1/3}
input{background:#fff;color:var(--ink);padding:0 14px;height:58px;font-size:22px;user-select:text;-webkit-user-select:text;min-width:0;box-shadow:inset 0 0 0 1.5px var(--ink)}
form button,.picks button{height:58px;padding:0 20px;font-weight:700;background:var(--red);color:#fff}.picks{display:flex;flex-wrap:wrap;gap:8px}.picks button{background:var(--navy)}
.err:empty{display:none}.err{color:var(--red);font-weight:700}
.langs{display:flex;gap:18px}.langs button{min-height:44px;font-size:18px}.langs button[aria-pressed=true]{font-weight:700;text-decoration:underline;text-decoration-thickness:3px;text-underline-offset:7px}

dialog{border:0;margin:auto auto 0;width:100%;max-width:560px;max-height:88dvh;background:#fff;color:var(--ink);overflow:auto;user-select:text}
dialog::backdrop{background:#101114a6}
.sheet{padding:10px 20px calc(26px + env(safe-area-inset-bottom));display:grid;gap:12px}
.sheet header{position:sticky;top:0;z-index:1;margin:-10px -20px 0;padding:10px 20px 6px;background:#fff;display:flex;justify-content:space-between;align-items:center}.sheet h2{font-size:26px}.sheet h3{font-size:19px;margin-top:10px}
table{width:100%;border-collapse:collapse;font-size:20px;font-variant-numeric:tabular-nums}th{text-align:left;font-weight:700}td{text-align:right;width:25%}tr+tr>*{border-top:1px solid #cfd0cd}th,td{padding:8px 0}thead td{padding:0;font-size:15px;color:var(--soft)}.old{font-size:17px}
.acts{display:grid;gap:2px}.acts button{min-height:52px;padding:8px 14px;background:#e7e7e4;text-align:left;font-weight:700}.acts button.r{background:var(--red);color:#fff}.acts button:disabled{color:#5f6268;font-weight:500}.acts p{padding:6px 14px}
.sheet ol li{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:5px 0}
.credit{font-size:13px;color:var(--soft)}
.eg{white-space:nowrap;font-weight:700}.eg>span{margin-left:.45em}.eg .r{color:var(--red)}

@media (min-width:800px) and (min-aspect-ratio:1/1){
.door{display:grid;grid-template-columns:minmax(0,min(56vw,88vh)) minmax(0,1fr);grid-template-rows:1fr auto auto auto 1fr;column-gap:2vw}
.case{grid-area:1/1/6/2;align-self:start;padding:34px 40px 0}.case svg.open{width:calc(100% + 80px);margin:2vh -40px calc(min(56vw,88vh)*-.113)}
.door .form{grid-column:2;border:0}.door .case+.form{grid-row:2;padding-top:16px}.case+.form+.form{grid-row:3}.case+.form+.form+.form{grid-row:4}h1{font-size:84px}
dialog{margin:auto}}
/* tablet, upright: the same rows, bigger */
@media (min-width:600px) and (max-aspect-ratio:1/1){h2{font-size:26px}.n{font-size:28px}.did{font-size:20px}.deck{width:24px;height:34px}.stock{--w:46px}.who .stock{height:72px}.rival .did{font-size:19px}.lane em{font-size:30px}
.patch{padding-inline:24px}.rival{--who:190px;--bet:130px;--cw:min(100cqh*.714,15cqw)}.rival .lane{--w:42px}
.status{font-size:32px}.status small,.small{font-size:20px}.pot{min-height:100px}.heap{--w:38px;height:80px;width:160px}.plain{font-size:20px}
.me{--w:54px;grid-template-rows:66px minmax(0,1fr) auto}.put b{font-size:28px}.say b{font-size:28px}.say small,.rows p{font-size:19px}.rows p{line-height:26px}.push{font-size:24px}.rows{--cw:min(22cqw,(100cqh - 215px)*.71)}.four{--cw:min(21cqw,(100cqh - 180px)*.7);gap:14px}
.name .did{font-size:23px}.mychips{gap:20px}.mychips .n{font-size:34px;margin-bottom:32px}.mychips .stock{--w:68px;gap:14px;height:104px}.slot>b{font-size:17px;line-height:20px}.slot{padding-bottom:21px}.slot::before{height:112px}
.bar{min-height:116px;gap:12px;padding-inline:16px}.bar button{font-size:30px}.bar small{font-size:18px}.quiet{font-size:27px}.quiet small{font-size:21px}.look{bottom:116px}}

/* laptop: four sides of a table. The next player sits on your left, then across, then on your right, and the pot is in the middle. */
@media (min-width:900px) and (min-height:560px) and (min-aspect-ratio:1/1){
.cloth:not(.door){grid-template:minmax(0,1.12fr) minmax(0,.88fr) minmax(0,2.1fr) auto/minmax(0,1fr) minmax(0,1.24fr) minmax(0,1fr)}
.rivals{display:contents}.rival,.pot,.me{border:0!important}.patch{padding:14px 24px}
.rival{grid-area:1/1/3/2;grid-template:auto auto 62px/auto!important;row-gap:10px;align-content:end;justify-content:center;justify-items:center;padding-bottom:10px;--cw:min((100cqh - 162px)*.71,24cqw,118px);--room:100cqw}
.n1 .rival,.n3 .rival:nth-child(2){grid-area:1/2/2/3;grid-template:minmax(0,1fr) 50px/auto auto!important;column-gap:22px;padding-block:12px 0;--cw:min((100cqh - 56px)*.71,18cqw,118px);--room:calc(100cqw - 160px)}
.n2 .rival:nth-child(2),.n3 .rival:nth-child(3){grid-area:1/3/3/4}
.rival .hand{grid-area:2/1;min-height:calc(var(--cw)*1.4);display:flex;width:100cqw;justify-content:center}.rival .lane{grid-area:3/1;--w:40px;align-self:start;height:56px}.rival .who{display:flex;align-items:center;justify-content:center;gap:18px;max-width:100cqw}.rival .did{font-size:19px;white-space:nowrap}.rival .lane{flex-direction:row;gap:12px}
.n1 .rival .hand,.n3 .rival:nth-child(2) .hand{grid-area:1/2;width:auto}.n1 .rival .lane,.n3 .rival:nth-child(2) .lane{grid-area:2/2}.n1 .rival .who,.n3 .rival:nth-child(2) .who{display:block;width:max-content}
.live{background:none}.live::before{content:"";position:absolute;inset:-6% -4%;z-index:0;pointer-events:none;background:radial-gradient(closest-side,#fff 45%,#fff0)}.live>*{position:relative;z-index:1}.me.live::before{inset:-10% 12% -30%}.out{background:none}
h2{font-size:24px}.n{font-size:26px}.stock{--w:clamp(32px,2.9vw,44px);gap:2px}.who .stock{height:auto;min-height:56px}.deck{width:21px;height:29px}.lane em{font-size:28px}
.pot{grid-area:2/2/3/3;display:flex;flex-direction:column;justify-content:center;gap:4px;text-align:center;position:static;padding:0}.heap,.idle .heap{--w:42px;width:240px;height:86px;margin:0}.idle .heap{height:0}.status{font-size:30px}.small{font-size:17px}.pot .plain{position:absolute;right:24px;bottom:20px;z-index:4;color:#fff;font-size:19px}
.n2 .pot{grid-area:1/2/3/3}
.me{grid-area:3/1/4/4;grid-template:60px minmax(0,1fr)/minmax(var(--side),1fr) auto minmax(var(--side),1fr);column-gap:34px;--w:48px;padding-block:6px 16px}
.me .lane{grid-area:1/1/2/4;justify-content:center;justify-self:center;gap:18px}.put b{font-size:26px}.say{flex:0 1 auto}.say b{display:inline;font-size:25px;margin-right:12px}.say small{font-size:17px}.push{font-size:21px}
.rows,.four,.old{grid-area:2/2}.choosing .four,.me>.old{grid-row:1/3}.me{--side:clamp(170px,16cqw,240px)}.rows{--in:calc(100cqw - 2*var(--side) - 68px);gap:34px;justify-content:center;--cw:min(10.4cqw,(100cqh - 88px)*.71);--step:min(var(--cw) + 5px,(var(--in) - 34px - 2*var(--cw))/var(--k))}.rows:has(.g7){--step:min(var(--cw) + 5px,(var(--in) - var(--cw))/6)}.rows p{text-align:center;font-size:15px;margin-top:5px}.four{--cw:min(11.5cqw,(100cqh - 60px)*.7);gap:16px}
.name{grid-area:2/1/3/2;padding:0 0 44px;justify-self:end;text-align:right}.name h2{font-size:28px;justify-content:flex-end}.name .did{font-size:20px}
.mychips{grid-area:2/3/3/4;align-self:end;padding-bottom:14px;gap:10px;flex-direction:column;align-items:flex-start}.mychips .n{font-size:32px;margin:0 0 2px 4px}.mychips .stock{--w:clamp(44px,3.9vw,64px);gap:11px;height:auto}.mychips .wall{--lap:.3}.slot>b{font-size:15px;line-height:18px}.slot{padding-bottom:20px}
.bar{grid-column:1/4;justify-content:center;gap:12px;min-height:92px}.bar button{flex:0 1 340px;font-size:24px}.quiet{font-size:22px}.quiet small{display:inline;margin-left:14px;font-size:19px}
.look{inset:auto 0 92px}}

/* a phone on its side: the others on the left, you on the right */
@media (max-height:559px) and (min-aspect-ratio:1/1),(max-width:899px) and (min-aspect-ratio:1/1){
.cloth:not(.door){grid-template:auto minmax(0,1fr) auto/minmax(0,1fr) minmax(0,1.2fr)}.rivals{grid-row:1/4;border-right:1px solid #17181c1f}
.rival{--who:98px;--bet:56px;column-gap:4px;padding-inline:12px;--cw:min(100cqh*.714,17cqw)}.rival .lane{--w:24px}.rival .stock{--w:26px}.who .stock{height:42px}
.pot{min-height:50px;padding-block:2px}.heap{--w:21px;width:86px;height:42px}.status{font-size:20px}.small{font-size:13.5px}
h2,.n{font-size:17px}.did{font-size:14px}.deck{width:14px;height:20px}
.me{grid-template-rows:32px minmax(0,1fr) auto;--w:29px;padding-block:3px 4px}.put b,.say b{font-size:17px}.say b{display:inline;margin-right:8px}.say small{font-size:13px}.push{font-size:16px;min-height:32px}.rows p{display:none}.rows{--cw:min(25cqw,(100cqh - 86px)*.71)}.four{--cw:min(20cqw,(100cqh - 78px)*.7)}.four button[aria-pressed=true]{transform:translateY(-10px)}.tag{font-size:13px;bottom:-9px}
.name{padding-bottom:4px}.name .did{font-size:15px}.mychips .n{font-size:20px;margin-bottom:8px}.mychips .stock{--w:37px;height:50px}.slot{padding-bottom:3px}.slot>b{display:none}.slot::before{height:56px}
.bar{min-height:calc(62px + env(safe-area-inset-bottom));padding:12px 8px calc(5px + env(safe-area-inset-bottom));background-size:100% 7px,auto}.bar button{font-size:18px}.bar small{font-size:12px}.quiet{font-size:17px}.quiet small{display:inline;margin-left:10px;font-size:14px}.look{inset:auto 0 0 0;padding:8px 14px 10px}.look .rows p{display:none}}

/* the smallest phones */
@media (max-height:600px) and (max-aspect-ratio:1/1),(max-width:350px){h2,.n{font-size:17px}.did{font-size:13.5px;line-height:1.2}.patch{padding-inline:11px}.rival{--who:97px;--bet:52px;column-gap:4px;padding-block:4px}.rival .stock{--w:25px}.who .stock{height:36px}.rival .did{font-size:12.5px}.rival .lane{--w:22px;gap:1px}
.pot{min-height:56px}.heap{--w:22px;width:84px;height:46px}.status{font-size:20px}.small{font-size:13.5px}.me{grid-template-rows:38px minmax(0,1fr) auto;--w:32px}.rows{--cw:min(27cqw,(100cqh - 124px)*.71)}.four{--cw:min(23cqw,(100cqh - 104px)*.7)}.say b,.put b{font-size:18px}.say small{font-size:13px}
.mychips .stock{--w:38px;gap:6px;height:60px}.mychips .n{font-size:21px}.name .did{font-size:15px}.bar{min-height:calc(72px + env(safe-area-inset-bottom));padding-top:15px}.bar button{font-size:20px}h1{font-size:40px}.case{padding-top:12px}.case svg.open{margin-top:6px}}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
`
// The chip face, copied from the family's white chip with the photo flattened to a circle: six straight
// blocks at the rim, an embossed die in every gap, and twelve dashes on a fine groove, one under each.
const spots: Record<number, number[][]> = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] }
const die = (n: number, i: number) => `<g transform="rotate(${i * 60 + 30}) translate(0 -40.4)"><path d="M-5.6-6.2H5.6V5H-5.6z" fill="none" stroke="#000" stroke-opacity=".2" stroke-width=".9"/><path d="M-4.2-4.8H4.2V3.7H-4.2z" fill="none" stroke="#000" stroke-opacity=".1" stroke-width=".7"/>${spots[n].map(([x, y]) => `<circle cx="${x * 2.5}" cy="${y * 2.5 - 0.5}" r="1"/>`).join('')}</g>`
const six = (f: (i: number) => string) => [0, 1, 2, 3, 4, 5].map(f).join('')
export const ART = `<svg width="0" height="0" style="position:absolute" aria-hidden="true">
<symbol id="s0" viewBox="0 0 540 540"><path d="M204 525c26-52 45-105 48-161c3-21-9-21-11-7c-37 140-230 102-224-29c6-106 111-129 166-94c22 13 21 5 9-8c-82-91-32-209 78-211c119 7 150 133 77 207c-9 9-29 37 1 17c74-52 177 4 175 85c-4 149-186 160-225 36c-4-14-15-21-12 2c6 43 17 107 49 163z"/></symbol>
<symbol id="s1" viewBox="0 0 540 540"><path d="M163 14c63-5 96 50 103 93c4 6 6 5 7-1c4-55 53-100 98-94c75 1 120 84 107 154c-15 85-61 137-96 190c-40 55-93 134-110 172c0 0-54-82-124-178c-47-65-84-135-88-195c-4-69 24-131 103-141z"/></symbol>
<symbol id="s2" viewBox="0 0 540 540"><path d="M72 272c88-86 146-180 202-271c49 100 119 187 194 271c-81 84-143 173-194 267c-56-96-115-184-202-267z"/></symbol>
<symbol id="s3" viewBox="0 0 540 540"><path d="M251 372c0-18-14-18-14-5c-1 66-57 99-98 91c-63-12-83-74-82-111c2-113 116-197 219-342c75 131 199 234 207 335c10 135-161 185-185 28c-2-11-15-16-14 0c4 43-1 61 47 167l-127 0c28-50 45-111 47-163z"/></symbol>
<symbol id="s4" viewBox="0 0 540 540"><path d="M270 12C330 110 490 240 490 343C490 405 445 437 388 437C348 437 320 418 308 394C304 386 296 386 296 394C296 440 322 490 360 525H180C218 490 244 440 244 394C244 386 236 386 232 394C220 418 192 437 152 437C95 437 50 405 50 343C50 240 210 110 270 12z"/></symbol>
<symbol id="chip" viewBox="-50 -50 100 100"><clipPath id="disc"><circle r="49.4"/></clipPath><circle r="49.4" fill="var(--c)"/><g fill="var(--n)"><g clip-path="url(#disc)">${six(i => `<path transform="rotate(${i * 60})" d="M-7.3-50v10.6q0 1.5 1.5 1.5H5.8q1.5 0 1.5-1.5V-50z"/>`)}</g>${[6, 4, 3, 1, 5, 2].map(die).join('')}</g><g fill="none"><circle r="31.2" stroke="var(--n)" stroke-width="2.3" stroke-dasharray="7.4 8.936" stroke-dashoffset="3.7"/><g stroke="#000"><circle r="29.7" stroke-opacity=".24" stroke-width=".7"/><circle r="32.8" stroke-opacity=".13" stroke-width=".6"/><circle r="46.6" stroke-opacity=".12" stroke-width=".7"/><circle r="49.4" stroke-opacity=".42" stroke-width="1.1"/></g></g></symbol>
<linearGradient id="round" x2="1" y2="0"><stop stop-opacity=".22"/><stop offset=".25" stop-opacity=".13"/><stop offset=".6" stop-opacity=".13"/><stop offset="1" stop-opacity=".32"/></linearGradient>
<radialGradient id="shade"><stop stop-opacity=".62"/><stop offset=".72" stop-opacity=".5"/><stop offset="1" stop-opacity="0"/></radialGradient>
<linearGradient id="chrome" x2="0" y2="1"><stop stop-color="#fdfefe"/><stop offset=".2" stop-color="#c6cbd0"/><stop offset=".42" stop-color="#f1f3f4"/><stop offset=".58" stop-color="#a3aab0"/><stop offset=".8" stop-color="#dde0e3"/><stop offset="1" stop-color="#868d94"/></linearGradient>
<radialGradient id="rivet" cx=".38" cy=".32" r=".75"><stop stop-color="#fff"/><stop offset=".45" stop-color="#b4bac0"/><stop offset="1" stop-color="#5f656c"/></radialGradient>
<linearGradient id="alu" x2="0" y2="1"><stop stop-color="#f7f8f9"/><stop offset=".14" stop-color="#bfc3c7"/><stop offset=".22" stop-color="#eceef0"/><stop offset=".3" stop-color="#b9bdc2"/><stop offset=".36" stop-color="#d9dcdf"/><stop offset=".74" stop-color="#cdd1d4"/><stop offset=".8" stop-color="#a5aab0"/><stop offset=".88" stop-color="#eef0f1"/><stop offset="1" stop-color="#8b9096"/></linearGradient>
<pattern id="engrave" width="3.8" height="5.32" patternUnits="userSpaceOnUse" x="50" y="50"><path d="M0 0 3.8 5.32M3.8 0 0 5.32" stroke="#fff" stroke-width=".6"/></pattern>
<pattern id="weave" width="6.25" height="8.75" patternUnits="userSpaceOnUse"><path fill="#15246e" d="M0 0h6.25v8.75H0z"/><path fill="#fff" d="M3.12 -1.31 4.06 0 3.12 1.31 2.19 0zM0 3.06 .94 4.38 0 5.69 -.94 4.38zM2.15 .16 3.01 1.37 2.62 1.92 1.75 .71zM1.6 .92 2.47 2.13 2.07 2.69 1.21 1.48zM1.06 1.69 1.92 2.9 1.52 3.45 .66 2.24zM.51 2.45 1.37 3.66 .98 4.22 .11 3.01zM6.25 3.06 7.19 4.37 6.25 5.69 5.31 4.38zM4.1 .16 4.5 .71 3.63 1.92 3.24 1.37zM4.65 .92 5.04 1.48 4.18 2.69 3.78 2.13zM5.19 1.69 5.59 2.24 4.73 3.45 4.33 2.9zM5.74 2.45 6.14 3.01 5.27 4.22 4.88 3.66zM3.12 7.44 4.06 8.75 3.12 10.06 2.19 8.75zM.98 4.53 1.37 5.09 .51 6.3 .11 5.74zM5.28 4.53 6.14 5.74 5.74 6.3 4.88 5.09zM1.52 5.3 1.92 5.85 1.06 7.06 .66 6.51zM4.73 5.3 5.59 6.51 5.19 7.06 4.33 5.85zM2.07 6.06 2.47 6.62 1.6 7.83 1.21 7.27zM4.18 6.06 5.04 7.27 4.65 7.83 3.78 6.62zM2.62 6.83 3.01 7.38 2.15 8.59 1.75 8.04zM3.63 6.83 4.5 8.04 4.1 8.59 3.24 7.38z"/></pattern><symbol id="ace" viewBox="0 0 100 140"><clipPath id="acep"><path d="M50 39C58.5 51 74 63 74 79C74 87 68.5 91 63 91C58.5 91 55 88.5 53 85C53 91 55.5 96.5 59.5 101H40.5C44.5 96.5 47 91 47 85C45 88.5 41.5 91 37 91C31.5 91 26 87 26 79C26 63 41.5 51 50 39z"/></clipPath><g stroke="currentColor" stroke-miterlimit="9"><path stroke-width="6.4" d="M50 39C58.5 51 74 63 74 79C74 87 68.5 91 63 91C58.5 91 55 88.5 53 85C53 91 55.5 96.5 59.5 101H40.5C44.5 96.5 47 91 47 85C45 88.5 41.5 91 37 91C31.5 91 26 87 26 79C26 63 41.5 51 50 39z"/><path stroke="#fff" stroke-width="3.4" d="M50 39C58.5 51 74 63 74 79C74 87 68.5 91 63 91C58.5 91 55 88.5 53 85C53 91 55.5 96.5 59.5 101H40.5C44.5 96.5 47 91 47 85C45 88.5 41.5 91 37 91C31.5 91 26 87 26 79C26 63 41.5 51 50 39z"/><path stroke-width="1" d="M50 39C58.5 51 74 63 74 79C74 87 68.5 91 63 91C58.5 91 55 88.5 53 85C53 91 55.5 96.5 59.5 101H40.5C44.5 96.5 47 91 47 85C45 88.5 41.5 91 37 91C31.5 91 26 87 26 79C26 63 41.5 51 50 39z"/><g clip-path="url(#acep)"><path fill="url(#engrave)" stroke="#fff" stroke-width="12.6" d="M50 39C58.5 51 74 63 74 79C74 87 68.5 91 63 91C58.5 91 55 88.5 53 85C53 91 55.5 96.5 59.5 101H40.5C44.5 96.5 47 91 47 85C45 88.5 41.5 91 37 91C31.5 91 26 87 26 79C26 63 41.5 51 50 39z"/><path fill="none" stroke-width="11.2" d="M50 39C58.5 51 74 63 74 79C74 87 68.5 91 63 91C58.5 91 55 88.5 53 85C53 91 55.5 96.5 59.5 101H40.5C44.5 96.5 47 91 47 85C45 88.5 41.5 91 37 91C31.5 91 26 87 26 79C26 63 41.5 51 50 39z"/></g></g></symbol>
<symbol id="back" viewBox="0 0 100 140"><path fill="url(#weave)" d="M0 0h100v140H0z"/></symbol>
<pattern id="bead" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1" fill="#fff"/><circle cx="1.9" cy="2" r=".8" fill="#8d9298" fill-opacity=".5"/></pattern></svg>`

export const PAGE = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>가족 포커</title><meta name="description" content="Family poker"><meta name="theme-color" content="#e4e3df"><meta property="og:title" content="가족 포커 (Family poker)"><meta property="og:description" content="여기를 눌러 자리에 앉으세요. Tap to take your seat.">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='-50 -50 100 100'%3E%3Ccircle r='49' fill='%23b3202a'/%3E%3Ccircle r='39' fill='none' stroke='%23eeece2' stroke-width='19' stroke-dasharray='17 23.84'/%3E%3C/svg%3E">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gothic+A1:wght@400;500;700&display=swap"><link rel="preload" as="image" href="/art/ART.webp"><style>${CSS}</style></head>
<body>${ART}<div id="air" aria-hidden="true"></div><p id="lost" role="status"></p><div id="app"></div><dialog id="box"></dialog><script type="text/plain" id="tape">${TAPE}</script><script>(${client})()</script></body></html>`
