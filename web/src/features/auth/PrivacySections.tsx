import { Fragment } from "react";
import { useTranslation } from "react-i18next";

export const PRIVACY_CONTACT_EMAIL = "chiaro-tasks@protonmail.com";

const SECTIONS = ["who", "data", "why", "where", "retention", "rights"] as const;

function withMailLink(text: string) {
  return text.split(PRIVACY_CONTACT_EMAIL).map((part, index) => (
    <Fragment key={index}>
      {index > 0 ? (
        <a
          href={`mailto:${PRIVACY_CONTACT_EMAIL}`}
          className="break-words text-fg underline underline-offset-2"
        >
          {PRIVACY_CONTACT_EMAIL}
        </a>
      ) : null}
      {part}
    </Fragment>
  ));
}

/** The same text in the board, in the public page and in the app. */
export function PrivacySections() {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-4 text-sm text-muted">
      {SECTIONS.map((section) => (
        <section key={section}>
          <h3 className="mb-1 font-semibold text-fg">{t(`privacy.sections.${section}.title`)}</h3>
          <p>{withMailLink(t(`privacy.sections.${section}.body`, { email: PRIVACY_CONTACT_EMAIL }))}</p>
        </section>
      ))}
      <p className="font-mono text-xs">{t("privacy.updatedAt")}</p>
    </div>
  );
}
