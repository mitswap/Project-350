/** `value` is from 0 to 1. Moves by transform, like all motion here. */
export function ProgressBar({
  value,
  label,
}: {
  value: number;
  label: string;
}) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
      className="h-2 overflow-hidden rounded-full bg-line"
    >
      <div
        className="motion-ui size-full origin-left rounded-full bg-primary"
        style={{ transform: `scaleX(${value})` }}
      />
    </div>
  );
}
