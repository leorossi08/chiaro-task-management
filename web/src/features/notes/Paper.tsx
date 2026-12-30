import { useCallback, useEffect, useRef, useState } from "react";
import { paperPage, type FromPaper, type PaperLook, type Tool, type ToPaper } from "./paperPage";
import type { Stroke } from "./strokes";

interface PaperProps {
  look: PaperLook;
  tool: Tool;
  /** Whether a finger writes too. */
  finger: boolean;
  strokes: Stroke[];
  /** Changes when the strokes did not come from the sheet, as in an undo. */
  revision: number;
  label: string;
  onAdd: (stroke: Stroke) => void;
  onErase: (ids: string[]) => void;
  onFingerRefused: () => void;
}

/** The same sheet the app shows, isolated in a frame of its own. */
export function Paper(props: PaperProps) {
  const { look, tool, finger, strokes, revision, label } = props;
  const frame = useRef<HTMLIFrameElement>(null);
  const [page] = useState(() => paperPage(look.background));
  const [ready, setReady] = useState(false);
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });

  const send = useCallback(
    (message: ToPaper) => frame.current?.contentWindow?.postMessage(JSON.stringify(message), "*"),
    [],
  );

  useEffect(() => {
    const listen = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow) return;
      const message = JSON.parse(event.data as string) as FromPaper;
      if (message.type === "ready") setReady(true);
      else if (message.type === "add") latest.current.onAdd(message.stroke);
      else if (message.type === "erase") latest.current.onErase(message.ids);
      else latest.current.onFingerRefused();
    };
    window.addEventListener("message", listen);
    return () => window.removeEventListener("message", listen);
  }, []);

  useEffect(() => {
    if (ready) send({ look });
  }, [ready, look, send]);
  useEffect(() => {
    if (ready) send({ tool });
  }, [ready, tool, send]);
  useEffect(() => {
    if (ready) send({ finger });
  }, [ready, finger, send]);
  useEffect(() => {
    if (ready) send({ strokes });
    // The sheet already has what was written on it: sending it back could erase a newer stroke.
  }, [ready, revision, send]);

  return (
    <iframe
      ref={frame}
      title={label}
      sandbox="allow-scripts"
      srcDoc={page}
      className="h-full w-full border-0"
    />
  );
}
