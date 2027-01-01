import type {
  AccountConfig,
  AppSettings,
  ComposeAttachment,
  ComposeDraft,
  ComposeSeed,
  Contact,
  MailboxSummary,
  MailEventPayload,
  MessageBody,
  MessageSummary,
  SearchOptions
} from './types'

export interface TinyMailApi {
  accounts: {
    list(): Promise<AccountConfig[]>
    add(config: Omit<AccountConfig, 'id'>, password: string): Promise<AccountConfig>
    update(accountId: string, config: Omit<AccountConfig, 'id'>, password?: string): Promise<AccountConfig>
    remove(accountId: string): Promise<void>
    testConnection(
      config: Omit<AccountConfig, 'id'>,
      password: string
    ): Promise<{ ok: true } | { ok: false; error: string }>
  }
  mailboxes: {
    list(accountId: string): Promise<MailboxSummary[]>
    create(accountId: string, name: string, parentPath?: string | null): Promise<void>
    rename(accountId: string, path: string, newName: string): Promise<void>
    delete(accountId: string, path: string): Promise<void>
    empty(accountId: string, path: string): Promise<void>
  }
  messages: {
    list(accountId: string, mailboxPath: string): Promise<MessageSummary[]>
    search(accountId: string, query: string, options: SearchOptions): Promise<MessageSummary[]>
    searchServer(accountId: string, query: string, options: SearchOptions, requestId: string): Promise<MessageSummary[]>
    getBody(accountId: string, mailboxPath: string, uid: number): Promise<MessageBody>
    setFlags(
      accountId: string,
      mailboxPath: string,
      uid: number,
      flags: Partial<MessageSummary['flags']>
    ): Promise<void>
    // newUid is the message's UID in destPath (from the server's UIDPLUS
    // response), or null if the server doesn't support UIDPLUS — the
    // renderer uses it to offer Undo on a move/delete.
    move(accountId: string, mailboxPath: string, uid: number, destPath: string): Promise<{ newUid: number | null }>
    delete(accountId: string, mailboxPath: string, uid: number): Promise<void>
    bulkSetFlags(
      accountId: string,
      mailboxPath: string,
      uids: number[],
      flags: Partial<MessageSummary['flags']>
    ): Promise<void>
    // uidMap keys are the uids moved, as passed in; values are their UID in
    // destPath (see move() above re: UIDPLUS).
    bulkMove(
      accountId: string,
      mailboxPath: string,
      uids: number[],
      destPath: string
    ): Promise<{ uidMap: Record<number, number> }>
    bulkDelete(accountId: string, mailboxPath: string, uids: number[]): Promise<void>
  }
  mail: {
    sync(accountId: string, mailboxPath: string): Promise<void>
    openAttachment(accountId: string, mailboxPath: string, uid: number, partId: string): Promise<void>
    saveAttachment(accountId: string, mailboxPath: string, uid: number, partId: string): Promise<void>
  }
  compose: {
    send(draft: ComposeDraft): Promise<void>
    saveDraft(draft: ComposeDraft): Promise<void>
    pickAttachments(): Promise<ComposeAttachment[]>
    openWindow(seed: ComposeSeed): Promise<void>
    getInit(): Promise<ComposeSeed | undefined>
  }
  settings: {
    get(): Promise<AppSettings>
    update(patch: Partial<AppSettings>): Promise<AppSettings>
    openWindow(): Promise<void>
  }
  defaultMailApp: {
    isDefault(): Promise<boolean>
    openSettings(): Promise<void>
  }
  addressBook: {
    search(query: string): Promise<Contact[]>
  }
  events: {
    subscribe(listener: (payload: MailEventPayload) => void): () => void
  }
  window: {
    minimize(): Promise<void>
    toggleMaximize(): Promise<void>
    close(): Promise<void>
  }
}

declare global {
  interface Window {
    api: TinyMailApi
  }
}
