"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type {
  CreateRoomInput,
  CreateRoomSettings,
} from "@stream-kwik/validation";
import { createRoomSchema } from "@stream-kwik/validation";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ApiClientError, createRoom } from "@/lib/api";

const participantLimits = [2, 3, 4, 5, 6] as const;
const playbackPermissions = [
  {
    value: "host",
    label: "Host only",
    description: "Only the host can control playback.",
  },
  {
    value: "all",
    label: "Everyone",
    description: "Every participant can control playback.",
  },
] as const;

export function CreateRoomForm() {
  const router = useRouter();
  const [notice, setNotice] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateRoomInput, undefined, CreateRoomSettings>({
    resolver: zodResolver(createRoomSchema),
    defaultValues: {
      name: "",
      privacy: "private",
      participantLimit: 6,
      playbackPermission: "host",
    },
  });

  async function submitRoom(values: CreateRoomSettings) {
    setNotice("");
    try {
      const { room } = await createRoom(values);
      router.push(`/room/${encodeURIComponent(room.code)}`);
    } catch (error) {
      setNotice(
        error instanceof ApiClientError
          ? error.message
          : "The room could not be created. Please try again.",
      );
    }
  }

  return (
    <form
      className="flex flex-col gap-6"
      noValidate
      onSubmit={handleSubmit(submitRoom)}
    >
      <FieldGroup>
        <Field data-invalid={Boolean(errors.name)}>
          <FieldLabel htmlFor="room-name">Room name</FieldLabel>
          <Input
            id="room-name"
            autoComplete="off"
            placeholder="Friday night cinema"
            aria-invalid={Boolean(errors.name)}
            {...register("name")}
          />
          {errors.name ? (
            <FieldError errors={[{ message: errors.name.message }]} />
          ) : (
            <FieldDescription>
              Keep it short and recognizable to your guests.
            </FieldDescription>
          )}
        </Field>

        <FieldSet>
          <FieldLegend>Maximum participants</FieldLegend>
          <FieldDescription>The limit includes the host.</FieldDescription>
          <div className="grid grid-cols-4 gap-2">
            {participantLimits.map((limit) => (
              <label
                key={limit}
                className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-surface px-2 text-sm font-medium has-checked:border-primary has-checked:bg-primary-container has-checked:text-on-primary-container"
              >
                <input
                  type="radio"
                  value={limit}
                  className="accent-primary"
                  aria-label={`${limit} participants`}
                  {...register("participantLimit", { valueAsNumber: true })}
                />
                <span>{limit}</span>
              </label>
            ))}
          </div>
          {errors.participantLimit && (
            <FieldError
              errors={[{ message: errors.participantLimit.message }]}
            />
          )}
        </FieldSet>

        <FieldSet>
          <FieldLegend>Playback controls</FieldLegend>
          <div className="grid gap-3 sm:grid-cols-2">
            {playbackPermissions.map(({ value, label, description }) => (
              <label
                key={value}
                className="flex min-h-20 cursor-pointer items-start gap-3 rounded-xl border border-border bg-surface p-4 has-checked:border-primary has-checked:bg-primary-container/60"
              >
                <input
                  type="radio"
                  value={value}
                  className="mt-1 accent-primary"
                  {...register("playbackPermission")}
                />
                <span className="flex flex-col gap-1">
                  <span className="text-sm font-semibold text-foreground">
                    {label}
                  </span>
                  <span className="text-sm leading-5 text-text-secondary">
                    {description}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </FieldSet>
      </FieldGroup>

      <p className="text-sm leading-6 text-text-secondary">
        Rooms are temporary and close automatically after their expiry time.
      </p>
      <Button
        type="submit"
        size="lg"
        className="w-full sm:w-auto"
        disabled={isSubmitting}
      >
        {isSubmitting ? "Creating room…" : "Create room"}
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
