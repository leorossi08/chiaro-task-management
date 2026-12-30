import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "./Text";
import { useColors } from "./theme";

interface Notice {
  text: string;
  undo?: () => void;
}

const Context = createContext<(notice: Notice) => void>(() => {});

export const useToast = () => useContext(Context);

export function ToastProvider({ children }: { children: ReactNode }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [notice, setNotice] = useState<Notice | null>(null);
  const show = useCallback((next: Notice) => setNotice(next), []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), notice.undo ? 6000 : 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  return (
    <Context.Provider value={show}>
      {children}
      {notice ? (
        <View
          role="status"
          aria-live="polite"
          style={{
            position: "absolute",
            left: 16,
            right: 16,
            bottom: insets.bottom + 144,
            flexDirection: "row",
            alignItems: "center",
            borderRadius: 8,
            borderWidth: 1,
            borderColor: colors.lineStrong,
            backgroundColor: colors.surface,
          }}
        >
          <Text size={14} numberOfLines={3} style={{ flex: 1, padding: 14 }}>
            {notice.text}
          </Text>
          {notice.undo ? (
            <Pressable
              role="button"
              onPress={() => {
                notice.undo?.();
                setNotice(null);
              }}
              style={{ minHeight: 48, justifyContent: "center", paddingHorizontal: 16 }}
            >
              <Text size={14} font="semibold">
                {t("common.undo")}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </Context.Provider>
  );
}
