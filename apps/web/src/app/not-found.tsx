import Link from "next/link";
import { Empty } from "@/components/ui";

export default function NotFound() {
  return <Empty title="Esta página no existe"><Link href="/" className="text-accent underline">Volver al inicio</Link></Empty>;
}
