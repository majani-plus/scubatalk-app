import { WhatsNewSheet } from '@/features/whatsnew/WhatsNewSheet';
import { RouteSheet } from '@/ui';

export default function WhatsNewRoute() {
  return (
    <RouteSheet detent="content" expandable={false}>
      <WhatsNewSheet />
    </RouteSheet>
  );
}
