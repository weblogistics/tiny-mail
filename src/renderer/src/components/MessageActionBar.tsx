import { useState } from 'react'
import { useMailStore } from '../store/useMailStore'
import { buildReplySeed } from '../utils/quote'
import { isOutgoingMailbox } from '../utils/isOutgoingMailbox'
import { resolveMailboxRole } from '@shared/resolveMailboxRole'
import type { MessageBody, MessageSummary } from '@shared/types'
import {
  IconArchive,
  IconFlagFilled,
  IconFlagOutline,
  IconForward,
  IconJunk,
  IconMoveToFolder,
  IconReply,
  IconReplyAll,
  IconTrash
} from './Icons'
import { FolderPicker } from './FolderPicker'
import styles from './MessageActionBar.module.css'

interface MessageActionBarProps {
  message: MessageSummary
  body: MessageBody | undefined
}

export function MessageActionBar({ message, body }: MessageActionBarProps): JSX.Element {
  const accounts = useMailStore((s) => s.accounts)
  const selectedAccountId = useMailStore((s) => s.selectedAccountId)
  const mailboxesByAccount = useMailStore((s) => s.mailboxesByAccount)
  const deleteMessage = useMailStore((s) => s.deleteMessage)
  const moveMessage = useMailStore((s) => s.moveMessage)
  const setFlags = useMailStore((s) => s.setFlags)
  const openCompose = useMailStore((s) => s.openCompose)
  const forwardMessage = useMailStore((s) => s.forwardMessage)
  const [moveAnchor, setMoveAnchor] = useState<{ x: number; y: number } | null>(null)

  const account = accounts.find((a) => a.id === selectedAccountId)
  const selfEmail = account?.email.toLowerCase()
  const boxes = selectedAccountId ? mailboxesByAccount[selectedAccountId] ?? [] : []
  const archiveBox = resolveMailboxRole(boxes, 'Archive', account?.mailboxRoleOverrides?.Archive)
  const junkBox = resolveMailboxRole(boxes, 'Junk', account?.mailboxRoleOverrides?.Junk)

  const handleReply = (all: boolean): void => {
    const isOutgoing = isOutgoingMailbox(boxes, message.mailboxPath)
    openCompose(all ? 'replyAll' : 'reply', buildReplySeed(message, body, selfEmail, all, isOutgoing, account?.identities))
  }

  const handleForward = (): void => {
    void forwardMessage(message, body)
  }

  return (
    <div className={styles.bar}>
      <div className={styles.group}>
        <button className={styles.iconButton} title="Reply" onClick={() => handleReply(false)}>
          <IconReply />
        </button>
        <button className={styles.iconButton} title="Reply All" onClick={() => handleReply(true)}>
          <IconReplyAll />
        </button>
        <button className={styles.iconButton} title="Forward" onClick={handleForward}>
          <IconForward />
        </button>
      </div>

      <div className={styles.group}>
        <button
          className={styles.iconButton}
          title="Archive"
          disabled={!archiveBox}
          onClick={() => archiveBox && moveMessage(message.uid, archiveBox.path)}
        >
          <IconArchive />
        </button>
        <button
          className={styles.iconButton}
          title="Move to Junk"
          disabled={!junkBox}
          onClick={() => junkBox && moveMessage(message.uid, junkBox.path)}
        >
          <IconJunk />
        </button>
        <button
          className={styles.iconButton}
          title="Move to…"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            setMoveAnchor({ x: r.left, y: r.bottom + 4 })
          }}
        >
          <IconMoveToFolder />
        </button>
        <button className={styles.iconButton} title="Delete" onClick={() => deleteMessage(message.uid)}>
          <IconTrash />
        </button>
      </div>

      <div className={styles.spacer} />

      <button
        className={`${styles.iconButton} ${message.flags.flagged ? styles.flagged : ''}`}
        title={message.flags.flagged ? 'Remove Flag' : 'Flag'}
        onClick={() => setFlags(message.uid, { flagged: !message.flags.flagged })}
      >
        {message.flags.flagged ? <IconFlagFilled /> : <IconFlagOutline />}
      </button>

      {moveAnchor && (
        <FolderPicker
          x={moveAnchor.x}
          y={moveAnchor.y}
          boxes={boxes}
          currentPath={message.mailboxPath}
          onPick={(path) => moveMessage(message.uid, path)}
          onClose={() => setMoveAnchor(null)}
        />
      )}
    </div>
  )
}
