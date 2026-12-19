import { buildTrialEmail } from './trial-email.templates';

describe('buildTrialEmail', () => {
  const creds = {
    adminUsername: 'admin_demo@pms.demo',
    adminPassword: 'AdminPass!23456',
    supplierUsername: 'ncc_demo@pms.demo',
    supplierPassword: 'NccPass!2345678',
    adminLoginUrl: 'https://app.example.com/t1/login',
    supplierLoginUrl: 'https://app.example.com/t2/supplier/login',
    loginUrl: 'https://app.example.com',
    expiresAt: new Date('2026-04-01T00:00:00.000Z'),
    supportEmail: 'support@example.com',
  };

  it('builds Vietnamese subject and body with both accounts', () => {
    const mail = buildTrialEmail('vi', creds);
    expect(mail.subject).toBe('Tài khoản demo PMS của bạn');
    expect(mail.text).toContain(creds.adminUsername);
    expect(mail.text).toContain(creds.adminPassword);
    expect(mail.text).toContain(creds.supplierUsername);
    expect(mail.text).toContain(creds.supplierPassword);
    expect(mail.html).toContain(creds.adminLoginUrl);
  });

  it('builds English subject and body', () => {
    const mail = buildTrialEmail('en', creds);
    expect(mail.subject).toBe('Your PMS demo accounts');
    expect(mail.text).toContain('Supplier (NCC) demo');
    expect(mail.text).toContain(creds.loginUrl);
  });
});
