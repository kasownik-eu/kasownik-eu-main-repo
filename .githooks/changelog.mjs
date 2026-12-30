// Adds the entries of a branch (its commits in <base>..HEAD) to CHANGELOG.md.
//   node .githooks/changelog.mjs [--base origin/develop]
//   node .githooks/changelog.mjs --count [--base origin/develop]      number of entries, writes nothing
// The file is always rebuilt from the one on <base>, so running it again gives the same result.
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { BOT_SUBJECT, git, parseHeader } from './rules.mjs'

const FILE = 'CHANGELOG.md'
const ADDED = 'Added operators'
const MODIFIED = 'Modified existing operators'
const DELETED = 'Deleted operators'
const OTHER = 'Other changes'
const TITLES = [ADDED, MODIFIED, DELETED, OTHER]
const CITIES_SHOWN = 3

/** `ZTM (Polska, Śląskie): Katowice, Będzin, Bieruń and 41 more`, from the operator's files in a commit */
export function describeOperator(commit, scope) {
  const [country, slug] = scope.split('/')
  const read = (file) => JSON.parse(git('show', `${commit}:${file}`))
  const file = git('ls-tree', '-r', '--name-only', commit, '--', `data/${country}/`)
    .split('\n')
    .find((name) => name.endsWith(`/${slug}/operator.json`))
  const dir = path.posix.dirname(file)
  const operator = read(file)
  const region = `${read(`data/${country}/country.json`).name.pl}, ${read(`${path.posix.dirname(dir)}/voivodeship.json`).name.pl}`
  const name = `${operator.shortName ?? operator.displayName.pl} (${region})`
  let cities = []
  try {
    cities = read(`${dir}/cities.json`).map((city) => city.name.pl)
  } catch {
    // cities.json is optional
  }
  if (cities.length === 0) return name
  const more = cities.length - CITIES_SHOWN
  return `${name}: ${cities.slice(0, CITIES_SHOWN).join(', ')}${more > 0 ? ` and ${more} more` : ''}`
}

/** The changelog line of a commit, and the subsection it belongs to */
function entry({ sha, type, scope, description }) {
  if (type === 'new-operator') return { title: ADDED, line: `- **${scope}**: ${describeOperator(sha, scope)}` }
  if (type === 'fix-operator') return { title: MODIFIED, line: `- **${scope}**: ${description}` }
  if (type === 'delete-operator') return { title: DELETED, line: `- **${scope}**: ${description}` }
  return { title: OTHER, line: `- **${type}**: ${description}` }
}

const typeOf = (line) => /^- \*\*([^*]+)\*\*/.exec(line)?.[1] ?? ''

/** Puts entries into the section of `date`, creating it in its place (newest first) when it is not there */
export function addEntries(markdown, date, entries) {
  const [intro, ...sections] = markdown.split(/^(?=## )/m)
  const index = sections.findIndex((section) => section.startsWith(`## ${date}\n`))

  const lines = new Map(TITLES.map((title) => [title, []]))
  if (index >= 0) {
    for (const block of sections[index].split(/^### /m).slice(1)) {
      const [title, ...rest] = block.split('\n')
      lines.set(title.trim(), rest.filter((line) => line.trim()))
    }
  }
  for (const { title, line } of entries) {
    if (!lines.get(title).includes(line)) lines.get(title).push(line)
  }
  // Stable: entries of one type keep the order they were added in
  lines.get(OTHER).sort((a, b) => typeOf(a).localeCompare(typeOf(b)))

  const body = [...lines]
    .filter(([, list]) => list.length > 0)
    .map(([title, list]) => `### ${title}\n\n${list.join('\n')}\n`)
  const section = `## ${date}\n\n${body.join('\n')}\n`

  if (index >= 0) sections[index] = section
  else {
    const older = sections.findIndex((other) => other.slice(3, 13) < date)
    sections.splice(older >= 0 ? older : sections.length, 0, section)
  }
  return `${[intro, ...sections].map((part) => part.trimEnd()).join('\n\n')}\n`
}

function main(args) {
  const base = args.includes('--base') ? args[args.indexOf('--base') + 1] : 'origin/develop'
  const commits = git('log', '--no-merges', '--reverse', '--format=%H%x09%cs%x09%s', `${base}..HEAD`)
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [sha, date, ...subject] = line.split('\t')
      return { sha, date, subject: subject.join('\t') }
    })
    .filter(({ subject }) => subject !== BOT_SUBJECT)
    .map(({ subject, ...commit }) => ({ ...commit, ...parseHeader(subject) }))
    .filter(({ type }) => type && type !== 'skip')

  if (args.includes('--count')) return console.log(commits.length)

  let markdown
  try {
    markdown = git('show', `${base}:${FILE}`)
  } catch {
    // The branch that introduces the changelog
    markdown = readFileSync(FILE, 'utf8')
  }
  if (commits.length > 0) {
    // The whole pull request goes under one date: that of its newest commit
    const date = commits.map((commit) => commit.date).sort().at(-1)
    markdown = addEntries(markdown, date, commits.map(entry))
  }
  writeFileSync(FILE, markdown)
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main(process.argv.slice(2))
