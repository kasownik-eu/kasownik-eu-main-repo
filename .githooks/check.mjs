// node .githooks/check.mjs --message-file <file> [--amend]   the staged commit (commit-msg hook)
// node .githooks/check.mjs --range <base>..<head>            every commit of a branch (CI)
import { existsSync, readFileSync } from 'node:fs'
import { checkCommit, git } from './rules.mjs'

const EMPTY_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904'
const args = process.argv.slice(2)
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined)

const resolve = (ref) => {
  try {
    return git('rev-parse', '--verify', '--quiet', ref).trim()
  } catch {
    return EMPTY_TREE
  }
}

function report(subject, errors) {
  console.error(`\n✗ ${subject}`)
  for (const error of errors) console.error(`  - ${error}`)
}

let failed = false
const range = option('--range')

if (range) {
  // Merge commits are skipped: they bring no change of their own
  for (const sha of git('rev-list', '--no-merges', '--reverse', range).split('\n').filter(Boolean)) {
    const message = git('log', '-1', '--format=%B', sha)
    const errors = checkCommit({ message, base: resolve(`${sha}^`), tree: sha })
    if (errors.length > 0) {
      failed = true
      report(`${sha.slice(0, 7)} ${message.split('\n')[0]}`, errors)
    }
  }
} else {
  const file = option('--message-file')
  if (!file) throw new Error('Use --message-file <file> or --range <base>..<head>')
  const merging = existsSync(git('rev-parse', '--git-path', 'MERGE_HEAD').trim())
  // What git itself drops from the message: comment lines and everything under the scissors line
  const message = readFileSync(file, 'utf8')
    .split(/^# -+ >8 -+$/m)[0]
    .split('\n')
    .filter((line) => !line.startsWith('#'))
    .join('\n')
    .trim()
  // fixup!/squash! commits disappear in a rebase; CI rejects them if they are pushed
  if (!merging && message && !/^(fixup|squash|amend)! /.test(message)) {
    const base = resolve(args.includes('--amend') ? 'HEAD~1' : 'HEAD')
    const errors = checkCommit({ message, base, tree: git('write-tree').trim() })
    if (errors.length > 0) {
      failed = true
      report(message.split('\n')[0], errors)
    }
  }
}

if (failed) {
  console.error('\nCommit message rules: README.md, "Commit messages".\n')
  process.exit(1)
}
