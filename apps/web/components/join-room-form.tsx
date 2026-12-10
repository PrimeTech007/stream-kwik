"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { JoinRoomInput } from "@stream-kwik/validation";
import { joinRoomSchema } from "@stream-kwik/validation";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ApiClientError, joinRoom } from "@/lib/api";

export function JoinRoomForm({
  initialRoomCode = "",
}: {
  initialRoomCode?: string;
}) {
  const router = useRouter();
  const [notice, setNotice] = useState("");
  const [isJoining, setIsJoining] = useState(false);
  const submissionInProgress = useRef(false);
  const {
    register,
    trigger,
    getValues,
    formState: { errors },
  } = useForm<JoinRoomInput>({
    resolver: zodResolver(joinRoomSchema),
    defaultValues: {
      roomCode: initialRoomCode,
      displayName: "",
    },
  });

  async function submitJoin() {
    if (submissionInProgress.current) return;
    submissionInProgress.current = true;
    setIsJoining(true);
    setNotice("");
    try {
      if (!(await trigger())) return;
      const values = getValues();
      const { room } = await joinRoom(values.roomCode, {
        displayName: values.displayName,
        avatar: values.avatar ?? "film",
      });
      router.push(`/room/${encodeURIComponent(room.code)}`);
    } catch (error) {
      setNotice(
        error instanceof ApiClientError
          ? error.message
          : "The room could not be joined. Please try again.",
      );
    } finally {
      submissionInProgress.current = false;
      setIsJoining(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <FieldGroup>
        <Field data-invalid={Boolean(errors.roomCode)}>
          <FieldLabel htmlFor="room-code">Room code</FieldLabel>
          <Input
            id="room-code"
            autoCapitalize="characters"
            autoComplete="off"
            placeholder="e.g. KWIK84"
            aria-invalid={Boolean(errors.roomCode)}
            className="font-mono tracking-widest uppercase"
            {...register("roomCode")}
          />
          {errors.roomCode ? (
            <FieldError errors={[{ message: errors.roomCode.message }]} />
          ) : (
            <FieldDescription>
              Enter the code shared by your host.
            </FieldDescription>
          )}
        </Field>

        <Field data-invalid={Boolean(errors.displayName)}>
          <FieldLabel htmlFor="display-name">Your display name</FieldLabel>
          <Input
            id="display-name"
            autoComplete="nickname"
            placeholder="How should friends see you?"
            aria-invalid={Boolean(errors.displayName)}
            {...register("displayName")}
          />
          {errors.displayName && (
            <FieldError errors={[{ message: errors.displayName.message }]} />
          )}
        </Field>
      </FieldGroup>

      <p className="text-sm leading-6 text-text-secondary">
        Your display name is visible to other people in the room.
      </p>
      <Button
        type="button"
        onClick={() => void submitJoin()}
        size="lg"
        className="w-full sm:w-auto"
        disabled={isJoining}
      >
        {isJoining ? "Joining room…" : "Join room"}
      </Button>
      {notice && (
        <p
          role="alert"
          aria-live="assertive"
          className="text-sm text-destructive"
        >
          {notice}
        </p>
      )}
    </div>
  );
}
