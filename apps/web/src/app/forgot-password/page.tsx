import { AuthScaffold } from "@/components/AuthScaffold";
import { ForgotPasswordForm } from "@/components/ForgotPasswordForm";

export const metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <AuthScaffold
      title="Forgot your password?"
      lede="Enter the email on your account and we'll send a reset link."
    >
      <ForgotPasswordForm />
    </AuthScaffold>
  );
}
