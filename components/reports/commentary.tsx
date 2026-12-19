/** Text the AI wrote about a report, marked as such. */
export function Commentary({ text }: { text: string }) {
  return (
    <section>
      <h3 className="font-semibold">Summary</h3>
      <p className="mt-2 leading-relaxed break-words whitespace-pre-line">{text}</p>
      <p className="mt-2 text-xs text-zinc-600">
        Written by AI from the figures in this report.
      </p>
    </section>
  );
}
