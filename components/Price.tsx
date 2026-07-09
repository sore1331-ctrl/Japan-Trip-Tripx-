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
    return <span className={`text-stone-400 ${className}`}>—</span>;
  return (
    <span className={className}>
      <span className="font-medium tabular-nums">{formatJPY(jpy)}</span>
      {rate != null && (
        <span className="text-stone-500 dark:text-stone-400">
          {" "}
          ≈ {formatGBP(jpy * rate)}
        </span>
      )}
    </span>
  );
}
