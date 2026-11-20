import { PageHeader } from '../../components/ui/PageHeader';
import { MockBanner } from '../shared/MockBanner';
import '../../components/ui/ui.css';

export function BuyerPlaceholderPage({
  title,
  description,
  ticket,
}: {
  title: string;
  description: string;
  ticket: string;
}) {
  return (
    <>
      <MockBanner />
      <PageHeader title={title} description={description} />
      <div className="ui-card ui-empty">
        <p>Màn hình placeholder theo Figma file.</p>
        <p className="muted">Theo dõi Jira {ticket} để hoàn thiện & ghép BE.</p>
      </div>
    </>
  );
}