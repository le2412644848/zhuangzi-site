interface CollectionHeadingProps {
  title: string;
  subtitle: string;
  art: "bamboo" | "pine" | "plum";
}

export default function CollectionHeading({ title, subtitle, art }: CollectionHeadingProps) {
  return (
    <header className={`collection-heading ${art}`}>
      <h1>{title}</h1>
      <p>{subtitle}</p>
    </header>
  );
}
