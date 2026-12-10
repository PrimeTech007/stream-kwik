import type { Metadata } from "next";
import Link from "next/link";
import { AuthHeader } from "@/components/auth-header";
import { CredentialsForm } from "@/components/credentials-form";

export const metadata: Metadata = {
  title: "Log in",
};

export default function LoginPage() {
  return (
    <div className="flex min-h-screen flex-col px-4 py-6 sm:px-6">
      <AuthHeader />
      <main className="mx-auto my-auto w-full max-w-md py-10">
        <section className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
          <h1 className="font-heading text-2xl font-semibold text-foreground">
            Welcome back
          </h1>
          <p className="mt-2 text-sm leading-6 text-text-secondary">
            Log in to access your watch rooms and invitations.
          </p>
          <div className="mt-6">
            <CredentialsForm mode="login" />
          </div>
          <div className="my-6 flex items-center gap-3 text-xs text-text-secondary">
            <span className="h-px flex-1 bg-border" aria-hidden="true" />
            or
            <span className="h-px flex-1 bg-border" aria-hidden="true" />
          </div>
          <Link
            href="/guest"
            className="inline-flex min-h-12 w-full items-center justify-center rounded-lg border border-border px-4 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
          >
            Continue as guest
          </Link>
          <p className="mt-6 text-center text-sm text-text-secondary">
            New to Stream Kwik?{" "}
            <Link
              href="/signup"
              className="font-semibold text-primary underline-offset-4 hover:underline"
            >
              Sign up
            </Link>
          </p>
        </section>
      </main>
      <footer className="pb-2 text-center text-sm text-on-surface-variant">
        Light-first cinema · Built for shared viewing
      </footer>
    </div>
  );
}
