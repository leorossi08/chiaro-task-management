import { useCallback, useEffect, useRef, useState } from "react";
import { paperPage, type ToPaper } from "@web/features/notes/paperPage";
import { usePaper, type PaperProps } from "./usePaper";

/** The browser preview shows the same page the phone does. */
export function Paper(props: PaperProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [page] = useState(() => paperPage(props.look.background));
  const send = useCallback(
    (message: ToPaper) => frame.current?.contentWindow?.postMessage(JSON.stringify(message), "*"),
    [],
  );
  const receive = usePaper(props, send);
  const latest = useRef(receive);
  useEffect(() => {
    latest.current = receive;
  });
  useEffect(() => {
    const listen = (event: MessageEvent) => {
      if (event.source === frame.current?.contentWindow) latest.current(event.data as string);
    };
    window.addEventListener("message", listen);
    return () => window.removeEventListener("message", listen);
  }, []);
  return (
    <iframe
      ref={frame}
      title="paper"
      sandbox="allow-scripts"
      srcDoc={page}
      style={{ flex: 1, border: 0, width: "100%", height: "100%" }}
    />
  );
}
