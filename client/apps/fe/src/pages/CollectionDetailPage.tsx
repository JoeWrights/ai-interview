import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { fetchCollectionDetail } from "../api";
import type { CollectionDetail } from "../types";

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

export function CollectionDetailPage() {
  const { slug = "" } = useParams();
  const [detail, setDetail] = useState<CollectionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    fetchCollectionDetail(slug)
      .then((response) => {
        if (!active) {
          return;
        }
        setDetail(response);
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
  }, [slug]);

  return (
    <div className="screen">
      <header className="detailHeader">
        <div className="answerHeader">
          <Link to="/collections" className="backLink">
            ← 返回集合
          </Link>
          <Link to={`/collections/${slug}/answers`} className="backLink">
            查看 Answer 与 Demo
          </Link>
        </div>
      </header>

      <section className="panel detailPanel">
        {loading && <div className="stateText">正在加载详情...</div>}
        {error && <div className="stateText error">{error}</div>}

        {!loading && !error && detail && (
          <>
            <h1 className="detailTitle">{detail.title}</h1>
            <p className="excerpt">{detail.excerpt}</p>
            <p className="time">
              更新时间 {formatDate(detail.updatedAt)} · 共 {detail.itemCount} 题
            </p>

            <div className="timeline">
              {detail.timeline.map((entry) => (
                <article className="timelineItem" key={entry.id}>
                  <div className="dot" />
                  <div className="timelineContent">
                    <p className="sectionTag">{entry.section}</p>
                    <h3>
                      {entry.order}. {entry.title}
                    </h3>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
