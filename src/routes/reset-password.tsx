import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";

// Public compatibility entry for recovery links; the shared form lives at /auth.
export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Redefinir senha — Duvora" },
      { name: "description", content: "Defina uma nova senha para acessar seu espaço no Duvora." },
      { property: "og:title", content: "Redefinir senha — Duvora" },
      {
        property: "og:description",
        content: "Defina uma nova senha para acessar seu espaço no Duvora.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  useEffect(() => {
    // Preserve Supabase PKCE query parameters and implicit-flow tokens in the fragment.
    // The auth client exchanges them on /auth; they are never copied to app storage or logs.
    const params = new URLSearchParams(window.location.search);
    params.set("mode", "recovery");
    window.location.replace(window.location.origin + "/auth?" + params.toString() + window.location.hash);
  }, []);
  return (
    <main className="flex min-h-screen items-center justify-center bg-cream">
      <p role="status" className="text-brand">
        Preparando a recuperação de senha...
      </p>
    </main>
  );
}
