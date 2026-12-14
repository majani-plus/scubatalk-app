import { EditConversationScreen } from '@/features/messages/EditConversationScreen';
import { RouteSheet } from '@/ui';

export default function ConversationEditRoute() {
  return (
    <RouteSheet detent="medium">
      <EditConversationScreen />
    </RouteSheet>
  );
}
