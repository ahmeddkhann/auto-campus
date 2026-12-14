"use client";

import { useEffect, useState } from "react";

import { Avatar } from "@/components/ui/avatar";
import { fieldClassName, labelClassName } from "@/components/ui/field";
import { AVATAR_ACCEPT, checkAvatarFile } from "@/validations/avatar";

/**
 * Photo picker for forms. Submits `avatar` (file) and `remove_avatar` ("on").
 * The server action decides what to store; an empty picker keeps the photo.
 */
export function AvatarField({
  name,
  currentUrl,
  label = "Photo",
}: {
  name: string;
  currentUrl?: string | null;
  label?: string;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const [remove, setRemove] = useState(false);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const shown = remove ? null : preview ?? currentUrl ?? null;

  return (
    <div>
      <label htmlFor="avatar" className={labelClassName}>
        {label}
      </label>
      <div className="flex items-center gap-4">
        <Avatar name={name || "?"} src={shown} size={56} />
        <div className="min-w-0 flex-1 space-y-2">
          <input
            id="avatar"
            name="avatar"
            type="file"
            accept={AVATAR_ACCEPT}
            aria-describedby="avatar-hint"
            onChange={(e) => {
              const input = e.currentTarget;
              const file = input.files?.[0];
              const message = file ? checkAvatarFile(file) : null;
              input.setCustomValidity(message ?? "");
              if (message) input.reportValidity();
              setPreview(file && !message ? URL.createObjectURL(file) : null);
              if (file) setRemove(false);
            }}
            className={fieldClassName}
          />
          <p id="avatar-hint" className="text-xs text-zinc-500">
            JPG, PNG or WebP, up to 2 MB.
          </p>
          {currentUrl ? (
            <label className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-300">
              <input
                type="checkbox"
                name="remove_avatar"
                checked={remove}
                onChange={(e) => setRemove(e.currentTarget.checked)}
              />
              Remove current photo
            </label>
          ) : null}
        </div>
      </div>
    </div>
  );
}
