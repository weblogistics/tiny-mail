export const IpcChannels = {
  AccountsList: 'accounts:list',
  AccountsAdd: 'accounts:add',
  AccountsUpdate: 'accounts:update',
  AccountsRemove: 'accounts:remove',
  AccountsTestConnection: 'accounts:test-connection',

  MailboxesList: 'mailboxes:list',
  MailboxCreate: 'mailboxes:create',
  MailboxRename: 'mailboxes:rename',
  MailboxDelete: 'mailboxes:delete',
  MailboxEmpty: 'mailboxes:empty',

  MessagesList: 'messages:list',
  MessagesGetBody: 'messages:get-body',
  MessagesSetFlags: 'messages:set-flags',
  MessagesMove: 'messages:move',
  MessagesDelete: 'messages:delete',
  MessagesSearch: 'messages:search',
  MessagesSearchServer: 'messages:search-server',
  MessagesBulkSetFlags: 'messages:bulk-set-flags',
  MessagesBulkMove: 'messages:bulk-move',
  MessagesBulkDelete: 'messages:bulk-delete',

  MailSync: 'mail:sync',
  MailOpenAttachment: 'mail:open-attachment',
  MailSaveAttachment: 'mail:save-attachment',

  ComposeSend: 'compose:send',
  ComposeSaveDraft: 'compose:save-draft',
  ComposePickAttachments: 'compose:pick-attachments',
  ComposeOpenWindow: 'compose:open-window',
  ComposeGetInit: 'compose:get-init',

  SettingsGet: 'settings:get',
  SettingsUpdate: 'settings:update',
  SettingsOpenWindow: 'settings:open-window',

  DefaultMailAppGet: 'default-mail-app:get',
  DefaultMailAppOpenSettings: 'default-mail-app:open-settings',

  AddressBookSearch: 'addressbook:search',

  WindowMinimize: 'window:minimize',
  WindowToggleMaximize: 'window:toggle-maximize',
  WindowClose: 'window:close',

  Events: 'mail:events'
} as const

export type IpcChannel = (typeof IpcChannels)[keyof typeof IpcChannels]
