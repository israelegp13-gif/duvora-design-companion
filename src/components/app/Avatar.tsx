export function PersonAvatar({ name, url, size = 48 }: { name?: string | null | undefined; url?: string | null | undefined; size?: number }) {
  const initial = (name ?? "?").trim().charAt(0).toUpperCase() || "?";
  return url ? (
    <img src={url} alt={name ?? ""} width={size} height={size} referrerPolicy="no-referrer" className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span className="flex shrink-0 items-center justify-center rounded-full bg-brand-mint font-serif text-brand" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {initial}
    </span>
  );
}
