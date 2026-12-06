import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { PortalRole } from '../types/auth';

export type SessionContext = {
  tenantId: string | null;
  portal: PortalRole | null;
};

function readSessionContext(): SessionContext {
  try {
    const raw = sessionStorage.getItem('pms.session');
    if (!raw) return { tenantId: null, portal: null };
    const parsed = JSON.parse(raw) as {
      tenantId?: string;
      portal?: PortalRole;
    };
    const portal =
      parsed.portal === 'supplier' || parsed.portal === 'buyer'
        ? parsed.portal
        : null;
    return { tenantId: parsed.tenantId ?? null, portal };
  } catch {
    return { tenantId: null, portal: null };
  }
}

const sessionSlice = createSlice({
  name: 'session',
  initialState: readSessionContext(),
  reducers: {
    setSessionContext(_state, action: PayloadAction<SessionContext>) {
      return action.payload;
    },
  },
});

export const { setSessionContext } = sessionSlice.actions;
export const sessionReducer = sessionSlice.reducer;
