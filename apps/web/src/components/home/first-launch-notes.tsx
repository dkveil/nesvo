import { DOWNLOAD_TARGETS } from '@/releases/download-targets';

export const FirstLaunchNotes = ({
  macNotarized,
}: {
  macNotarized: boolean;
}) => (
  <ul className="panel-list">
    <li>
      Nesvo updates itself starting with 0.0.1-alpha.4. If you have an earlier
      version, download and reinstall Nesvo once.
    </li>
    <li>
      <strong>Windows</strong> — The installer is unsigned. If SmartScreen
      appears, choose <em>More info</em>, then <em>Run anyway</em> if offered.
    </li>
    {macNotarized ? (
      <li>
        <strong>macOS</strong> — Both disk images are signed and notarized. Drag
        Nesvo to Applications and open it.
      </li>
    ) : (
      <>
        <li>
          <strong>macOS</strong> — Use the Terminal installer. It verifies the
          checksum.
        </li>
        <li>
          <strong>Unsigned macOS disk image</strong> —{' '}
          {DOWNLOAD_TARGETS.mac.firstLaunch}
        </li>
      </>
    )}
  </ul>
);
