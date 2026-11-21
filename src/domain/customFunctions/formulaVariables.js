const RESERVED_CONSTANTS = new Set(['pi', 'e']);
const ALLOWED_FUNCTIONS = new Set([
  'sqrt',
  'abs',
  'sin',
  'cos',
  'tan',
  'log',
  'ln',
  'exp',
  'pow',
  'min',
  'max',
  'round',
  'floor',
  'ceil',
]);
const RESERVED_JS_NAMES = new Set(['__proto__', 'constructor', 'prototype']);

export function extractFormulaVariables(formula) {
  if (typeof formula !== 'string' || !formula.trim()) return [];
  const source = formula;
  const variables = [];
  const seen = new Set();

  let index = 0;
  while (index < source.length) {
    const ch = source[index];
    if (/[a-zA-Z_]/.test(ch)) {
      const start = index;
      while (index < source.length && /[a-zA-Z0-9_]/.test(source[index])) {
        index++;
      }
      const ident = source.slice(start, index);

      let nextNonSpace = index;
      while (nextNonSpace < source.length && /\s/.test(source[nextNonSpace])) {
        nextNonSpace++;
      }
      const isCall = source[nextNonSpace] === '(';

      if (
        !isCall &&
        !RESERVED_CONSTANTS.has(ident) &&
        !ALLOWED_FUNCTIONS.has(ident) &&
        !RESERVED_JS_NAMES.has(ident) &&
        !seen.has(ident)
      ) {
        seen.add(ident);
        variables.push(ident);
      }
      continue;
    }
    index++;
  }

  return variables;
}
