import { FONT_GROUPS, WEB_FONTS } from "../lib/fonts";
export function FontOptions() {
  return (
    <>
      {FONT_GROUPS.map((group) => (
        <optgroup key={group.label} label={group.label}>
          {group.ids.map((id) => {
            const font = WEB_FONTS.find((f) => f.id === id)!;
            return (
              <option key={id} value={id}>
                {font.label}
              </option>
            );
          })}
        </optgroup>
      ))}
    </>
  );
}
