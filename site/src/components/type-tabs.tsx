import { TYPES, type TypeChoice } from "@/lib/media";

export function TypeTabs({ type, onChange }: { type: TypeChoice; onChange: (type: TypeChoice) => void }) {
  return (
    <div className="types" role="group" aria-label="Type of media">
      <b style={{ transform: `translateX(${TYPES.findIndex((t) => t.id === type) * 100}%)` }} />
      {TYPES.map((t) => (
        <button key={t.id} type="button" aria-pressed={t.id === type} onClick={() => onChange(t.id)}>{t.label}</button>
      ))}
    </div>
  );
}
