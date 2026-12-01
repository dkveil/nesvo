import { HelperText } from '@/shared/ui/helper-text';
import {
  shortcutGroups,
  shortcuts,
  type ShortcutId,
} from '@/shared/lib/keyboard-shortcuts';
import { KeyCombo } from '@/shared/ui/kbd';
import { SettingsRow, SettingsSection } from '@/shared/ui/settings-section';

const entries = Object.entries(shortcuts) as [
  ShortcutId,
  (typeof shortcuts)[ShortcutId],
][];

export function KeyboardShortcutsSettings() {
  return (
    <div className="space-y-8">
      {shortcutGroups.map(group => (
        <SettingsSection key={group} title={group}>
          {entries
            .filter(([, entry]) => entry.group === group)
            .filter(
              ([id, entry], index, rows) =>
                rows.findIndex(
                  ([, candidate]) => candidate.label === entry.label,
                ) === index && id !== undefined,
            )
            .map(([id, entry]) => (
              <SettingsRow
                key={id}
                title={entry.label}
                className="min-h-10 py-2"
              >
                {entries
                  .filter(
                    ([, shortcut]) =>
                      shortcut.group === group &&
                      shortcut.label === entry.label,
                  )
                  .map(([id, shortcut]) => (
                    <div key={id}>
                      <span className="sr-only">{shortcut.keys}</span>
                      <KeyCombo keys={shortcut.keys} />
                    </div>
                  ))}
              </SettingsRow>
            ))}
        </SettingsSection>
      ))}
      <HelperText>
        Use ⌘ on macOS. The interface size shortcuts also support + and − on the
        numeric keypad.
      </HelperText>
    </div>
  );
}
