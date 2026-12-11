// Commit message rules, shared by the commit-msg hook, CI and the changelog. Plain Node, no dependencies.
//   <type>(<country>/<operator-slug>): <description>    new-operator | fix-operator | delete-operator
//   <type>: <description>                               feat | fix | skip (skip is left out of the changelog)
import { execFileSync } from 'node:child_process'

export const OPERATOR_TYPES = ['new-operator', 'fix-operator', 'delete-operator']
export const SYSTEM_TYPES = ['feat', 'fix', 'skip']
/** Subject of the commit the changelog workflow makes */
export const BOT_SUBJECT = 'Update CHANGELOG.md'

const HEADER = /^([a-z-]+)(?:\(([^()]*)\))?: (\S.*)$/
const SCOPE = /^[a-z0-9-]+\/[a-z0-9_-]+$/
// Data used by several operators: may change together with any commit
const SHARED_DATA = /^data\/(dictionary\/.+|[^/]+\/country\.json|[^/]+\/[^/]+\/voivodeship\.json)$/
const OPERATOR_FILE = /^data\/([^/]+)\/[^/]+\/([^/]+)\/.+$/

export const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] })

export function parseHeader(subject) {
  const match = HEADER.exec(subject)
  if (!match) return null
  const [, type, scope, description] = match
  if (![...OPERATOR_TYPES, ...SYSTEM_TYPES].includes(type)) return null
  return { type, scope, description: description.trim() }
}

const list = (output) => output.split('\0').filter(Boolean)

/** `data/<country>/<voivodeship>/<slug>/operator.json` of an operator in a tree, or undefined */
function operatorJson(tree, scope) {
  const [country, slug] = scope.split('/')
  return list(git('ls-tree', '-r', '-z', '--name-only', tree, '--', `data/${country}/`)).find((path) => {
    const parts = path.split('/')
    return parts.length === 5 && parts[3] === slug && parts[4] === 'operator.json'
  })
}

function readJson(tree, path) {
  try {
    return JSON.parse(git('show', `${tree}:${path}`))
  } catch {
    return undefined
  }
}

// Case, Polish letters and punctuation do not matter: "Slaskie" matches "Śląskie"
const normalize = (text) =>
  ` ${text.normalize('NFD').replace(/\p{M}/gu, '').replace(/ł/gi, 'l').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `

const mentions = (description, candidates) =>
  candidates.filter(Boolean).some((candidate) => normalize(description).includes(normalize(candidate)))

const namesOf = (json) => [...Object.values(json?.name ?? {}), ...Object.values(json?.slugs ?? {})]

/** A new operator's description names its country, voivodeship and at least one of its cities */
function checkNewOperatorDescription(description, tree, path) {
  const [, country, voivodeship, slug] = path.split('/')
  const errors = []
  if (!mentions(description, [country, ...namesOf(readJson(tree, `data/${country}/country.json`))]))
    errors.push(`the description must name the country (e.g. "${country}")`)
  const region = readJson(tree, `data/${country}/${voivodeship}/voivodeship.json`)
  if (!mentions(description, [voivodeship, ...namesOf(region)]))
    errors.push(`the description must name the voivodeship (e.g. "${voivodeship}")`)
  const cities = readJson(tree, `data/${country}/${voivodeship}/${slug}/cities.json`)
  if (Array.isArray(cities) && cities.length > 0) {
    const names = cities.flatMap((city) => [city.slug, ...Object.values(city.name ?? {})])
    if (!mentions(description, names))
      errors.push(`the description must name at least one served city (e.g. "${cities[0].name?.pl ?? cities[0].slug}")`)
  }
  return errors
}

/**
 * Checks one commit: its message and the difference between the trees `base` and `tree`.
 * Returns a list of problems, empty when the commit is correct.
 */
export function checkCommit({ message, base, tree }) {
  const subject = message.split('\n')[0].trimEnd()
  const changed = list(git('diff', '--name-only', '--no-renames', '-z', base, tree))
  if (subject === BOT_SUBJECT && changed.length === 1 && changed[0] === 'CHANGELOG.md') return []

  const header = parseHeader(subject)
  if (!header)
    return [
      'the first line must be "<type>(<country>/<operator>): <description>" for ' +
        `${OPERATOR_TYPES.join(', ')} or "<type>: <description>" for ${SYSTEM_TYPES.join(', ')}`,
    ]
  const { type, scope, description } = header

  const touched = new Set()
  for (const path of changed) {
    const match = !SHARED_DATA.test(path) && OPERATOR_FILE.exec(path)
    if (match) touched.add(`${match[1]}/${match[2]}`)
  }
  const operators = [...touched].join(', ')

  if (SYSTEM_TYPES.includes(type)) {
    const errors = []
    if (scope !== undefined) errors.push(`"${type}" takes no scope`)
    if (touched.size > 0)
      errors.push(`"${type}" is for the system, but the commit changes operator data (${operators}): use an operator type in a separate commit`)
    return errors
  }

  if (!scope || !SCOPE.test(scope)) return [`"${type}" needs a scope: (<country>/<operator-slug>), e.g. (polska/ztm-gzm)`]

  const errors = []
  if (touched.size > 1) errors.push(`one operator per commit, this one changes: ${operators}`)
  if (!touched.has(scope))
    errors.push(`the commit changes no file of ${scope}${touched.size ? ` (it changes ${operators})` : ''}`)
  const other = changed.filter((path) => !SHARED_DATA.test(path) && !OPERATOR_FILE.test(path))
  if (other.length > 0)
    errors.push(`an operator commit may not change system files, commit them as feat/fix: ${other.slice(0, 5).join(', ')}`)
  if (errors.length > 0) return errors

  const before = operatorJson(base, scope)
  const after = operatorJson(tree, scope)
  const actual = !before && after ? 'new-operator' : before && !after ? 'delete-operator' : before && after ? 'fix-operator' : null
  if (!actual) return [`${scope} has no operator.json`]
  if (actual !== type) return [`this change of ${scope} is a "${actual}", not a "${type}"`]

  if (type === 'new-operator') return checkNewOperatorDescription(description, tree, after)
  if (description.split(/\s+/).length < 2)
    return [type === 'fix-operator' ? 'say what was changed, added or deleted' : 'say why the operator was removed']
  return []
}
