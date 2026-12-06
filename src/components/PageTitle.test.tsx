import { render } from "@testing-library/react";
import { describe, test, expect } from "vitest";
import PageTitle, { APP_NAME } from "./PageTitle";

describe("PageTitle", () => {
  test("sets the browser tab title to the page name followed by the app name", () => {
    render(<PageTitle title="Dashboard" />);

    expect(document.title).toBe(`Dashboard | ${APP_NAME}`);
    expect(APP_NAME).toBe("Integrate Therapy");
  });

  test("removes its title when the page goes away", () => {
    const { unmount } = render(<PageTitle title="Dashboard" />);

    unmount();

    expect(document.title).toBe("");
  });
});
