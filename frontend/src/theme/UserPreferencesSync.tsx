import { useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useUserPreferencesApi } from '../api/user-preferences';
import { useAppDispatch } from '../store/hooks';
import { setPreferences } from '../store/preferencesSlice';
import {
  normalizeTableAppearance,
  type TableAppearance,
} from './tableAppearance';

/**
 * Loads the signed-in user's saved table appearance from the
 * backend (once per identity) and applies it over the local
 * cache. localStorage remains the offline/fallback copy; saving
 * happens from the Preferences drawer.
 */
export function UserPreferencesSync() {
  const { session } = useAuth();
  const dispatch = useAppDispatch();
  const { getUserPreference } = useUserPreferencesApi();
  const loadedForRef = useRef<string | null>(null);

  useEffect(() => {
    if (!session?.token) return;
    const identity = `${session.tenantId}:${session.email}:${session.portal}`;
    if (loadedForRef.current === identity) return;
    loadedForRef.current = identity;
    getUserPreference('tableAppearance')
      .then((data) => {
        if (data?.value) {
          dispatch(
            setPreferences({
              tableAppearance: normalizeTableAppearance(
                data.value as Partial<TableAppearance>,
              ),
            }),
          );
        }
      })
      .catch(() => {
        /* offline: keep the localStorage copy */
      });
  }, [session, dispatch, getUserPreference]);

  return null;
}
