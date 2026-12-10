"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import {
  credentialsSchema,
  type CredentialsInput,
} from "@stream-kwik/validation";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";

type CredentialsFormProps = {
  mode: "login" | "signup";
};

export function CredentialsForm({ mode }: CredentialsFormProps) {
  const [notice, setNotice] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CredentialsInput>({
    resolver: zodResolver(credentialsSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  function reportNotConnected() {
    setNotice(
      mode === "signup"
        ? "Your details are valid, but account creation is not connected. No account was created."
        : "Your details are valid, but authentication is not connected. You are not signed in.",
    );
  }

  return (
    <form
      className="flex flex-col gap-5"
      noValidate
      onSubmit={handleSubmit(reportNotConnected)}
    >
      <FieldGroup>
        <Field data-invalid={Boolean(errors.email)}>
          <FieldLabel htmlFor={`${mode}-email`}>Email</FieldLabel>
          <Input
            id={`${mode}-email`}
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            aria-invalid={Boolean(errors.email)}
            className="h-12"
            {...register("email")}
          />
          {errors.email && (
            <FieldError errors={[{ message: errors.email.message }]} />
          )}
        </Field>
        <Field data-invalid={Boolean(errors.password)}>
          <FieldLabel htmlFor={`${mode}-password`}>Password</FieldLabel>
          <Input
            id={`${mode}-password`}
            type="password"
            autoComplete={
              mode === "signup" ? "new-password" : "current-password"
            }
            placeholder={
              mode === "signup" ? "Create a password" : "Enter your password"
            }
            aria-invalid={Boolean(errors.password)}
            className="h-12"
            {...register("password")}
          />
          {errors.password ? (
            <FieldError errors={[{ message: errors.password.message }]} />
          ) : (
            <p className="text-sm text-text-secondary">
              At least 8 characters.
            </p>
          )}
        </Field>
      </FieldGroup>
      <Button type="submit" size="lg" className="w-full">
        {mode === "signup" ? "Validate account details" : "Validate sign-in"}
      </Button>
      {notice && (
        <p role="status" aria-live="polite" className="text-sm text-secondary">
          {notice}
        </p>
      )}
    </form>
  );
}
