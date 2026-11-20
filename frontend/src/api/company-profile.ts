import { apiFetch } from './client';

export type CompanyProfile = {
  id: string;
  tenantId: string;
  legalName: string;
  taxId: string;
  legalAddressLine1: string;
  legalCity: string;
  legalCountry: string;
  locale: string;
};

export function getCompanyProfile(token: string): Promise<CompanyProfile> {
  return apiFetch('/company-profile/me', { token });
}

export function updateCompanyProfile(
  token: string,
  id: string,
  body: Partial<
    Pick<
      CompanyProfile,
      'legalName' | 'taxId' | 'legalAddressLine1' | 'legalCity' | 'legalCountry'
    >
  >,
): Promise<CompanyProfile> {
  return apiFetch(`/company-profile/${id}`, {
    token,
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}