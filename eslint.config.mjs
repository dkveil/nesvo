import tseslint from 'typescript-eslint';
import hooks from 'eslint-plugin-react-hooks';
import refresh from 'eslint-plugin-react-refresh';
import prettier from 'eslint-config-prettier';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const oldWorkspaces = [
  'apps/host',
  'apps/desktop',
  'apps/web',
  'apps/mobile-client',
  'apps/design-system',
  'packages/contracts',
];
const oldPackages = [
  '@nesvo/host',
  '@nesvo/desktop',
  '@nesvo/web',
  '@nesvo/mobile-client',
  '@nesvo/design-system',
  '@nesvo/contracts',
];
const isOldWorkspacePath = target => {
  const path = relative(root, target).split(sep).join('/');
  return oldWorkspaces.some(
    workspace => path === workspace || path.startsWith(`${workspace}/`),
  );
};
const isOldPackage = specifier =>
  oldPackages.some(
    name => specifier === name || specifier.startsWith(`${name}/`),
  );
const noOldWorkspaceImports = {
  meta: {
    type: 'problem',
    messages: {
      old: 'Nesvo Next never imports from the old workspaces ({{source}}).',
    },
    schema: [],
  },
  create(context) {
    const check = node => {
      if (!node || node.type !== 'Literal' || typeof node.value !== 'string')
        return;
      const specifier = node.value;
      const local =
        specifier.startsWith('.') || isAbsolute(specifier)
          ? resolve(dirname(context.filename), specifier)
          : null;
      if (
        isOldPackage(specifier) ||
        (local !== null && isOldWorkspacePath(local))
      )
        context.report({ node, messageId: 'old', data: { source: specifier } });
    };
    return {
      ImportDeclaration: node => check(node.source),
      ExportAllDeclaration: node => check(node.source),
      ExportNamedDeclaration: node => check(node.source),
      ImportExpression: node => check(node.source),
      CallExpression: node => {
        if (node.callee.type === 'Identifier' && node.callee.name === 'require')
          check(node.arguments[0]);
      },
    };
  },
};
const nextFiles = [
  'apps/host-next/**/*.{ts,tsx,mjs,js}',
  'apps/desktop-next/**/*.{ts,tsx,mjs,js}',
  'packages/contracts-next/**/*.{ts,tsx,mjs,js}',
  'scripts/next-*.mjs',
];

const typed = [
  'apps/design-system/{.storybook,src}/**/*.{ts,tsx}',
  'apps/desktop/src/**/*.{ts,tsx}',
  'apps/host/src/**/*.ts',
  'apps/mobile-client/src/**/*.{ts,tsx}',
  'packages/contracts/src/**/*.ts',
  'apps/web/src/**/*.{ts,tsx}',
  'apps/web/tests/**/*.{ts,tsx}',
  'apps/web/*.ts',
  'apps/host-next/src/**/*.ts',
  'apps/desktop-next/src/**/*.{ts,tsx}',
  'apps/desktop-next/*.ts',
  'apps/desktop-next/.storybook/**/*.{ts,tsx}',
  'packages/contracts-next/src/**/*.ts',
];
export default tseslint.config(
  {
    ignores: [
      'apps/design-system/generated/**',
      'apps/design-system/storybook-static/**',
      'apps/desktop-next/storybook-static/**',
      '**/dist/**',
      '**/node_modules/**',
      '**/release/**',
      'apps/web/.next/**',
      'apps/web/.open-next/**',
      'apps/web/.wrangler/**',
      'apps/web/next-env.d.ts',
    ],
  },
  ...tseslint.configs.recommended.map(config => ({ ...config, files: typed })),
  {
    files: ['apps/design-system/src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': hooks },
    rules: hooks.configs.recommended.rules,
  },
  {
    files: ['apps/desktop/src/renderer/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': hooks, 'react-refresh': refresh },
    rules: {
      ...hooks.configs.recommended.rules,
      'react-refresh/only-export-components': [
        'error',
        {
          allowConstantExport: true,
          allowExportNames: [
            'buttonVariants',
            'badgeVariants',
            'toggleVariants',
          ],
        },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            'effect',
            'effect/*',
            '@nesvo/host',
            '@nesvo/host/*',
            'node:*',
            'electron',
            '../../main/*',
            '../../preload/*',
          ],
          paths: [
            {
              name: '@/shared/lib/use-panel-width',
              importNames: ['usePanelWidth'],
              message: 'SidePanel owns drawer widths.',
            },
            {
              name: '@/shared/ui/panel-resizer',
              message: 'SidePanel owns drawer resizing.',
            },
            {
              name: '@/shared/ui/sheet',
              importNames: ['SheetContent'],
              message:
                'Use SidePanel for right drawers or LeftSheetContent for navigation.',
            },
          ],
        },
      ],
    },
  },
  {
    files: [
      'apps/desktop/src/renderer/src/widgets/workflow-assistant/index.tsx',
    ],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'ImportDeclaration[source.value="@/shared/ui/dialog"], ImportDeclaration[source.value="@/shared/ui/sheet"]',
          message: 'Use SidePanel for this right drawer.',
        },
      ],
    },
  },
  {
    files: ['apps/mobile-client/src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': hooks },
    rules: {
      ...hooks.configs.recommended.rules,
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            'effect',
            'effect/*',
            'node:*',
            'electron',
            '@nesvo/host',
            '@nesvo/host/*',
            '@nesvo/desktop',
          ],
        },
      ],
    },
  },
  {
    files: ['packages/contracts/src/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            'effect',
            'effect/*',
            'node:*',
            'electron',
            'react',
            '@nesvo/host',
            '@nesvo/desktop',
          ],
        },
      ],
    },
  },
  {
    files: ['apps/web/src/**/*.{ts,tsx}', 'apps/web/tests/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': hooks },
    rules: {
      ...hooks.configs.recommended.rules,
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            'effect',
            'effect/*',
            'electron',
            '@nesvo/host',
            '@nesvo/host/*',
            '@nesvo/desktop',
          ],
        },
      ],
    },
  },
  {
    files: nextFiles,
    plugins: {
      'nesvo-next': {
        rules: { 'no-old-workspace-imports': noOldWorkspaceImports },
      },
    },
    rules: {
      'max-lines': ['error', { max: 600 }],
      'nesvo-next/no-old-workspace-imports': 'error',
    },
  },
  {
    files: [
      'apps/host-next/src/**/*.ts',
      'apps/desktop-next/src/**/*.{ts,tsx}',
      'packages/contracts-next/src/**/*.ts',
    ],
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/ban-ts-comment': [
        'error',
        { 'ts-ignore': true, 'ts-nocheck': true, 'ts-expect-error': true },
      ],
    },
  },
  {
    files: ['packages/contracts-next/src/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: ['node:*', 'electron', 'react', '@nesvo/*'] },
      ],
    },
  },
  {
    files: ['apps/desktop-next/src/renderer/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': hooks, 'react-refresh': refresh },
    rules: {
      ...hooks.configs.recommended.rules,
      'react-refresh/only-export-components': [
        'error',
        { allowConstantExport: true, allowExportNames: ['buttonVariants'] },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            'node:*',
            'electron',
            '@nesvo/host-next',
            '@nesvo/host-next/*',
            '../../main/*',
            '../../preload/*',
          ],
        },
      ],
    },
  },
  prettier,
);
