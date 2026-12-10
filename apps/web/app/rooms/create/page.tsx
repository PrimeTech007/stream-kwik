import type { Metadata } from "next";
import { RoomPageHeader } from "@/components/room-page-header";
import { CreateRoomForm } from "@/components/create-room-form";

export const metadata: Metadata = {
  title: "Create a room",
};

export default function CreateRoomPage() {
  return (
    <div className="min-h-screen">
      <RoomPageHeader backHref="/" backLabel="Back to home" />
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="mb-8">
          <p className="text-sm font-semibold text-primary">
            PRIVATE WATCH ROOM
          </p>
          <h1 className="mt-2 font-heading text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Set up your room
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-6 text-text-secondary">
            Choose the room details and playback permissions before inviting
            friends.
          </p>
        </div>
        <section className="rounded-2xl border border-border bg-surface p-5 sm:p-8">
          <CreateRoomForm />
        </section>
      </main>
    </div>
  );
}
