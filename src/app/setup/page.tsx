import { redirect } from "next/navigation";
import { setupAction } from "@/app/actions/auth";
import { AuthForm } from "@/components/AuthForm";
import { IconPlay } from "@/components/icons";
import { hasAnyUser } from "@/lib/auth";

// Must check the database on every request, not once at build time.
export const dynamic = "force-dynamic";

export default async function SetupPage() {
  if (await hasAnyUser()) redirect("/login");
  return (
    <main className="flex min-h-screen items-center justify-center bg-panel p-6">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex size-7 items-center justify-center rounded-[7px] bg-ink text-white">
            <IconPlay size={14} />
          </span>
          <span className="text-[15px] font-semibold">Reel CRM</span>
        </div>
        <div className="card p-7 shadow-[0_1px_3px_rgba(24,24,27,0.06)]">
          <h1 className="m-0 text-xl font-semibold tracking-[-0.015em]">Set up Reel CRM</h1>
          <p className="mt-1 mb-6 text-sm text-muted">
            Create the first Admin account. You can add the rest of the team from Settings.
          </p>
          <AuthForm action={setupAction} submitLabel="Create Admin account" showName />
        </div>
      </div>
    </main>
  );
}
