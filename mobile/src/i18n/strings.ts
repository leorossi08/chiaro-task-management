import type { TranslationSchema } from "@web/shared/i18n/locales/pt-BR";

/** Texts that exist only in the app. Everything else comes from the site's translations. */
const pt = {
  sync: {
    title: "Sincronização",
    status: {
      synced: "Sincronizado",
      syncing: "Sincronizando…",
      pending_one: "{{count}} para enviar",
      pending_other: "{{count}} para enviar",
      refused_one: "{{count}} não aceita",
      refused_other: "{{count}} não aceitas",
      offline: "Sem internet",
      server: "Servidor fora do ar",
      login: "Entre de novo",
      outdated: "Atualize o app",
    },
    explain: {
      ok: "Suas mudanças são enviadas sozinhas, poucos segundos depois de feitas.",
      offline:
        "Pode continuar usando. As mudanças ficam guardadas no celular e são enviadas quando a internet voltar.",
      server:
        "O servidor não respondeu. As mudanças ficam guardadas no celular e o app tenta de novo sozinho.",
      login:
        "O acesso deste aparelho terminou. Suas tarefas e mudanças continuam aqui e são enviadas quando você entrar de novo.",
      outdated:
        "Esta versão do app não funciona mais com o servidor. As mudanças ficam guardadas até você atualizar.",
    },
    last: "Última sincronização: {{when}}",
    never: "Ainda não sincronizado",
    now: "Sincronizar agora",
    signIn: "Entrar de novo",
    empty: "Nada esperando para ser enviado.",
    waiting: "Esperando para enviar",
    refused: "Não aceitas pelo servidor",
    discard: "Descartar",
    discardWarning: "As mudanças feitas neste item pelo celular serão perdidas.",
    chooseProject: "Escolher projeto",
    lost_one: "Uma tarefa que você mudou foi excluída no site.",
    lost_other: "{{count}} tarefas que você mudou foram excluídas no site.",
    ops: {
      projectCreate: "Criar projeto",
      projectUpdate: "Alterar projeto",
      taskCreate: "Criar tarefa",
      taskUpdate: "Editar tarefa",
      taskMove: "Mover para {{column}}",
      taskDelete: "Mover para a lixeira",
      taskRestore: "Restaurar da lixeira",
      taskPurge: "Excluir de vez",
    },
  },
  board: {
    actions: "Ações de {{title}}",
    moveUp: "Subir",
    moveDown: "Descer",
    moveTo: "Mover para {{column}}",
    colors: "Cores das colunas",
    chooseProject: "Trocar de projeto. Atual: {{name}}",
  },
  back: "Voltar",
  days: { yesterday: "ontem", today: "hoje", tomorrow: "amanhã" },
  form: {
    due: "Prazo",
    noDate: "Sem prazo",
    noTime: "Sem hora",
    clearDue: "Tirar o prazo",
    clearTime: "Tirar a hora",
    keepEditing: "Continuar editando",
    discard: "Descartar",
  },
  projects: {
    title: "Projetos",
    online: "Excluir um projeto precisa de internet.",
  },
  auth: {
    showPassword: "Mostrar senha",
    hidePassword: "Esconder senha",
    read: "Ler o aviso de privacidade",
  },
  profile: {
    theme: "Tema",
    system: "Do sistema",
    leave: "Sair e apagar deste celular",
    leaveWarning: "As tarefas saem deste celular e continuam na sua conta.",
    leavePending_one: "{{count}} mudança ainda não foi enviada e será perdida.",
    leavePending_other: "{{count}} mudanças ainda não foram enviadas e serão perdidas.",
    version: "Versão {{version}}",
  },
  errors: {
    app_outdated: "Atualize o app para continuar.",
    session_invalid: "O acesso deste aparelho terminou. Entre de novo.",
    device_key_invalid: "O acesso deste aparelho terminou. Entre de novo.",
  },
} as const;

type Strings = TranslationSchema<typeof pt>;

const en: Strings = {
  sync: {
    title: "Sync",
    status: {
      synced: "Synced",
      syncing: "Syncing…",
      pending_one: "{{count}} to send",
      pending_other: "{{count}} to send",
      refused_one: "{{count}} not accepted",
      refused_other: "{{count}} not accepted",
      offline: "No internet",
      server: "Server is down",
      login: "Sign in again",
      outdated: "Update the app",
    },
    explain: {
      ok: "Your changes are sent on their own, a few seconds after you make them.",
      offline:
        "You can keep working. Changes stay on the phone and are sent when the internet is back.",
      server:
        "The server did not answer. Changes stay on the phone and the app tries again on its own.",
      login:
        "This device's access has ended. Your tasks and changes are still here and will be sent once you sign in again.",
      outdated:
        "This version of the app no longer works with the server. Changes stay here until you update.",
    },
    last: "Last sync: {{when}}",
    never: "Not synced yet",
    now: "Sync now",
    signIn: "Sign in again",
    empty: "Nothing waiting to be sent.",
    waiting: "Waiting to be sent",
    refused: "Not accepted by the server",
    discard: "Discard",
    discardWarning: "The changes made to this item on the phone will be lost.",
    chooseProject: "Choose project",
    lost_one: "A task you changed was deleted on the site.",
    lost_other: "{{count}} tasks you changed were deleted on the site.",
    ops: {
      projectCreate: "Create project",
      projectUpdate: "Change project",
      taskCreate: "Create task",
      taskUpdate: "Edit task",
      taskMove: "Move to {{column}}",
      taskDelete: "Move to trash",
      taskRestore: "Restore from trash",
      taskPurge: "Delete permanently",
    },
  },
  board: {
    actions: "Actions for {{title}}",
    moveUp: "Move up",
    moveDown: "Move down",
    moveTo: "Move to {{column}}",
    colors: "Column colors",
    chooseProject: "Switch project. Current: {{name}}",
  },
  back: "Back",
  days: { yesterday: "yesterday", today: "today", tomorrow: "tomorrow" },
  form: {
    due: "Due date",
    noDate: "No due date",
    noTime: "No time",
    clearDue: "Remove due date",
    clearTime: "Remove time",
    keepEditing: "Keep editing",
    discard: "Discard",
  },
  projects: {
    title: "Projects",
    online: "Deleting a project needs internet.",
  },
  auth: {
    showPassword: "Show password",
    hidePassword: "Hide password",
    read: "Read the privacy notice",
  },
  profile: {
    theme: "Theme",
    system: "System",
    leave: "Sign out and erase from this phone",
    leaveWarning: "The tasks leave this phone and stay in your account.",
    leavePending_one: "{{count}} change has not been sent yet and will be lost.",
    leavePending_other: "{{count}} changes have not been sent yet and will be lost.",
    version: "Version {{version}}",
  },
  errors: {
    app_outdated: "Update the app to continue.",
    session_invalid: "This device's access has ended. Sign in again.",
    device_key_invalid: "This device's access has ended. Sign in again.",
  },
};

const it: Strings = {
  sync: {
    title: "Sincronizzazione",
    status: {
      synced: "Sincronizzato",
      syncing: "Sincronizzazione…",
      pending_one: "{{count}} da inviare",
      pending_other: "{{count}} da inviare",
      refused_one: "{{count}} non accettata",
      refused_other: "{{count}} non accettate",
      offline: "Senza internet",
      server: "Server non disponibile",
      login: "Accedi di nuovo",
      outdated: "Aggiorna l'app",
    },
    explain: {
      ok: "Le modifiche vengono inviate da sole, pochi secondi dopo averle fatte.",
      offline:
        "Puoi continuare. Le modifiche restano sul telefono e vengono inviate quando torna internet.",
      server:
        "Il server non ha risposto. Le modifiche restano sul telefono e l'app riprova da sola.",
      login:
        "L'accesso di questo dispositivo è terminato. Attività e modifiche sono ancora qui e verranno inviate quando accedi di nuovo.",
      outdated:
        "Questa versione dell'app non funziona più con il server. Le modifiche restano qui finché non aggiorni.",
    },
    last: "Ultima sincronizzazione: {{when}}",
    never: "Non ancora sincronizzato",
    now: "Sincronizza ora",
    signIn: "Accedi di nuovo",
    empty: "Niente in attesa di invio.",
    waiting: "In attesa di invio",
    refused: "Non accettate dal server",
    discard: "Scarta",
    discardWarning: "Le modifiche fatte a questo elemento dal telefono andranno perse.",
    chooseProject: "Scegli progetto",
    lost_one: "Un'attività che hai modificato è stata eliminata sul sito.",
    lost_other: "{{count}} attività che hai modificato sono state eliminate sul sito.",
    ops: {
      projectCreate: "Crea progetto",
      projectUpdate: "Modifica progetto",
      taskCreate: "Crea attività",
      taskUpdate: "Modifica attività",
      taskMove: "Sposta in {{column}}",
      taskDelete: "Sposta nel cestino",
      taskRestore: "Ripristina dal cestino",
      taskPurge: "Elimina definitivamente",
    },
  },
  board: {
    actions: "Azioni per {{title}}",
    moveUp: "Sposta su",
    moveDown: "Sposta giù",
    moveTo: "Sposta in {{column}}",
    colors: "Colori delle colonne",
    chooseProject: "Cambia progetto. Attuale: {{name}}",
  },
  back: "Indietro",
  days: { yesterday: "ieri", today: "oggi", tomorrow: "domani" },
  form: {
    due: "Scadenza",
    noDate: "Senza scadenza",
    noTime: "Senza ora",
    clearDue: "Togli la scadenza",
    clearTime: "Togli l'ora",
    keepEditing: "Continua a modificare",
    discard: "Scarta",
  },
  projects: {
    title: "Progetti",
    online: "Per eliminare un progetto serve internet.",
  },
  auth: {
    showPassword: "Mostra password",
    hidePassword: "Nascondi password",
    read: "Leggi l'informativa sulla privacy",
  },
  profile: {
    theme: "Tema",
    system: "Del sistema",
    leave: "Esci e cancella da questo telefono",
    leaveWarning: "Le attività escono da questo telefono e restano nel tuo account.",
    leavePending_one: "{{count}} modifica non è ancora stata inviata e andrà persa.",
    leavePending_other: "{{count}} modifiche non sono ancora state inviate e andranno perse.",
    version: "Versione {{version}}",
  },
  errors: {
    app_outdated: "Aggiorna l'app per continuare.",
    session_invalid: "L'accesso di questo dispositivo è terminato. Accedi di nuovo.",
    device_key_invalid: "L'accesso di questo dispositivo è terminato. Accedi di nuovo.",
  },
};

export const strings = { "pt-BR": pt, "en-US": en, "it-IT": it };
