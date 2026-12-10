import { describe, test, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import YSQ from "./YSQ";
import SMI from "./SMI";

vi.mock("../components/QuestionnaireForm", () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useParams: () => ({ token: "dummy-token" }),
    useNavigate: () => vi.fn(),
  };
});

describe.each([
  ["YSQ", YSQ, 232],
  ["SMI", SMI, 124],
])("%s page", (_, Page, questionCount) => {
  test("gives every answer box a unique name made of its question number and text", () => {
    const { getAllByRole } = render(
      <MemoryRouter>
        <Page />
      </MemoryRouter>
    );

    const inputs = getAllByRole("spinbutton");
    expect(inputs).toHaveLength(questionCount);

    const named = getAllByRole("spinbutton", { name: /^Question \d+ \S/ });
    expect(named).toHaveLength(questionCount);

    const labelIds = inputs.map((input) => input.getAttribute("aria-labelledby"));
    expect(new Set(labelIds).size).toBe(questionCount);
  });
});
