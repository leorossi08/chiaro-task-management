import { expect, it } from "vitest";
import type { Snooze } from "@/data/types";
import type { Notice, NoticeCenter } from "@/platform/notice";
import { task } from "@/test/fakeApi";
import { applyReminders, planReminders, reminderTimes, taskOfNotice } from "./plan";

const now = new Date(2027, 0, 13, 10);
const at = (...date: [number, number, number, number, number]) => new Date(...date);
const due = (...date: [number, number, number, number, number]) => at(...date).toISOString();

function plan(
  tasks: ReturnType<typeof task>[],
  chosen: [string, number[]][] = [],
  more: { snoozed?: Map<string, Snooze>; hidden?: string } = {},
) {
  const own = new Map(chosen);
  return planReminders({
    tasks: tasks.map((entry) => ({ ...entry, reminders: own.get(entry.id) ?? null })),
    usual: [0],
    snoozed: more.snoozed ?? new Map(),
    hidden: more.hidden ?? null,
    now,
    describe: () => "details",
  });
}

it("counts back from the hour", () => {
  const dueAt = due(2027, 0, 14, 15, 30);
  expect(reminderTimes(dueAt, [])).toEqual([]);
  expect(reminderTimes(dueAt, [0, 10, 2880])).toEqual([
    at(2027, 0, 14, 15, 30),
    at(2027, 0, 14, 15, 20),
    at(2027, 0, 12, 15, 30),
  ]);
});

it("warns in the morning when there is no hour, once for each day", () => {
  const dueAt = due(2027, 0, 14, 23, 59);
  expect(reminderTimes(dueAt, [0, 10, 60, 1440])).toEqual([
    at(2027, 0, 14, 9, 0),
    at(2027, 0, 13, 9, 0),
  ]);
});

it("warns once for each reminder, and keeps the ones that come first", () => {
  const due_at = due(2027, 0, 14, 15, 0);
  const planned = plan([task({ id: "a", due_at })], [["a", [0, 10, 60, 2880]]]);
  expect(planned.map((notice) => notice.at)).toEqual([
    at(2027, 0, 14, 14, 0),
    at(2027, 0, 14, 14, 50),
    at(2027, 0, 14, 15, 0),
  ]);
  expect(new Set(planned.map(({ id }) => id)).size).toBe(3);
  expect(planned.map(({ id }) => taskOfNotice(id))).toEqual(["a", "a", "a"]);

  const many = Array.from({ length: 450 }, (_, i) => task({ id: `t${i}`, due_at }));
  const soon = task({ id: "soon", due_at: due(2027, 0, 13, 11, 0) });
  const kept = plan([...many, soon]);
  expect([kept.length, taskOfNotice(kept[0]!.id)]).toEqual([400, "soon"]);
});

it("plans only what is still ahead and open", () => {
  const due_at = due(2027, 0, 14, 15, 0);
  const planned = plan(
    [
      task({ id: "usual", due_at }),
      task({ id: "own", due_at }),
      task({ id: "off", due_at }),
      task({ id: "done", due_at, status: "done" }),
      task({ id: "trash", due_at, deleted_at: due_at }),
      task({ id: "past", due_at: due(2027, 0, 13, 9, 0) }),
      task({ id: "none" }),
    ],
    [
      ["own", [60]],
      ["off", []],
    ],
  );
  expect(planned.map((notice) => [taskOfNotice(notice.id), notice.at.getHours()])).toEqual([
    ["own", 14],
    ["usual", 15],
  ]);
});

it("keeps a snoozed reminder until it is due, unless the due date changes", () => {
  const due_at = due(2027, 0, 13, 9, 30);
  const snoozed = (until: string) => ({ snoozed: new Map([["a", { due_at, until }]]) });
  const later = snoozed(due(2027, 0, 13, 10, 30));
  expect(plan([task({ id: "a", due_at })], [], later).map(({ at }) => at)).toEqual([
    at(2027, 0, 13, 10, 30),
  ]);
  expect(plan([task({ id: "a", due_at })], [], snoozed(due(2027, 0, 13, 9, 59)))).toEqual([]);
  expect(plan([task({ id: "a", due_at })], [["a", []]], later)).toEqual([]);
  const moved = task({ id: "a", due_at: due(2027, 0, 20, 9, 0) });
  expect(plan([moved], [], later)[0]?.at).toEqual(at(2027, 0, 20, 9, 0));
});

it("says nothing about the task while the app is locked", () => {
  const secret = task({ id: "a", title: "Exame", due_at: due(2027, 0, 14, 9, 0) });
  const [shown] = plan([secret]);
  expect(shown).toMatchObject({ title: "Exame", body: "details", buttons: true });
  const [hidden] = plan([secret], [], { hidden: "Uma tarefa tem prazo." });
  expect(hidden).toMatchObject({ title: "Chiaro", body: "Uma tarefa tem prazo.", buttons: false });
});

it("touches only what changed, and never the pomodoro", async () => {
  const log: string[] = [];
  const pending = new Map([["pomodoro", ""]]);
  const center = {
    scheduled: async () => new Map(pending),
    async schedule({ id }: Notice, signature: string) {
      pending.set(id, signature);
      log.push(`+${taskOfNotice(id)}`);
    },
    async cancel(id: string) {
      pending.delete(id);
      log.push(`-${taskOfNotice(id)}`);
    },
  } as unknown as NoticeCenter;
  const a = task({ id: "a", due_at: due(2027, 0, 14, 15, 0) });
  const b = task({ id: "b", due_at: due(2027, 0, 14, 16, 0) });
  await applyReminders(center, plan([a, b]));
  await applyReminders(center, plan([a, b]));
  await applyReminders(center, plan([{ ...a, title: "Outro" }]));
  expect(log).toEqual(["+a", "+b", "-b", "+a"]);
  expect([...pending.keys()].map((id) => taskOfNotice(id) || id)).toEqual(["pomodoro", "a"]);
});
