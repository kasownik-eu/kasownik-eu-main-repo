const TIMEOUT_MS = 20_000

// Older sites still serve ISO-8859-2 / windows-1250 (e.g. mpk.lodz.pl): decode with the declared charset,
// the header first, then <meta charset> / <meta http-equiv>, else UTF-8
const charsetOf = (contentType: string, head: string): string | undefined =>
  /charset=["']?([\w-]+)/i.exec(contentType)?.[1] ??
  /<meta[^>]+charset=["']?([\w-]+)/i.exec(head)?.[1]

const decode = (bytes: ArrayBuffer, contentType: string): string => {
  const head = new TextDecoder('latin1').decode(bytes.slice(0, 4096))
  const charset = charsetOf(contentType, head)
  try {
    return new TextDecoder(charset ?? 'utf-8').decode(bytes)
  } catch {
    // An unknown label: fall back to UTF-8
    return new TextDecoder('utf-8').decode(bytes)
  }
}

export const fetchPage = async (url: string): Promise<string> => {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'transport-helper-check/0.1', Accept: 'text/html,application/xhtml+xml' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!res.ok) throw new Error(`Fetching ${url} failed: HTTP ${res.status}`)

  const type = res.headers.get('content-type') ?? ''
  if (!/text\/html|application\/xhtml\+xml/.test(type)) {
    throw new Error(`Fetching ${url} failed: unsupported content type "${type}"`)
  }
  return decode(await res.arrayBuffer(), type)
}
