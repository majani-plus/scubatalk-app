import { UpdateScreen } from '@/features/resources/UpdateScreen';
import { RouteSheet } from '@/ui';

/** Post an update or release a new version of your resource. */
export default function ResourceUpdateRoute() {
  return (
    <RouteSheet detent="medium">
      <UpdateScreen />
    </RouteSheet>
  );
}
