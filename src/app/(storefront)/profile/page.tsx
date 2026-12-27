import Link from "next/link";
import { ProfileForm } from "@/components/auth/profile-form";
import { PageHeading } from "@/components/storefront/page-heading";
import { Button } from "@/components/ui/button";
import { readProfile } from "@/lib/auth/accounts";
import { requireWebActor } from "@/lib/auth/web-session";

export default async function ProfilePage() {
  const { db, actor } = await requireWebActor();
  const profile = await readProfile(db, actor);
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-8 lg:py-11">
      <PageHeading
        title="Your profile"
        description="Manage your account, delivery details and food preferences."
        action={
          <Button variant="outline" asChild>
            <Link href="/onboarding">Set delivery location</Link>
          </Button>
        }
      />
      <div className="rounded-2xl border border-border bg-card p-5 sm:p-8">
        <ProfileForm profile={profile} />
      </div>
    </div>
  );
}
