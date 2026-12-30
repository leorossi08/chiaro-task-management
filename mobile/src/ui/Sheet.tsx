import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "./Text";
import { useColors } from "./theme";

interface SheetProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** A panel that comes up from the bottom, within reach of the thumb. */
export function Sheet({ open, title, onClose, children }: SheetProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  return (
    <Modal
      visible={open}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable
          aria-label={t("common.close")}
          onPress={onClose}
          style={{ position: "absolute", inset: 0, backgroundColor: "#000000b3" }}
        />
        <View
          style={{
            maxHeight: "85%",
            borderTopLeftRadius: 14,
            borderTopRightRadius: 14,
            borderWidth: 1,
            borderBottomWidth: 0,
            borderColor: colors.line,
            backgroundColor: colors.bg,
          }}
        >
          <View
            style={{
              alignSelf: "center",
              width: 40,
              height: 4,
              marginTop: 10,
              borderRadius: 2,
              backgroundColor: colors.lineStrong,
            }}
          />
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: insets.bottom + 16 }}
          >
            <Text role="heading" size={18} font="semibold" numberOfLines={2}>
              {title}
            </Text>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
