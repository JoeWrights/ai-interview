export type CollectionSummary = {
  slug: string;
  title: string;
  excerpt: string;
  updatedAt: string;
  itemCount: number;
};

export type Pagination = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export type CollectionListResponse = {
  items: CollectionSummary[];
  pagination: Pagination;
};

export type TimelineEntry = {
  id: string;
  order: number;
  section: string;
  title: string;
};

export type DemoSpec = {
  id: string;
  label: string;
  method: "GET" | "POST";
  path: string;
  body?: Record<string, unknown>;
  transport?: "request" | "sse";
};

export type AnswerItem = {
  id: string;
  order: number;
  section: string;
  title: string;
  answer: string;
  codeBlocks: string[];
  demo: DemoSpec | null;
};

export type CollectionDetail = CollectionSummary & {
  timeline: TimelineEntry[];
};

export type CollectionAnswersResponse = {
  items: AnswerItem[];
};
