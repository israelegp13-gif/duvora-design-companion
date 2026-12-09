import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "Duvora — Finanças a dois" },
    { name: "description", content: "Duas vidas. Um caminho em comum. Organizem as finanças do casal com mais clareza." },
    { property: "og:title", content: "Duvora — Finanças a dois" },
    { property: "og:description", content: "Duas vidas. Um caminho em comum. Organizem as finanças do casal com mais clareza." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  beforeLoad: () => {
    throw redirect({ to: "/inicio" });
  },
});
