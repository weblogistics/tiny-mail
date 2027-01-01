import type { ComposeDraft } from '@shared/types'

// Windows hands a clicked link to the app as a command-line argument.
export function findMailtoArg(argv: string[]): string | undefined {
  return argv.find((a) => /^mailto:/i.test(a))
}

// A stray "%" that isn't a valid escape is kept as typed rather than
// throwing the whole link away.
function decode(text: string): string {
  try {
    return decodeURIComponent(text)
  } catch {
    return text
  }
}

// Header values are single-line; a line break smuggled into one could
// otherwise be used to inject extra headers.
function decodeHeader(text: string): string {
  // eslint-disable-next-line no-control-regex
  return decode(text).replace(/[\x00-\x1f\x7f]+/g, ' ').trim()
}

function textToHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\r\n|\r|\n/g, '<br>')
}

// Parses a mailto: link (RFC 6068). Any web page can craft one, so only the
// recipient, subject and body fields are honoured; anything else (notably
// the non-standard "attach") is ignored. Not URLSearchParams, because in
// mailto a "+" is a literal plus (common in addresses), not a space.
export function parseMailto(url: string): Partial<ComposeDraft> {
  const rest = url.replace(/^mailto:/i, '').split('#')[0]
  const q = rest.indexOf('?')
  const path = q < 0 ? rest : rest.slice(0, q)
  const query = q < 0 ? '' : rest.slice(q + 1)

  const recipients = { to: [decodeHeader(path)], cc: [] as string[], bcc: [] as string[] }
  let subject = ''
  let body = ''
  for (const pair of query.split('&')) {
    const eq = pair.indexOf('=')
    if (eq < 0) continue
    const name = decode(pair.slice(0, eq)).toLowerCase()
    const value = pair.slice(eq + 1)
    if (name === 'to' || name === 'cc' || name === 'bcc') recipients[name].push(decodeHeader(value))
    else if (name === 'subject') subject = decodeHeader(value)
    else if (name === 'body') body = decode(value)
  }

  const join = (list: string[]): string => list.filter(Boolean).join(', ')
  return {
    to: join(recipients.to),
    cc: join(recipients.cc),
    bcc: join(recipients.bcc),
    subject,
    html: textToHtml(body)
  }
}
