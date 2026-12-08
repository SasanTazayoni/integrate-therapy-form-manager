import { render } from "@testing-library/react";
import { describe, test, expect } from "vitest";
import SubmittedPage from "./Submitted";

describe("SubmittedPage", () => {
  test("renders the thank you heading", () => {
    const { getByText } = render(<SubmittedPage />);
    expect(getByText("Thank you!")).toBeInTheDocument();
    expect(document.title).toBe("Form submitted | Integrate Therapy");
  });

  test("renders the success message paragraph", () => {
    const { getByText } = render(<SubmittedPage />);
    expect(
      getByText("Your form has been successfully submitted.")
    ).toBeInTheDocument();
  });

  test("renders the informational text paragraph", () => {
    const { getByText } = render(<SubmittedPage />);
    expect(
      getByText("You may now safely close this tab or browser window.")
    ).toBeInTheDocument();
  });
});
