import { useEmployeesApi } from '../../api/employees';
import { useOrganizationApi, type OrgUnit } from '../../api/organization';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Alert, App as AntApp, Button, Drawer, Flex, Form, Input, Segmented, Select, Space, Typography } from 'antd';
import { ApartmentOutlined, PlusOutlined } from '@ant-design/icons';
import { useI18n } from '../../i18n/LocaleProvider';
import { Badge } from '../ui/Badge';
import { confirmDialog } from '../ui/ConfirmDialog';
import { OrgUnitType } from '../../types/enums';
import { useToken, MasterPanel, DataTable } from './shared';

/**
 * Employees master data — template pattern: toolbar actions on top,
 * create forms in Drawers (employee profile / department) instead of
 * inline forms under the table.
 */
export function MasterDataEmployeesPanel() {
  const { listEmployeeProfiles, listEmployeeDirectoryUsers, createDirectoryUser, upsertEmployeeProfile, setEmployeeAccountStatus } = useEmployeesApi();
  const { listOrgUnits, createOrgUnit } = useOrganizationApi();

  const token = useToken();
  const { t } = useI18n();
  const { message } = AntApp.useApp();
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listEmployeeProfiles>>>([]);
  const [users, setUsers] = useState<Awaited<ReturnType<typeof listEmployeeDirectoryUsers>>>([]);
  const [orgUnits, setOrgUnits] = useState<OrgUnit[]>([]);
  const [userId, setUserId] = useState('');
  const [userMode, setUserMode] = useState<'new' | 'existing'>('new');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [deptType, setDeptType] = useState<OrgUnitType>(OrgUnitType.Department);
  const [deptCode, setDeptCode] = useState('');
  const [deptName, setDeptName] = useState('');
  const [deptParentId, setDeptParentId] = useState<string | undefined>(undefined);
  const [employeeDrawerOpen, setEmployeeDrawerOpen] = useState(false);
  const [departmentDrawerOpen, setDepartmentDrawerOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [profiles, directory, units] = await Promise.all([
        listEmployeeProfiles(),
        listEmployeeDirectoryUsers(),
        listOrgUnits({ limit: 100 }).catch(() => ({ data: [] as OrgUnit[] })),
      ]);
      setRows(profiles);
      setUsers(directory);
      setOrgUnits(units.data);
    } finally {
      setLoading(false);
    }
  }, [token, listEmployeeProfiles, listEmployeeDirectoryUsers, listOrgUnits]);

  useEffect(() => {
    void load().catch((e) => setError(String(e)));
  }, [load]);

  useEffect(() => {
    if (!userId && users[0]) setUserId(users[0].id);
  }, [users, userId]);

  async function submitEmployee(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token) return;
    if (userMode === 'existing' && !userId) return;
    setBusy(true);
    try {
      let targetUserId = userId;
      if (userMode === 'new') {
        const created = await createDirectoryUser({
          email: newEmail.trim(),
          password: newPassword,
        });
        targetUserId = created.id;
      }
      await upsertEmployeeProfile({
        userId: targetUserId,
        employeeCode: employeeCode.trim(),
        fullName: fullName.trim(),
        jobTitle: jobTitle.trim() || undefined,
      });
      setEmployeeCode('');
      setFullName('');
      setJobTitle('');
      setNewEmail('');
      setNewPassword('');
      setEmployeeDrawerOpen(false);
      message.success(t('common.saved'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  async function submitDepartment(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    try {
      await createOrgUnit({
        type: deptType,
        code: deptCode.trim(),
        name: deptName.trim(),
        parentId: deptParentId,
      });
      setDeptCode('');
      setDeptName('');
      setDeptParentId(undefined);
      setDeptType(OrgUnitType.Department);
      setDepartmentDrawerOpen(false);
      message.success(t('common.createdSuccess'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  async function toggleStatus(uid: string, current: 'active' | 'inactive'): Promise<void> {
    if (!token) return;
    const next = current === 'active' ? 'inactive' : 'active';
    setBusy(true);
    try {
      await setEmployeeAccountStatus(uid, next);
      message.success(t('common.updatedSuccess'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <MasterPanel title={t('master.employees')} error={error}>
      <Flex justify="space-between" align="center" wrap="wrap" gap="small" style={{ marginBottom: 16 }}>
        <Typography.Text type="secondary">
          {rows.length} {t('common.records')}
        </Typography.Text>
        <Space wrap>
          <Button icon={<ApartmentOutlined />} onClick={() => setDepartmentDrawerOpen(true)}>
            {t('employees.addDepartment')}
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setEmployeeDrawerOpen(true)}
          >
            {t('employees.addEmployee')}
          </Button>
        </Space>
      </Flex>

      <DataTable
        headers={[
          t('master.field.code'),
          t('master.field.name'),
          'Email',
          t('master.field.jobTitle'),
          t('employees.account'),
          '',
        ]}
        loading={loading}
        rows={rows.map((r) => [
          r.employeeCode,
          r.fullName,
          r.email,
          r.jobTitle ?? '—',
          <Badge key={`${r.id}-st`} status={r.accountStatus} />,
          <Button
            key={`${r.id}-btn`}
            type="default"
            danger={r.accountStatus === 'active'}
            disabled={busy}
            onClick={() => {
              if (r.accountStatus === 'active') {
                confirmDialog({
                  title: t('employees.deactivateTitle'),
                  content: `${r.fullName} (${r.email})`,
                  okText: t('employees.deactivate'),
                  cancelText: t('common.cancel'),
                  danger: true,
                  onOk: () => toggleStatus(r.userId, r.accountStatus),
                });
              } else {
                void toggleStatus(r.userId, r.accountStatus);
              }
            }}
          >
            {r.accountStatus === 'active' ? t('employees.deactivate') : t('employees.activate')}
          </Button>,
        ])}
      />

      <Drawer
        title={t('master.createEmployeeProfile')}
        open={employeeDrawerOpen}
        onClose={() => setEmployeeDrawerOpen(false)}
        width={420}
      >
        <form onSubmit={(e) => void submitEmployee(e)}>
          <Form layout="vertical" component={false}>
            <Form.Item label={t('employees.user')}>
              <Segmented
                block
                value={userMode}
                onChange={(v) => setUserMode(v as 'new' | 'existing')}
                options={[
                  { value: 'new', label: t('employees.userNew') },
                  { value: 'existing', label: t('employees.userExisting') },
                ]}
              />
            </Form.Item>
            {userMode === 'new' ? (
              <>
                <Alert
                  type="info"
                  showIcon
                  message={t('employees.newUserHint')}
                  style={{ marginBottom: 16 }}
                />
                <Form.Item label={t('login.email')} required>
                  <Input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    required
                    autoComplete="off"
                  />
                </Form.Item>
                <Form.Item label={t('login.password')} required>
                  <Input.Password
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    autoComplete="new-password"
                  />
                </Form.Item>
              </>
            ) : (
              <Form.Item label={t('employees.user')} required>
                <Select
                  value={userId}
                  onChange={setUserId}
                  style={{ width: '100%' }}
                  options={users.map((u) => ({ value: u.id, label: `${u.email} (${u.role})` }))}
                />
              </Form.Item>
            )}
            <Form.Item label={t('master.field.employeeCode')} required>
              <Input value={employeeCode} onChange={(e) => setEmployeeCode(e.target.value)} required />
            </Form.Item>
            <Form.Item label={t('master.field.fullName')} required>
              <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            </Form.Item>
            <Form.Item label={t('master.field.jobTitle')}>
              <Input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} />
            </Form.Item>
          </Form>
          <Flex justify="flex-end" gap="small">
            <Button onClick={() => setEmployeeDrawerOpen(false)} disabled={busy}>
              {t('common.cancel')}
            </Button>
            <Button type="primary" htmlType="submit" disabled={busy} loading={busy}>
              {t('master.createEmployee')}
            </Button>
          </Flex>
        </form>
      </Drawer>

      <Drawer
        title={t('employees.addDepartment')}
        open={departmentDrawerOpen}
        onClose={() => setDepartmentDrawerOpen(false)}
        width={420}
      >
        <form onSubmit={(e) => void submitDepartment(e)}>
          <Form layout="vertical" component={false}>
            <Form.Item label={t('employees.department')} required>
              <Select
                value={deptType}
                onChange={(v) => setDeptType(v as OrgUnitType)}
                style={{ width: '100%' }}
                options={[
                  { value: OrgUnitType.Department, label: t('employees.department') },
                  { value: OrgUnitType.Branch, label: t('employees.branch') },
                ]}
              />
            </Form.Item>
            <Form.Item label={t('master.field.code')} required>
              <Input value={deptCode} onChange={(e) => setDeptCode(e.target.value)} required />
            </Form.Item>
            <Form.Item label={t('master.field.name')} required>
              <Input value={deptName} onChange={(e) => setDeptName(e.target.value)} required />
            </Form.Item>
            <Form.Item label={t('employees.parentUnit')}>
              <Select
                value={deptParentId}
                onChange={setDeptParentId}
                allowClear
                placeholder={t('employees.parentUnit')}
                style={{ width: '100%' }}
                options={orgUnits.map((u) => ({ value: u.id, label: `${u.code} · ${u.name}` }))}
              />
            </Form.Item>
          </Form>
          <Flex justify="flex-end" gap="small">
            <Button onClick={() => setDepartmentDrawerOpen(false)} disabled={busy}>
              {t('common.cancel')}
            </Button>
            <Button type="primary" htmlType="submit" disabled={busy} loading={busy}>
              {t('employees.createDepartment')}
            </Button>
          </Flex>
        </form>
      </Drawer>
    </MasterPanel>
  );
}
