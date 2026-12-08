import * as fs from "node:fs";
import * as path from "node:path";
import { describe, it, expect } from "vitest";
import { repoRoot } from "../helpers/fixtures";

// The sketch rules use only regex syntax common to Oniguruma and JS, so
// their patterns are checked here with RegExp against lines of real
// sketches.  This does not run the TextMate engine.

const grammar = JSON.parse(
  fs.readFileSync(path.join(repoRoot, "syntaxes/xeto.tmLanguage.json"), "utf-8")
);
const repo = grammar.repository;
const re = (src: string): RegExp => new RegExp(src);
const brace = repo.sketchBrace.patterns;
const attrs = repo.sketchAttrs.patterns;

describe("grammar: sketch", () => {
  it("proto includes the sketch block before the plain heredoc", () => {
    const incs = repo.proto.patterns.map((p: { include: string }) => p.include);
    expect(incs).toContain("#embeddedSketch");
    expect(incs.indexOf("#embeddedSketch")).toBeLessThan(incs.indexOf("#heredoc"));
  });

  it("package.json maps the sketch scope", () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, "package.json"), "utf-8"));
    const xeto = pkg.contributes.grammars.find((g: { language: string }) => g.language === "xeto");
    expect(xeto.embeddedLanguages["meta.embedded.block.sketch"]).toBe("html");
  });

  it("begins at sketch:--- and ends at the heredoc close", () => {
    expect(re(repo.embeddedSketch.begin).exec("  <sketch:---")?.[1]).toBe("sketch");
    expect(re(repo.embeddedSketch.end).test("  --->")).toBe(true);
  });

  it("splits widget tags from element tags", () => {
    const widget = re(repo.sketchWidgetTag.begin);
    const elem = re(repo.sketchElemTag.begin);
    expect(widget.exec("<TextField part")?.[2]).toBe("TextField");
    expect(widget.exec("</ButtonGroup>")?.[2]).toBe("ButtonGroup");
    expect(widget.exec("<ion::Button>")?.[2]).toBe("ion::Button");
    expect(widget.test("<div")).toBe(false);
    expect(elem.exec("<div data-slot")?.[2]).toBe("div");
    expect(elem.test("<Button")).toBe(false);
  });

  it("reads directive braces and plain expressions", () => {
    const dir = re(brace[0].begin);
    expect(dir.exec("{#if s.statusIcon != null}")?.slice(2)).toEqual(["#", "if"]);
    expect(dir.exec("{/if}")?.slice(2)).toEqual(["/", "if"]);
    expect(dir.exec("{:else}")?.slice(2)).toEqual([":", "else"]);
    expect(dir.exec("{@text $<search>}")?.slice(2)).toEqual(["@", "text"]);
    expect(dir.test("{this.items}")).toBe(false);
    expect(re(brace[1].begin).test("{this.items}")).toBe(true);
  });

  it("marks locale keys, qualified and dotted", () => {
    const loc = re(repo.sketchLocale.match);
    expect(loc.exec("{@text $<zoomOut>}")?.[0]).toBe("$<zoomOut>");
    expect(loc.exec("{@text $<ionChart::excludeAll>}")?.[0]).toBe("$<ionChart::excludeAll>");
    expect(loc.exec("{@text $<addTag.help>}")?.[0]).toBe("$<addTag.help>");
  });

  it("marks locale keys in expressions and quoted values", () => {
    const incs = (ps: { include?: string }[]) => ps.map((p) => p.include);
    expect(incs(repo.sketchExprBody.patterns)).toContain("#sketchLocale");
    expect(incs(attrs[5].patterns)).toContain("#sketchLocale");
    expect(incs(attrs[6].patterns)).toContain("#sketchLocale");
  });

  it("splits prefixed attributes", () => {
    const pre = re(attrs[2].match);
    expect(pre.exec("on:pointerdown=")?.slice(1)).toEqual(["on", ":", "pointerdown"]);
    expect(pre.exec("bind:value=")?.slice(1)).toEqual(["bind", ":", "value"]);
    expect(pre.exec("attr:aria-label=")?.slice(1)).toEqual(["attr", ":", "aria-label"]);
  });

  it("reads tw values as whole Tailwind classes", () => {
    expect(re(repo.sketchTw.begin).exec('tw="flex"')?.[1]).toBe("tw");
    const cls = new RegExp(repo.sketchTw.patterns[1].match, "g");
    const line = "h-auto min-h-0 [&_[data-slot=scroll-area-content]]:max-w-full data-selected:stroke-primary";
    expect(line.match(cls)).toEqual([
      "h-auto",
      "min-h-0",
      "[&_[data-slot=scroll-area-content]]:max-w-full",
      "data-selected:stroke-primary",
    ]);
  });
});
