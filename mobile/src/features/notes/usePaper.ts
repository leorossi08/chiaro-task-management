import { useEffect, useState } from "react";
import type { FromPaper, PaperLook, Tool, ToPaper } from "@web/features/notes/paperPage";
import type { Stroke } from "@web/features/notes/strokes";

export interface PaperProps {
  look: PaperLook;
  tool: Tool;
  /** Whether a finger writes too. */
  finger: boolean;
  strokes: Stroke[];
  /** Changes when the strokes did not come from the sheet, as in an undo. */
  revision: number;
  onAdd: (stroke: Stroke) => void;
  onErase: (ids: string[]) => void;
  onFingerRefused: () => void;
}

/** The talk between the app and the sheet, the same on the phone and in the browser preview. */
export function usePaper(props: PaperProps, send: (message: ToPaper) => void) {
  const { look, tool, finger, strokes, revision } = props;
  /** Counts the times the page opened: Android may close it to free memory. */
  const [opened, setOpened] = useState(0);

  useEffect(() => {
    if (opened) send({ look });
  }, [opened, look, send]);
  useEffect(() => {
    if (opened) send({ tool });
  }, [opened, tool, send]);
  useEffect(() => {
    if (opened) send({ finger });
  }, [opened, finger, send]);
  useEffect(() => {
    if (opened) send({ strokes });
    // The sheet already has what was written on it: sending it back could erase a newer stroke.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, revision, send]);

  return (text: string) => {
    const message = JSON.parse(text) as FromPaper;
    if (message.type === "ready") setOpened((count) => count + 1);
    else if (message.type === "add") props.onAdd(message.stroke);
    else if (message.type === "erase") props.onErase(message.ids);
    else props.onFingerRefused();
  };
}
