import type { Metadata } from "next";
import { RoomPageHeader } from "@/components/room-page-header";
import { JoinRoomForm } from "@/components/join-room-form";

export const metadata: Metadata = {
  title: "Join a room",
};

export default async function JoinRoomPage({
  searchParams,
}: {
  searchParams: Promise<{ roomCode?: string | string[] }>;
}) {
  const params = await searchParams;
  const initialRoomCode = Array.isArray(params.roomCode)
    ? params.roomCode[0]
    : params.roomCode;

  return (
    <div className="min-h-screen">
      <RoomPageHeader backHref="/" backLabel="Back to home" />
      <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="mb-8">
          <p className="text-sm font-semibold text-secondary">
            JOIN A PRIVATE ROOM
          </p>
          <h1 className="mt-2 font-heading text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Enter your invitation
          </h1>
          <p className="mt-3 max-w-xl text-base leading-6 text-text-secondary">
            Add the room code and a display name to prepare your join request.
          </p>
        </div>
        <section className="rounded-2xl border border-border bg-surface p-5 sm:p-8">
          <JoinRoomForm initialRoomCode={initialRoomCode} />
        </section>
      </main>
    </div>
  );
}
