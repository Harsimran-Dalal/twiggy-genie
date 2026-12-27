import { deliveredMemory } from "@/lib/commerce/preference-memory";
import { inr } from "@/lib/commerce/presentation";
import { ProfileForm } from "@/components/auth/profile-form";
import { PageHeading } from "@/components/storefront/page-heading";
import { readProfile } from "@/lib/auth/accounts";
import { requireWebActor } from "@/lib/auth/web-session";

export default async function PreferencesPage() {
  const { db, actor } = await requireWebActor();
  const [profile, memory] = await Promise.all([
    readProfile(db, actor),
    deliveredMemory(db, actor),
  ]);
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-8 lg:py-11">
      <PageHeading
        title="Food preferences"
        description="Genie uses these preferences when it searches, recommends dishes, and checks your order."
      />
      <div className="rounded-2xl border border-border bg-card p-5 sm:p-8">
        <ProfileForm profile={profile} preferences />
      </div>
      <section
        className="mt-5 rounded-2xl border border-border bg-card p-5 sm:p-8"
        aria-labelledby="learned-preferences"
      >
        <h2 className="font-semibold" id="learned-preferences">
          From delivered orders
        </h2>
        {memory.typicalBudgetInr === null ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Genie can learn your usual after your first delivered order.
          </p>
        ) : (
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
            <div>
              <dt>Typical order spend</dt>
              <dd className="font-semibold">
                {inr.format(memory.typicalBudgetInr)}
              </dd>
            </div>
            <div>
              <dt>Frequently ordered cuisines</dt>
              <dd className="font-semibold">
                {memory.cuisines.slice(0, 3).join(", ")}
              </dd>
            </div>
            {memory.typicalSpice !== null && (
              <div>
                <dt>Average spice level</dt>
                <dd className="font-semibold">
                  {memory.typicalSpice.toFixed(1)} / 5
                </dd>
              </div>
            )}
          </dl>
        )}
      </section>
    </div>
  );
}
