export interface Notice {
  id: string;
  at: Date;
  title: string;
  body: string;
  /** The screen to open on a tap. */
  link: string;
  /** Whether it offers to finish or to put off the task. */
  buttons?: boolean;
  channel: "tasks" | "pomodoro";
}

/** The buttons of a task reminder. They work without opening the app. */
export type Button = "finish" | "snooze";

/** "blocked" can only be undone in the phone's settings. */
export type Permission = "granted" | "ask" | "blocked";

export interface NoticeCenter {
  /** The names shown in the phone's settings. */
  nameChannels(names: Record<Notice["channel"], string>): Promise<void>;
  nameButtons(names: Record<Button, string>): Promise<void>;
  /** The signature of each scheduled notice, by id. */
  scheduled(): Promise<Map<string, string>>;
  /** Replaces the one with the same id. */
  schedule(notice: Notice, signature: string): Promise<void>;
  cancel(id: string): Promise<void>;
  /** Takes away one that is on the screen. */
  dismiss(id: string): Promise<void>;
  /** Also takes away the ones already on the screen. */
  clear(): Promise<void>;
  permission(): Promise<Permission>;
  ask(): Promise<Permission>;
  /** Whether Android delivers at the exact minute. */
  exact(): Promise<boolean>;
  askExact(): Promise<void>;
  onTap(listener: (link: string) => void): () => void;
  /** To be called while the app loads, also when Android loads it only to answer a button. */
  onButton(listener: (button: Button, noticeId: string) => Promise<void>): void;
}
