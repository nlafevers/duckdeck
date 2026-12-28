interface OutsideLinkProps {
  href: string;
  children: string;
}

/** A link that leaves the app open. */
export function OutsideLink({ href, children }: OutsideLinkProps) {
  return (
    <a href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}
