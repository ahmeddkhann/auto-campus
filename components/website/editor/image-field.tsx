"use client";

import { useId, useState } from "react";
import { ImageIcon } from "lucide-react";

import { uploadWebsiteImage } from "@/actions/website";
import { buttonSecondaryClassName, labelClassName } from "@/components/ui/field";
import {
  SITE_IMAGE_ACCEPT,
  SITE_IMAGE_KINDS,
  checkSiteImage,
  type SiteImageKind,
} from "@/validations/website";

/** Uploads an image as soon as it is picked and reports its public URL. */
export function ImageField({
  kind,
  label,
  hint,
  value,
  onChange,
}: {
  kind: SiteImageKind;
  label: string;
  hint?: string;
  value: string;
  onChange: (url: string) => void;
}) {
  const id = useId();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    const message = checkSiteImage(kind, file);
    setError(message);
    if (message) return;

    const formData = new FormData();
    formData.set("kind", kind);
    formData.set("file", file);
    setUploading(true);
    try {
      const result = await uploadWebsiteImage(formData);
      if ("url" in result) onChange(result.url);
      else setError(result.error);
    } catch {
      setError("Could not upload the image. Check your connection and try again.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <p className={labelClassName}>{label}</p>
      <div className="flex items-center gap-4">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900">
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element -- uploaded to Supabase storage
            <img src={value} alt="" className="h-full w-full object-contain" />
          ) : (
            <ImageIcon className="h-6 w-6" aria-hidden="true" />
          )}
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap gap-2">
            <label
              htmlFor={id}
              className={`${buttonSecondaryClassName} cursor-pointer focus-within:ring-2 focus-within:ring-focus ${
                uploading ? "pointer-events-none opacity-60" : ""
              }`}
            >
              {uploading ? "Uploading..." : value ? "Replace" : "Upload"}
              <span className="sr-only"> {label}</span>
              <input
                id={id}
                type="file"
                accept={SITE_IMAGE_ACCEPT}
                disabled={uploading}
                className="sr-only"
                onChange={(e) => {
                  const file = e.currentTarget.files?.[0];
                  // Lets the same file be picked again after an error.
                  e.currentTarget.value = "";
                  if (file) void upload(file);
                }}
              />
            </label>
            {value && !uploading ? (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  onChange("");
                }}
                className={buttonSecondaryClassName}
              >
                Remove<span className="sr-only"> {label}</span>
              </button>
            ) : null}
          </div>
          <p className="mt-1.5 text-xs text-zinc-500">
            {hint ? `${hint} ` : ""}JPG, PNG or WebP, up to{" "}
            {SITE_IMAGE_KINDS[kind].maxMb} MB.
          </p>
        </div>
      </div>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : null}
    </div>
  );
}
