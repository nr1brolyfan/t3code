import { expect, it } from "vite-plus/test";
import ts from "typescript";

const packages = ts.sys.resolvePath(`${import.meta.dirname}/../..`);

function allowed(owner: string, file: string, specifier: string) {
  if (specifier.startsWith(".")) {
    const target = ts.sys.resolvePath(`${file}/../${specifier}`);
    return target.startsWith(`${packages}/${owner}/src/`);
  }
  if (specifier.split("/").includes("..")) return false;
  return (
    specifier === "effect" ||
    specifier.startsWith("effect/") ||
    (specifier.startsWith("@fork/") && !specifier.startsWith("@fork/integration")) ||
    (owner === "fork-integration" && specifier.startsWith("@t3tools/contracts/"))
  );
}

it("keeps upstream dependencies in the integration adapter", () => {
  const violations: string[] = [];
  const owners = ts.sys.getDirectories(packages).filter((name) => name.startsWith("fork-"));
  expect(owners).toContain("fork-integration");
  for (const owner of owners) {
    const files = ts.sys.readDirectory(`${packages}/${owner}/src`, undefined, undefined, ["**/*"]);
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      if (!/\.[cm]?[jt]sx?$/.test(file)) continue;
      const text = ts.sys.readFile(file);
      if (text === undefined) throw new Error(`Missing source: ${file}`);
      const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest);
      function visit(node: ts.Node) {
        const check = (target: ts.Node | undefined) => {
          if (!target || !ts.isStringLiteralLike(target) || !allowed(owner, file, target.text)) {
            violations.push(`${file}: ${node.getText(source)}`);
          }
        };
        if (ts.isImportDeclaration(node)) check(node.moduleSpecifier);
        if (ts.isExportDeclaration(node) && node.moduleSpecifier) check(node.moduleSpecifier);
        if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
          check(node.argument.literal);
        }
        if (
          ts.isCallExpression(node) &&
          (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
            (ts.isIdentifier(node.expression) && node.expression.text === "require"))
        ) {
          check(node.arguments[0]);
        }
        ts.forEachChild(node, visit);
      }
      visit(source);
    }
  }
  expect(violations).toEqual([]);
});
