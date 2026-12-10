export type PortalRole = "buyer" | "supplier";

export type AuthSession = {
  token: string;
  tenantId: string;
  email: string;
  portal: PortalRole;
  mustChangePassword?: boolean;
};
