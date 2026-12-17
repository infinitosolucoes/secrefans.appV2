import { expect, it } from "vitest";
import { formatLastSeen } from "@/lib/format";

it("usa o dia civil de Brasília na virada do ano", () => {
  const now = new Date("2027-01-01T03:10:00Z");
  expect(formatLastSeen("2027-01-01T03:05:00Z", now)).toBe("Visto por último hoje às 00:05");
  expect(formatLastSeen("2027-01-01T02:59:00Z", now)).toBe("Visto por último ontem às 23:59");
  expect(formatLastSeen("2026-12-30T15:01:00Z", now)).toBe(
    "Visto por último em 30/12/2026 às 12:01",
  );
  expect(formatLastSeen("inválido", now)).toBe("");
});
