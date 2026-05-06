import { Injectable } from "@nestjs/common";
import { AnswerEntry, InterviewCollection, loadCollections } from "./docsCollections";

type Pagination = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export type CollectionListItem = Omit<InterviewCollection, "timeline" | "answers">;

export type CollectionListResult = {
  items: CollectionListItem[];
  pagination: Pagination;
};

@Injectable()
export class InterviewService {
  private getAllCollections(): InterviewCollection[] {
    return loadCollections();
  }

  getCollections(page = 1, pageSize = 10): CollectionListResult {
    const safePage = Number.isFinite(page) ? Math.max(1, Math.floor(page)) : 1;
    const safePageSize = Number.isFinite(pageSize) ? Math.min(50, Math.max(1, Math.floor(pageSize))) : 10;
    const all = this.getAllCollections();
    const total = all.length;
    const totalPages = total === 0 ? 1 : Math.ceil(total / safePageSize);
    const normalizedPage = Math.min(safePage, totalPages);
    const start = (normalizedPage - 1) * safePageSize;
    const end = start + safePageSize;

    return {
      items: all.slice(start, end).map(({ timeline: _timeline, answers: _answers, ...summary }) => summary),
      pagination: {
        page: normalizedPage,
        pageSize: safePageSize,
        total,
        totalPages
      }
    };
  }

  getCollectionBySlug(slug: string): InterviewCollection | null {
    const all = this.getAllCollections();
    return all.find((collection) => collection.slug === slug) ?? null;
  }

  getAnswersBySlug(slug: string): AnswerEntry[] | null {
    const collection = this.getCollectionBySlug(slug);
    if (!collection) {
      return null;
    }
    return collection.answers;
  }
}
