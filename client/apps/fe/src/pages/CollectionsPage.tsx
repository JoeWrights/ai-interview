import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { fetchCollections } from "../api";
import type { CollectionSummary, Pagination } from "../types";

const PAGE_SIZE = 10;

type ListState = {
  items: CollectionSummary[];
  pagination: Pagination | null;
};

function formatDate(isoTime: string): string {
  const date = new Date(isoTime);
  return date.toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}

export function CollectionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [state, setState] = useState<ListState>({ items: [], pagination: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const currentPageRaw = Number(searchParams.get("page") ?? "1");
  const currentPage = Number.isFinite(currentPageRaw) && currentPageRaw > 0 ? Math.floor(currentPageRaw) : 1;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    fetchCollections(currentPage, PAGE_SIZE)
      .then((response) => {
        if (!active) {
          return;
        }
        setState({ items: response.items, pagination: response.pagination });
      })
      .catch((err: unknown) => {
        if (!active) {
          return;
        }
        setError(err instanceof Error ? err.message : "加载失败");
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [currentPage]);

  function goPage(page: number): void {
    setSearchParams(page === 1 ? {} : { page: String(page) });
  }

  return (
    <div className="screen">
      <header className="headerTabs">
        <button type="button" className="tab active">
          面试题集合
        </button>
        <div className="headerAction" aria-hidden>
          ⤮
        </div>
      </header>

      <section className="panel">
        {loading && <div className="stateText">正在加载集合...</div>}
        {error && <div className="stateText error">{error}</div>}

        {!loading &&
          !error &&
          state.items.map((item, index) => (
            <Link className="collectionCard" to={`/collections/${item.slug}`} key={item.slug}>
              <div className={`cover cover-${index % 3}`} />
              <div className="meta">
                <h3>{item.title}</h3>
                <p className="excerpt">{item.excerpt}</p>
                <p className="time">更新时间 {formatDate(item.updatedAt)}</p>
              </div>
              <div className="countPill">{item.itemCount} 题</div>
              <div className="typePill">模拟</div>
            </Link>
          ))}

        {!loading && !error && (state.pagination?.total ?? 0) === 0 && (
          <div className="stateText">`docs` 目录暂无文档</div>
        )}

        {!loading && !error && state.pagination && state.pagination.totalPages > 1 && (
          <nav className="pagination">
            <button
              type="button"
              onClick={() => goPage(Math.max(1, state.pagination!.page - 1))}
              disabled={state.pagination.page <= 1}
            >
              上一页
            </button>
            <span>
              {state.pagination.page} / {state.pagination.totalPages}
            </span>
            <button
              type="button"
              onClick={() => goPage(Math.min(state.pagination!.totalPages, state.pagination!.page + 1))}
              disabled={state.pagination.page >= state.pagination.totalPages}
            >
              下一页
            </button>
          </nav>
        )}
      </section>
    </div>
  );
}
