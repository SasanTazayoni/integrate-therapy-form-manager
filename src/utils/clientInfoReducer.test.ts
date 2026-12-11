import { describe, test, expect } from "vitest";
import { clientInfoReducer, modalInitialState, ModalState } from "./clientInfoReducer";

describe("clientInfoReducer", () => {
  test("returns initial state for unknown action", () => {
    const state = clientInfoReducer(modalInitialState, { type: "UNKNOWN" } as never);
    expect(state).toEqual(modalInitialState);
  });

  test("sets name when action is SET_NAME", () => {
    const newState = clientInfoReducer(modalInitialState, {
      type: "SET_NAME",
      payload: "Alice",
    });
    expect(newState.name).toBe("Alice");
  });

  test("sets dob when action is SET_DOB", () => {
    const newState = clientInfoReducer(modalInitialState, {
      type: "SET_DOB",
      payload: "2000-01-01",
    });
    expect(newState.dob).toBe("2000-01-01");
  });

  test("sets error when action is SET_ERROR", () => {
    const newState = clientInfoReducer(modalInitialState, {
      type: "SET_ERROR",
      payload: "Invalid input",
    });
    expect(newState.error).toBe("Invalid input");
  });

  test("editing either field clears the error", () => {
    const stateWithError: ModalState = { ...modalInitialState, error: "Some error" };

    expect(clientInfoReducer(stateWithError, { type: "SET_NAME", payload: "A" }).error).toBe("");
    expect(clientInfoReducer(stateWithError, { type: "SET_DOB", payload: "2000-01-01" }).error).toBe("");
  });
});
