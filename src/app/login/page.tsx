import { AccountForm } from "@/components/auth/account-form";
import { FormLayout } from "@/components/auth/form-layout";

export default function Login() {
  return (
    <FormLayout title="Sign in">
      <AccountForm mode="login" />
    </FormLayout>
  );
}
