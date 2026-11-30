import { SECRET_NAME } from './compose';

const REFERENCE =
  /\$env:([A-Za-z_][A-Za-z0-9_]*)|\$\{([A-Za-z_][A-Za-z0-9_]*)[^}]*\}|\$([A-Za-z_][A-Za-z0-9_]*)|%([A-Za-z_][A-Za-z0-9_]*)%/g;

export const referencedVariables = (text: string) => {
  const names = new Set<string>();
  for (const match of text.matchAll(REFERENCE)) {
    const name = match[1] ?? match[2] ?? match[3] ?? match[4];
    if (name) names.add(name);
  }
  return [...names];
};

export const restrictedReferences = (
  text: string,
  needs: readonly string[],
) =>
  referencedVariables(text).filter(
    name => SECRET_NAME.test(name) && !needs.includes(name),
  );

export const withheldNotice = (names: readonly string[]) =>
  names.length === 0
    ? null
    : `Nesvo removed ${names.join(', ')} because this workflow comes from a source that is not trusted. Add needs: [${names.map(name => 'env:' + name).join(', ')}] to the step, or trust the repository.`;

const NOT_FOUND =
  /command not found|: not found\b|is not recognized as an internal or external command|is not recognized as (?:the )?name of a cmdlet|is not recognized as a name of a cmdlet/i;

export const missingProgramHint = (code: number | null, output: string) =>
  code === 127 || (code !== 0 && code !== null && NOT_FOUND.test(output))
    ? 'A program was not found in the environment this step received. See Settings › About › Terminal environment, or read it with environment-read and find the program with environment-probe.'
    : null;
