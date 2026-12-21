import { describe, expect, it } from "vitest";

import { parseFrontMatter, parseOutputFile, parsePromptFile, resolveModel } from "./content-import";

const output = (front: string, body = "The fix is on line 12.") => `---\n${front}\n---\n\n${body}\n`;

describe("parseFrontMatter", () => {
  it("reads flat key: value pairs and strips quotes", () => {
    expect(parseFrontMatter(`---\ntitle: "Fix: a loop"\norder: 2\n---\nBody`)).toEqual({ data: { title: "Fix: a loop", order: "2" }, body: "Body" });
  });

  it("rejects files without a closed block, bad lines and repeated keys", () => {
    expect(parseFrontMatter("Body only")).toHaveProperty("error");
    expect(parseFrontMatter("---\ntitle: x\nBody")).toHaveProperty("error");
    expect(parseFrontMatter("---\n- list item\n---\nx")).toHaveProperty("error");
    expect(parseFrontMatter("---\na: 1\na: 2\n---\nx")).toHaveProperty("error");
  });

  it("handles CRLF line endings and a BOM", () => {
    expect(parseFrontMatter("﻿---\r\ntitle: x\r\n---\r\nBody\r\n")).toEqual({ data: { title: "x" }, body: "Body" });
  });
});

describe("parsePromptFile", () => {
  it("builds the prompt key from the task and folder", () => {
    expect(parsePromptFile("debugging", "failing-build", "---\ntitle: Fix a failing build\norder: 1\n---\nThe build fails with…")).toEqual({
      key: "debugging-failing-build",
      taskSlug: "debugging",
      title: "Fix a failing build",
      body: "The build fails with…",
      sortOrder: 1,
    });
  });

  it("needs a slug folder, a title and a body", () => {
    expect(parsePromptFile("debugging", "Failing Build", "---\ntitle: x\n---\ny")).toHaveProperty("error");
    expect(parsePromptFile("debugging", "x", "---\norder: 1\n---\ny")).toHaveProperty("error");
    expect(parsePromptFile("debugging", "x", "---\ntitle: x\n---\n")).toHaveProperty("error");
  });
});

describe("parseOutputFile", () => {
  it("reads an app capture", () => {
    expect(parseOutputFile("claude-sonnet-5.5", output("source: app\napp_plan: Claude Free\ncaptured_at: 2026-12-21"))).toEqual({
      modelRef: "claude-sonnet-5.5",
      sourceKind: "app",
      planName: "Claude Free",
      capturedVia: "Claude Free app",
      capturedOn: "2026-12-21",
      format: "markdown",
      outputTokens: null,
      output: "The fix is on line 12.",
    });
  });

  it("takes the model override, format and token count", () => {
    const r = parseOutputFile("x", output("source: api\napp_plan: OpenRouter\ncaptured_at: 2026-12-21\nmodel: openai/gpt-6.3-astra\nformat: code\noutput_tokens: 812"));
    expect(r).toMatchObject({ modelRef: "openai/gpt-6.3-astra", capturedVia: "OpenRouter API", format: "code", outputTokens: 812 });
  });

  it("rejects what would publish wrong data", () => {
    const err = (front: string, body?: string) => expect(parseOutputFile("m", output(front, body))).toHaveProperty("error");
    err("app_plan: Claude Free\ncaptured_at: 2026-12-21"); // no source
    err("source: app\ncaptured_at: 2026-12-21"); // app without plan
    err("source: app\napp_plan: Claude Free\ncaptured_at: 21/12/2026");
    err("source: app\napp_plan: Claude Free\ncaptured_at: 2026-13-45");
    err("source: app\napp_plan: Claude Free\ncaptured_at: 2026-12-21\nformat: html");
    err("source: app\napp_plan: Claude Free\ncaptured_at: 2026-12-21\noutput_tokens: many");
    err("source: app\napp_plan: Claude Free\ncaptured_at: 2026-12-21\ncapturedat: typo");
    err("source: app\napp_plan: Gemini Free\ncaptured_at: 2026-12-21\nformat: image_url", "not a url");
  });
});

describe("resolveModel", () => {
  const published = [{ slug: "anthropic/claude-sonnet-5.5" }, { slug: "openai/gpt-6.3-astra" }, { slug: "a/shared" }, { slug: "b/shared" }];

  it("matches the name after the provider, or the full slug", () => {
    expect(resolveModel("claude-sonnet-5.5", published)).toEqual({ slug: "anthropic/claude-sonnet-5.5" });
    expect(resolveModel("b/shared", published)).toEqual({ slug: "b/shared" });
  });

  it("asks for the full slug when two providers share a name, and rejects unknowns", () => {
    expect(resolveModel("shared", published)).toHaveProperty("error");
    expect(resolveModel("claude-opus-9", published)).toHaveProperty("error");
  });
});
