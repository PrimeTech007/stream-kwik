"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { joinRoomSchema, type JoinRoomInput } from "@stream-kwik/validation";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ApiClientError, joinRoom } from "@/lib/api";

const avatars = [
  { id: "film", label: "Film camera", glyph: "🎥" },
  { id: "popcorn", label: "Popcorn", glyph: "🍿" },
  { id: "star", label: "Star", glyph: "⭐" },
  { id: "sparkles", label: "Sparkles", glyph: "✨" },
] as const;

export function GuestEntryForm() {
  const router = useRouter();
  const [avatar, setAvatar] = useState<(typeof avatars)[number]["id"]>(
    avatars[0].id,
  );
  const [notice, setNotice] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<JoinRoomInput>({
    resolver: zodResolver(joinRoomSchema),
    defaultValues: {
      roomCode: "",
      displayName: "",
    },
  });

  async function submitGuestEntry(values: JoinRoomInput) {
    setNotice("");
    try {
      const { room } = await joinRoom(values.roomCode, {
        displayName: values.displayName,
        avatar,
      });
      router.push(`/room/${encodeURIComponent(room.code)}`);
    } catch (error) {
      setNotice(
        error instanceof ApiClientError
          ? error.message
          : "The room could not be joined. Please try again.",
      );
    }
  }

  return (
    <form
      className="flex flex-col gap-6"
      noValidate
      onSubmit={handleSubmit(submitGuestEntry)}
    >
      <FieldGroup>
        <Field data-invalid={Boolean(errors.roomCode)}>
          <FieldLabel htmlFor="guest-room-code">Room code</FieldLabel>
          <Input
            id="guest-room-code"
            autoCapitalize="characters"
            autoComplete="off"
            placeholder="Enter your room code"
            aria-invalid={Boolean(errors.roomCode)}
            className="h-12 font-mono uppercase tracking-widest"
            {...register("roomCode")}
          />
          {errors.roomCode && (
            <FieldError errors={[{ message: errors.roomCode.message }]} />
          )}
        </Field>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-semibold text-foreground">
            Choose an avatar
          </legend>
          <div
            role="group"
            aria-label="Choose an avatar"
            className="grid grid-cols-4 gap-3"
          >
            {avatars.map(({ id, label, glyph }) => (
              <button
                key={id}
                type="button"
                aria-label={label}
                aria-pressed={avatar === id}
                className={`flex size-14 items-center justify-center rounded-full border text-2xl transition-colors ${
                  avatar === id
                    ? "border-primary bg-primary-container"
                    : "border-border bg-surface hover:border-primary"
                }`}
                onClick={() => setAvatar(id)}
              >
                {glyph}
              </button>
            ))}
          </div>
        </fieldset>
        <Field data-invalid={Boolean(errors.displayName)}>
          <FieldLabel htmlFor="guest-display-name">Display name</FieldLabel>
          <Input
            id="guest-display-name"
            autoComplete="nickname"
            placeholder="e.g. Alex"
            aria-invalid={Boolean(errors.displayName)}
            className="h-12"
            {...register("displayName")}
          />
          {errors.displayName && (
            <FieldError errors={[{ message: errors.displayName.message }]} />
          )}
        </Field>
      </FieldGroup>
      <p className="text-sm leading-6 text-text-secondary">
        No account is needed. Your room access is limited to this session.
      </p>
      <Button
        type="submit"
        size="lg"
        className="w-full"
        disabled={isSubmitting}
      >
        {isSubmitting ? "Joining room…" : "Join room"}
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
    </form>
  );
}
