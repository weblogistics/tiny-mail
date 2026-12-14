import type { ComposeDraft, MessageAttachmentSource } from '@shared/types'

type FetchContent = (source: MessageAttachmentSource) => Promise<{ content: Buffer }>

// Forwarded attachments travel through the compose window as a pointer to
// the original message part rather than as bytes, so forwarding opens
// instantly however large they are. This swaps each pointer for the real
// content just before the message is built.
//
// Any failure rejects the whole draft: sending without a file the compose
// window showed as attached would be far worse than not sending. Fetched one
// at a time because they share a single IMAP connection anyway.
export async function resolveSourceAttachments(draft: ComposeDraft, fetchContent: FetchContent): Promise<ComposeDraft> {
  const attachments: ComposeDraft['attachments'] = []
  for (const attachment of draft.attachments) {
    const { source, ...rest } = attachment
    if (!source) {
      attachments.push(attachment)
      continue
    }
    try {
      const { content } = await fetchContent(source)
      attachments.push({ ...rest, size: content.length, contentBase64: content.toString('base64') })
    } catch (err) {
      const reason = String(err).includes('TINY_MAIL_MESSAGE_GONE')
        ? 'the original message has been moved or deleted'
        : err instanceof Error
          ? err.message
          : String(err)
      throw new Error(
        `"${attachment.filename}" couldn't be fetched from the original message (${reason}). ` +
          'Remove the attachment or try again.'
      )
    }
  }
  return { ...draft, attachments }
}
