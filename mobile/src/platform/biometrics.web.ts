/** The browser preview has no fingerprint. Tests change these answers. */
const answers = { available: true, ask: true };
Object.assign(globalThis, { chiaroBiometrics: answers });

export const biometrics = {
  available: async () => answers.available,
  ask: async (_promptMessage: string) => answers.ask,
};
