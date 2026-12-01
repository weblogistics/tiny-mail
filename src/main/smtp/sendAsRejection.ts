export { SEND_AS_DENIED_MARKER } from '@shared/identities'

interface SmtpLikeError {
  responseCode?: number
  command?: string
  response?: string
  message?: string
}

// Wording servers use when the authenticated user isn't allowed to put a
// given address in From / MAIL FROM, e.g.
//   Postfix: 553 5.7.1 <a@b>: Sender address rejected: not owned by user x
//   Exchange/M365: 550 5.7.60 SMTP; Client does not have permissions to send as this sender
//   Exim/others: 550 Permission denied / Sender not allowed / not authorized
const DENIAL_PATTERN =
  /sender address rejected|not owned by|send as|permission(s)? (denied|to send)|not (allowed|authori[sz]ed|permitted) to (send|use)|sender (not allowed|not authori[sz]ed|refused|denied)|permission denied|5\.7\.(1|60)\b/i

// True when an SMTP failure is the server refusing to let this login send
// as the chosen address — as opposed to a bad recipient, auth failure,
// network error etc., which a "send from your own address" retry won't fix.
export function isSendAsRejection(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const e = err as SmtpLikeError
  const code = e.responseCode
  if (typeof code !== 'number' || code < 500 || code >= 600) return false
  // Bad credentials, not a sender problem.
  if (code === 535 || code === 530) return false
  const text = `${e.response ?? ''} ${e.message ?? ''}`
  // A 5xx straight after MAIL FROM is about the sender address by definition
  // (recipient problems come back on RCPT TO); later stages need the wording.
  if (e.command === 'MAIL FROM') return true
  if (e.command && /^RCPT/i.test(e.command)) return false
  return DENIAL_PATTERN.test(text)
}
