import { setAccountActive } from "@/actions/accounts";
import { isSwitchedOff } from "@/lib/auth/access";
import { ConfirmButton } from "@/components/ui/confirm-button";

type Person = { id: string; full_name: string; is_active?: boolean };

/** Stops a teacher or admin from signing in, or lets them in again. */
export function AccountSwitch({
  person,
  detail,
}: {
  person: Person;
  detail: string;
}) {
  const off = isSwitchedOff(person);
  return (
    <ConfirmButton
      action={setAccountActive}
      fields={{ id: person.id, active: off ? "yes" : "no" }}
      label={off ? "Switch on" : "Switch off"}
      question={`Switch ${off ? "on" : "off"} ${person.full_name}?`}
      detail={off ? "They can sign in again with the same email and password." : detail}
      danger={!off}
    />
  );
}

export function OffBadge({ person }: { person: { is_active?: boolean } }) {
  if (!isSwitchedOff(person)) return null;
  return (
    <span className="ml-2 whitespace-nowrap rounded-full bg-zinc-200 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
      Switched off
    </span>
  );
}
