export type TrialEmailLocale = 'vi' | 'en';

export type TrialEmailCredentials = {
  adminUsername: string;
  adminPassword: string;
  supplierUsername: string;
  supplierPassword: string;
  adminLoginUrl: string;
  supplierLoginUrl: string;
  loginUrl: string;
  expiresAt: Date;
  supportEmail?: string | null;
};

function formatExpires(date: Date, locale: TrialEmailLocale): string {
  return date.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Ho_Chi_Minh',
  });
}

export function buildTrialEmail(
  locale: TrialEmailLocale,
  creds: TrialEmailCredentials,
): { subject: string; text: string; html: string } {
  const expires = formatExpires(creds.expiresAt, locale);
  const support =
    creds.supportEmail?.trim() || (locale === 'vi' ? '(không có)' : '(none)');

  if (locale === 'vi') {
    const subject = 'Tài khoản demo PMS của bạn';
    const text = [
      'Xin chào,',
      '',
      'Bạn đã yêu cầu tài khoản demo PMS từ portfolio.',
      '',
      `URL đăng nhập chung: ${creds.loginUrl}`,
      `URL Admin (Buyer): ${creds.adminLoginUrl}`,
      `URL NCC (Supplier): ${creds.supplierLoginUrl}`,
      '',
      '— Admin',
      `Username: ${creds.adminUsername}`,
      `Password: ${creds.adminPassword}`,
      '',
      '— NCC (Nhà cung cấp) demo',
      `Username: ${creds.supplierUsername}`,
      `Password: ${creds.supplierPassword}`,
      '',
      'Lưu ý:',
      '- Tài khoản demo, không nhập dữ liệu thật / nhạy cảm',
      `- Hết hạn: ${expires}`,
      `- Support: ${support}`,
      '- Nếu không phải bạn yêu cầu, hãy bỏ qua email này.',
      '',
      '— PMS Demo',
    ].join('\n');

    const html = `
      <p>Xin chào,</p>
      <p>Bạn đã yêu cầu tài khoản demo <strong>PMS</strong> từ portfolio.</p>
      <p>
        URL đăng nhập chung: <a href="${escapeHtml(creds.loginUrl)}">${escapeHtml(creds.loginUrl)}</a><br/>
        URL Admin (Buyer): <a href="${escapeHtml(creds.adminLoginUrl)}">${escapeHtml(creds.adminLoginUrl)}</a><br/>
        URL NCC (Supplier): <a href="${escapeHtml(creds.supplierLoginUrl)}">${escapeHtml(creds.supplierLoginUrl)}</a>
      </p>
      <h3>Admin</h3>
      <ul>
        <li>Username: <code>${escapeHtml(creds.adminUsername)}</code></li>
        <li>Password: <code>${escapeHtml(creds.adminPassword)}</code></li>
      </ul>
      <h3>NCC (Nhà cung cấp) demo</h3>
      <ul>
        <li>Username: <code>${escapeHtml(creds.supplierUsername)}</code></li>
        <li>Password: <code>${escapeHtml(creds.supplierPassword)}</code></li>
      </ul>
      <p><strong>Lưu ý</strong></p>
      <ul>
        <li>Tài khoản demo, không nhập dữ liệu thật / nhạy cảm</li>
        <li>Hết hạn: ${escapeHtml(expires)}</li>
        <li>Support: ${escapeHtml(support)}</li>
      </ul>
      <p>Nếu không phải bạn yêu cầu, hãy bỏ qua email này.</p>
      <p>— PMS Demo</p>
    `.trim();

    return { subject, text, html };
  }

  const subject = 'Your PMS demo accounts';
  const text = [
    'Hello,',
    '',
    'You requested PMS demo access from the portfolio.',
    '',
    `Login URL: ${creds.loginUrl}`,
    `Admin (Buyer) URL: ${creds.adminLoginUrl}`,
    `Supplier (NCC) URL: ${creds.supplierLoginUrl}`,
    '',
    '— Admin',
    `Username: ${creds.adminUsername}`,
    `Password: ${creds.adminPassword}`,
    '',
    '— Supplier (NCC) demo',
    `Username: ${creds.supplierUsername}`,
    `Password: ${creds.supplierPassword}`,
    '',
    'Notes:',
    '- Demo only — do not enter real/sensitive data',
    `- Expires: ${expires}`,
    `- Support: ${support}`,
    '- If you did not request this, ignore this email.',
    '',
    '— PMS Demo',
  ].join('\n');

  const html = `
    <p>Hello,</p>
    <p>You requested <strong>PMS</strong> demo access from the portfolio.</p>
    <p>
      Login URL: <a href="${escapeHtml(creds.loginUrl)}">${escapeHtml(creds.loginUrl)}</a><br/>
      Admin (Buyer) URL: <a href="${escapeHtml(creds.adminLoginUrl)}">${escapeHtml(creds.adminLoginUrl)}</a><br/>
      Supplier (NCC) URL: <a href="${escapeHtml(creds.supplierLoginUrl)}">${escapeHtml(creds.supplierLoginUrl)}</a>
    </p>
    <h3>Admin</h3>
    <ul>
      <li>Username: <code>${escapeHtml(creds.adminUsername)}</code></li>
      <li>Password: <code>${escapeHtml(creds.adminPassword)}</code></li>
    </ul>
    <h3>Supplier (NCC) demo</h3>
    <ul>
      <li>Username: <code>${escapeHtml(creds.supplierUsername)}</code></li>
      <li>Password: <code>${escapeHtml(creds.supplierPassword)}</code></li>
    </ul>
    <p><strong>Notes</strong></p>
    <ul>
      <li>Demo only — do not enter real/sensitive data</li>
      <li>Expires: ${escapeHtml(expires)}</li>
      <li>Support: ${escapeHtml(support)}</li>
    </ul>
    <p>If you did not request this, ignore this email.</p>
    <p>— PMS Demo</p>
  `.trim();

  return { subject, text, html };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
