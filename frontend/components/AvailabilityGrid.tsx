export default function AvailabilityGrid() {
  const cols = 7;
  const rows = 6;
  const booked = new Set([2, 5, 9, 13, 16, 18, 22, 27, 30, 34]);
  const conflictIndex = 16;
  const altIndex = 17;

  const cellPos = (i: number) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    return {
      left: `${(col + 0.5) * (100 / cols)}%`,
      top: `${(row + 0.5) * (100 / rows)}%`,
    };
  };

  const start = cellPos(conflictIndex);
  const end = cellPos(altIndex);

  return (
    <div className="relative w-full max-w-sm aspect-[7/6]">
      <div
        className="grid h-full w-full gap-1.5"
        style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}
      >
        {Array.from({ length: cols * rows }).map((_, i) => (
          <div
            key={i}
            className={
              booked.has(i)
                ? "rounded-[3px] bg-[#C99A4A]/80"
                : "rounded-[3px] border border-[#3A4568]"
            }
          />
        ))}
      </div>
      <div
        className="availability-dot absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#EDEFF3]"
        style={
          {
            "--start-left": start.left,
            "--start-top": start.top,
            "--end-left": end.left,
            "--end-top": end.top,
          } as React.CSSProperties
        }
      />
    </div>
  );
}