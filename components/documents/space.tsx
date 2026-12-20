/** How much of a limit is used, as a text and a bar. */
export function Space({
  label,
  text,
  used,
  most,
}: {
  label: string;
  text: string;
  used: number;
  most: number;
}) {
  const percent = Math.min(100, (used / most) * 100);
  return (
    <div className="text-sm">
      <div className="flex justify-between gap-3">
        <dt className="text-zinc-500">{label}</dt>
        <dd className="font-medium">{text}</dd>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800" aria-hidden>
        <div
          className={`h-full rounded-full ${percent > 90 ? "bg-amber-500" : "bg-blue-600"}`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
