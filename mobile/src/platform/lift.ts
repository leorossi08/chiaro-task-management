import { AndroidHaptics, performAndroidHapticsAsync } from "expo-haptics";

/** The phone's own long-press feedback, which follows the choice made in its settings. */
export const onLift = () =>
  void performAndroidHapticsAsync(AndroidHaptics.Long_Press).catch(() => undefined);
