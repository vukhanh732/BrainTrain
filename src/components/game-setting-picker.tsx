"use client";

/** Same pill-row visual language as every game's difficulty tier picker, reused for per-game
 * settings (round duration, lives, pace) so customization looks like a natural extension of the
 * picker players already know, not a bolted-on settings panel. */
export function GameSettingPicker<T extends string | number>({
  label,
  options,
  selected,
  onSelect,
  accentColorVar,
  accentTextColor,
  formatOption = String,
}: {
  label: string;
  options: readonly T[];
  selected: T;
  onSelect: (value: T) => void;
  accentColorVar: string;
  accentTextColor: string;
  formatOption?: (value: T) => string;
}) {
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="text-[10px] font-bold tracking-wide text-text-faint">{label.toUpperCase()}</div>
      <div className="flex flex-wrap justify-center gap-1.5">
        {options.map((option) => {
          const isSelected = option === selected;
          return (
            <button
              key={String(option)}
              type="button"
              onClick={() => onSelect(option)}
              className="rounded-full px-3 py-1.5 text-[11px] font-bold transition-transform active:scale-95"
              style={{
                background: isSelected ? accentColorVar : "var(--color-surface-raised)",
                color: isSelected ? accentTextColor : "var(--color-text-dim)",
              }}
            >
              {formatOption(option)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
