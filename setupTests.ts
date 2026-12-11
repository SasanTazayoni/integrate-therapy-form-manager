import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";
import { ensureWorkingStorage } from "./src/utils/ensureWorkingStorage";

ensureWorkingStorage([globalThis, window]);
Element.prototype.scrollIntoView = () => {};

afterEach(cleanup);
