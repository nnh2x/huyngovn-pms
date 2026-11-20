import { useMocks } from '../../config/features';
import '../../components/ui/ui.css';

export function MockBanner() {
  if (!useMocks) return null;
  return (
    <p className="ui-banner-mock" role="status">
      Preview UI — dữ liệu mock (VITE_USE_MOCKS). Tắt mock để dùng API thật.
    </p>
  );
}