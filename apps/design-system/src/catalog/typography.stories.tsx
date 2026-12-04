import type { Meta, StoryObj } from '@storybook/react-vite';
import { CodeBlock } from '@/shared/ui/code-block';
import { CopyButton } from '@/shared/ui/copy-button';
import { Fieldset } from '@/shared/ui/fieldset';
import { Figure, Image } from '@/shared/ui/figure';
import { Blockquote } from '@/shared/ui/blockquote';
import { Heading } from '@/shared/ui/heading';
import { Highlight } from '@/shared/ui/highlight';
import { HelperText } from '@/shared/ui/helper-text';
import { Link } from '@/shared/ui/link';
import { List, ListItem } from '@/shared/ui/list';
import { Switch } from '@/shared/ui/switch';
import { Label } from '@/shared/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { Text } from '@/shared/ui/text';
import { CatalogSection, Specimen, SpecimenRow } from './specimen';

const SAMPLE_IMAGE =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="120"><rect width="240" height="120" fill="#0f9488"/><circle cx="60" cy="60" r="32" fill="#ffffff" fill-opacity="0.6"/></svg>',
  );

const SAMPLE_CODE = `bun run check
bun run build`;

function TextSpecimens() {
  return (
    <Specimen title="Text and HelperText" source="shared/ui/text.tsx">
      <SpecimenRow label="size">
        <Text size="2xs">2xs meta</Text>
        <Text size="xs">xs description</Text>
        <Text size="ui">ui body (13 px)</Text>
        <Text>inherits</Text>
      </SpecimenRow>
      <SpecimenRow label="tone">
        <Text size="ui" tone="default">
          default
        </Text>
        <Text size="ui" tone="muted">
          muted
        </Text>
        <Text size="ui" tone="subtle">
          subtle
        </Text>
        <Text size="ui" tone="meta">
          meta
        </Text>
        <Text size="ui" tone="info">
          info
        </Text>
        <Text size="ui" tone="success">
          success
        </Text>
        <Text size="ui" tone="warning">
          warning
        </Text>
        <Text size="ui" tone="error">
          error
        </Text>
      </SpecimenRow>
      <SpecimenRow label="weight">
        <Text size="ui" weight="normal">
          normal
        </Text>
        <Text size="ui" weight="medium">
          medium
        </Text>
        <Text size="ui" weight="semibold">
          semibold
        </Text>
        <Text as="strong" size="ui">
          strong
        </Text>
      </SpecimenRow>
      <SpecimenRow label="as · flags">
        <Text as="span" size="ui" mono>
          mono span
        </Text>
        <Text as="span" size="ui" tabular>
          1,204 tabular
        </Text>
        <Text as="p" size="xs" relaxed>
          Relaxed paragraph with a 20 px line height.
        </Text>
        <Text as="div" size="xs" breakAnywhere className="max-w-40">
          C:/Projects/sample-app/a-very-long-folder-name/file.tsx
        </Text>
        <Text size="ui" tabular shimmer>
          Working for 12s
        </Text>
      </SpecimenRow>
      <SpecimenRow label="Highlight">
        <Text size="ui">
          <Highlight
            text="Retry the sample migration after the reset"
            ranges={[
              { start: 10, end: 16 },
              { start: 27, end: 32 },
            ]}
          />
        </Text>
      </SpecimenRow>
      <SpecimenRow label="Blockquote">
        <Blockquote>
          <p>Quoted guidance from a sample message.</p>
        </Blockquote>
      </SpecimenRow>
      <SpecimenRow label="HelperText">
        <HelperText>Applies to new sessions on this computer.</HelperText>
        <HelperText breakAnywhere className="max-w-48">
          ~/projects/sample-app/an-unbroken-path-segment-that-wraps
        </HelperText>
      </SpecimenRow>
    </Specimen>
  );
}

function HeadingSpecimens() {
  return (
    <Specimen title="Heading" source="shared/ui/heading.tsx">
      <Heading as="h1" level="display">
        Display heading
      </Heading>
      <Heading as="h2" level="page">
        Page heading
      </Heading>
      <Heading as="h3" level="section">
        Section heading
      </Heading>
      <Heading>Section heading (default h2)</Heading>
    </Specimen>
  );
}

function LinkAndListSpecimens() {
  return (
    <Specimen title="Link and List" source="shared/ui/link.tsx · list.tsx">
      <SpecimenRow label="Link">
        <Link href="#catalog-foundations">Internal anchor</Link>
        <Link href="https://example.com" external onOpen={() => undefined}>
          External site
        </Link>
        <Link href="#catalog-actions" muted>
          Muted link
        </Link>
      </SpecimenRow>
      <SpecimenRow label="List" className="items-start">
        <List className="space-y-1 text-ui">
          <ListItem>Plain item</ListItem>
          <ListItem>Second plain item</ListItem>
        </List>
        <List markers className="space-y-0.5 text-ui">
          <ListItem>Bulleted item</ListItem>
          <ListItem>Another bullet</ListItem>
        </List>
        <List ordered markers className="space-y-0.5 text-ui">
          <ListItem>First step</ListItem>
          <ListItem>Second step</ListItem>
        </List>
        <List ordered markers start={4} className="space-y-0.5 text-ui">
          <ListItem>Fourth step</ListItem>
          <ListItem>Fifth step</ListItem>
        </List>
      </SpecimenRow>
    </Specimen>
  );
}

function TableSpecimens() {
  return (
    <Specimen title="Table" source="shared/ui/table.tsx">
      <Table dense aria-label="Sample costs">
        <TableHeader>
          <TableRow>
            <TableHead scope="col">Provider</TableHead>
            <TableHead numeric scope="col">
              Cost (USD)
            </TableHead>
            <TableHead numeric scope="col">
              Input
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell>Claude Code</TableCell>
            <TableCell numeric>$4.20</TableCell>
            <TableCell numeric muted>
              120,400
            </TableCell>
          </TableRow>
          <TableRow>
            <TableCell>Codex</TableCell>
            <TableCell numeric>$1.05</TableCell>
            <TableCell numeric muted>
              48,000
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
      <Table framed aria-label="Sample markdown table">
        <TableHeader>
          <TableRow>
            <TableHead align="left">Step</TableHead>
            <TableHead align="center">Runs</TableHead>
            <TableHead align="right">Result</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell align="left">Typecheck</TableCell>
            <TableCell align="center">1</TableCell>
            <TableCell align="right">Passed</TableCell>
          </TableRow>
          <TableRow>
            <TableCell>Lint</TableCell>
            <TableCell align="center">2</TableCell>
            <TableCell align="right">2 warnings in the sample module</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </Specimen>
  );
}

function MediaSpecimens() {
  return (
    <Specimen
      title="Figure, Image, Fieldset, CodeBlock and CopyButton"
      source="figure.tsx · fieldset.tsx · code-block.tsx · copy-button.tsx"
    >
      <SpecimenRow label="Figure" className="items-start">
        <Figure caption="Sample screenshot" className="w-60">
          <Image src={SAMPLE_IMAGE} alt="Sample screenshot" />
        </Figure>
        <Figure caption="Hidden caption" captionHidden className="w-40">
          <Image src={SAMPLE_IMAGE} alt="Framed sample" framed />
        </Figure>
      </SpecimenRow>
      <SpecimenRow label="Fieldset" className="items-start">
        <Fieldset legend="Finding types">
          <Label className="text-ui font-normal">
            <Switch defaultChecked aria-label="Bugs" /> Bugs
          </Label>
        </Fieldset>
        <Fieldset legend="Schedule" legendHidden>
          <HelperText>
            The legend is read by assistive technology only.
          </HelperText>
        </Fieldset>
      </SpecimenRow>
      <SpecimenRow label="CodeBlock" className="items-start">
        <div className="w-72">
          <CodeBlock code={SAMPLE_CODE} language="sh" wrapToggle />
        </div>
        <div className="w-72">
          <CodeBlock code={SAMPLE_CODE} label="setup.sh" variant="flat" />
        </div>
      </SpecimenRow>
      <SpecimenRow label="CopyButton">
        <CopyButton text="sample text" label="Copy sample" />
        <CopyButton text={() => 'computed text'} label="Copy computed" />
      </SpecimenRow>
    </Specimen>
  );
}

function TypographySection() {
  return (
    <CatalogSection
      id="typography"
      title="Text and structure"
      description="Typography, headings, links, lists, tables and media. Area code composes these instead of styling raw elements."
    >
      <TextSpecimens />
      <HeadingSpecimens />
      <LinkAndListSpecimens />
      <TableSpecimens />
      <MediaSpecimens />
    </CatalogSection>
  );
}

const meta = {
  title: 'Catalog/Text',
  component: TypographySection,
} satisfies Meta<typeof TypographySection>;

export default meta;

export const Specimens: StoryObj<typeof meta> = {};
