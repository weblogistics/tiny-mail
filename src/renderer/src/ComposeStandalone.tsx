import { useEffect, useRef, useState } from 'react'
import type { AccountConfig, ComposeAttachment, ComposeDraft, ComposeMode } from '@shared/types'
import { TrafficLights } from './components/TrafficLights'
import { ThemeToggle } from './components/ThemeToggle'
import { RichTextToolbar } from './components/RichTextToolbar'
import { AddressField } from './components/AddressField'
import { IconClose, IconPaperclip } from './components/Icons'
import { extractInlineImages } from './utils/inlineImages'
import { insertInlineImageFromFile } from './utils/insertInlineImage'
import { SEND_AS_DENIED_MARKER, resolveSender } from '@shared/identities'
import styles from './ComposeStandalone.module.css'

const SIGNATURE_ATTR = 'data-tinymail-signature'

function signatureBlock(signature: string): string {
  return `<div ${SIGNATURE_ATTR}="">${signature.replace(/\n/g, '<br>')}</div>`
}

// The From <select> needs one string per option: account + optional identity.
function senderKey(accountId: string, identityId: string | undefined): string {
  return `${accountId}|${identityId ?? ''}`
}

function parseSenderKey(key: string): [string, string | undefined] {
  const [accountId, identityId] = key.split('|')
  return [accountId, identityId || undefined]
}

function emptyDraft(accountId: string): ComposeDraft {
  return { accountId, to: '', cc: '', bcc: '', subject: '', html: '', attachments: [] }
}

function titleFor(mode: ComposeMode): string {
  if (mode === 'reply') return 'Reply'
  if (mode === 'replyAll') return 'Reply All'
  if (mode === 'forward') return 'Forward'
  return 'New Message'
}

function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

export function ComposeStandalone(): JSX.Element | null {
  const [accounts, setAccounts] = useState<AccountConfig[]>([])
  const [mode, setMode] = useState<ComposeMode>('new')
  const [draft, setDraft] = useState<ComposeDraft | null>(null)
  const [showCc, setShowCc] = useState(false)
  const [sending, setSending] = useState(false)
  const bodyRef = useRef<HTMLDivElement>(null)
  const initialHtml = useRef('')

  useEffect(() => {
    void (async () => {
      const [accountList, seed] = await Promise.all([window.api.accounts.list(), window.api.compose.getInit()])
      setAccounts(accountList)
      const accountId = seed?.accountId ?? accountList[0]?.id ?? ''
      const account = accountList.find((a) => a.id === accountId)

      const nextDraft = { ...emptyDraft(accountId), ...seed?.draft }
      if (account) {
        const { signature } = resolveSender(account, nextDraft.identityId)
        if (signature.trim()) {
          // A new message's text (from a mailto: link) is what's being said, so
          // the signature follows it; a quoted original goes below instead.
          const isNewText = (seed?.mode ?? 'new') === 'new' && nextDraft.html
          nextDraft.html = isNewText
            ? `${nextDraft.html}<br><br>${signatureBlock(signature)}`
            : `${signatureBlock(signature)}<br>${nextDraft.html}`
        }
      }

      setMode(seed?.mode ?? 'new')
      setDraft(nextDraft)
      initialHtml.current = nextDraft.html
      setShowCc(!!(nextDraft.cc || nextDraft.bcc))
    })()
  }, [])

  if (!draft) return null

  const account = accounts.find((a) => a.id === draft.accountId)
  const update = (patch: Partial<ComposeDraft>): void => setDraft((d) => (d ? { ...d, ...patch } : d))

  const fromOptions = accounts.flatMap((a) => [
    { value: senderKey(a.id, undefined), label: `${a.displayName} <${a.email}>` },
    ...(a.identities ?? []).map((i) => ({
      value: senderKey(a.id, i.id),
      label: `${i.name || a.displayName} <${i.email}>`
    }))
  ])

  // Switching sender swaps the signature block in place (if the user hasn't
  // deleted it), so the body matches whichever identity is chosen.
  const changeSender = (key: string): void => {
    const [accountId, identityId] = parseSenderKey(key)
    const nextAccount = accounts.find((a) => a.id === accountId)
    const body = bodyRef.current
    if (nextAccount && body) {
      const { signature } = resolveSender(nextAccount, identityId)
      const existing = body.querySelector<HTMLElement>(`[${SIGNATURE_ATTR}]`)
      if (existing) {
        if (signature.trim()) existing.outerHTML = signatureBlock(signature)
        else existing.remove()
      } else if (signature.trim()) {
        body.insertAdjacentHTML('afterbegin', `${signatureBlock(signature)}<br>`)
      }
    }
    update({ accountId, identityId })
  }

  const handleSend = async (): Promise<void> => {
    const rawHtml = bodyRef.current?.innerHTML ?? draft.html
    // Inline images live in the body as data: URLs so they render while
    // composing; rewrite them to cid: references and pull their bytes out
    // as attachments the SMTP layer sends as inline MIME parts.
    const { html, attachments: inlineAttachments } = extractInlineImages(rawHtml)
    const finalDraft = { ...draft, html, attachments: [...draft.attachments, ...inlineAttachments] }

    setSending(true)
    try {
      await window.api.compose.send(finalDraft)
      window.api.window.close()
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      const denialAt = message.indexOf(SEND_AS_DENIED_MARKER)
      if (denialAt >= 0 && account) {
        // The server won't let this login send as the chosen identity —
        // nothing was sent, so offer to send from the account's own address.
        const reason = message.slice(denialAt + SEND_AS_DENIED_MARKER.length).trim()
        const retry = window.confirm(
          `${reason}\n\nYour mail server doesn't allow sending as this identity. ` +
            `Send it from ${account.email} instead?`
        )
        if (retry) {
          try {
            await window.api.compose.send({ ...finalDraft, identityId: undefined })
            window.api.window.close()
            return
          } catch (retryErr) {
            setSending(false)
            window.alert(
              `Couldn't send this message: ${retryErr instanceof Error ? retryErr.message : String(retryErr)}`
            )
            return
          }
        }
        setSending(false)
        return
      }
      setSending(false)
      window.alert(`Couldn't send this message: ${message}`)
    }
  }

  const handleAttach = async (): Promise<void> => {
    const picked = await window.api.compose.pickAttachments()
    if (picked.length === 0) return
    update({ attachments: [...draft.attachments, ...picked] })
  }

  const removeAttachment = (index: number): void => {
    update({ attachments: draft.attachments.filter((_, i) => i !== index) })
  }

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>): void => {
    const imageItem = Array.from(e.clipboardData.items).find(
      (item) => item.kind === 'file' && item.type.startsWith('image/')
    )
    if (!imageItem) return // not an image paste — let the default text/html paste happen
    const file = imageItem.getAsFile()
    if (!file) return
    e.preventDefault()
    insertInlineImageFromFile(file)
  }

  const handleBodyDrop = (e: React.DragEvent<HTMLDivElement>): void => {
    const imageFiles = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith('image/'))
    if (imageFiles.length === 0) return // not an image drop (e.g. dragging a message from the main window)
    e.preventDefault()
    for (const file of imageFiles) insertInlineImageFromFile(file)
  }

  return (
    <div className={styles.window}>
      <div className={`${styles.titleBar} drag-region`}>
        <TrafficLights />
        <span className={styles.title}>{titleFor(mode)}</span>
        <div className={styles.titleBarSpacer}>
          <ThemeToggle className={`${styles.themeToggle} no-drag`} />
        </div>
      </div>

      <div className={styles.fields}>
        {fromOptions.length > 1 ? (
          <div className={styles.fieldRow}>
            <label>From:</label>
            <select
              aria-label="From"
              value={senderKey(draft.accountId, draft.identityId)}
              onChange={(e) => changeSender(e.target.value)}
            >
              {fromOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className={styles.fieldRow}>
            <label>From:</label>
            <span className={styles.fromValue}>{account ? `${account.displayName} <${account.email}>` : ''}</span>
          </div>
        )}
        <div className={styles.fieldRow}>
          <label>To:</label>
          <AddressField value={draft.to} onChange={(to) => update({ to })} autoFocus={!draft.to} />
          {!showCc && (
            <button className={styles.ccToggle} onClick={() => setShowCc(true)}>
              Cc/Bcc
            </button>
          )}
        </div>
        {showCc && (
          <>
            <div className={styles.fieldRow}>
              <label>Cc:</label>
              <AddressField value={draft.cc} onChange={(cc) => update({ cc })} />
            </div>
            <div className={styles.fieldRow}>
              <label>Bcc:</label>
              <AddressField value={draft.bcc} onChange={(bcc) => update({ bcc })} />
            </div>
          </>
        )}
        <div className={styles.fieldRow}>
          <label>Subject:</label>
          <input value={draft.subject} onChange={(e) => update({ subject: e.target.value })} />
        </div>
      </div>

      {draft.attachments.length > 0 && (
        <div className={styles.attachments}>
          {draft.attachments.map((a: ComposeAttachment, i: number) => (
            <div key={a.path ?? i} className={styles.attachmentChip}>
              <IconPaperclip width={12} height={12} />
              <span className={styles.attachmentName}>{a.filename}</span>
              <span className={styles.attachmentSize}>{formatBytes(a.size)}</span>
              <button
                className={styles.attachmentRemove}
                tabIndex={-1}
                onClick={() => removeAttachment(i)}
                aria-label={`Remove ${a.filename}`}
              >
                <IconClose width={9} height={9} />
              </button>
            </div>
          ))}
        </div>
      )}

      <RichTextToolbar targetRef={bodyRef} />

      <div
        ref={bodyRef}
        className={styles.body}
        contentEditable
        suppressContentEditableWarning
        onPaste={handlePaste}
        onDragOver={(e) => {
          if (Array.from(e.dataTransfer.items).some((i) => i.kind === 'file')) e.preventDefault()
        }}
        onDrop={handleBodyDrop}
        dangerouslySetInnerHTML={{ __html: initialHtml.current }}
      />

      <div className={styles.footer}>
        <button className={styles.attachButton} title="Attach File" onClick={handleAttach}>
          <IconPaperclip width={15} height={15} />
        </button>
        <div className={styles.footerSpacer} />
        <button className={styles.sendButton} disabled={sending || !draft.to.trim()} onClick={handleSend}>
          {sending ? 'Sending…' : 'Send'}
        </button>
      </div>
    </div>
  )
}
