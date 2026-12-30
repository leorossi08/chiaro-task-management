import { expect, it } from "vitest";
import { newReach, sideAsked } from "../columnTurn";

const area = { left: 0, right: 400 };

it("asks for the column on the side the card was pulled to", () => {
  const reach = newReach();
  expect(sideAsked(200, area, reach)).toBe(0);
  expect(sideAsked(390, area, reach)).toBe(1);
  expect(sideAsked(300, area, reach)).toBe(0);
  expect(sideAsked(10, area, reach)).toBe(-1);
});

it("ignores a card picked up near a side until it is pulled there", () => {
  const reach = newReach();
  expect(sideAsked(385, area, reach)).toBe(0);
  expect(sideAsked(395, area, reach)).toBe(0);
  expect(sideAsked(340, area, reach)).toBe(0);
  expect(sideAsked(390, area, reach)).toBe(1);
});
