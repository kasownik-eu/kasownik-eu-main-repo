// @vitest-environment node
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

// Plain JavaScript: the git hook runs it without a build step
import { checkCommit } from '../../.githooks/rules.mjs'

const cwd = process.cwd()
let repo: string

const git = (...args: string[]) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim()
const write = (file: string, content: unknown = {}) => {
  mkdirSync(path.dirname(path.join(repo, file)), { recursive: true })
  writeFileSync(path.join(repo, file), JSON.stringify(content))
}
const remove = (dir: string) => rmSync(path.join(repo, dir), { recursive: true })

/** Problems of a commit that would hold everything changed since the first commit */
const check = (message: string): string[] => {
  git('add', '-A')
  return checkCommit({ message, base: 'HEAD', tree: git('write-tree') })
}

const OLD = 'data/polska/slaskie/old-operator'
const NEW = 'data/polska/opolskie/new-operator'
const addNew = () => {
  write('data/polska/opolskie/voivodeship.json', { name: { pl: 'Opolskie', en: 'Opole' } })
  write(`${NEW}/operator.json`)
  write(`${NEW}/cities.json`, [{ slug: 'brzeg', name: { pl: 'Brzeg' } }])
}

beforeAll(() => {
  repo = mkdtempSync(path.join(tmpdir(), 'commit-rules-'))
  git('init', '-q')
  git('config', 'user.name', 'test')
  git('config', 'user.email', 'test@example.com')
  write('data/polska/country.json', { name: { pl: 'Polska', en: 'Poland' } })
  write(`${OLD}/operator.json`)
  git('add', '-A')
  git('commit', '-qm', 'init', '--no-verify')
  process.chdir(repo)
})

beforeEach(() => {
  git('reset', '-q', '--hard')
  git('clean', '-qfd')
})

afterAll(() => {
  process.chdir(cwd)
  rmSync(repo, { recursive: true, force: true })
})

describe('commit message rules', () => {
  it('accepts a new operator whose description names country, voivodeship and a city', () => {
    addNew()
    expect(check('new-operator(polska/new-operator): Polska, Opolskie, Brzeg')).toEqual([])
  })

  it('rejects a new operator with an incomplete description', () => {
    addNew()
    expect(check('new-operator(polska/new-operator): added it')).toHaveLength(3)
  })

  it('accepts a change and a removal of an operator', () => {
    write(`${OLD}/tickets.json`)
    expect(check('fix-operator(polska/old-operator): added tickets')).toEqual([])
    remove(OLD)
    expect(check('delete-operator(polska/old-operator): operator closed down')).toEqual([])
  })

  it('rejects a type that does not match the change', () => {
    write(`${OLD}/tickets.json`)
    expect(check('new-operator(polska/old-operator): Polska, Śląskie')[0]).toContain('is a "fix-operator"')
  })

  it('rejects a wrong or missing scope', () => {
    write(`${OLD}/tickets.json`)
    expect(check('fix-operator(polska/other): added tickets')[0]).toContain('changes no file')
    expect(check('fix-operator: added tickets')[0]).toContain('needs a scope')
  })

  it('rejects two operators, or system files, in an operator commit', () => {
    write(`${OLD}/tickets.json`)
    addNew()
    expect(check('fix-operator(polska/old-operator): added tickets')[0]).toContain('one operator per commit')
    git('reset', '-q', '--hard')
    git('clean', '-qfd')
    write(`${OLD}/tickets.json`)
    write('src/code.ts')
    expect(check('fix-operator(polska/old-operator): added tickets')[0]).toContain('system files')
  })

  it('keeps operator data out of feat and fix', () => {
    write('src/code.ts')
    write('data/dictionary/channels.json')
    expect(check('feat: new channel')).toEqual([])
    write(`${OLD}/tickets.json`)
    expect(check('fix: a bug')[0]).toContain('changes operator data')
  })

  it('accepts skip for system changes only', () => {
    write('src/code.ts')
    expect(check('skip: tidy up')).toEqual([])
    write(`${OLD}/tickets.json`)
    expect(check('skip: tidy up')[0]).toContain('changes operator data')
  })

  it('rejects unknown types and a scope on fix', () => {
    write('src/code.ts')
    expect(check('chore: tidy up')).toHaveLength(1)
    expect(check('fix(ui): a bug')[0]).toContain('takes no scope')
  })
})
