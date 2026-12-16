"use client";

import { ErrorPage, type ErrorPageProps } from "@/components/ui/error-page";

export default function Error(props: ErrorPageProps) {
  return <ErrorPage {...props} homeHref="/admin" homeLabel="Go to the dashboard" />;
}
