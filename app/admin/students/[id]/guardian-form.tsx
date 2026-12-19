"use client";

import { useActionState, useState } from "react";

import { saveGuardianContact } from "@/actions/students";
import {
  buttonPrimaryClassName,
  cardClassName,
  fieldClassName,
  labelClassName,
} from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import type { ActionState } from "@/lib/utils/action-state";

/** Controlled, so a refused form keeps what was typed. */
export function GuardianForm(saved: {
  studentId: string;
  email: string;
  emailConfirmed: boolean;
  phone: string;
  phoneConfirmed: boolean;
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    saveGuardianContact,
    null
  );
  const [email, setEmail] = useState(saved.email);
  const [emailConfirmed, setEmailConfirmed] = useState(saved.emailConfirmed);
  const [phone, setPhone] = useState(saved.phone);
  const [phoneConfirmed, setPhoneConfirmed] = useState(saved.phoneConfirmed);

  return (
    <form action={formAction} className={`${cardClassName} space-y-4`}>
      <FormAlert error={state?.error} success={state?.success} />
      <input type="hidden" name="student_id" value={saved.studentId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="guardian_email" className={labelClassName}>
            Guardian&apos;s email
          </label>
          <input
            id="guardian_email"
            name="guardian_email"
            type="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setEmailConfirmed(false);
            }}
            className={fieldClassName}
          />
          <Confirmed
            name="email_confirmed"
            checked={emailConfirmed}
            disabled={!email}
            onChange={setEmailConfirmed}
          />
        </div>
        <div>
          <label htmlFor="guardian_phone" className={labelClassName}>
            Guardian&apos;s WhatsApp number
          </label>
          <input
            id="guardian_phone"
            name="guardian_phone"
            type="tel"
            placeholder="+92 300 1234567"
            value={phone}
            onChange={(event) => {
              setPhone(event.target.value);
              setPhoneConfirmed(false);
            }}
            className={fieldClassName}
          />
          <Confirmed
            name="phone_confirmed"
            checked={phoneConfirmed}
            disabled={!phone}
            onChange={setPhoneConfirmed}
          />
        </div>
      </div>
      <button type="submit" disabled={pending} className={buttonPrimaryClassName}>
        {pending ? "Saving..." : "Save contact"}
      </button>
    </form>
  );
}

function Confirmed({
  name,
  checked,
  disabled,
  onChange,
}: {
  name: string;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="mt-2 flex items-center gap-2 text-sm">
      <input
        type="checkbox"
        name={name}
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4"
      />
      Checked: this belongs to the guardian
    </label>
  );
}
