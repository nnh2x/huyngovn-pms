import { useEmployeesApi } from "../../api/employees";
import {
  useOrganizationApi,
  type OrgMembership,
  type OrgUnit,
} from "../../api/organization";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Alert,
  App as AntApp,
  Button,
  Drawer,
  Flex,
  Form,
  Input,
  Segmented,
  Select,
  Space,
  Typography,
} from "antd";
import {
  ApartmentOutlined,
  EditOutlined,
  PauseCircleOutlined,
  PlayCircleOutlined,
  PlusOutlined,
} from "@ant-design/icons";
import { useI18n } from "../../i18n/LocaleProvider";
import { Badge } from "../ui/Badge";
import { confirmDialog } from "../ui/ConfirmDialog";
import { OrgUnitType } from "../../types/enums";
import { useToken, IconActionButton, MasterPanel, DataTable } from "./shared";
import { KeywordSearchPanel } from "../ui/CollapsibleSearchPanel";
import { RefreshButton } from "../ui/TableToolbar";

/**
 * Employees master data — template pattern: toolbar actions on top,
 * create forms in Drawers (employee profile / department) instead of
 * inline forms under the table.
 */
export function MasterDataEmployeesPanel() {
  const {
    listEmployeeProfilesPaged,
    listEmployeeDirectoryUsers,
    createDirectoryUser,
    upsertEmployeeProfile,
    setEmployeeAccountStatus,
  } = useEmployeesApi();
  const {
    listOrgUnits,
    createOrgUnit,
    assignMembership,
    listMemberships,
    removeMembership,
  } = useOrganizationApi();

  const token = useToken();
  const { t } = useI18n();
  const { message } = AntApp.useApp();
  const [rows, setRows] = useState<
    Awaited<ReturnType<typeof listEmployeeProfilesPaged>>["data"]
  >([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [total, setTotal] = useState(0);
  const [keywordDraft, setKeywordDraft] = useState("");
  const [keyword, setKeyword] = useState("");
  const [users, setUsers] = useState<
    Awaited<ReturnType<typeof listEmployeeDirectoryUsers>>
  >([]);
  const [orgUnits, setOrgUnits] = useState<OrgUnit[]>([]);
  const [userId, setUserId] = useState("");
  const [userMode, setUserMode] = useState<"new" | "existing">("new");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [employeeDeptId, setEmployeeDeptId] = useState<string | undefined>(
    undefined,
  );
  const [employeeCode, setEmployeeCode] = useState("");
  const [fullName, setFullName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [deptType, setDeptType] = useState<OrgUnitType>(OrgUnitType.Department);
  const [deptCode, setDeptCode] = useState("");
  const [deptName, setDeptName] = useState("");
  const [deptParentId, setDeptParentId] = useState<string | undefined>(
    undefined,
  );
  const [employeeDrawerOpen, setEmployeeDrawerOpen] = useState(false);
  /** Employee being edited (null = create mode). The login account
   * itself (email/role) is not editable here — only the profile fields
   * and department membership are. */
  const [editing, setEditing] = useState<{
    userId: string;
    email: string;
  } | null>(null);
  const [membershipByUserId, setMembershipByUserId] = useState<
    Record<string, { id: string; orgUnitId: string }>
  >({});
  const [departmentDrawerOpen, setDepartmentDrawerOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [profilesRes, directory, units, memberships] = await Promise.all([
        listEmployeeProfilesPaged({
          page,
          limit: pageSize,
          search: keyword.trim() || undefined,
        }),
        listEmployeeDirectoryUsers(),
        listOrgUnits({ limit: 100 }).catch(() => ({ data: [] as OrgUnit[] })),
        listMemberships().catch(() => [] as OrgMembership[]),
      ]);
      setRows(profilesRes.data);
      setTotal(profilesRes.meta.total);
      if (
        profilesRes.data.length === 0 &&
        profilesRes.meta.total > 0 &&
        page > 1
      )
        setPage(page - 1);
      setUsers(directory);
      setOrgUnits(units.data);
      setMembershipByUserId(
        Object.fromEntries(
          memberships.map((m) => [
            m.userId,
            { id: m.id, orgUnitId: m.orgUnitId },
          ]),
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [
    token,
    page,
    pageSize,
    keyword,
    listEmployeeProfilesPaged,
    listEmployeeDirectoryUsers,
    listOrgUnits,
    listMemberships,
  ]);

  function applySearch() {
    setKeyword(keywordDraft.trim());
    setPage(1);
  }

  function resetSearch() {
    setKeywordDraft("");
    setKeyword("");
    setPage(1);
  }

  useEffect(() => {
    void load().catch((e) => setError(String(e)));
  }, [load]);

  useEffect(() => {
    if (!userId && users[0]) setUserId(users[0].id);
  }, [users, userId]);

  function resetEmployeeForm() {
    setEditing(null);
    setEmployeeCode("");
    setFullName("");
    setJobTitle("");
    setNewEmail("");
    setNewPassword("");
    setEmployeeDeptId(undefined);
    setUserMode("new");
  }

  function closeEmployeeDrawer() {
    setEmployeeDrawerOpen(false);
    resetEmployeeForm();
  }

  function openEditEmployee(row: (typeof rows)[number]) {
    setEditing({ userId: row.userId, email: row.email });
    setEmployeeCode(row.employeeCode);
    setFullName(row.fullName);
    setJobTitle(row.jobTitle ?? "");
    setEmployeeDeptId(membershipByUserId[row.userId]?.orgUnitId);
    setEmployeeDrawerOpen(true);
  }

  async function submitEmployee(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token) return;
    if (!editing && userMode === "existing" && !userId) return;
    setBusy(true);
    try {
      let targetUserId = editing?.userId ?? userId;
      if (!editing && userMode === "new") {
        const created = await createDirectoryUser({
          email: newEmail.trim(),
          password: newPassword,
        });
        targetUserId = created.id;
      }
      await upsertEmployeeProfile({
        userId: targetUserId,
        employeeCode: employeeCode.trim() || undefined,
        fullName: fullName.trim(),
        jobTitle: jobTitle.trim() || undefined,
      });
      if (employeeDeptId) {
        await assignMembership({
          orgUnitId: employeeDeptId,
          userId: targetUserId,
        });
      } else if (editing) {
        // Department cleared while editing -> unassign the membership.
        const existing = membershipByUserId[targetUserId];
        if (existing) await removeMembership(existing.id);
      }
      closeEmployeeDrawer();
      message.success(t("common.saved"));
      if (!editing && page !== 1) setPage(1);
      else await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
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
      setDeptCode("");
      setDeptName("");
      setDeptParentId(undefined);
      setDeptType(OrgUnitType.Department);
      setDepartmentDrawerOpen(false);
      message.success(t("common.createdSuccess"));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function toggleStatus(
    uid: string,
    current: "active" | "inactive",
  ): Promise<void> {
    if (!token) return;
    const next = current === "active" ? "inactive" : "active";
    setBusy(true);
    try {
      await setEmployeeAccountStatus(uid, next);
      message.success(t("common.updatedSuccess"));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <KeywordSearchPanel
        value={keywordDraft}
        onChange={setKeywordDraft}
        onSearch={applySearch}
        onReset={resetSearch}
        loading={loading}
        placeholder={`${t("master.field.code")} / ${t("master.field.name")} / Email`}
      />
      <MasterPanel title={t("master.employees")} error={error}>
        <Flex
          justify="space-between"
          align="center"
          wrap="wrap"
          gap="small"
          style={{ marginBottom: 16 }}
        >
          <Typography.Text type="secondary">
            {total} {t("common.records")}
          </Typography.Text>
          <Space wrap>
            <RefreshButton onRefresh={() => void load()} loading={loading} />
            <IconActionButton
              icon={<ApartmentOutlined />}
              label={t("employees.addDepartment")}
              onClick={() => setDepartmentDrawerOpen(true)}
            />
            <IconActionButton
              type="primary"
              icon={<PlusOutlined />}
              label={t("employees.addEmployee")}
              onClick={() => {
                setEditing(null);
                setEmployeeDrawerOpen(true);
              }}
            />
          </Space>
        </Flex>

        <DataTable
          pagination={{ current: page, pageSize, total }}
          onPageChange={(p, s) => {
            setPage(p);
            setPageSize(s);
          }}
          headers={[
            t("master.field.code"),
            t("master.field.name"),
            "Email",
            t("master.field.jobTitle"),
            t("employees.account"),
            "",
          ]}
          loading={loading}
          rows={rows.map((r) => [
            r.employeeCode,
            r.fullName,
            r.email,
            r.jobTitle ?? "—",
            <Badge key={`${r.id}-st`} status={r.accountStatus} />,
            <Space key={`${r.id}-actions`} size="small">
              <IconActionButton
                size="small"
                icon={<EditOutlined />}
                label={t("common.edit")}
                disabled={busy}
                onClick={() => openEditEmployee(r)}
              />
              <IconActionButton
                size="small"
                icon={
                  r.accountStatus === "active" ? (
                    <PauseCircleOutlined />
                  ) : (
                    <PlayCircleOutlined />
                  )
                }
                label={
                  r.accountStatus === "active"
                    ? t("employees.deactivate")
                    : t("employees.activate")
                }
                danger={r.accountStatus === "active"}
                disabled={busy}
                onClick={() => {
                  if (r.accountStatus === "active") {
                    confirmDialog({
                      title: t("employees.deactivateTitle"),
                      content: `${r.fullName} (${r.email})`,
                      okText: t("employees.deactivate"),
                      cancelText: t("common.cancel"),
                      danger: true,
                      onOk: () => toggleStatus(r.userId, r.accountStatus),
                    });
                  } else {
                    void toggleStatus(r.userId, r.accountStatus);
                  }
                }}
              />
            </Space>,
          ])}
        />

        <Drawer
          title={
            editing
              ? t("employees.editEmployee")
              : t("master.createEmployeeProfile")
          }
          open={employeeDrawerOpen}
          onClose={closeEmployeeDrawer}
          width={420}
        >
          <form onSubmit={(e) => void submitEmployee(e)}>
            <Form layout="vertical" component={false}>
              {editing ? (
                <Form.Item label={t("employees.user")}>
                  <Input value={editing.email} disabled />
                </Form.Item>
              ) : (
                <>
                  <Form.Item label={t("employees.user")}>
                    <Segmented
                      block
                      value={userMode}
                      onChange={(v) => setUserMode(v as "new" | "existing")}
                      options={[
                        { value: "new", label: t("employees.userNew") },
                        {
                          value: "existing",
                          label: t("employees.userExisting"),
                        },
                      ]}
                    />
                  </Form.Item>
                  {userMode === "new" ? (
                    <>
                      <Alert
                        type="info"
                        showIcon
                        message={t("employees.newUserHint")}
                        style={{ marginBottom: 16 }}
                      />
                      <Form.Item label={t("login.email")} required>
                        <Input
                          type="email"
                          value={newEmail}
                          onChange={(e) => setNewEmail(e.target.value)}
                          required
                          autoComplete="off"
                        />
                      </Form.Item>
                      <Form.Item label={t("login.password")} required>
                        <Input.Password
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          required
                          autoComplete="new-password"
                        />
                      </Form.Item>
                    </>
                  ) : (
                    <Form.Item label={t("employees.user")} required>
                      <Select
                        value={userId}
                        onChange={setUserId}
                        style={{ width: "100%" }}
                        options={users.map((u) => ({
                          value: u.id,
                          label: `${u.email} (${u.role})`,
                        }))}
                      />
                    </Form.Item>
                  )}
                </>
              )}
              <Form.Item label={t("employees.department")}>
                <Select
                  value={employeeDeptId}
                  onChange={setEmployeeDeptId}
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  placeholder={t("employees.selectDepartment")}
                  style={{ width: "100%" }}
                  options={orgUnits.map((u) => ({
                    value: u.id,
                    label: `${u.code} · ${u.name}`,
                  }))}
                />
              </Form.Item>
              <Form.Item label={t("master.field.employeeCode")}>
                <Input
                  value={employeeCode}
                  onChange={(e) => setEmployeeCode(e.target.value)}
                  placeholder={t("employees.employeeCodeAuto")}
                />
              </Form.Item>
              <Form.Item label={t("master.field.fullName")} required>
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </Form.Item>
              <Form.Item label={t("master.field.jobTitle")}>
                <Input
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                />
              </Form.Item>
            </Form>
            <Flex justify="flex-end" gap="small">
              <Button onClick={closeEmployeeDrawer} disabled={busy}>
                {t("common.cancel")}
              </Button>
              <Button
                type="primary"
                htmlType="submit"
                disabled={busy}
                loading={busy}
              >
                {editing ? t("common.save") : t("master.createEmployee")}
              </Button>
            </Flex>
          </form>
        </Drawer>

        <Drawer
          title={t("employees.addDepartment")}
          open={departmentDrawerOpen}
          onClose={() => setDepartmentDrawerOpen(false)}
          width={420}
        >
          <form onSubmit={(e) => void submitDepartment(e)}>
            <Form layout="vertical" component={false}>
              <Form.Item label={t("employees.department")} required>
                <Select
                  value={deptType}
                  onChange={(v) => setDeptType(v as OrgUnitType)}
                  style={{ width: "100%" }}
                  options={[
                    {
                      value: OrgUnitType.Department,
                      label: t("employees.department"),
                    },
                    { value: OrgUnitType.Branch, label: t("employees.branch") },
                  ]}
                />
              </Form.Item>
              <Form.Item label={t("master.field.code")} required>
                <Input
                  value={deptCode}
                  onChange={(e) => setDeptCode(e.target.value)}
                  required
                />
              </Form.Item>
              <Form.Item label={t("master.field.name")} required>
                <Input
                  value={deptName}
                  onChange={(e) => setDeptName(e.target.value)}
                  required
                />
              </Form.Item>
              <Form.Item label={t("employees.parentUnit")}>
                <Select
                  value={deptParentId}
                  onChange={setDeptParentId}
                  allowClear
                  placeholder={t("employees.parentUnit")}
                  style={{ width: "100%" }}
                  options={orgUnits.map((u) => ({
                    value: u.id,
                    label: `${u.code} · ${u.name}`,
                  }))}
                />
              </Form.Item>
            </Form>
            <Flex justify="flex-end" gap="small">
              <Button
                onClick={() => setDepartmentDrawerOpen(false)}
                disabled={busy}
              >
                {t("common.cancel")}
              </Button>
              <Button
                type="primary"
                htmlType="submit"
                disabled={busy}
                loading={busy}
              >
                {t("employees.createDepartment")}
              </Button>
            </Flex>
          </form>
        </Drawer>
      </MasterPanel>
    </>
  );
}
