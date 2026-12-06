import { Modal } from 'antd';

export function confirmDialog({
  title,
  content,
  okText = 'Confirm',
  danger = false,
  onOk,
}: {
  title: string;
  content?: string;
  okText?: string;
  danger?: boolean;
  onOk: () => void | Promise<void>;
}): void {
  Modal.confirm({
    title,
    content,
    okText,
    okButtonProps: { danger },
    onOk,
  });
}
