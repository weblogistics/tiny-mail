import type { MessageSummary } from '@shared/types'
import { IconFlagFilled, IconFlagOutline, IconPaperclip, IconPin, IconTrash } from './Icons'
import { formatMessageDate } from '../utils/formatDate'
import styles from './MessageList.module.css'

function senderLabel(msg: MessageSummary): string {
  const from = msg.from[0]
  if (!from) return '(unknown sender)'
  return from.name || from.address
}

interface QuickActionProps {
  label: string
  on?: boolean
  onSelect: () => void
  children: JSX.Element
}

// A span, not a <button>, because the whole row already is one. Everything
// here is also in the row's right-click menu.
function QuickAction({ label, on, onSelect, children }: QuickActionProps): JSX.Element {
  return (
    <span
      className={`${styles.quickAction} ${on ? styles.quickActionOn : ''}`}
      role="button"
      title={label}
      aria-label={label}
      onClick={(e) => {
        // Acts on the row without also opening it.
        e.stopPropagation()
        onSelect()
      }}
    >
      {children}
    </span>
  )
}

export interface MessageRowProps {
  msg: MessageSummary
  active: boolean
  multiSelected: boolean
  pinned: boolean
  draggable: boolean
  indent?: boolean
  onClick: (e: React.MouseEvent) => void
  onCheckboxClick: (e: React.MouseEvent) => void
  onContextMenu: (e: React.MouseEvent) => void
  onToggleFlag: () => void
  onTogglePin: () => void
  onDelete: () => void
}

export function MessageRow({
  msg,
  active,
  multiSelected,
  pinned,
  draggable,
  indent,
  onClick,
  onCheckboxClick,
  onContextMenu,
  onToggleFlag,
  onTogglePin,
  onDelete
}: MessageRowProps): JSX.Element {
  return (
    <button
      className={`${styles.row} ${active ? styles.active : ''} ${multiSelected ? styles.multiSelected : ''} ${!msg.flags.seen ? styles.unread : ''} ${indent ? styles.indented : ''} ${msg.flags.flagged ? styles.flaggedRow : ''}`}
      onClick={onClick}
      onContextMenu={onContextMenu}
      draggable={draggable}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData('text/tiny-mail-uid', String(msg.uid))
      }}
    >
      <span className={styles.dotColumn}>
        {!msg.flags.seen && <span className={styles.unreadDot} />}
        <span
          className={`${styles.checkbox} ${multiSelected ? styles.checkboxChecked : ''}`}
          onClick={onCheckboxClick}
          role="checkbox"
          aria-checked={multiSelected}
          aria-label={multiSelected ? 'Deselect message' : 'Select message'}
        >
          {multiSelected && '✓'}
        </span>
      </span>
      <span className={styles.main}>
        <span className={styles.topLine}>
          <span className={styles.sender}>{senderLabel(msg)}</span>
          <span className={styles.date}>{formatMessageDate(msg.date)}</span>
        </span>
        <span className={styles.subjectLine}>
          {pinned && <IconPin width={13} height={13} className={styles.pinIcon} />}
          {msg.flags.flagged && <IconFlagFilled width={14} height={14} className={styles.flagIcon} />}
          <span className={styles.subject}>{msg.subject || '(no subject)'}</span>
          {msg.hasAttachments && <IconPaperclip width={12} height={12} className={styles.attachIcon} />}
        </span>
        <span className={styles.snippet}>{msg.snippet}</span>
      </span>
      <span className={styles.quickActions}>
        <QuickAction label={msg.flags.flagged ? 'Remove Flag' : 'Flag'} on={msg.flags.flagged} onSelect={onToggleFlag}>
          {msg.flags.flagged ? <IconFlagFilled width={16} height={16} /> : <IconFlagOutline width={16} height={16} />}
        </QuickAction>
        <QuickAction label={pinned ? 'Unpin' : 'Pin'} on={pinned} onSelect={onTogglePin}>
          <IconPin width={16} height={16} fill={pinned ? 'currentColor' : 'none'} />
        </QuickAction>
        <QuickAction label="Delete" onSelect={onDelete}>
          <IconTrash width={16} height={16} />
        </QuickAction>
      </span>
    </button>
  )
}
