/** Android opens the app with this address when another app shares something with it. */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  return /^[\w.+-]+:\/\/expo-sharing\b/.test(path) ? "/share" : path;
}
