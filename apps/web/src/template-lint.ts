import { json as jsonLanguage, jsonParseLinter } from '@codemirror/lang-json';
import { linter, type Diagnostic } from '@codemirror/lint';
import { validateRenderableTemplate } from '@personal-resume/renderer';
import type { ValidationIssue } from '@personal-resume/protocol';

const parser = jsonLanguage().language.parser;
const syntaxDiagnostics = jsonParseLinter();

export function templateIssues(value: unknown): ValidationIssue[] {
  return validateRenderableTemplate(value).errors ?? [];
}

export const templateJsonLint = linter((view) => {
  const syntax = syntaxDiagnostics(view);
  if (syntax.length) return syntax;
  const source = view.state.doc.toString();
  const tree = parser.parse(source);
  return templateIssues(JSON.parse(source)).map((issue) => {
    let node = tree.topNode.firstChild ?? tree.topNode;
    for (const part of issue.path) {
      if (typeof part === 'number' && node.name === 'Array') {
        let item = node.firstChild?.nextSibling;
        for (let index = 0; item && index < part; index++)
          item = item.nextSibling?.nextSibling ?? null;
        if (!item || item.name === ']') break;
        node = item;
      } else if (typeof part === 'string' && node.name === 'Object') {
        const property = node.getChildren('Property').find((child) => {
          const key = child.getChild('PropertyName');
          return key && JSON.parse(source.slice(key.from, key.to)) === part;
        });
        if (!property?.lastChild) break;
        node = property.lastChild;
      } else break;
    }
    return {
      from: node.from,
      to: node.firstChild && node.name === 'Object' ? node.firstChild.to : node.to,
      severity: 'error',
      message: issue.message,
    } satisfies Diagnostic;
  });
});

export function templateFieldLint(path: string[], check: (source: string) => ValidationIssue[]) {
  return linter((view) =>
    check(view.state.doc.toString())
      .filter((issue) => issue.path.join('.') === path.join('.'))
      .map((issue) => ({
        from: 0,
        to: view.state.doc.line(1).to,
        severity: 'error',
        message: issue.message,
      })),
  );
}
