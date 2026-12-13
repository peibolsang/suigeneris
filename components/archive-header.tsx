type ArchiveHeaderProps = {
  kicker: string;
  title: string;
  description?: string;
};

export function ArchiveHeader({ kicker, title, description }: ArchiveHeaderProps) {
  return (
    <header className="mb-6 grid gap-6 lg:grid-cols-[0.7fr_1fr] lg:items-end">
      <div>
        <p className="eyebrow">{kicker}</p>
        <h1 className="mt-3 font-display text-[clamp(2.75rem,12vw,4.2rem)] leading-none tracking-[-0.06em]">
          {title}
        </h1>
      </div>
      {description && (
        <p className="max-w-3xl text-lg leading-8 text-[var(--muted)] lg:ml-[calc(6.5%+0.275rem)]">
          {description}
        </p>
      )}
    </header>
  );
}
