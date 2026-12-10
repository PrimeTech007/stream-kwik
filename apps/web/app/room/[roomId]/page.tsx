import type { Metadata } from "next";
import { RoomLobby } from "@/components/room-lobby";

export const metadata: Metadata = {
  title: "Room setup",
};

export default async function RoomPage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId } = await params;
  return <RoomLobby roomId={roomId} />;
}
