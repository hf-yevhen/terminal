// @vitest-environment jsdom
import { afterEach, expect, test } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import Home from "./page";

afterEach(cleanup);

test("home page shows the Scalp Terminal title", () => {
  render(<Home />);
  expect(screen.getByRole("heading", { level: 1, name: "Scalp Terminal" })).toBeDefined();
});
