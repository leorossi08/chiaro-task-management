import { File, FileMode } from "expo-file-system";
import { ResultCode, startActivityAsync } from "expo-intent-launcher";

/**
 * Android asks where to keep the file, and the app writes straight there: no permission and no
 * copy left inside the app. False when the person gives up.
 */
export async function saveFile(
  name: string,
  text: string,
  type = "application/json",
): Promise<boolean> {
  const { resultCode, data } = await startActivityAsync("android.intent.action.CREATE_DOCUMENT", {
    category: "android.intent.category.OPENABLE",
    type,
    extra: { "android.intent.extra.TITLE": name },
  });
  if (resultCode !== ResultCode.Success || !data) return false;
  const file = new File(data);
  // Writing over a longer file would leave the end of the old one.
  if (file.size > 0) file.open(FileMode.Truncate).close();
  file.write(text);
  return true;
}
