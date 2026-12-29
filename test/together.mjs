// Two people, two browsers, one evening: a room is made, its link is opened somewhere else, both sit down, a hand is played while the server
// is replaced, one leaves in the middle of a hand and comes back. Then the same person comes in from another browser, and from one inside a chat
// app that keeps nothing. Needs a redis-server, or TEST_REDIS_URL.   bun build.ts && node test/together.mjs [PICTURES_DIR]
import { createRequire } from 'module'; import { spawn } from 'child_process'; import fs from 'fs'
const pw = createRequire(process.env.PLAYWRIGHT ?? '/opt/npm-tools/')('playwright'), pics = process.argv[2] ?? '', bad = [], t0 = Date.now(), wait = ms => new Promise(go => setTimeout(go, ms))
const log = (...x) => console.log(((Date.now() - t0) / 1000).toFixed(1), ...x), must = (ok, why) => { if (!ok) { bad.push(why); log('WRONG:', why) } }
const port = 3190, at = 3191, url = process.env.TEST_REDIS_URL ?? `redis://localhost:${at}`, home = `http://localhost:${port}`, dir = new URL('../dist/index.tsx', import.meta.url).pathname
const redis = process.env.TEST_REDIS_URL ? null : spawn('redis-server', ['--port', String(at), '--save', ''], { stdio: 'ignore' })
let server; const serve = async () => { server = spawn('bun', [dir], { env: { ...process.env, TABLE_KEY: 'dev', PORT: String(port), REDIS_URL: url }, stdio: ['ignore', 'ignore', 'inherit'] }); for (let i = 0; i < 80; i++) { if (await fetch(home + '/health').then(r => r.ok, () => false)) return; await wait(50) } throw new Error('the server never came up') }
const [wk, ff] = await Promise.all([pw.webkit.launch(), pw.firefox.launch()])
const phone = o => wk.newContext({ viewport: { width: 440, height: 728 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR', ...o })
const watch = (p, who) => { p.on('pageerror', e => bad.push(`${who}: ${e.message}`)); p.on('console', m => m.type() === 'error' && !/Failed to load|WebSocket|ERR_|can’t establish|Cookie|fonts/.test(m.text()) && bad.push(`${who}: ${m.text().slice(0, 200)}`)); return p }
let n = 0; const snap = async (p, name) => { if (pics) { fs.mkdirSync(pics, { recursive: true }); await p.screenshot({ path: `${pics}/${String(++n).padStart(2, '0')}-${name}.png` }) } }
const text = p => p.locator('#app').innerText().then(s => s.replace(/\s+/g, ' ')), press = async (p, q) => { await p.locator(q).first().click({ timeout: 8000 }) }
const sees = (p, s, ms = 8000) => p.waitForFunction(s => document.querySelector('#app').innerText.replace(/\s+/g, ' ').includes(s), s, { timeout: ms }).then(() => true, () => false)
const sit = async (p, name) => { await p.fill('#name', name); await press(p, '.seat form button'); await p.waitForSelector('.me .purse', { timeout: 8000 }) }
// Both press whatever is the thing to do, until it's how it should be.
const play = async (all, stop, ms = 60000) => {
  for (const end = Date.now() + ms; Date.now() < end;) {
    if (await stop()) return true
    for (const p of all) {
      if (await p.locator('.choosing .fan').count() && !await p.locator('.bar.wait').count()) for (let i = 0; i < 2; i++) { await p.locator('.fan [data-do=mark]').first().click({ timeout: 1500 }).catch(() => {}); await wait(250) }
      if (await p.locator('.bar:not(.wait) .keys .go:enabled').count()) { await wait(380); await p.locator('.keys .go').click({ timeout: 1500 }).catch(() => {}) }
    }
    await wait(120)
  }
  return false
}
try {
  await wait(300); await serve()
  const c1 = await phone(), a = watch(await c1.newPage(), 'phone'), b = watch(await (await ff.newContext({ viewport: { width: 1040, height: 728 }, locale: 'en-US' })).newPage(), 'laptop')
  await a.goto(home); await sees(a, '방 만들기'); await wait(500); await snap(a, 'title'); must(!/하던 방/.test(await text(a)), 'a new phone knows a room')
  await press(a, '[data-do=fresh]'); await a.waitForSelector('#name', { timeout: 8000 }); await wait(400); await snap(a, 'new-room')
  await sit(a, '엄마'); await wait(1600); await snap(a, 'alone'); const link = a.url(); must(/\/t\/[\w-]{22}$/.test(link), 'the address is not the link')
  must(!await a.locator('.keys button').count(), 'something else to do while alone'); await press(a, '.send'); must(await sees(a, '링크 복사했어요', 2000), 'the button doesn’t say it copied the link'); log('room made, link copied')
  await b.goto(link); must(await sees(b, '엄마'), 'you can’t see who’s in there'); await wait(400); await snap(b, 'before-sitting'); await sit(b, 'Dad'); must(await sees(a, 'Dad'), 'the other one doesn’t show'); await wait(1500); await snap(b, 'two-of-four'); await snap(a, 'two-of-four-phone'); log('both sit')
  must(await play([a, b], async () => /Round 1|Call|Check/.test(await text(b)) && !await b.locator('.choosing').count()), 'the hand never got to the first round'); await snap(a, 'round-1')
  // The server is replaced while they play. Nobody is told that anything was lost, and nobody is shown as gone.
  let lost = false; const spy = setInterval(async () => { for (const p of [a, b]) if (/연결이 끊겼어요|Connection lost|Offline|연결 끊김/.test(await text(p).catch(() => ''))) lost = true }, 60)
  const old = server; old.kill('SIGTERM'); await new Promise(go => old.once('exit', go)); await serve(); log('server replaced'); await wait(1500)
  must(await play([a, b], async () => /땄어요/.test(await text(a)) || /Won/.test(await text(b))), 'the hand never ended'); clearInterval(spy); must(!lost, 'the change of servers was noticed'); await snap(a, 'end'); log('one hand played')
  // One more, and the laptop gets up in the middle of it.
  must(await play([a, b], () => b.locator('.choosing .fan').count()), 'no second hand'); await wait(2500); await press(b, '[data-do=sheet]'); await press(b, '#box [data-do=leave]'); must(await b.locator('#box [data-do=stay]').count(), 'leaving with cards in the hand doesn’t ask'); await snap(b, 'fold-and-leave'); await press(b, '#box [data-do=leave]'); await b.waitForURL(home + '/', { timeout: 8000 })
  must(await sees(b, 'Back to the room with 엄마'), 'the title doesn’t offer the way back'); await wait(400); await snap(b, 'title-again'); must(await sees(a, '나갔어요'), 'the other one doesn’t see it'); must(await sees(a, '땄어요'), 'the hand waits for somebody who has left'); await wait(600); await snap(a, 'dad-has-left'); log('left in the middle of a hand')
  await press(b, '[data-do=room]'); await b.waitForSelector('.me .purse', { timeout: 8000 }); must(await sees(a, '다음 판') || await sees(b, 'Next hand'), 'nobody can go on'); await wait(300); must(!await a.locator('.rival .did').filter({ hasText: '나갔어요' }).count(), 'still shown as gone'); log('back again')
  // The link opened again on the same phone, and then in another browser on it.
  await a.goto('about:blank'); await a.goto(link); await a.waitForSelector('.me .purse', { timeout: 8000 }); log('same phone, same link: just back')
  await a.close(); must(await sees(b, 'Offline'), 'gone and nobody sees it'); const c2 = await phone(), d = watch(await c2.newPage(), 'other browser'); await d.goto(link); await d.waitForSelector('#name'); await wait(300); await snap(d, 'other-browser'); await d.fill('#name', '엄마'); await press(d, '.seat form button'); must(await sees(d, '엄마 맞으세요?'), 'doesn’t ask whether it’s her'); await wait(300); await snap(d, 'is-it-you'); await press(d, '[data-do=claim]'); await d.waitForSelector('.me .purse', { timeout: 8000 }); log('another browser: “yes, that’s me”')
  await press(d, '[data-do=sheet]'); await wait(300); await snap(d, 'menu'); await press(d, '#box [data-do=sheet]')
  // A browser inside a chat app that keeps nothing a page writes down, only cookies, and can neither share nor copy the new way.
  const c3 = await phone({ userAgent: 'Mozilla/5.0 (Linux; Android 15; SM-S928N) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36;KAKAOTALK 2611210' }); await c3.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('no') } }); Object.defineProperty(navigator, 'clipboard', { value: undefined }); Object.defineProperty(navigator, 'share', { value: undefined }) })
  const k = watch(await c3.newPage(), 'chat app'); await k.goto(link); await k.waitForSelector('#name'); await sit(k, '할머니'); await wait(400); await press(k, '[data-do=sheet]'); await press(k, '#box [data-do=invite]'); must(await k.waitForFunction(() => /링크 복사했어요/.test(document.querySelector('#box').innerText), null, { timeout: 3000 }).then(() => true, () => false), 'can’t copy in a chat app'); await k.close()
  const k2 = watch(await c3.newPage(), 'chat app again'); await k2.goto(link); must(await k2.waitForSelector('.me .purse', { timeout: 8000 }).then(() => true, () => false), 'a chat app’s browser forgets who you are'); log('a chat app’s browser: just back')
  await d.goto(home + '/t/nothing-of-the-kind'); must(await sees(d, '없어진 방이에요'), 'a link to nowhere says nothing'); must(new URL(d.url()).pathname === '/', 'and stays there'); await wait(300); await snap(d, 'no-such-room')
} catch (e) { bad.push(String(e.message).split('\n').slice(0, 3).join(' ')) }
console.log(bad.length ? [...new Set(bad)].join('\n') : 'nothing went wrong'); await Promise.race([Promise.all([wk.close(), ff.close()]), wait(5000)]); server?.kill('SIGKILL'); redis?.kill(); process.exit(bad.length ? 1 : 0)
