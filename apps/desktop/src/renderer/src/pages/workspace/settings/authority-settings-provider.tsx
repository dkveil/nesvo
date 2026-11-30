import type { SettingsPage } from '@/widgets/settings';
import {
  AuthoritySettingsContext,
  type SettingsAuthorityReview,
} from '@/features/configuration/authority-review';
import type { Dispatch, SetStateAction, ReactNode } from 'react';

type AuthoritySettingsProviderProps = {
  guardEditor: (proceed: () => void) => void;
  setAuthoritySettings: Dispatch<
    SetStateAction<SettingsAuthorityReview | null>
  >;
  setAccountSettingsHostId: Dispatch<SetStateAction<string | undefined>>;
  setSettingsPage: Dispatch<SetStateAction<SettingsPage | null>>;
  children: ReactNode;
};

export function AuthoritySettingsProvider({
  guardEditor,
  setAuthoritySettings,
  setAccountSettingsHostId,
  setSettingsPage,
  children,
}: AuthoritySettingsProviderProps) {
  return (
    <AuthoritySettingsContext.Provider
      value={review =>
        guardEditor(() => {
          setAuthoritySettings(review);
          setAccountSettingsHostId(review.hostId);
          setSettingsPage(
            review.kind === 'phone-access' ? 'phone' : review.kind,
          );
        })
      }
    >
      {children}
    </AuthoritySettingsContext.Provider>
  );
}
