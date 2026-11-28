import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { pathToFileURL } from "node:url";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { type Connection } from "vscode-languageserver";
import { LibraryManager } from "../../server/src/libraries/LibManager";
import { populateLibraryManager, uriToLibs } from "../../server/src/parseDocument";
import { VARS } from "../../server/src/utils";
import { compile } from "../helpers/fixtures";

VARS.env = "NODE";

// NODE mode resolves lib.xeto from disk and never touches the connection
const connection = {} as unknown as Connection;

let root: string;

const writeFile = (rel: string, text: string): string => {
  const file = path.join(root, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return pathToFileURL(file).toString();
};

beforeAll(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "xeto-lib-ownership-"));
});

afterAll(() => {
  fs.rmSync(root, { recursive: true, force: true });
});

describe("lib ownership", () => {
  it("binds a file next to lib.xeto to its lib", async () => {
    writeFile("acme/lib.xeto", 'pragma: Lib < version: "1.0.0" >\n');
    const uri = writeFile("acme/widget.xeto", "Widget: Dict\n");
    const lm = new LibraryManager();

    await populateLibraryManager(compile("Widget: Dict\n", uri), connection, lm);

    expect(uriToLibs.get(uri)?.name).toBe("acme");
    expect(lm.getLib("acme")?.rootProto.children.Widget).toBeDefined();
  });

  it("binds a file in a lib subfolder to its lib", async () => {
    writeFile("acme/lib.xeto", 'pragma: Lib < version: "1.0.0" >\n');
    const uri = writeFile("acme/widget/button.xeto", "Button: Dict\n");
    const lm = new LibraryManager();

    await populateLibraryManager(compile("Button: Dict\n", uri), connection, lm);

    expect(uriToLibs.get(uri)?.name).toBe("acme");
    expect(lm.getLib("acme")?.rootProto.children.Button).toBeDefined();
  });

  it("leaves a file with no enclosing lib.xeto unbound", async () => {
    const uri = writeFile("loose/thing.xeto", "Thing: Dict\n");
    const lm = new LibraryManager();

    await populateLibraryManager(compile("Thing: Dict\n", uri), connection, lm);

    expect(uriToLibs.get(uri)).toBeUndefined();
    expect(lm.getLib("loose")).toBeUndefined();
  });
});
