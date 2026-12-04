import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import ts from 'typescript';

const rendererPath = 'apps/desktop/src/renderer/src';
const catalogPath = 'apps/design-system/src/catalog';
const intrinsicTags = new Set(
  'div span p section form nav header footer main aside article fieldset template'.split(
    ' ',
  ),
);
const svgTags = new Set(
  (
    'svg animate animateMotion animateTransform circle clipPath defs desc ellipse ' +
    'feBlend feColorMatrix feComponentTransfer feComposite feConvolveMatrix feDiffuseLighting ' +
    'feDisplacementMap feDistantLight feDropShadow feFlood feFuncA feFuncB feFuncG feFuncR ' +
    'feGaussianBlur feImage feMerge feMergeNode feMorphology feOffset fePointLight ' +
    'feSpecularLighting feSpotLight feTile feTurbulence filter foreignObject g image line ' +
    'linearGradient marker mask metadata mpath path pattern polygon polyline radialGradient ' +
    'rect set stop switch symbol text textPath tspan use view'
  ).split(' '),
);

const spacing = String.raw`\d+(?:\.\d+)?`;
const fraction = String.raw`\d+/[1-9]\d*`;
const sizing = `(?:${spacing}|${fraction}|full|screen|auto|fit|min|max|px)`;
const alignment =
  'start|end|center|end-safe|center-safe|baseline|baseline-last|stretch|normal';
const distribution = 'between|around|evenly';
const namedWidth =
  '(?:3xs|2xs|xs|sm|md|lg|xl|[2-7]xl|prose|screen-(?:sm|md|lg|xl|2xl))';
const layoutClasses = [
  /^(?:flex|inline-flex|grid|inline-grid|block|inline-block|inline|contents|hidden)$/,
  /^(?:flex-(?:row|col|wrap|nowrap|1|auto|none)|grow|shrink|shrink-0)$/,
  new RegExp(`^basis-(?:${sizing}|${namedWidth})$`),
  /^(?:grid-(?:cols|rows)-[1-9]\d*|(?:col|row)-span-(?:[1-9]\d*|full)|col-(?:start|end)-(?:[1-9]\d*|auto)|-?order-\d+|order-(?:first|last|none))$/,
  new RegExp(
    `^(?:items|self|justify-items|justify-self|place-items|place-self)-(?:${alignment}|auto)$`,
  ),
  new RegExp(
    `^(?:justify|content|place-content)-(?:${alignment}|${distribution})$`,
  ),
  new RegExp(`^(?:gap(?:-[xy])?|space-[xy])-(?:${spacing}|px)$`),
  new RegExp(`^p[xytblrse]?-(?:${spacing}|px)$`),
  new RegExp(`^(?:-?m[xytblrse]?-(?:${spacing}|px)|m[xytblrse]?-auto)$`),
  new RegExp(`^(?:w|h|size|min-[wh]|max-[wh])-${sizing}$`),
  new RegExp(`^max-w-${namedWidth}$`),
  /^(?:overflow(?:-[xy])?-(?:auto|hidden|clip|visible|scroll)|overscroll(?:-[xy])?-(?:auto|contain|none))$/,
  /^(?:truncate|line-clamp-(?:[1-9]\d*|none)|whitespace-(?:normal|nowrap|pre|pre-line|pre-wrap|break-spaces)|break-(?:normal|words|all|keep|before-[\w-]+|after-[\w-]+|inside-[\w-]+))$/,
  /^(?:text-(?:left|center|right|start|end)|sr-only|not-sr-only|static|relative|absolute|fixed|sticky)$/,
  new RegExp(
    `^-?(?:inset(?:-[xy])?|top|right|bottom|left|start|end)-(?:${spacing}|px)$`,
  ),
  /^(?:z-\d+|isolate|pointer-events-(?:none|auto)|select-none)$/,
  /^(?:aspect-(?:auto|square|video|\d+(?:\/[1-9]\d*)?)|object-(?:contain|cover|fill|none|scale-down|bottom|center|left(?:-bottom|-top)?|right(?:-bottom|-top)?|top))$/,
];
const responsivePrefix =
  /^(?:(?:max-)?(?:sm|md|lg|xl|2xl|dock)|@(?:(?:min|max)-)?(?:3xs|2xs|xs|sm|md|lg|xl|[2-7]xl)(?:\/[\w-]+)?)$/;
const allowedStyleKeys = new Set([
  'width',
  'height',
  'minWidth',
  'maxWidth',
  'minHeight',
  'maxHeight',
  'gridTemplateColumns',
  'transform',
]);
const hints = {
  'raw-element': 'Use a design-system component or a layout element.',
  'class-allowlist': 'Move visual styling into a design-system component.',
  'class-dynamic':
    'Use static layout classes or forward the className prop unchanged.',
  'style-prop':
    'Use a component or pass only statically known layout keys or CSS custom properties.',
  'variant-underused':
    'Merge or remove values with fewer than two production uses.',
  'doc-missing': 'Add a component entry to docs/design-system.md.',
  'catalog-missing':
    'Render this component in a catalog story in apps/design-system/src/catalog.',
  'catalog-variant-missing':
    'Show this value in a catalog story with a literal prop or omit the prop to show its default.',
  'meta-separator':
    'Separate meta items with spacing between segments, or with commas when the list reads as a phrase.',
};

const metaSeparator = /(?:^|\s)[·•](?:\s|$)/;
const metaSeparatorPending = [
  'features/new-thread/',
  'features/session-mode/',
  'widgets/composer',
];
const hostFormattedFixtures = [
  'widgets/scenario-registry/inbox/host-launch-text.ts',
];

function separatorText(node) {
  if (
    ts.isStringLiteral(node) ||
    ts.isNoSubstitutionTemplateLiteral(node) ||
    ts.isTemplateHead(node) ||
    ts.isTemplateMiddle(node) ||
    ts.isTemplateTail(node) ||
    ts.isJsxText(node)
  )
    return node.text;
  return null;
}

function checkSeparators(source, file, add) {
  if (
    metaSeparatorPending.some(prefix => file.startsWith(prefix)) ||
    hostFormattedFixtures.includes(file)
  )
    return;
  walk(source, node => {
    const text = separatorText(node);
    if (text !== null && metaSeparator.test(text))
      add(file, 'meta-separator', node, text.trim());
  });
}

const containerUtility = /^@container(?:\/[\w-]+)?$/;
const containerSizePrefix =
  /^@(?:min|max)-\[\d+(?:\.\d+)?rem\](?:\/[\w-]+)?$/;

function isLayoutClass(token) {
  const parts = token.split(':');
  const utility = parts.pop();
  if (/[\[\]()!]/.test(utility)) return false;
  return (
    parts.every(
      prefix =>
        !/[()!]/.test(prefix) &&
        (responsivePrefix.test(prefix) || containerSizePrefix.test(prefix)),
    ) &&
    (containerUtility.test(utility) ||
      layoutClasses.some(pattern => pattern.test(utility)))
  );
}

function unwrap(node) {
  while (
    node &&
    (ts.isParenthesizedExpression(node) ||
      ts.isAsExpression(node) ||
      ts.isSatisfiesExpression(node) ||
      ts.isNonNullExpression(node) ||
      ts.isTypeAssertionExpression(node))
  ) {
    node = node.expression;
  }
  return node;
}

function literal(node) {
  node = unwrap(node);
  if (!node) return undefined;
  if (ts.isStringLiteralLike(node)) return node.text;
  if (ts.isNumericLiteral(node)) return Number(node.text);
  if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (ts.isPrefixUnaryExpression(node) && ts.isNumericLiteral(node.operand)) {
    if (node.operator === ts.SyntaxKind.MinusToken)
      return -Number(node.operand.text);
    if (node.operator === ts.SyntaxKind.PlusToken)
      return Number(node.operand.text);
  }
  return undefined;
}

function propertyName(name) {
  if (!name) return undefined;
  if (ts.isIdentifier(name) || ts.isPrivateIdentifier(name)) return name.text;
  const value = literal(
    ts.isComputedPropertyName(name) ? name.expression : name,
  );
  return value === undefined ? undefined : String(value);
}

function objectValue(node, key) {
  node = unwrap(node);
  if (!node || !ts.isObjectLiteralExpression(node)) return undefined;
  return node.properties.findLast(
    property =>
      ts.isPropertyAssignment(property) && propertyName(property.name) === key,
  )?.initializer;
}

function jsxValue(attribute) {
  const initializer = attribute.initializer;
  return (
    initializer &&
    (ts.isJsxExpression(initializer) ? initializer.expression : initializer)
  );
}

function exactAttributes(element, expected) {
  const attributes = element.attributes.properties;
  return (
    attributes.length === Object.keys(expected).length &&
    attributes.every(attribute => {
      if (!ts.isJsxAttribute(attribute)) return false;
      const name = attribute.name.getText();
      return (
        Object.hasOwn(expected, name) &&
        expected[name] === (jsxValue(attribute)?.getText() ?? true)
      );
    })
  );
}

const nativeExceptions = [
  {
    file: 'widgets/conversation/index.tsx',
    tag: 'p',
    reason: 'Announces conversation updates without rendering visible text.',
    matches: element =>
      ts.isJsxOpeningElement(element) &&
      exactAttributes(element, {
        key: 'session.id',
        role: '"status"',
        className: '"sr-only"',
      }) &&
      element.parent.children
        .filter(child => !ts.isJsxText(child) || child.text.trim())
        .map(child => child.getText())
        .join('') === '{announcement}',
  },
  {
    file: 'features/attach-files/attach-button.tsx',
    tag: 'input',
    reason: 'Opens the native file chooser from the visible attachment button.',
    matches: element => {
      const onChange = element.attributes.properties.find(
        attr => ts.isJsxAttribute(attr) && attr.name.getText() === 'onChange',
      );
      const handler = onChange && jsxValue(onChange);
      return (
        ts.isJsxSelfClosingElement(element) &&
        handler &&
        ts.isArrowFunction(handler) &&
        exactAttributes(element, {
          ref: 'input',
          type: '"file"',
          multiple: true,
          hidden: true,
          tabIndex: '-1',
          'aria-hidden': '"true"',
          onChange: handler.getText(),
        })
      );
    },
  },
];

function walk(node, visit) {
  if (visit(node) !== false) ts.forEachChild(node, child => walk(child, visit));
}

function isTest(file) {
  return /(?:^|\/)(?:__tests__|tests)\/|\.(?:test|spec)\.[jt]sx?$/.test(file);
}

function isLibrary(file) {
  return file.startsWith('shared/ui/') || file.startsWith('entities/');
}

function location(node) {
  const source = node.getSourceFile();
  const { line, character } = source.getLineAndCharacterOfPosition(
    node.getStart(),
  );
  return { line: line + 1, column: character + 1 };
}

function unalias(checker, symbol) {
  return symbol?.flags & ts.SymbolFlags.Alias
    ? checker.getAliasedSymbol(symbol)
    : symbol;
}

function callName(checker, expression) {
  const symbol = checker.getSymbolAtLocation(expression);
  const imported = symbol?.declarations?.find(ts.isImportSpecifier);
  if (imported?.propertyName) return imported.propertyName.text;
  return ts.isPropertyAccessExpression(expression)
    ? expression.name.text
    : expression.getText();
}

function constInitializer(checker, expression) {
  if (
    !ts.isIdentifier(expression) &&
    !ts.isPropertyAccessExpression(expression)
  )
    return undefined;
  const declaration = unalias(
    checker,
    checker.getSymbolAtLocation(expression),
  )?.valueDeclaration;
  if (
    declaration &&
    ts.isVariableDeclaration(declaration) &&
    declaration.parent.flags & ts.NodeFlags.Const
  )
    return declaration.initializer;
  return undefined;
}

function isNoValue(node) {
  return (
    node.kind === ts.SyntaxKind.NullKeyword ||
    (ts.isIdentifier(node) && node.text === 'undefined')
  );
}

function inspectObject(checker, node, property, unknown, seen = new Set()) {
  node = unwrap(node);
  if (isNoValue(node)) return;
  if (ts.isConditionalExpression(node)) {
    inspectObject(checker, node.whenTrue, property, unknown, seen);
    inspectObject(checker, node.whenFalse, property, unknown, seen);
  } else if (ts.isObjectLiteralExpression(node)) {
    for (const entry of node.properties) {
      if (ts.isSpreadAssignment(entry)) {
        inspectObject(checker, entry.expression, property, unknown, seen);
      } else {
        const key = propertyName(entry.name);
        if (key === undefined) unknown(entry);
        else property(key, entry);
      }
    }
  } else {
    const initializer = constInitializer(checker, node);
    if (!initializer || seen.has(initializer)) {
      unknown(node);
      return;
    }
    seen.add(initializer);
    inspectObject(checker, initializer, property, unknown, seen);
    seen.delete(initializer);
  }
}

function inspectRecipeClasses(checker, config, inspect, dynamic) {
  inspectObject(
    checker,
    config,
    (key, entry) => {
      const value = directProperty(entry);
      if (key === 'variants' && value) {
        inspectObject(
          checker,
          value,
          (_, axis) => {
            const options = directProperty(axis);
            if (!options) return dynamic(axis);
            inspectObject(
              checker,
              options,
              (_, option) => {
                const classes = directProperty(option);
                if (classes) inspect(classes);
                else dynamic(option);
              },
              dynamic,
            );
          },
          dynamic,
        );
      } else if (key === 'compoundVariants' && value) {
        const compounds = unwrap(value);
        if (!ts.isArrayLiteralExpression(compounds)) return dynamic(compounds);
        for (const compound of compounds.elements) {
          inspectObject(
            checker,
            compound,
            (key, entry) => {
              if (key !== 'class' && key !== 'className') return;
              const classes = directProperty(entry);
              if (classes) inspect(classes);
              else dynamic(entry);
            },
            dynamic,
          );
        }
      }
    },
    dynamic,
  );
}

function classPropForwarded(checker, expression) {
  if (ts.isIdentifier(expression)) {
    const declaration =
      checker.getSymbolAtLocation(expression)?.valueDeclaration;
    return (
      declaration &&
      ts.isBindingElement(declaration) &&
      !declaration.initializer &&
      propertyName(declaration.propertyName ?? declaration.name) ===
        'className' &&
      ts.isParameter(declaration.parent.parent) &&
      !declaration.parent.parent.initializer
    );
  }
  const propertyAccess = ts.isPropertyAccessExpression(expression);
  const elementAccess = ts.isElementAccessExpression(expression);
  if (!propertyAccess && !elementAccess) return false;
  const key = propertyAccess
    ? expression.name.text
    : literal(expression.argumentExpression);
  if (key !== 'className') return false;
  const owner = expression.expression;
  if (ts.isIdentifier(owner)) {
    const declaration = checker.getSymbolAtLocation(owner)?.valueDeclaration;
    return (
      declaration && ts.isParameter(declaration) && !declaration.initializer
    );
  }
  return (
    ts.isPropertyAccessExpression(owner) &&
    owner.name.text === 'props' &&
    owner.expression.kind === ts.SyntaxKind.ThisKeyword &&
    Boolean(checker.getSymbolAtLocation(owner))
  );
}

function inspectClasses(checker, node, invalid, dynamic) {
  const tokens = (value, at) => {
    for (const token of value.match(/\S+/g) ?? []) {
      if (!isLayoutClass(token)) invalid(at, token);
    }
  };
  function inspect(expression, classList = false) {
    expression = unwrap(expression);
    if (ts.isStringLiteralLike(expression)) {
      tokens(expression.text, expression);
    } else if (ts.isTemplateExpression(expression)) {
      let segment = expression.head;
      let text = segment.text;
      for (const [index, span] of expression.templateSpans.entries()) {
        const value = literal(span.expression);
        if (value !== undefined) {
          text += String(value) + span.literal.text;
          continue;
        }
        const joinedBefore = /\S$/.test(text);
        const joinedAfter =
          /^\S/.test(span.literal.text) ||
          (!span.literal.text && index + 1 < expression.templateSpans.length);
        tokens(text.replace(/\S+$/, ''), segment);
        if (joinedBefore || joinedAfter) dynamic(span.expression);
        else inspect(span.expression);
        segment = span.literal;
        text = segment.text.replace(/^\S+/, '');
      }
      tokens(text, segment);
    } else if (ts.isConditionalExpression(expression)) {
      inspect(expression.whenTrue, classList);
      inspect(expression.whenFalse, classList);
    } else if (
      ts.isBinaryExpression(expression) &&
      expression.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken
    ) {
      inspect(expression.right, classList);
    } else if (
      ts.isBinaryExpression(expression) &&
      [ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(
        expression.operatorToken.kind,
      )
    ) {
      inspect(expression.left, classList);
      inspect(expression.right, classList);
    } else if (ts.isCallExpression(expression)) {
      const name = callName(checker, expression.expression);
      if (name === 'cn' || name === 'clsx') {
        for (const argument of expression.arguments) inspect(argument, true);
      } else if (name === 'cva') {
        if (expression.arguments[0]) inspect(expression.arguments[0], true);
        if (expression.arguments[1]) {
          inspectRecipeClasses(
            checker,
            expression.arguments[1],
            value => inspect(value, true),
            dynamic,
          );
        }
      } else {
        dynamic(expression);
      }
    } else if (classList && ts.isArrayLiteralExpression(expression)) {
      for (const element of expression.elements) {
        if (!ts.isOmittedExpression(element)) inspect(element, true);
      }
    } else if (classList && ts.isObjectLiteralExpression(expression)) {
      for (const entry of expression.properties) {
        const key = propertyName(entry.name);
        if (key === undefined) dynamic(entry);
        else tokens(key, entry);
      }
    } else if (
      !isNoValue(expression) &&
      expression.kind !== ts.SyntaxKind.FalseKeyword
    ) {
      dynamic(expression);
    }
  }
  if (!classPropForwarded(checker, unwrap(node))) inspect(node);
}

function checkElement(checker, file, node, add) {
  const tag = node.tagName.getText();
  const native = nativeExceptions.find(
    entry => entry.file === file && entry.tag === tag && entry.matches(node),
  );
  if (
    /^[a-z][\w-]*$/.test(tag) &&
    !native &&
    !intrinsicTags.has(tag) &&
    !svgTags.has(tag)
  ) {
    add('raw-element', node.tagName, tag);
  }
  const checkAttribute = (name, value, attribute, shorthand) => {
    const report = (rule, at, token) =>
      add(
        rule,
        at.getSourceFile() === node.getSourceFile() ? at : node.tagName,
        token,
      );
    if (name === 'className' && value) {
      inspectClasses(
        checker,
        value,
        (at, token) => report('class-allowlist', at, token),
        at => report('class-dynamic', at, at.getText()),
      );
    } else if (name === 'className' && shorthand) {
      report('class-dynamic', attribute, attribute.getText());
    } else if (name === 'style' && value) {
      inspectObject(
        checker,
        value,
        (key, entry) => {
          if (!key.startsWith('--') && !allowedStyleKeys.has(key)) {
            report('style-prop', entry, key);
          }
        },
        at => report('style-prop', attribute, at.getText()),
      );
    } else if (name === 'style' && shorthand) {
      report('style-prop', attribute, attribute.getText());
    }
  };
  for (const attribute of node.attributes.properties) {
    if (ts.isJsxAttribute(attribute)) {
      checkAttribute(
        attribute.name.getText(),
        jsxValue(attribute),
        attribute,
        !attribute.initializer,
      );
    } else {
      inspectObject(
        checker,
        attribute.expression,
        (name, entry) => {
          checkAttribute(name, directProperty(entry), entry, true);
        },
        () => {},
      );
    }
  }
}

function isJsx(node) {
  return (
    ts.isJsxElement(node) ||
    ts.isJsxSelfClosingElement(node) ||
    ts.isJsxFragment(node)
  );
}

function isJsxType(checker, type, seen = new Set()) {
  if (seen.has(type)) return false;
  seen.add(type);
  if (type.isUnion())
    return type.types.some(member => isJsxType(checker, member, seen));
  if (checker.isArrayType(type) || checker.isTupleType(type)) {
    return checker
      .getTypeArguments(type)
      .some(member => isJsxType(checker, member, seen));
  }
  const symbol = type.getSymbol();
  return (
    symbol?.name === 'ReactElement' ||
    (symbol?.name === 'Element' &&
      symbol.declarations?.some(
        declaration =>
          ts.isModuleBlock(declaration.parent) &&
          declaration.parent.parent.name.text === 'JSX',
      ))
  );
}

function inBody(body, visit) {
  walk(body, node => {
    if (node !== body && (ts.isFunctionLike(node) || ts.isClassLike(node)))
      return false;
    return visit(node);
  });
}

function rendersJsx(checker, implementation) {
  const body = implementation.body;
  if (!body) return false;
  const renders = expression =>
    isJsx(unwrap(expression)) ||
    isJsxType(checker, checker.getTypeAtLocation(expression));
  if (!ts.isBlock(body)) return renders(body);
  let found = false;
  inBody(body, node => {
    if (
      ts.isReturnStatement(node) &&
      node.expression &&
      renders(node.expression)
    )
      found = true;
    return !found;
  });
  return found;
}

function renderImplementation(checker, node) {
  node = unwrap(node);
  while (
    node &&
    ts.isCallExpression(node) &&
    ['memo', 'forwardRef'].includes(callName(checker, node.expression))
  ) {
    node = unwrap(node.arguments[0]);
  }
  if (node && ts.isClassLike(node)) {
    return node.members.find(
      member => propertyName(member.name) === 'render' && member.body,
    );
  }
  if (node && ts.isFunctionLike(node)) return node;
  return undefined;
}

function collectComponents(checker, source) {
  const components = [];
  const claimed = new Set();
  walk(source, node => {
    const variable =
      ts.isVariableDeclaration(node) && ts.isIdentifier(node.name);
    const classDeclaration = ts.isClassDeclaration(node);
    if (
      claimed.has(node) ||
      (!variable && !classDeclaration && !ts.isFunctionLike(node))
    )
      return;
    const implementation = renderImplementation(
      checker,
      variable ? node.initializer : node,
    );
    const name = node.name
      ? (propertyName(node.name) ?? node.name.getText())
      : '<anonymous>';
    const signatures =
      variable && /^[A-Z]/.test(name) && !implementation
        ? checker.getTypeAtLocation(node.name).getCallSignatures()
        : [];
    if (
      !signatures.some(signature =>
        isJsxType(checker, signature.getReturnType()),
      ) &&
      !(implementation && rendersJsx(checker, implementation))
    )
      return;
    if (implementation) claimed.add(implementation);
    components.push({
      node,
      name,
      implementation,
      signatures,
      exports: new Set(),
    });
  });
  return components;
}

function literalMembers(type) {
  const members = type.isUnion() ? type.types : [type];
  return members.map(member => {
    if (member.isStringLiteral() || member.isNumberLiteral())
      return member.value;
    return undefined;
  });
}

function propType(checker, component) {
  const { implementation, signatures } = component;
  if (
    implementation &&
    ts.isMethodDeclaration(implementation) &&
    ts.isClassLike(implementation.parent)
  ) {
    const instance = checker.getTypeAtLocation(implementation.parent);
    const props = instance.getProperty('props');
    return props && checker.getTypeOfSymbolAtLocation(props, implementation);
  }
  const parameter = implementation?.parameters[0];
  if (parameter) return checker.getTypeAtLocation(parameter);
  const props = signatures[0]?.parameters[0];
  return props && checker.getTypeOfSymbolAtLocation(props, component.node);
}

function finiteProps(checker, component, librarySources) {
  const props = new Map();
  const type = propType(checker, component);
  if (!type) return props;
  const types = type.isUnion() ? type.types : [type];
  for (const shape of types) {
    for (const prop of checker.getPropertiesOfType(shape)) {
      if (
        !prop
          .getDeclarations()
          ?.some(declaration => librarySources.has(declaration.getSourceFile()))
      )
        continue;
      const name = prop.name;
      const previous = props.get(name);
      if (previous === null) continue;
      const type = checker.getTypeOfSymbolAtLocation(prop, component.node);
      const members = type.isUnion() ? type.types : [type];
      const values = literalMembers(type);
      const open = members.some(
        (member, index) =>
          values[index] === undefined &&
          !(
            member.flags &
            (ts.TypeFlags.Undefined | ts.TypeFlags.Null | ts.TypeFlags.Never)
          ),
      );
      props.set(
        name,
        open
          ? null
          : new Set([
              ...(previous ?? []),
              ...values.filter(value => value !== undefined),
            ]),
      );
    }
  }
  return new Map([...props].filter(([, values]) => values?.size >= 2));
}

function directProperty(node) {
  if (!node) return undefined;
  if (ts.isPropertyAssignment(node)) return node.initializer;
  if (ts.isShorthandPropertyAssignment(node)) return node.name;
  return undefined;
}

function recipesUsedBy(checker, implementation) {
  const recipes = new Set();
  if (!implementation) return recipes;
  const add = expression => {
    const candidate = unwrap(expression);
    if (
      candidate &&
      ts.isCallExpression(candidate) &&
      callName(checker, candidate.expression) === 'cva'
    )
      recipes.add(candidate);
  };
  inBody(implementation.body, node => {
    if (ts.isCallExpression(node)) {
      add(node);
      add(constInitializer(checker, node.expression));
    }
  });
  const seen = new Set();
  function inspectType(node) {
    if (seen.has(node)) return;
    seen.add(node);
    if (ts.isTypeQueryNode(node)) add(constInitializer(checker, node.exprName));
    if (ts.isTypeReferenceNode(node)) {
      const symbol = unalias(
        checker,
        checker.getSymbolAtLocation(node.typeName),
      );
      for (const declaration of symbol?.declarations ?? []) {
        if (
          ts.isTypeAliasDeclaration(declaration) &&
          !declaration.getSourceFile().isDeclarationFile
        ) {
          inspectType(declaration.type);
        }
      }
    }
    ts.forEachChild(node, inspectType);
  }
  if (implementation.parameters[0]?.type)
    inspectType(implementation.parameters[0].type);
  return recipes;
}

function variantProps(checker, component, librarySources) {
  const valuesByProp = finiteProps(checker, component, librarySources);
  const defaults = new Map();
  for (const recipe of recipesUsedBy(checker, component.implementation)) {
    const configArg = recipe.arguments[1];
    if (!configArg) continue;
    const config = constInitializer(checker, configArg) ?? configArg;
    const axes = unwrap(objectValue(config, 'variants'));
    if (!axes || !ts.isObjectLiteralExpression(axes)) continue;
    for (const axis of axes.properties) {
      const name = propertyName(axis.name);
      const options = unwrap(directProperty(axis));
      if (!name || !options || !ts.isObjectLiteralExpression(options)) continue;
      const values = valuesByProp.get(name) ?? new Set();
      for (const option of options.properties) {
        const key = propertyName(option.name);
        if (
          key !== undefined &&
          key !== 'true' &&
          key !== 'false' &&
          ![...values].some(value => String(value) === key)
        ) {
          values.add(key);
        }
      }
      if (values.size) valuesByProp.set(name, values);
      const defaultValue = literal(
        objectValue(objectValue(config, 'defaultVariants'), name),
      );
      if (defaultValue !== undefined) defaults.set(name, defaultValue);
    }
  }
  const applyDefaults = binding => {
    if (!binding || !ts.isObjectBindingPattern(binding)) return;
    for (const element of binding.elements) {
      const prop = propertyName(element.propertyName ?? element.name);
      if (element.initializer && prop)
        defaults.set(prop, literal(element.initializer));
    }
  };
  const parameter = component.implementation?.parameters[0];
  applyDefaults(parameter?.name);
  if (parameter && ts.isIdentifier(parameter.name)) {
    const props = checker.getSymbolAtLocation(parameter.name);
    inBody(component.implementation.body, node => {
      if (
        ts.isVariableDeclaration(node) &&
        node.initializer &&
        ts.isObjectBindingPattern(node.name) &&
        checker.getSymbolAtLocation(node.initializer) === props
      )
        applyDefaults(node.name);
    });
  }
  return [...valuesByProp]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, values]) => {
      const candidate = defaults.get(name);
      const defaultValue =
        typeof candidate === 'boolean' ? undefined : candidate;
      return {
        name,
        defaultValue: values.has(defaultValue)
          ? defaultValue
          : [...values].find(
              value =>
                String(value) === String(defaultValue) &&
                defaultValue !== undefined,
            ),
        values: new Map(
          [...values]
            .sort((a, b) => String(a).localeCompare(String(b)))
            .map(value => [value, { uses: 0, catalog: 0 }]),
        ),
      };
    });
}

function documentedNames(markdown) {
  const components =
    markdown.split(/^## Components[ \t]*\r?$/m)[1]?.split(/^## /m)[0] ??
    markdown;
  const tokens = components.matchAll(
    /\*\*([^*\r\n]+)\*\*|`([^`\r\n]+)`|^#{2,6}\s+(.+)$/gm,
  );
  return new Set(
    [...tokens].flatMap(
      match =>
        (match[1] ?? match[2] ?? match[3]).match(/\b[A-Z][A-Za-z0-9]*\b/g) ??
        [],
    ),
  );
}

function componentAtTag(checker, components, tag) {
  let symbol = unalias(checker, checker.getSymbolAtLocation(tag));
  const seen = new Set();
  while (symbol && !seen.has(symbol)) {
    const declaration = symbol.valueDeclaration;
    const component = components.get(declaration);
    if (component) return component;
    if (
      !declaration ||
      !ts.isVariableDeclaration(declaration) ||
      !declaration.initializer ||
      !(declaration.parent.flags & ts.NodeFlags.Const)
    )
      return undefined;
    const initializer = unwrap(declaration.initializer);
    if (
      !ts.isIdentifier(initializer) &&
      !ts.isPropertyAccessExpression(initializer)
    )
      return undefined;
    seen.add(symbol);
    symbol = unalias(checker, checker.getSymbolAtLocation(initializer));
  }
  return undefined;
}

function countUsage(checker, component, node, catalog) {
  if (catalog) component.specimens += 1;
  for (const prop of component.props) {
    let values = prop.defaultValue === undefined ? [] : [prop.defaultValue];
    for (const attribute of node.attributes.properties) {
      if (ts.isJsxSpreadAttribute(attribute)) {
        const type = checker.getTypeAtLocation(attribute.expression);
        const members = type.isUnion() ? type.types : [type];
        if (
          members.some(
            member =>
              member.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown) ||
              member.getProperty(prop.name) ||
              member.getStringIndexType(),
          )
        )
          values = [];
      } else if (attribute.name.getText() === prop.name) {
        const expression = jsxValue(attribute);
        const value = attribute.initializer ? literal(expression) : true;
        if (value !== undefined) values = [value];
        else if (catalog || !expression) values = [];
        else values = literalMembers(checker.getTypeAtLocation(expression));
      }
    }
    for (const value of new Set(values)) {
      const count = prop.values.get(value);
      if (count) count[catalog ? 'catalog' : 'uses'] += 1;
    }
  }
}

function areaOf(file) {
  const parts = file.split('/');
  return parts.length === 1 ? 'app shell' : parts.slice(0, 2).join('/');
}

function catalogSourcesOf(program, catalogRoot) {
  if (!catalogRoot) return [];
  return program
    .getSourceFiles()
    .map(source => ({
      source,
      file: relative(catalogRoot, source.fileName).replaceAll('\\', '/'),
    }))
    .filter(
      ({ source, file }) =>
        !source.isDeclarationFile &&
        !isAbsolute(file) &&
        !file.startsWith('../') &&
        /\.tsx?$/.test(file),
    )
    .map(({ source, file }) => ({ source, file: `catalog/${file}` }))
    .sort((a, b) => a.file.localeCompare(b.file));
}

export function analyzeRenderer(
  program,
  rendererRoot,
  documentation,
  catalogRoot = null,
) {
  const checker = program.getTypeChecker();
  const catalogSources = catalogSourcesOf(program, catalogRoot);
  const sources = program
    .getSourceFiles()
    .map(source => ({
      source,
      file: relative(rendererRoot, source.fileName).replaceAll('\\', '/'),
    }))
    .filter(
      ({ source, file }) =>
        !source.isDeclarationFile &&
        !isAbsolute(file) &&
        !file.startsWith('../') &&
        /\.tsx?$/.test(file) &&
        !isTest(file),
    )
    .sort((a, b) => a.file.localeCompare(b.file));
  const violations = [];
  const add = (file, rule, node, token) => {
    violations.push({
      file,
      ...location(node),
      area: areaOf(file),
      rule,
      token,
      hint: hints[rule],
    });
  };
  const inventory = {
    totals: {
      files: 0,
      components: 0,
      library: 0,
      catalog: 0,
      clean: 0,
      violating: 0,
      'no-component': 0,
    },
    files: [],
  };
  const componentsByNode = new Map();
  const librarySources = new Set();
  for (const { source, file } of sources) {
    checkSeparators(source, file, add);
    const components = collectComponents(checker, source);
    const violatingPositions = [];
    const libraryFile = isLibrary(file);
    if (libraryFile) {
      librarySources.add(source);
      for (const component of components)
        componentsByNode.set(component.node, { ...component, file });
    } else {
      walk(source, node => {
        if (!ts.isJsxOpeningElement(node) && !ts.isJsxSelfClosingElement(node))
          return;
        checkElement(checker, file, node, (rule, at, token) => {
          add(file, rule, at, token);
          violatingPositions.push(node.getStart());
        });
      });
    }
    if (!file.endsWith('.tsx')) continue;
    const items = components.map(component => {
      const { node, name } = component;
      const start = node.getStart();
      const category = libraryFile
        ? 'library'
        : violatingPositions.some(
                position => position >= start && position < node.end,
              )
            ? 'violating'
            : 'clean';
      inventory.totals[category] += 1;
      return { name, ...location(node), category };
    });
    inventory.files.push({
      file,
      components: items,
      ...(items.length ? {} : { category: 'no-component' }),
    });
    inventory.totals.files += 1;
    inventory.totals.components += items.length;
    if (!items.length) inventory.totals['no-component'] += 1;
  }

  for (const { source, file } of sources) {
    if (!isLibrary(file)) continue;
    const module = checker.getSymbolAtLocation(source);
    if (!module) continue;
    for (const symbol of checker.getExportsOfModule(module)) {
      const component = componentsByNode.get(
        unalias(checker, symbol)?.valueDeclaration,
      );
      const name = symbol.name === 'default' ? component?.name : symbol.name;
      if (component && /^[A-Z]/.test(name)) component.exports.add(name);
    }
  }

  const library = new Map(
    [...componentsByNode].filter(([, component]) => component.exports.size),
  );
  for (const component of library.values()) {
    component.props = variantProps(checker, component, librarySources);
    component.specimens = 0;
  }
  for (const { source, file } of sources) {
    if (isLibrary(file)) continue;
    walk(source, node => {
      if (!ts.isJsxOpeningElement(node) && !ts.isJsxSelfClosingElement(node))
        return;
      const component = componentAtTag(checker, library, node.tagName);
      if (component) countUsage(checker, component, node, false);
    });
  }
  for (const { source } of catalogSources) {
    inventory.totals.catalog += collectComponents(checker, source).length;
    walk(source, node => {
      if (!ts.isJsxOpeningElement(node) && !ts.isJsxSelfClosingElement(node))
        return;
      const component = componentAtTag(checker, library, node.tagName);
      if (component) countUsage(checker, component, node, true);
    });
  }

  const docs = documentedNames(documentation);
  const budget = [];
  for (const {
    name,
    file,
    node,
    props,
    specimens,
    exports,
  } of library.values()) {
    for (const exported of exports) {
      if (!docs.has(exported)) add(file, 'doc-missing', node, exported);
    }
    const publicName = exports.has(name) ? name : [...exports][0];
    if (!specimens) add(file, 'catalog-missing', node, publicName);
    for (const prop of props) {
      for (const [value, { uses, catalog }] of prop.values) {
        const token = `${publicName}.${prop.name}=${JSON.stringify(value)}`;
        if (uses < 2) add(file, 'variant-underused', node, token);
        if (!catalog) add(file, 'catalog-variant-missing', node, token);
      }
    }
    budget.push({
      name: publicName,
      file,
      ...location(node),
      enumProps: props.length,
      specimens,
      totalValues: props.reduce((count, prop) => count + prop.values.size, 0),
      props: props.map(prop => ({
        name: prop.name,
        defaultValue: prop.defaultValue,
        values: [...prop.values].map(([value, counts]) => ({
          value,
          ...counts,
        })),
      })),
    });
  }

  violations.sort(
    (a, b) =>
      a.file.localeCompare(b.file) || a.line - b.line || a.column - b.column,
  );
  const byRule = Object.fromEntries(Object.keys(hints).map(rule => [rule, 0]));
  const byArea = Object.fromEntries(
    [...new Set(sources.map(({ file }) => areaOf(file)))]
      .sort()
      .map(area => [area, 0]),
  );
  for (const { rule, area } of violations) {
    byRule[rule] += 1;
    byArea[area] += 1;
  }
  return {
    summary: { total: violations.length, byRule, byArea },
    exceptions: nativeExceptions.map(({ file, tag, reason }) => ({
      file,
      tag,
      reason,
    })),
    violations,
    inventory,
    variantBudget: {
      enumProps: budget.reduce(
        (count, component) => count + component.enumProps,
        0,
      ),
      totalValues: budget.reduce(
        (count, component) => count + component.totalValues,
        0,
      ),
      components: budget.sort(
        (a, b) => a.name.localeCompare(b.name) || a.file.localeCompare(b.file),
      ),
    },
  };
}

function markdownTable(columns, rows) {
  const row = cells => `| ${cells.join(' | ')} |`;
  return [row(columns), row(columns.map(() => '---')), ...rows.map(row)].join(
    '\n',
  );
}

function code(value) {
  const text = String(value).replace(/\r?\n/g, ' ').replaceAll('|', '\\|');
  const fence = '`'.repeat(
    1 + Math.max(0, ...(text.match(/`+/g) ?? []).map(run => run.length)),
  );
  return `${fence} ${text} ${fence}`;
}

function markdownReport(report) {
  const {
    summary,
    inventory,
    variantBudget,
    violations,
    exceptions,
    durationMs,
  } = report;
  const counts = (label, values) =>
    markdownTable([label, 'Count'], Object.entries(values));
  const budgetRows = variantBudget.components.map(row => [
    code(row.name),
    code(`${row.file}:${row.line}`),
    row.enumProps,
    row.totalValues,
    row.specimens,
  ]);
  budgetRows.push([
    '**Total**',
    '',
    variantBudget.enumProps,
    variantBudget.totalValues,
    '',
  ]);
  const variantRows = variantBudget.components.flatMap(component =>
    component.props.flatMap(prop =>
      prop.values.map(({ value, uses, catalog }) => [
        code(component.name),
        code(prop.name),
        code(JSON.stringify(value)),
        value === prop.defaultValue ? 'Yes' : '',
        uses,
        catalog,
      ]),
    ),
  );
  const inventoryRows = inventory.files.flatMap(({ file, components }) =>
    components.length
      ? components.map(({ name, line, category }) => [
          code(`${file}:${line}`),
          code(name),
          category,
        ])
      : [[code(file), '', 'no-component']],
  );
  return [
    '# Design-system guard',
    `Analyzed ${code(rendererPath)} in ${(durationMs / 1000).toFixed(2)} s. Found ${summary.total} violations.`,
    '## Violations by rule',
    counts('Rule', summary.byRule),
    '## Violations by area',
    counts('Area', summary.byArea),
    '## Native exceptions',
    markdownTable(
      ['File', 'Element', 'Reason'],
      exceptions.map(({ file, tag, reason }) => [
        code(file),
        code(tag),
        reason,
      ]),
    ),
    '## Inventory totals',
    counts('Entry', inventory.totals),
    '## Variant budget',
    markdownTable(
      ['Component', 'Location', 'Enum props', 'Values', 'Specimens'],
      budgetRows,
    ),
    '## Variant occurrences',
    markdownTable(
      [
        'Component',
        'Prop',
        'Value',
        'Default',
        'Production uses',
        'Catalog specimens',
      ],
      variantRows,
    ),
    '## Violations',
    markdownTable(
      ['Location', 'Rule', 'Token', 'Hint'],
      violations.map(({ file, line, column, rule, token, hint }) => [
        code(`${file}:${line}:${column}`),
        rule,
        code(token),
        hint,
      ]),
    ),
    '## Component inventory',
    markdownTable(
      ['Location', 'Component or render helper', 'Category'],
      inventoryRows,
    ),
    '',
  ].join('\n\n');
}

function loadRendererProgram(repoRoot, rendererRoot, catalogRoot) {
  const configPath = resolve(repoRoot, 'apps/desktop/tsconfig.json');
  const config = ts.getParsedCommandLineOfConfigFile(
    configPath,
    {},
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: diagnostic => {
        throw new Error(
          ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'),
        );
      },
    },
  );
  if (config.errors.length) {
    throw new Error(
      config.errors
        .map(error => ts.flattenDiagnosticMessageText(error.messageText, '\n'))
        .join('\n'),
    );
  }
  const files = ts.sys.readDirectory(
    rendererRoot,
    ['.ts', '.tsx'],
    ['**/node_modules/**'],
  );
  if (!files.some(file => file.endsWith('.tsx')))
    throw new Error('No renderer TSX files found.');
  const stories = ts.sys.readDirectory(catalogRoot, ['.tsx']);
  if (!stories.length) throw new Error('No catalog stories found.');
  return ts.createProgram([...files, ...stories], config.options);
}

function writeReport(path, contents) {
  const file = resolve(path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, contents);
}

function main() {
  const repoRoot = fileURLToPath(new URL('../', import.meta.url));
  const { values } = parseArgs({
    options: {
      strict: { type: 'boolean' },
      json: {
        type: 'string',
        default: resolve(repoRoot, 'test-results/design-system.json'),
      },
      md: {
        type: 'string',
        default: resolve(repoRoot, 'test-results/design-system.md'),
      },
    },
  });
  if (resolve(values.json) === resolve(values.md))
    throw new Error('Choose separate JSON and Markdown paths.');

  const start = performance.now();
  const rendererRoot = resolve(repoRoot, rendererPath);
  const catalogRoot = resolve(repoRoot, catalogPath);
  const program = loadRendererProgram(repoRoot, rendererRoot, catalogRoot);
  const report = analyzeRenderer(
    program,
    rendererRoot,
    readFileSync(resolve(repoRoot, 'docs/design-system.md'), 'utf8'),
    catalogRoot,
  );
  report.durationMs = Math.round(performance.now() - start);
  writeReport(values.json, JSON.stringify(report, null, 2) + '\n');
  writeReport(values.md, markdownReport(report));

  const { summary, inventory, variantBudget, durationMs } = report;
  console.log(
    `Design-system guard found ${summary.total} violations in ${(durationMs / 1000).toFixed(2)} s.`,
  );
  console.log('\nBy rule');
  for (const [rule, count] of Object.entries(summary.byRule))
    console.log(`  ${rule}: ${count}`);
  console.log('\nBy area');
  for (const [area, count] of Object.entries(summary.byArea))
    console.log(`  ${area}: ${count}`);
  console.log('\nInventory');
  for (const [category, count] of Object.entries(inventory.totals))
    console.log(`  ${category}: ${count}`);
  console.log(
    `\nVariant budget: ${variantBudget.enumProps} enum props and ${variantBudget.totalValues} values across ${variantBudget.components.length} components.`,
  );
  console.log(`JSON: ${resolve(values.json)}\nMarkdown: ${resolve(values.md)}`);
  if (values.strict && summary.total) process.exitCode = 1;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    main();
  } catch (error) {
    console.error(`Design-system guard failed: ${error.message}`);
    process.exitCode = 2;
  }
}
