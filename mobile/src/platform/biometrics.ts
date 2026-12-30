import * as LocalAuthentication from "expo-local-authentication";

export const biometrics = {
  /** False when the phone has neither a fingerprint nor a PIN. */
  available: async () =>
    (await LocalAuthentication.getEnrolledLevelAsync()) !== LocalAuthentication.SecurityLevel.NONE,
  /** Android's own question, which also takes the phone's PIN. */
  ask: async (promptMessage: string) =>
    (await LocalAuthentication.authenticateAsync({ promptMessage })).success,
};
