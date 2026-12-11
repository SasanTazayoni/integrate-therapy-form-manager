export type ModalState = {
  name: string;
  dob: string;
  error: string;
};

export type ModalAction =
  | { type: "SET_NAME"; payload: string }
  | { type: "SET_DOB"; payload: string }
  | { type: "SET_ERROR"; payload: string };

export const modalInitialState: ModalState = {
  name: "",
  dob: "",
  error: "",
};

export function clientInfoReducer(
  state: ModalState,
  action: ModalAction
): ModalState {
  switch (action.type) {
    case "SET_NAME":
      return { ...state, name: action.payload, error: "" };
    case "SET_DOB":
      return { ...state, dob: action.payload, error: "" };
    case "SET_ERROR":
      return { ...state, error: action.payload };
    default:
      return state;
  }
}
