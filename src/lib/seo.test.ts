import { describe, expect, it } from "vitest";

import { clip, fitSentences, jsonLdScript, monthYear, rankingJsonLd, taskDescription, taskTitle } from "./seo";

const task = { slug: "refactoring", name: "Refactoring", summary: "Restructure code without changing behaviour." };

describe("seo", () => {
  it("titles tasks the way people search", () => {
    expect(monthYear("2026-12-21")).toBe("December 2026");
    expect(taskTitle(task, "2026-12-21")).toBe("Best AI model for refactoring code, December 2026");
    expect(taskTitle({ slug: "new-task", name: "Translation" }, "2027-01-02")).toBe("Best AI model for translation, January 2027");
  });

  it("describes the verdict, or says it's pending", () => {
    const d = taskDescription(task, { pick: { name: "Claude Fable 5.2" }, runnerUp: { name: "GPT-6.3 Astra" }, budgetPick: { name: "DeepSeek V4.1 Flash" } }, "2026-12-21");
    expect(d).toBe(
      "For refactoring code, use Claude Fable 5.2; GPT-6.3 Astra runner-up, DeepSeek V4.1 Flash budget pick. As of December 2026.",
    );
    expect(d.length).toBeLessThanOrEqual(160);
    expect(taskDescription(task, { pick: { name: "M1" }, runnerUp: null, budgetPick: null }, "2026-12-21")).toBe(
      "For refactoring code, use M1. Ranked on benchmarks, price, speed and context, as of December 2026.",
    );
    expect(taskDescription(task, { pick: null, runnerUp: null, budgetPick: null }, "2026-12-21")).toMatch(/Verdict pending/);
  });

  it("keeps whole sentences only", () => {
    expect(fitSentences(["One.", "Two two.", "Three."], 14)).toBe("One. Two two.");
  });

  it("clips at a word", () => {
    expect(clip("one two three", 9)).toBe("one two…");
    expect(clip("short")).toBe("short");
  });

  it("builds an ItemList and escapes it for a script tag", () => {
    const ld = rankingJsonLd("Best AI model for refactoring code", "https://x.test/tasks/refactoring", [{ name: "A </script>", url: "https://x.test/models/a/b" }]);
    expect(ld.itemListElement[0]).toEqual({ "@type": "ListItem", position: 1, name: "A </script>", url: "https://x.test/models/a/b" });
    expect(jsonLdScript(ld)).not.toContain("</script>");
  });
});
