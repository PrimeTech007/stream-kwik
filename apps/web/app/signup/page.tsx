import type { Metadata } from "next";
import Link from "next/link";
import { AuthHeader } from "@/components/auth-header";
import { CredentialsForm } from "@/components/credentials-form";

export const metadata: Metadata = {
  title: "Sign up",
};

export default function SignupPage() {
  return (
    <div className="flex min-h-screen flex-col px-4 py-6 sm:px-6">
      <AuthHeader actionHref="/guest" actionLabel="Join as guest" />
      <main className="mx-auto my-auto w-full max-w-md py-10">
        <section className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
          <h1 className="font-heading text-2xl font-semibold text-foreground">
            Create your account
          </h1>
          <p className="mt-2 text-sm leading-6 text-text-secondary">
            Account creation is being connected. You can validate the form, but
            no account will be created yet.
          </p>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled
              className="min-h-11 rounded-lg border border-border px-3 text-sm font-medium text-text-secondary disabled:cursor-not-allowed disabled:opacity-70"
            >
              Google · unavailable
            </button>
            <button
              type="button"
              disabled
              className="min-h-11 rounded-lg border border-border px-3 text-sm font-medium text-text-secondary disabled:cursor-not-allowed disabled:opacity-70"
            >
              Apple · unavailable
            </button>
          </div>
          <div className="my-6 flex items-center gap-3 text-xs text-text-secondary">
            <span className="h-px flex-1 bg-border" aria-hidden="true" />
            or with email
            <span className="h-px flex-1 bg-border" aria-hidden="true" />
          </div>
          <CredentialsForm mode="signup" />
          <p className="mt-6 text-center text-sm text-text-secondary">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-semibold text-primary underline-offset-4 hover:underline"
            >
              Log in
            </Link>
          </p>
        </section>
      </main>
      <footer className="pb-2 text-center text-sm text-on-surface-variant">
        Private rooms · Account and provider services are not connected
      </footer>
    </div>
  );
}
