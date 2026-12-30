import Link from "next/link";
import { Icon } from "./icons";

interface Props {
  title: string;
  /** Short text at the right of the title. */
  note?: React.ReactNode;
  /** Where this board was opened from. */
  back?: { href: string; label: string };
  /** The board and whatever sits right above and below it. */
  board: React.ReactNode;
  /** Buttons that belong to the board, like the move controls. */
  controls?: React.ReactNode;
  children: React.ReactNode;
}

/** Every screen with a board: the wooden table where one plays, and beside or
 *  below it, the plain area where one reads. */
export default function Stage({ title, note, back, board, controls, children }: Props) {
  return (
    <div className="stage">
      <section className="wood wood-top" aria-label="Tablero">
        <header className="stage-head">
          {back && <Link href={back.href} aria-label={`Volver a ${back.label}`} className="-ml-2 grid h-11 w-9 shrink-0 place-items-center"><Icon name="prev" /></Link>}
          <h1 className="min-w-0 flex-1 truncate text-[1.1875rem] leading-tight">{title}</h1>
          {note && <div className="num shrink-0 text-sm text-wood-soft">{note}</div>}
        </header>
        <div className={`stage-board ${controls ? "stage-with-controls" : ""}`}>
          {board}
          {controls}
        </div>
      </section>
      <div className="min-w-0 space-y-4 pt-4 lg:pt-0 wide:py-3">{children}</div>
    </div>
  );
}
