import { notification } from "antd";

/**
 * Global request-failure notification (Ant Design Notification).
 * Shown by the axios interceptor for server errors (5xx, e.g. 502 from
 * a down backend) and network failures — failures form-level handling
 * cannot meaningfully recover from. Business 4xx errors stay with the
 * calling form/page, which renders them inline.
 */
export function notifyRequestError(
  status: number | undefined,
  detail?: string,
): void {
  let locale = "en";
  try {
    locale = localStorage.getItem("procura-locale") ?? "en";
  } catch {
    /* storage unavailable */
  }
  const vi = locale === "vi";
  notification.error({
    key: `http-error-${status ?? "network"}`,
    message:
      status != null
        ? `${vi ? "Yêu cầu thất bại" : "Request failed"} (${status})`
        : vi
          ? "Lỗi kết nối máy chủ"
          : "Network error",
    description:
      detail && detail !== "Request failed"
        ? detail
        : vi
          ? "Máy chủ không phản hồi. Vui lòng thử lại sau."
          : "The server did not respond. Please retry later.",
    duration: 6,
  });
}
