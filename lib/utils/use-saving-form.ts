"use client";

import { startTransition, useActionState, useRef } from "react";
import { requestFormReset } from "react-dom";

import { toast } from "@/components/ui/toaster";
import type { ActionState } from "@/lib/utils/action-state";

/**
 * A form that keeps what was typed when the save is refused. React empties a
 * form after every `action`, also after an error, so this sends it by hand and
 * empties it only when it was saved.
 *
 * Use it as `<form {...formProps}>`.
 */
export function useSavingForm(
  action: (previous: ActionState, formData: FormData) => Promise<ActionState>
) {
  const form = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(
    async (previous: ActionState, formData: FormData) => {
      const result = await action(previous, formData);
      const element = form.current;
      if (element && !result?.error) {
        startTransition(() => requestFormReset(element));
      }
      // The message in a long form can be out of sight.
      if (result?.success) toast(result.success);
      return result;
    },
    null as ActionState
  );
  const formProps = {
    ref: form,
    onSubmit: (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const { submitter } = event.nativeEvent as SubmitEvent;
      const formData = new FormData(event.currentTarget, submitter);
      startTransition(() => formAction(formData));
    },
  };
  return [state, formProps, pending] as const;
}
