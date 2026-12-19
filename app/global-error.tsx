"use client";

import { ErrorPage, type ErrorPageProps } from "@/components/ui/error-page";

import "./globals.css";

/** The last safety net, for when even the page frame could not be drawn. */
export default function GlobalError(props: ErrorPageProps) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col">
        <title>Something went wrong</title>
        <ErrorPage {...props} />
      </body>
    </html>
  );
}
