import { Alert, Button, Card, Form, Input, Typography } from "antd";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthApi } from "../api/auth";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../i18n/LocaleProvider";

export function ChangePasswordPage() {
  const { changePassword } = useAuthApi();
  const { session, setSession } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!session || newPassword !== confirmation) {
      setError(t("auth.passwordMismatch"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await changePassword({ currentPassword, newPassword });
      setSession({
        ...session,
        token: result.accessToken,
        mustChangePassword: false,
      });
      navigate(
        session.portal === "supplier"
          ? "/supplier/dashboard"
          : "/buyer/dashboard",
        { replace: true },
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t("auth.passwordChangeFailed"),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-page">
      <Card className="login-card" variant="borderless">
        <Typography.Title level={2}>
          {t("auth.changePasswordTitle")}
        </Typography.Title>
        <Typography.Paragraph>
          {t("auth.changePasswordDescription")}
        </Typography.Paragraph>
        <form className="login-form" onSubmit={(event) => void submit(event)}>
          <Form layout="vertical" component={false}>
            <Form.Item label={t("auth.currentPassword")} required>
              <Input.Password
                autoComplete="current-password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                required
              />
            </Form.Item>
            <Form.Item label={t("auth.newPassword")} required>
              <Input.Password
                autoComplete="new-password"
                minLength={10}
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                required
              />
            </Form.Item>
            <Form.Item label={t("auth.confirmPassword")} required>
              <Input.Password
                autoComplete="new-password"
                minLength={10}
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                required
              />
            </Form.Item>
          </Form>
          {error ? <Alert type="error" message={error} showIcon /> : null}
          <Button
            className="login-submit"
            type="primary"
            htmlType="submit"
            loading={busy}
          >
            {t("auth.changePasswordAction")}
          </Button>
        </form>
      </Card>
    </main>
  );
}
