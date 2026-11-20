import { apiFetch } from './client';

export type EmployeeProfileRow = {
  id: string;
  userId: string;
  employeeCode: string;
  fullName: string;
  jobTitle: string | null;
  reportsToUserId: string | null;
  email: string;
  role: string;
  accountStatus: 'active' | 'inactive';
};

export type TenantDirectoryUser = {
  id: string;
  email: string;
  role: string;
  accountStatus: 'active' | 'inactive';
};

export function listEmployeeProfiles(token: string): Promise<EmployeeProfileRow[]> {
  return apiFetch('/employees/profiles', { token });
}

export function listEmployeeDirectoryUsers(
  token: string,
): Promise<TenantDirectoryUser[]> {
  return apiFetch('/employees/directory-users', { token });
}

export function upsertEmployeeProfile(
  token: string,
  body: {
    userId: string;
    employeeCode: string;
    fullName: string;
    jobTitle?: string;
    reportsToUserId?: string;
  },
): Promise<unknown> {
  return apiFetch('/employees/profiles', {
    token,
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export type ApprovalDelegationRow = {
  id: string;
  delegatorUserId: string;
  delegateUserId: string;
  delegatorEmail: string;
  delegateEmail: string;
  startsAt: string;
  endsAt: string;
  scope: string;
};

export function listApprovalDelegations(
  token: string,
): Promise<ApprovalDelegationRow[]> {
  return apiFetch('/employees/delegations', { token });
}

export function createApprovalDelegation(
  token: string,
  body: {
    delegatorUserId: string;
    delegateUserId: string;
    startsAt: string;
    endsAt: string;
    scope?: string;
  },
): Promise<unknown> {
  return apiFetch('/employees/delegations', {
    token,
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function setEmployeeAccountStatus(
  token: string,
  userId: string,
  status: 'active' | 'inactive',
): Promise<{ id: string; accountStatus: string }> {
  return apiFetch(`/employees/users/${userId}/account-status/${status}`, {
    token,
    method: 'PATCH',
  });
}