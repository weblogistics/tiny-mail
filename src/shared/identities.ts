import type { AccountConfig, Identity, MessageAddress } from './types'

// Electron's ipcRenderer.invoke only carries an error's message across to
// the renderer (wrapped as "Error invoking remote method ...: Error: <msg>"),
// so this marker is how the compose window recognises the server refusing
// to send as an identity, and offers to resend from the account's address.
export const SEND_AS_DENIED_MARKER = '[send-as-denied]'

export interface Sender {
  name: string
  email: string
  replyTo: string
  signature: string
}

// The From/Reply-To/signature to use for a draft: the chosen identity if it
// still exists on the account, otherwise the account's own address (so a
// draft pointing at a since-deleted identity still sends sensibly).
export function resolveSender(
  account: Pick<AccountConfig, 'displayName' | 'email' | 'signature' | 'identities'>,
  identityId: string | undefined
): Sender {
  const identity = identityId ? account.identities?.find((i) => i.id === identityId) : undefined
  if (!identity) {
    return { name: account.displayName, email: account.email, replyTo: '', signature: account.signature }
  }
  return {
    name: identity.name || account.displayName,
    email: identity.email,
    replyTo: identity.replyTo.trim(),
    signature: identity.signature.trim() ? identity.signature : account.signature
  }
}

// When replying, pick the identity the original message was addressed to,
// so a reply to mail sent to an alias goes out from that alias.
export function findIdentityForRecipients(
  identities: Identity[] | undefined,
  recipients: MessageAddress[]
): Identity | undefined {
  if (!identities?.length) return undefined
  const addrs = new Set(recipients.map((r) => r.address.toLowerCase()))
  return identities.find((i) => addrs.has(i.email.toLowerCase()))
}
