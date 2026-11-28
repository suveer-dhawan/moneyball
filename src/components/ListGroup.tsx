/** iOS-style grouped list: one rounded card, rows separated by hairlines. */
export default function ListGroup({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <ul className={`divide-y divide-line-subtle overflow-hidden rounded-2xl bg-surface-card ${className}`}>
      {children}
    </ul>
  );
}
