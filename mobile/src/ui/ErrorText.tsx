import { Text } from "./Text";

export function ErrorText({ children }: { children: string | null }) {
  if (!children) return null;
  return (
    <Text size={14} color="danger" role="alert" aria-live="assertive">
      {children}
    </Text>
  );
}
