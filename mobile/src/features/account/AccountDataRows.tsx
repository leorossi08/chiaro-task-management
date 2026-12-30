import { useRouter } from "expo-router";
import Download from "lucide-react-native/icons/download";
import UserX from "lucide-react-native/icons/user-x";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { session } from "@/currentSession";
import { saveFile } from "@/platform/saveFile";
import { Button, Row } from "@/ui/Button";
import { ApiError } from "@/sync/api";
import { ErrorText } from "@/ui/ErrorText";
import { PasswordField } from "@/ui/PasswordField";
import { Sheet } from "@/ui/Sheet";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { useAccount } from "./AccountProvider";
import { CodeField } from "./CodeField";
import { exportData } from "./exportData";
import { useRequest } from "./useRequest";

const FILE_NAME = "chiaro-data.json";

function useDownload() {
  const { t } = useTranslation();
  const account = useAccount();
  const { busy, error, run } = useRequest();
  const [saved, setSaved] = useState<string | null>(null);

  async function download() {
    setSaved(null);
    await run(async () => {
      const { text, leftOut } = await exportData(account);
      if (!(await saveFile(FILE_NAME, text))) return;
      setSaved(
        leftOut > 0
          ? t("mobile.data.savedWithout", { count: leftOut })
          : t("mobile.data.saved"),
      );
    });
  }

  return { busy, error, saved, download };
}

export function DownloadDataRow() {
  const { t } = useTranslation();
  const router = useRouter();
  const { needsLogin } = useAccount();
  const { busy, error, saved, download } = useDownload();
  return (
    <>
      <Row
        icon={Download}
        label={t("privacy.export")}
        detail={busy ? t("mobile.data.preparing") : undefined}
        disabled={busy}
        onPress={() => (needsLogin ? router.push("/reconnect") : void download())}
      />
      <View style={{ paddingHorizontal: 12 }}>
        <DownloadResult error={error} saved={saved} />
      </View>
    </>
  );
}

function DownloadResult({ error, saved }: { error: string | null; saved: string | null }) {
  return (
    <>
      <ErrorText>{error}</ErrorText>
      {saved ? (
        <Text size={14} color="muted" role="status" aria-live="polite">
          {saved}
        </Text>
      ) : null}
    </>
  );
}

export function DeleteAccountRow() {
  const { t } = useTranslation();
  const router = useRouter();
  const { needsLogin } = useAccount();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Row
        icon={UserX}
        danger
        label={t("privacy.deleteAccount")}
        onPress={() => (needsLogin ? router.push("/reconnect") : setOpen(true))}
      />
      {/* Mounted only while open, so that a typed password does not stay behind. */}
      {open ? <DeleteAccountSheet onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function DeleteAccountSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const showToast = useToast();
  const [password, setPassword] = useState("");
  const [needsCode, setNeedsCode] = useState(false);
  const [code, setCode] = useState("");
  const file = useDownload();
  const { busy, error, run } = useRequest();

  async function confirm() {
    if (busy || !password) return;
    const done = await run(async () => {
      try {
        await session.deleteAccount(password, needsCode ? code : undefined);
      } catch (err) {
        if (err instanceof ApiError && err.code === "mfa_code_required") setNeedsCode(true);
        throw err;
      }
    });
    if (done) showToast({ text: t("mobile.data.deleted") });
  }

  return (
    <Sheet open title={t("privacy.deleteAccount")} onClose={() => (busy ? undefined : onClose())}>
      <Text color="danger">{t("privacy.deleteWarning")}</Text>
      <Text size={14} color="muted">
        {t("mobile.data.copies")}
      </Text>
      <Button
        label={t("privacy.export")}
        loading={file.busy}
        disabled={busy}
        onPress={() => void file.download()}
      />
      <DownloadResult error={file.error} saved={file.saved} />
      <PasswordField
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={() => void confirm()}
      />
      {needsCode ? <CodeField value={code} onChange={setCode} onSubmit={() => void confirm()} /> : null}
      <ErrorText>{error}</ErrorText>
      <Button
        variant="danger"
        label={t("privacy.deleteConfirm")}
        loading={busy}
        disabled={!password || (needsCode && !code) || file.busy}
        onPress={() => void confirm()}
      />
      <Button label={t("common.cancel")} disabled={busy} onPress={onClose} />
    </Sheet>
  );
}
