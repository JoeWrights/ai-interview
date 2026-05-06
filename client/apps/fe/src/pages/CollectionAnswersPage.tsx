import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { fetchCollectionAnswers, fetchCollectionDetail, runAnswerDemo, runAnswerSseDemo } from "../api";
import type { AnswerItem, CollectionDetail, DemoSpec } from "../types";

type DemoResultMap = Record<string, string>;

function stringifyResult(data: unknown): string {
  if (typeof data === "string") {
    return data;
  }
  return JSON.stringify(data, null, 2);
}

export function CollectionAnswersPage() {
  const { slug = "" } = useParams();
  const [detail, setDetail] = useState<CollectionDetail | null>(null);
  const [answers, setAnswers] = useState<AnswerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [runningId, setRunningId] = useState("");
  const [resultMap, setResultMap] = useState<DemoResultMap>({});
  const activeSseStopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    Promise.all([fetchCollectionDetail(slug), fetchCollectionAnswers(slug)])
      .then(([detailResponse, answersResponse]) => {
        if (!active) {
          return;
        }
        setDetail(detailResponse);
        setAnswers(answersResponse.items);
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

  useEffect(() => {
    return () => {
      activeSseStopRef.current?.();
      activeSseStopRef.current = null;
    };
  }, []);

  const title = useMemo(() => {
    if (!detail) {
      return "Answer 演示";
    }
    return `${detail.title} · Answer 演示`;
  }, [detail]);

  async function onRunDemo(answerId: string, demo: DemoSpec): Promise<void> {
    activeSseStopRef.current?.();
    activeSseStopRef.current = null;
    setRunningId(answerId);
    try {
      if (demo.transport === "sse") {
        setResultMap((prev) => ({
          ...prev,
          [answerId]: "SSE 已连接，正在接收流式内容...\n"
        }));

        await new Promise<void>((resolve, reject) => {
          let closed = false;
          let output = "";
          const stop = runAnswerSseDemo(demo, {
            onMessage(payload) {
              if (payload.done) {
                stop();
                activeSseStopRef.current = null;
                closed = true;
                resolve();
                return;
              }
              output += payload.chunk ?? "";
              setResultMap((prev) => ({ ...prev, [answerId]: output }));
            },
            onError(message) {
              if (closed) {
                return;
              }
              stop();
              activeSseStopRef.current = null;
              closed = true;
              reject(new Error(message));
            }
          });
          activeSseStopRef.current = () => {
            if (!closed) {
              stop();
              closed = true;
              resolve();
            }
          };
        });
        return;
      }

      const result = await runAnswerDemo(demo);
      setResultMap((prev) => ({ ...prev, [answerId]: stringifyResult(result) }));
    } catch (err) {
      setResultMap((prev) => ({
        ...prev,
        [answerId]: err instanceof Error ? err.message : "运行失败"
      }));
    } finally {
      setRunningId("");
    }
  }

  return (
    <div className="screen">
      <header className="detailHeader answerHeader">
        <Link to={`/collections/${slug}`} className="backLink">
          ← 返回时间线
        </Link>
        <Link to="/collections" className="backLink">
          返回集合
        </Link>
      </header>

      <section className="panel detailPanel">
        {loading && <div className="stateText">正在加载 Answer...</div>}
        {error && <div className="stateText error">{error}</div>}

        {!loading && !error && (
          <>
            <h1 className="detailTitle">{title}</h1>
            <div className="answers">
              {answers.map((answer) => (
                <article className="answerCard" key={answer.id}>
                  <p className="sectionTag">{answer.section}</p>
                  <h3>
                    {answer.order}. {answer.title}
                  </h3>
                  <pre className="answerText">{answer.answer || "暂无答案内容"}</pre>

                  {answer.codeBlocks.map((code, idx) => (
                    <pre className="answerCode" key={`${answer.id}-code-${idx}`}>
                      {code}
                    </pre>
                  ))}

                  {(() => {
                    const demo = answer.demo;
                    if (!demo) {
                      return null;
                    }
                    return (
                      <div className="demoPanel">
                        <button
                          type="button"
                          className="demoButton"
                          disabled={runningId === answer.id}
                          onClick={() => onRunDemo(answer.id, demo)}
                        >
                          {runningId === answer.id ? "运行中..." : demo.label}
                        </button>
                        <pre className="demoResult">{resultMap[answer.id] ?? "点击按钮查看运行结果"}</pre>
                      </div>
                    );
                  })()}
                </article>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
