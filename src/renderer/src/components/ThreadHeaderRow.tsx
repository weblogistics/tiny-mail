import type { MessageThread } from '../utils/threadMessages'
import { IconChevronDown, IconChevronRight, IconFlagFilled, IconPin } from './Icons'
import styles from './MessageList.module.css'

interface ThreadHeaderRowProps {
  thread: MessageThread
  expanded: boolean
  pinned: boolean
  onToggle: () => void
}

export function ThreadHeaderRow({ thread, expanded, pinned, onToggle }: ThreadHeaderRowProps): JSX.Element {
  const latest = thread.messages[thread.messages.length - 1]
  const unreadCount = thread.messages.filter((m) => !m.flags.seen).length
  const anyFlagged = thread.messages.some((m) => m.flags.flagged)

  return (
    <button
      className={`${styles.threadHeader} ${unreadCount > 0 ? styles.unread : ''} ${anyFlagged ? styles.flaggedRow : ''}`}
      onClick={onToggle}
    >
      <span className={styles.threadDisclosure}>
        {expanded ? <IconChevronDown width={11} height={11} /> : <IconChevronRight width={11} height={11} />}
      </span>
      {pinned && <IconPin width={13} height={13} className={styles.pinIcon} />}
      {anyFlagged && <IconFlagFilled width={14} height={14} className={styles.flagIcon} />}
      <span className={styles.threadSubject}>{latest.subject || '(no subject)'}</span>
      <span className={styles.threadCount}>{thread.messages.length}</span>
    </button>
  )
}
