import type { Identity } from '@shared/types'
import { IconTrash } from '../Icons'
import styles from './SettingsTab.module.css'

interface IdentitiesEditorProps {
  identities: Identity[]
  accountName: string
  onChange: (identities: Identity[]) => void
}

export function isValidIdentity(identity: Identity): boolean {
  return /^[^\s@]+@[^\s@]+$/.test(identity.email.trim())
}

export function IdentitiesEditor({ identities, accountName, onChange }: IdentitiesEditorProps): JSX.Element {
  const update = (id: string, patch: Partial<Identity>): void =>
    onChange(identities.map((i) => (i.id === id ? { ...i, ...patch } : i)))

  const add = (): void =>
    onChange([...identities, { id: crypto.randomUUID(), name: accountName, email: '', replyTo: '', signature: '' }])

  const remove = (id: string): void => onChange(identities.filter((i) => i.id !== id))

  return (
    <div className={styles.rolesField}>
      <label>Identities (Send As)</label>
      <p className={styles.rolesHint}>
        Extra addresses you can choose in the From field. They're sent through this account's outgoing server,
        which must allow it — many servers only accept aliases you've set up with your mail provider.
      </p>

      {identities.map((identity) => {
        const invalid = identity.email.trim() !== '' && !isValidIdentity(identity)
        return (
          <div key={identity.id} className={styles.identityCard}>
            <div className={styles.identityGrid}>
              <span className={styles.roleLabel}>Name</span>
              <input
                className={styles.roleSelect}
                value={identity.name}
                onChange={(e) => update(identity.id, { name: e.target.value })}
                placeholder="Display name"
              />
              <span className={styles.roleLabel}>Email</span>
              <input
                className={styles.roleSelect}
                type="email"
                value={identity.email}
                onChange={(e) => update(identity.id, { email: e.target.value })}
                placeholder="alias@example.com"
                aria-invalid={invalid}
                style={invalid ? { borderColor: 'var(--danger)' } : undefined}
              />
              <span className={styles.roleLabel}>Reply-To</span>
              <input
                className={styles.roleSelect}
                type="email"
                value={identity.replyTo}
                onChange={(e) => update(identity.id, { replyTo: e.target.value })}
                placeholder="Optional"
              />
            </div>
            <textarea
              className={styles.identitySignature}
              value={identity.signature}
              onChange={(e) => update(identity.id, { signature: e.target.value })}
              placeholder="Signature (leave blank to use the account's signature)"
            />
            <button
              className={`${styles.iconButton} ${styles.identityRemove}`}
              title="Remove identity"
              onClick={() => remove(identity.id)}
            >
              <IconTrash width={14} height={14} />
            </button>
          </div>
        )
      })}

      <button className={styles.cancelLink} onClick={add}>
        + Add Identity
      </button>
    </div>
  )
}
