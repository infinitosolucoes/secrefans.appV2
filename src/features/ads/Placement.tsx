import { inventory, ticket, viewer } from "./analytics";
import { media, live } from "./server";
import { Card } from "./Card";
export async function Placement({ slot, context = "" }: { slot: string; context?: string }) {
  if (!live()) return null;
  const list = (await inventory(context)).filter((c) => c.slot === slot);
  const c = list[Math.floor(Math.random() * list.length)];
  if (!c) return null;
  return (
    <Card
      ad
      logged={!!(await viewer()).uid}
      title={c.variant === "B" ? c.alternate : c.title}
      image={await media(c.image)}
      brand={c.brand}
      url={c.url}
      token={await ticket(c.id, c.business_id, "ad", c.variant)}
    />
  );
}
