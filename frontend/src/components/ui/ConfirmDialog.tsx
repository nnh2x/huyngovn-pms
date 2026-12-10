import { Modal } from 'antd';

export function confirmDialog({
  title,
  content,
  okText = 'Confirm',
  cancelText = 'Cancel',
  danger = false,
  onOk,
}: {
  title: string;
  content?: string;
  okText?: string;
  cancelText?: string;
  danger?: boolean;
  onOk: () => void | Promise<void>;
}): void {
  Modal.confirm({
    centered: true,
    title,
    content,
    okText,
    cancelText,
    okButtonProps: { danger },
    onOk,
  });
}
