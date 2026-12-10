import type { Metadata } from "next";
import { MediaCapabilityProbe } from "@/components/media-capability-probe";
import { RoomPageHeader } from "@/components/room-page-header";

export const metadata: Metadata = {
  title: "Browser media capability test",
};

export default function MediaCapabilitiesPage() {
  return (
    <div className="min-h-screen">
      <RoomPageHeader backHref="/" backLabel="Back to home" />
      <main className="mx-auto flex max-w-4xl flex-col gap-8 px-4 py-8 sm:px-6 sm:py-12">
        <header className="flex flex-col gap-3">
          <p className="text-sm font-semibold text-primary">
            BROWSER MEDIA TEST
          </p>
          <h1 className="font-heading text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Check local movie capture
          </h1>
          <p className="max-w-3xl text-base leading-6 text-text-secondary">
            This test plays a video you select on this device and inspects
            browser-captured tracks. It does not upload the file or publish
            anything to LiveKit.
          </p>
        </header>
        <MediaCapabilityProbe />
      </main>
    </div>
  );
}
