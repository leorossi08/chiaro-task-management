import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { LanguageToggle } from "../../shared/i18n/LanguageToggle";
import { Logo } from "../../shared/ui/Logo";
import { PRIVACY_CONTACT_EMAIL, PrivacySections } from "../auth/PrivacySections";

const LINK = "text-fg underline underline-offset-4";

function PublicPage({ title, links, children }: { title: string; links: ReactNode; children: ReactNode }) {
  const { t } = useTranslation();

  return (
    <div className="min-h-[100dvh] bg-bg text-fg">
      <header className="flex h-14 items-center justify-between border-b border-line px-4 sm:px-6">
        <a href="/" aria-label={t("publicPages.openBoard")}>
          <Logo />
        </a>
        <LanguageToggle />
      </header>
      <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {children}
        <nav className="flex flex-wrap gap-x-6 gap-y-3 border-t border-line pt-6 text-sm">
          {links}
          <a className={LINK} href="/">
            {t("publicPages.openBoard")}
          </a>
        </nav>
      </main>
    </div>
  );
}

export function PrivacyPage() {
  const { t } = useTranslation();

  return (
    <PublicPage
      title={t("publicPages.privacyTitle")}
      links={
        <a className={LINK} href="/excluir-conta/">
          {t("publicPages.howToDelete")}
        </a>
      }
    >
      <PrivacySections />
    </PublicPage>
  );
}

export function DeletionPage() {
  const { t } = useTranslation();

  return (
    <PublicPage
      title={t("publicPages.deletionTitle")}
      links={
        <a className={LINK} href="/privacidade/">
          {t("publicPages.readPrivacy")}
        </a>
      }
    >
      <div className="flex flex-col gap-5 text-sm text-muted">
        <p>{t("publicPages.deletion.intro")}</p>
        <section>
          <h2 className="mb-1 font-semibold text-fg">{t("publicPages.deletion.site.title")}</h2>
          <ol className="list-decimal pl-5">
            {(["step1", "step2", "step3"] as const).map((step) => (
              <li key={step}>{t(`publicPages.deletion.site.${step}`)}</li>
            ))}
          </ol>
        </section>
        {(["email", "removed", "kept", "partial"] as const).map((section) => (
          <section key={section}>
            <h2 className="mb-1 font-semibold text-fg">
              {t(`publicPages.deletion.${section}.title`)}
            </h2>
            <p>{t(`publicPages.deletion.${section}.body`, { email: PRIVACY_CONTACT_EMAIL })}</p>
          </section>
        ))}
      </div>
    </PublicPage>
  );
}
