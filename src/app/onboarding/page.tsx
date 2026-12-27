import { FormLayout } from "@/components/auth/form-layout";
import { OnboardingForm } from "@/components/auth/onboarding-form";
import { readProfile } from "@/lib/auth/accounts";
import { requireWebActor } from "@/lib/auth/web-session";

export default async function OnboardingPage() {
  const { db, actor } = await requireWebActor();
  return (
    <FormLayout title="Set your delivery location">
      <p className="mb-6 text-sm leading-relaxed text-muted-foreground">
        Genie uses your coordinates to estimate delivery time. For the
        simulator, you can use your city center.
      </p>
      <OnboardingForm profile={await readProfile(db, actor)} />
    </FormLayout>
  );
}
