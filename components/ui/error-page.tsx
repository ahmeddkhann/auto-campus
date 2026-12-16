"use client";

import { useEffect } from "react";

import { buttonPrimaryClassName } from "@/components/ui/field";
import { MessagePage } from "@/components/ui/message-page";

export type ErrorPageProps = { error: unknown; retry: () => void };

export function ErrorPage({
  error,
  retry,
  homeHref,
  homeLabel,
}: ErrorPageProps & { homeHref?: string; homeLabel?: string }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <MessagePage
      title="Something went wrong"
      text="The page could not be loaded. Please try again in a moment."
      homeHref={homeHref}
      homeLabel={homeLabel}
    >
      <button
        type="button"
        onClick={() => retry()}
        className={buttonPrimaryClassName}
      >
        Try again
      </button>
    </MessagePage>
  );
}
