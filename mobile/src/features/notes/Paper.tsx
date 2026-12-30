import { useCallback, useRef, useState } from "react";
import { WebView } from "react-native-webview";
import { paperPage, type ToPaper } from "@web/features/notes/paperPage";
import { usePaper, type PaperProps } from "./usePaper";

const ANY_ORIGIN = ["*"];

export function Paper(props: PaperProps) {
  const page = useRef<WebView<object>>(null);
  // A new source would reload the page. A change of theme goes as a message.
  const [source] = useState(() => ({ html: paperPage(props.look.background) }));
  const [reopened, setReopened] = useState(0);
  const send = useCallback(
    (message: ToPaper) => page.current?.injectJavaScript(`receive(${JSON.stringify(message)});true;`),
    [],
  );
  const receive = usePaper(props, send);
  return (
    <WebView<object>
      key={reopened}
      ref={page}
      source={source}
      originWhitelist={ANY_ORIGIN}
      onMessage={(event) => receive(event.nativeEvent.data)}
      onRenderProcessGone={() => setReopened((count) => count + 1)}
      style={{ flex: 1, backgroundColor: props.look.background }}
      overScrollMode="never"
      scrollEnabled={false}
      setSupportMultipleWindows={false}
      domStorageEnabled={false}
      textZoom={100}
    />
  );
}
