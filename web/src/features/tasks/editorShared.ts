import {
  Bold,
  Heading,
  Italic,
  Link,
  List,
  ListChecks,
  ListOrdered,
  type LucideIcon,
} from "lucide-react";
import type { Format } from "../../shared/lib/formatMarkdown";

/** The limit of the API. */
export const MAX_LENGTH = 10000;

export const ICONS: Record<Format, LucideIcon> = {
  heading: Heading,
  bold: Bold,
  italic: Italic,
  bullets: List,
  numbers: ListOrdered,
  checklist: ListChecks,
  link: Link,
};

export interface MarkdownEditorProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows: number;
  placeholder: string;
  autoFocus?: boolean;
}
