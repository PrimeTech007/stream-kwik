import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Brand } from "@/components/brand";
import { GuestEntryForm } from "@/components/guest-entry-form";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Guest entry",
};

export default function GuestPage() {
  return (
    <div className="flex min-h-screen flex-col px-4 py-6 sm:px-6">
      <header className="flex items-center justify-between gap-4">
        <Link
          href="/login"
          className={buttonVariants({ variant: "ghost", size: "lg" })}
        >
          <ArrowLeft data-icon="inline-start" />
          Back
        </Link>
        <Brand />
      </header>
      <main className="mx-auto my-auto w-full max-w-md py-10">
        <section className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
          <p className="mb-3 inline-flex rounded-full bg-secondary-container px-3 py-1.5 text-xs font-semibold text-on-secondary-container">
            Guest entry
          </p>
          <h1 className="font-heading text-2xl font-semibold text-foreground">
            Pick your name and avatar
          </h1>
          <p className="mt-2 text-sm leading-6 text-text-secondary">
            Friends will see these details when guest access is connected.
          </p>
          <div className="mt-6">
            <GuestEntryForm />
          </div>
        </section>
      </main>
      <footer className="pb-2 text-center text-sm text-on-surface-variant">
        No room membership is created in this demo.
      </footer>
    </div>
  );
}
