import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { clearSharedText, sharedText } from "@/platform/incomingShare";

/** What came from the Share menu becomes a new task, still to be confirmed. */
export default function ShareScreen() {
  const [text] = useState(sharedText);
  useEffect(clearSharedText, []);
  return <Redirect href={text ? { pathname: "/task", params: { shared: text } } : "/"} />;
}
