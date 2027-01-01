import { describe, expect, it } from 'vitest'
import { findMailtoArg, parseMailto } from './mailto'

describe('findMailtoArg', () => {
  it('finds the link among other arguments', () => {
    expect(findMailtoArg(['app.exe', '--flag', 'MAILTO:a@example.com'])).toBe('MAILTO:a@example.com')
    expect(findMailtoArg(['app.exe', '--x=mailto:a@example.com'])).toBeUndefined()
  })
})

describe('parseMailto', () => {
  it('reads recipients, subject and body', () => {
    expect(
      parseMailto('mailto:a@example.com,b@example.com?cc=c@example.com&bcc=d@example.com&Subject=Hi%20there&body=One%0D%0ATwo')
    ).toEqual({
      to: 'a@example.com,b@example.com',
      cc: 'c@example.com',
      bcc: 'd@example.com',
      subject: 'Hi there',
      html: 'One<br>Two'
    })
  })

  it('adds to= recipients to the address part', () => {
    expect(parseMailto('mailto:?to=a@example.com').to).toBe('a@example.com')
    expect(parseMailto('mailto:a@example.com?to=b@example.com').to).toBe('a@example.com, b@example.com')
  })

  it('keeps a plus sign literal', () => {
    expect(parseMailto('mailto:me+news@example.com?subject=1+1')).toMatchObject({ to: 'me+news@example.com', subject: '1+1' })
  })

  it('escapes HTML in the body', () => {
    expect(parseMailto('mailto:?body=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E').html).toBe(
      '&lt;img src=x onerror=alert(1)&gt;'
    )
  })

  it('strips line breaks from header fields and ignores unknown fields', () => {
    const draft = parseMailto('mailto:a@example.com?subject=Hi%0D%0ABcc:%20x@example.com&attach=C:/secret.txt')
    expect(draft.subject).toBe('Hi Bcc: x@example.com')
    expect(draft.bcc).toBe('')
    expect(draft).not.toHaveProperty('attachments')
  })

  it('survives malformed escapes', () => {
    expect(parseMailto('mailto:a@example.com?subject=100%').subject).toBe('100%')
  })
})
