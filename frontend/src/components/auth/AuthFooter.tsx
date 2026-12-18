import { MailOutlined } from "@ant-design/icons";
import { useI18n } from "../../i18n/LocaleProvider";

export const CONTACT_EMAIL = "ngonhathuy6878@gmail.com";

/** Authentication footer: the support contact line. */
export function AuthFooter() {
  const { t } = useI18n();

  return (
    <footer className="auth-footer">
      <span className="auth-footer-contact">
        <MailOutlined aria-hidden="true" />
        {t("footer.contact")}:{" "}
        <a className="auth-footer-mail" href={`mailto:${CONTACT_EMAIL}`}>
          {CONTACT_EMAIL}
        </a>
      </span>
    </footer>
  );
}
