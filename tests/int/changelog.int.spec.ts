// @vitest-environment node
import { describe, expect, it } from 'vitest'

// Plain JavaScript: CI runs it without a build step
import { addEntries } from '../../.githooks/changelog.mjs'

const INTRO = '# Changelog\n'
const other = (type: string, text: string) => ({ title: 'Other changes', line: `- **${type}**: ${text}` })
const modified = { title: 'Modified existing operators', line: '- **polska/a**: new prices' }

describe('changelog', () => {
  it('writes a dated section with subsections in order and other changes sorted by type', () => {
    expect(addEntries(INTRO, '2026-01-02', [other('fix', 'bug'), modified, other('feat', 'thing')])).toBe(
      `# Changelog

## 2026-01-02

### Modified existing operators

- **polska/a**: new prices

### Other changes

- **feat**: thing
- **fix**: bug
`,
    )
  })

  it('merges into the section of the same day without repeating lines', () => {
    const first = addEntries(INTRO, '2026-01-02', [other('fix', 'bug')])
    const second = addEntries(first, '2026-01-02', [other('fix', 'bug'), modified])
    expect(second.match(/^## /gm)).toHaveLength(1)
    expect(second.match(/\*\*fix\*\*/g)).toHaveLength(1)
    expect(second.indexOf('Modified')).toBeLessThan(second.indexOf('Other changes'))
  })

  it('keeps days newest first', () => {
    let markdown = INTRO
    for (const date of ['2026-01-02', '2026-01-05', '2026-01-03'])
      markdown = addEntries(markdown, date, [modified])
    expect(markdown.match(/^## .*/gm)).toEqual(['## 2026-01-05', '## 2026-01-03', '## 2026-01-02'])
  })
})
