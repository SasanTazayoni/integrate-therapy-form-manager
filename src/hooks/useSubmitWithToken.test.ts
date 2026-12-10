import { renderHook, act } from "@testing-library/react";
import { describe, test, expect, vi, beforeEach } from "vitest";
import useSubmitWithToken from "./useSubmitWithToken";
import * as submitHelpers from "../utils/submitFormWithToken";
import type { SubmitFormParams } from "../utils/submitFormWithToken";

const params = {} as SubmitFormParams;

const deferred = () => {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

describe("useSubmitWithToken", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  test("is submitting only while the request is in progress", async () => {
    const request = deferred();
    vi.spyOn(submitHelpers, "submitFormWithToken").mockReturnValue(request.promise);
    const { result } = renderHook(() => useSubmitWithToken());

    expect(result.current.submitting).toBe(false);

    let submission!: Promise<void>;
    act(() => {
      submission = result.current.submit(params);
    });
    expect(result.current.submitting).toBe(true);

    await act(async () => {
      request.resolve();
      await submission;
    });
    expect(result.current.submitting).toBe(false);
  });

  test("ignores further submits while one is in progress, even before re-rendering", async () => {
    const request = deferred();
    const submitSpy = vi.spyOn(submitHelpers, "submitFormWithToken").mockReturnValue(request.promise);
    const { result } = renderHook(() => useSubmitWithToken());

    let first!: Promise<void>;
    act(() => {
      first = result.current.submit(params);
      void result.current.submit(params);
    });
    act(() => {
      void result.current.submit(params);
    });

    expect(submitSpy).toHaveBeenCalledTimes(1);
    expect(submitSpy).toHaveBeenCalledWith(params);

    await act(async () => {
      request.resolve();
      await first;
    });
  });

  test("allows submitting again once the previous attempt has finished, even if it failed", async () => {
    const request = deferred();
    const submitSpy = vi
      .spyOn(submitHelpers, "submitFormWithToken")
      .mockReturnValueOnce(request.promise)
      .mockResolvedValueOnce(undefined);
    const { result } = renderHook(() => useSubmitWithToken());

    let first!: Promise<void>;
    act(() => {
      first = result.current.submit(params);
    });
    await act(async () => {
      request.reject(new Error("network down"));
      await first.catch(() => {});
    });
    expect(result.current.submitting).toBe(false);

    await act(async () => {
      await result.current.submit(params);
    });
    expect(submitSpy).toHaveBeenCalledTimes(2);
  });
});
