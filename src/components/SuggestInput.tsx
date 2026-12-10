import { useState } from "react";

export type Suggestion = { value: string; label: string; hint: string };

const dropdown = { position: "absolute", top: "100%", left: 0, right: 0, zIndex: 10, marginTop: "4px", background: "#fff", border: "1px solid #e5e7eb", borderRadius: "8px", boxShadow: "0 4px 12px rgba(0,0,0,0.08)", maxHeight: "280px", overflowY: "auto" } as const;
const row = { display: "flex", justifyContent: "space-between", width: "100%", padding: "8px 12px", background: "none", border: "none", textAlign: "left", cursor: "pointer", fontSize: "0.9em", color: "#1f2937" } as const;

export function SuggestInput({ label, placeholder, value, suggestions, emptyText, onType, onPick, width = 420, resolveEnter }: {
  label: string;
  placeholder: string;
  value: string;
  suggestions: Suggestion[];
  emptyText: string;
  onType: (text: string) => void;
  onPick: (suggestion: Suggestion) => void;
  width?: number;
  /** Enter를 눌렀을 때 고를 항목을 직접 정한다. 없으면 첫 추천. */
  resolveEnter?: (typed: string) => Suggestion | undefined;
}) {
  const [open, setOpen] = useState(false);

  function pick(suggestion: Suggestion) {
    setOpen(false);
    onPick(suggestion);
  }

  return (
    <div className="job-primary-filters" style={{ gridTemplateColumns: `minmax(0, ${width}px)` }}>
      <label className="job-primary-field" style={{ position: "relative" }}>
        <span>{label}</span>
        <input
          placeholder={placeholder}
          value={value}
          onChange={(event) => { onType(event.target.value); setOpen(true); }}
          onFocus={(event) => { event.target.select(); setOpen(true); }}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
            const typed = value.trim().toLowerCase();
            const target = resolveEnter?.(typed) ?? suggestions.find((item) => item.value.toLowerCase() === typed) ?? suggestions[0];
            if (typed && target) pick(target);
          }}
        />
        {open && value.trim() && (
          <div style={dropdown}>
            {suggestions.map((item) => (
              <button type="button" key={item.value} onMouseDown={() => pick(item)} style={row}>
                <span>{item.label}</span>
                <span style={{ color: "#9ca3af", fontWeight: 400 }}>{item.hint}</span>
              </button>
            ))}
            {suggestions.length === 0 && <div style={{ padding: "8px 12px", fontSize: "0.8em", color: "#6b7280" }}>{emptyText}</div>}
          </div>
        )}
      </label>
    </div>
  );
}
