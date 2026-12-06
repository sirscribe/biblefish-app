import { AuthScaffold } from "@/components/AuthScaffold";
import { ResetPasswordForm } from "@/components/ResetPasswordForm";

export const metadata = { title: "Reset password" };

export default function ResetPasswordPage() {
  return (
    <AuthScaffold title="Choose a new password">
      <ResetPasswordForm />
    </AuthScaffold>
  );
}
