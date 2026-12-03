import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { DIMENSIONS, OG_DIR, OG_SIZES, type OgSize, type OgType } from './spec'

// File names and URLs of the images. Used by the generator script and by the page metadata, so the two cannot
// disagree. The name carries a hash of everything the picture depends on: texts, the template code and the
// font version. A changed picture is a new URL (social networks cache by URL) and an unchanged one is a cache hit.

export type OgInput = { locale: string; type: OgType; slug: string; name: string; slogan: string }

let version: string | undefined
const templateVersion = () => {
  if (version) return version
  const hash = createHash('sha1')
  const dir = path.join(process.cwd(), 'src', 'og')
  for (const file of readdirSync(dir)
    .filter((f) => /\.tsx?$/.test(f) && f !== 'meta.ts')
    .sort()) {
    hash.update(file).update(readFileSync(path.join(dir, file)))
  }
  const font = path.join(process.cwd(), 'node_modules', '@fontsource', 'roboto', 'package.json')
  hash.update(JSON.parse(readFileSync(font, 'utf8')).version)
  return (version = hash.digest('hex'))
}

export const ogHash = ({ locale, type, name, slogan }: OgInput, size: OgSize) =>
  createHash('sha1')
    .update(JSON.stringify([templateVersion(), locale, type, name, slogan, size]))
    .digest('hex')
    .slice(0, 10)

export type OgFile = { size: OgSize; width: number; height: number; file: string; url: string }

export const ogFiles = (input: OgInput): Record<OgSize, OgFile> => {
  const result = {} as Record<OgSize, OgFile>
  for (const size of OG_SIZES) {
    const { width, height } = DIMENSIONS[size]
    const file = `${input.locale}/${input.type}/${input.slug}-${ogHash(input, size)}-${width}x${height}.png`
    result[size] = { size, width, height, file, url: `/${OG_DIR}/${file}` }
  }
  return result
}

// The `openGraph` and `twitter` fields of the Next.js metadata of a page (urls are resolved by metadataBase)
export const ogMetadata = (input: OgInput, alt: string) => {
  const files = ogFiles(input)
  return {
    openGraph: {
      images: [{ url: files.og.url, width: files.og.width, height: files.og.height, alt }],
    },
    twitter: {
      card: 'summary_large_image' as const,
      images: [
        { url: files.twitter.url, width: files.twitter.width, height: files.twitter.height, alt },
      ],
    },
  }
}
