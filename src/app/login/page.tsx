import { redirect } from "next/navigation";
import { loginAction } from "@/app/actions/auth";
import { AuthForm } from "@/components/AuthForm";
import { IconPlay } from "@/components/icons";
import { getCurrentUser, hasAnyUser } from "@/lib/auth";

// Must check the database on every request, not once at build time.
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (!(await hasAnyUser())) redirect("/setup");
  if (await getCurrentUser()) redirect("/");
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
          <h1 className="m-0 text-xl font-semibold tracking-[-0.015em]">Sign in</h1>
          <p className="mt-1 mb-6 text-sm text-muted">Use the email and password your Admin gave you.</p>
          <AuthForm action={loginAction} submitLabel="Sign in" />
        </div>
        <p className="m-0 text-center text-[13px] text-subtle">No account yet? Ask an Admin to add you in Settings.</p>
      </div>
    </main>
  );
}
