import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AuraConversationPage } from "@/components/app/AuraConversationDialog";

export const Route = createFileRoute("/_authenticated/casal/dialogo/$conversationId")({
  component: AuraConversationRoute,
});

function AuraConversationRoute() {
  const { conversationId } = Route.useParams();
  const navigate = useNavigate();

  return (
    <AuraConversationPage
      conversationId={conversationId}
      onConversationCreated={(id) => {
        void navigate({ to: "/casal/dialogo/$conversationId", params: { conversationId: id } });
      }}
    />
  );
}
