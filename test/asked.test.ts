// Most of these are changes that really let something through. If one of them stops being asked about, the questions have gone soft.
import fs from 'node:fs'
import { describe, expect, test } from 'bun:test'
import { asked, keepsakes, line, looks, type Change } from './asked.ts'

const nothing: Change = { files: ['README.md'], gone: [], fresh: [], putUpWith: [], body: '' }
const questions = (change: Partial<Change>) => asked({ ...nothing, ...change }).join('\n')
const TOLD = 'Found by: a person\nKind: mark\nMissed because: nothing compared the stills with the list\nModel: the four signs already rule this out'

test('a change nobody can see leaves nothing to ask', () => expect(questions({})).toBe(''))

describe('asks', () => {
  test('where the model says it, when only the page changed', () => {
    const files = ['docs/PROCESS.md', 'src/client.ts', 'test/fit.mjs']
    expect(questions({ files })).toContain('neither MODEL.md nor docs/EXPECTATIONS.md')
    expect(questions({ files: [...files, 'MODEL.md'], body: 'Found by: new' })).toBe('')
  })

  test('what every new look and button is', () => {
    const fresh = ['puck', 'remove']
    expect(questions({ fresh })).toContain('puck, remove')
    expect(questions({ fresh, body: 'New on the screen: puck is a label on the name of whoever starts' })).toContain('in the code: remove.')
    expect(questions({ fresh, body: 'New on the screen: puck is a label on a name, remove is said about somebody who has gone' })).toBe('')
  })

  test('what looks after a check that’s gone', () => {
    const gone = ['test/physics.mjs', 'test/touch.mjs']
    expect(questions({ files: gone, gone })).toContain('test/physics.mjs, test/touch.mjs')
    expect(questions({ files: gone, gone, body: 'Gone: things.mjs follows every chip now, with a finger too' })).toBe('')
  })

  test('why only one device changed', () => {
    const change = { files: ['src/page.ts', 'MODEL.md'], alone: 'laptop' }
    expect(questions({ ...change, body: 'Found by: a check' })).toContain('Only the stills of the laptop changed')
    expect(questions({ ...change, body: 'Found by: a check\nOnly on the laptop: a phone has no room beside the pile' })).toBe('')
  })

  test('what catches the next one, when a lesson is only written down', () => {
    expect(questions({ files: ['src/client.ts', 'docs/PROCESS.md'], body: TOLD })).toContain('Nothing that runs by itself changed')
    expect(questions({ files: ['src/client.ts', 'test/drag.mjs'], body: TOLD })).toBe('')
  })

  test('for a name when the kind is new', () => {
    const body = TOLD.replace('mark', 'new, too slow')
    expect(questions({ files: ['test/drag.mjs'], body })).toContain('Which kind is it?')
    expect(questions({ files: ['test/drag.mjs', 'docs/PROCESS.md'], body })).toBe('')
  })

  test('why a new layout fault stays', () => {
    expect(questions({ putUpWith: ['phone: word lies on chips'] })).toContain('phone: word lies on chips')
  })
})

test('the empty template answers nothing', () => {
  const template = fs.readFileSync(`${import.meta.dirname}/../.github/pull_request_template.md`, 'utf8')
  const names = ['Found by', 'Model', 'Kind', 'Missed because', 'From now on', 'New on the screen', 'Gone', 'Put up with', 'Only on the phone']
  expect(names.filter(name => line(template, name))).toEqual([])
})

test('finds looks and buttons in the page', () => {
  const code = `<b class="word \${x ? 'top1 on' : ''}" data-do="sheet">\${btn('swap', T.swap)}`
  expect([...looks(code)].sort()).toEqual(['on', 'sheet', 'swap', 'top1', 'word'])
})

test('finds what has to be kept', () => {
  const expectations = '| `chip.one-place` | Every chip | both | |\n'
  const model = '# Model\n\n## Keep these, they work\n\n- The outline.\n- The deck.\n\n## Next\n\n- Not this.\n'
  expect(keepsakes(expectations, model)).toEqual(['chip.one-place', '"The outline."', '"The deck."'])
})
