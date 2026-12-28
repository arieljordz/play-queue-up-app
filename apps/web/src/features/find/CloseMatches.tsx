/** Says that what is listed only resembles what was typed (L10). Empty for a normal search. */
export default function CloseMatches({ to }: { to: string | false | undefined }) {
  return (
    <p role="status" className="px-1 py-2 text-sm text-muted empty:hidden">
      {to && `Nothing for “${to}”. Showing close matches.`}
    </p>
  );
}
