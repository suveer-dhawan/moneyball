/** Sentence-case heading above a ListGroup or card, with optional trailing content. */
export default function SectionHeader({
  title,
  trailing,
  className = "",
}: {
  title: string;
  trailing?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`mb-2 flex items-baseline justify-between gap-3 px-1 ${className}`}>
      <h2 className="text-[15px] font-semibold text-fg-base">{title}</h2>
      {trailing}
    </div>
  );
}
