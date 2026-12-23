import { SupportSheet } from '@/features/support/SupportSheet';
import { RouteSheet } from '@/ui';

export default function SupportRoute() {
  return (
    <RouteSheet detent="content" expandable={false}>
      <SupportSheet />
    </RouteSheet>
  );
}
