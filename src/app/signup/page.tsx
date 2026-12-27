import { AccountForm } from "@/components/auth/account-form";
import { FormLayout } from "@/components/auth/form-layout";

export default function Signup() {
  return (
    <FormLayout title="Create an account">
      <AccountForm mode="signup" />
    </FormLayout>
  );
}
