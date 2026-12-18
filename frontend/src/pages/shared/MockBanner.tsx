import { Alert } from "antd";
import { useMocks } from "../../config/features";

export function MockBanner() {
  if (!useMocks) return null;
  return (
    <Alert
      type="warning"
      showIcon
      banner
      message="Preview UI — dữ liệu mock (VITE_USE_MOCKS). Tắt mock để dùng API thật."
    />
  );
}
