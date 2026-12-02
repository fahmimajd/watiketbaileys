// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vitest";
import api from "../../services/api";
import downloadDocument from "./downloadDocument";

vi.mock("../../services/api", () => ({ default: { get: vi.fn() } }));

afterEach(() => {
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

test("downloads an old cross-origin spreadsheet with its original filename", async () => {
  vi.useFakeTimers();
  const file = new Blob(["spreadsheet"], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  api.get.mockResolvedValue({ data: file });
  window.URL.createObjectURL = vi.fn(() => "blob:spreadsheet");
  window.URL.revokeObjectURL = vi.fn();
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

  await downloadDocument({
    mediaType: "document",
    mediaUrl: "http://10.11.10.7:8080/public/smgok-1794897641055.vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    body: "PPPK PW belum isi email.xlsx"
  });

  expect(api.get).toHaveBeenCalledWith("http://10.11.10.7:8080/public/smgok-1794897641055.vnd.openxmlformats-officedocument.spreadsheetml.sheet", { responseType: "blob" });
  expect(window.URL.createObjectURL).toHaveBeenCalledWith(file);
  expect(click).toHaveBeenCalledTimes(1);
  expect(click.mock.contexts[0].download).toBe("PPPK PW belum isi email.xlsx");
  vi.runOnlyPendingTimers();
  expect(window.URL.revokeObjectURL).toHaveBeenCalledWith("blob:spreadsheet");
});

test("downloads a captioned legacy spreadsheet with an Excel extension", async () => {
  vi.useFakeTimers();
  api.get.mockResolvedValue({ data: new Blob(["spreadsheet"]) });
  window.URL.createObjectURL = vi.fn(() => "blob:spreadsheet");
  window.URL.revokeObjectURL = vi.fn();
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

  await downloadDocument({
    mediaType: "document",
    mediaUrl: "http://10.11.10.7:8080/public/smgok-1794897641055.vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    body: "Silakan dicek"
  });

  expect(click.mock.contexts[0].download).toBe("document.xlsx");
});
