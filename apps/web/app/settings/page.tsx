import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Settings2 } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Settings",
};

export default function SettingsPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col justify-center gap-6 px-4 py-10 sm:px-6">
      <h1 className="sr-only">Settings</h1>
      <Card className="shadow-none">
        <CardHeader>
          <span className="mb-2 inline-flex size-12 items-center justify-center rounded-full bg-primary-container text-primary">
            <Settings2 aria-hidden="true" className="size-5" />
          </span>
          <CardTitle className="font-heading text-2xl">
            Settings are being built
          </CardTitle>
          <CardDescription className="max-w-xl text-sm leading-6">
            Audio devices, playback preferences, and appearance settings will
            appear here when their device and persistence integrations are
            ready. No preferences are changed on this preview screen.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link
            href="/dashboard"
            className={buttonVariants({ variant: "outline", size: "lg" })}
          >
            <ArrowLeft data-icon="inline-start" />
            Back to dashboard
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}
