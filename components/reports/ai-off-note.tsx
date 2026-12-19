import Link from "next/link";

export function AiOffNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-lg bg-zinc-100 px-3 py-2 text-sm text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300 print:hidden">
      {children}{" "}
      <Link
        href="/admin/ai"
        className="font-medium text-blue-600 hover:underline dark:text-blue-400"
      >
        Open AI settings
      </Link>
    </p>
  );
}
