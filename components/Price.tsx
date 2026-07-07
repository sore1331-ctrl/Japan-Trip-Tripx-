import { formatGBP, formatJPY } from "@/lib/format";

export default function Price({
  jpy,
  rate,
  className = "",
}: {
  jpy: number | null;
  rate: number | null;
  className?: string;
}) {
  if (jpy == null)
    return <span className={`text-zinc-400 ${className}`}>—</span>;
  return (
    <span className={className}>
      <span className="font-medium tabular-nums">{formatJPY(jpy)}</span>
      {rate != null && (
        <span className="text-zinc-500 dark:text-zinc-400">
          {" "}
          ≈ {formatGBP(jpy * rate)}
        </span>
      )}
    </span>
  );
}
