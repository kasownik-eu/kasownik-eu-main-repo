import 'dotenv/config'
import { existsSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import { INDEXNOW_KEY, INDEXNOW_KEY_FILE } from '@/config/site'
import { isValidIndexNowKey } from '@/seo/indexNow'

// prebuild: publishes the IndexNow key as public/indexnow-key.txt (git-ignored) when INDEXNOW_KEY is set, and removes
// a leftover file when it is not, so an environment without the variable never serves a key.
const file = path.join('public', INDEXNOW_KEY_FILE)

if (INDEXNOW_KEY) {
  if (!isValidIndexNowKey(INDEXNOW_KEY)) {
    console.error('INDEXNOW_KEY must be 8-128 characters: a-z A-Z 0-9 -')
    process.exit(1)
  }
  writeFileSync(file, INDEXNOW_KEY)
  console.log(`IndexNow key written to ${file}`)
} else if (existsSync(file)) {
  rmSync(file)
}
