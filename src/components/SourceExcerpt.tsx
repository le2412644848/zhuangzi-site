import { locateText } from "@/lib/reading-text";

type Props = {
  original: string;
  source?: string | undefined;
  before?: number;
  after?: number;
} & ({ phrase: string } | { range: [number, number] | null });

/** 范围按显示字形算，繁体投影按码点从底本逐片截取，不从简体猜原字。 */
export default function SourceExcerpt(props: Props) {
  const { original, source, before = 36, after = 54 } = props;
  const range = "range" in props ? props.range : locateText(original, props.phrase);
  if (!range) return <span data-source-text={source}>{original}</span>;
  const chars = Array.from(original);
  const raw = source ? Array.from(source) : undefined;
  const start = Array.from(original.slice(0, range[0])).length;
  const end = start + Array.from(original.slice(...range)).length;
  const left = Math.max(0, start - before);
  const right = Math.min(chars.length, end + after);
  const slice = (from: number, to: number) => (
    <span data-source-text={raw?.slice(from, to).join("")}>{chars.slice(from, to).join("")}</span>
  );
  return (
    <>
      {left > 0 && "…"}{slice(left, start)}
      <mark>{slice(start, end)}</mark>
      {slice(end, right)}{right < chars.length && "…"}
    </>
  );
}
