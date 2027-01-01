import { AppSelect } from "./AppSelect";
import { LocalLayers, PreviewToggle, ReceiptInfo } from "./CacheDetails";
import { useEffect, useState } from "react";
import { db } from "./store";
import { today, type Pool } from "./routing";
import {
  meterKey,
  estimateCost,
  savings,
  sumUsage,
  weekStart,
  type Price,
} from "./cacheMeter";

const number = (n?: number) => (n == null ? "—" : n.toLocaleString("zh-CN"));
const rate = (read: number | undefined, input: number | undefined) =>
  read == null || !input ? "未上报" : ((100 * read) / input).toFixed(1) + "%";
const priceLabels = {
  input: "普通输入",
  output: "输出",
  read: "缓存读取",
  write: "写入 / 5 分钟",
  hour: "写入 / 1 小时",
};

export function CachePanel({
  pool,
  update,
}: {
  pool: Pool;
  update: (part: Partial<Pool>) => void;
}) {
  const [page, show] = useState(0);
  const [, updatePreviews] = useState(0);
  const [day, setDay] = useState(() => today());
  const [week, setWeek] = useState(false);
  const [target, select] = useState("");
  const [priceTarget, priceFor] = useState("");
  useEffect(() => {
    const timer = setInterval(() => setDay(today()), 10000);
    return () => clearInterval(timer);
  }, []);
  const since = week ? weekStart(day) : day;
  const targets = new Map<string, string>();
  for (const r of db.meter.recent)
    targets.set(meterKey(r), r.name + " · " + r.model);
  for (const row of db.meter.days) {
    if (row.day >= weekStart(day))
      targets.set(meterKey(row), row.name + " · " + row.model);
  }
  for (const s of pool.sites)
    for (const model of s.models)
      targets.set(meterKey({ site: s.id, model }), s.name + " · " + model);
  const options = [...targets].map(([key, name]) => (
    <option key={key} value={key}>
      {name}
    </option>
  ));
  const match = (item: { site: string; model: string }) =>
    !target || meterKey(item) === target;
  const rows = db.meter.days.filter(
    (r) => r.day >= since && r.day <= day && match(r),
  );
  const recent = db.meter.recent.filter(
    (r) =>
      match(r) &&
      (page === 1 ||
        (today(r.time) >= since &&
          today(r.time) <= day &&
          (!r.trace || r.trace.status === "成功"))),
  );
  const {
    calls,
    measured,
    denominator,
    pricedRead,
    tokens: t,
  } = sumUsage(rows);
  const money = savings(rows, pool.prices ?? {});
  const key = priceTarget || target || targets.keys().next().value || "";
  const prices = pool.prices?.[key] ?? {};
  function change(k: keyof Price, text: string) {
    const value = text === "" ? undefined : Number(text);
    if (value != null && (!Number.isFinite(value) || value < 0)) return;
    update({ prices: { ...pool.prices, [key]: { ...prices, [k]: value } } });
  }
  const ttl = pool.cacheTTL ?? "5m";
  return (
    <>
      <div className="cacheSections">
        {["模型用量", "请求留档", "本机上下文"].map((name, i) => (
          <button key={name} aria-pressed={i === page} onClick={() => show(i)}>
            {name}
          </button>
        ))}
      </div>
      {page === 2 ? (
        <LocalLayers />
      ) : (
        <>
          <div className="cacheFilter">
            <AppSelect
              aria-label="按站点和模型筛选"
              value={target}
              onChange={(e) => {
                select(e.target.value);
                priceFor("");
              }}
            >
              <option value="">全部模型</option>
              {options}
            </AppSelect>
            {page === 0 && (
              <div>
                {["今日", "近 7 天"].map((label, i) => (
                  <button
                    key={label}
                    aria-pressed={week === !!i}
                    onClick={() => setWeek(!!i)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
          {page === 1 ? (
            <PreviewToggle onChange={() => updatePreviews((n) => n + 1)} />
          ) : (
            <>
              <div className="modHero cacheHero">
                <div
                  className="cacheDial"
                  style={{
                    background: `conic-gradient(var(--accent) ${denominator ? (100 * pricedRead) / denominator : 0}%,var(--linecolor) 0)`,
                  }}
                >
                  <strong>
                    {!calls ? "—" : rate(pricedRead, denominator)}
                  </strong>
                </div>
                <div>
                  <strong>缓存命中率</strong>
                  <small>
                    {calls
                      ? `已上报 ${measured} / ${calls} 次`
                      : "暂无模型回复"}
                  </small>
                  <small>
                    {measured
                      ? `命中 ${number(pricedRead)} / ${number(denominator)} Token`
                      : calls
                        ? "缺少可计算的缓存数据"
                        : "连接模型并聊天后查看"}
                  </small>
                </div>
              </div>
              <div className="modCard cacheSummary">
                <div className="modBetween">
                  <strong>Token 用量</strong>
                  <small>北京时间</small>
                </div>
                <div className="cacheFigures">
                  {(
                    [
                      ["总输入", t.input],
                      ["总输出", t.output],
                      ["缓存读取", t.read],
                      ["缓存写入", t.write],
                      ["普通输入", t.ordinary],
                      ["回复次数", calls],
                    ] as const
                  ).map(([label, n]) => (
                    <div key={label}>
                      <small>{label}</small>
                      <b>{number(n)}</b>
                    </div>
                  ))}
                </div>
                {(t.five != null || t.hour != null) && (
                  <small>
                    5 分钟写入 {number(t.five)}　·　1 小时写入 {number(t.hour)}
                  </small>
                )}
                <div className="modBetween cacheCost">
                  <strong>
                    {money != null && money < 0 ? "预计多付" : "预计节省"}
                  </strong>
                  <b>
                    {money == null
                      ? measured
                        ? "待设置单价"
                        : "—"
                      : "¥" +
                        Math.abs(money).toLocaleString("zh-CN", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 6,
                        })}
                  </b>
                </div>
              </div>
              <details className="modCard cacheSetup">
                <summary>缓存策略与计价</summary>
                <label>
                  独立模式 · 请求策略
                  <AppSelect
                    value={pool.cacheMode ?? "usage"}
                    onChange={(e) =>
                      update({ cacheMode: e.target.value as Pool["cacheMode"] })
                    }
                  >
                    <option value="usage">按量 · 优先复用前缀</option>
                    <option value="per_request">按次 · 不发送缓存断点</option>
                  </AppSelect>
                </label>
                <small>只调整请求结构，服务商计费方式保持不变。</small>
                {pool.cacheMode !== "per_request" && (
                  <>
                    <label>
                      Claude 原生接口 · 缓存时长
                      <AppSelect
                        value={ttl}
                        onChange={(e) =>
                          update({
                            cacheTTL: e.target.value as Pool["cacheTTL"],
                          })
                        }
                      >
                        <option value="off">不加缓存断点</option>
                        <option value="5m">5 分钟</option>
                        <option value="1h">1 小时</option>
                      </AppSelect>
                    </label>
                    {ttl === "1h" && (
                      <label>
                        Claude · 历史断点时长
                        <AppSelect
                          value={pool.cacheTail ?? "5m"}
                          onChange={(e) =>
                            update({
                              cacheTail: e.target.value as Pool["cacheTail"],
                            })
                          }
                        >
                          <option value="5m">5 分钟</option>
                          <option value="1h">1 小时</option>
                        </AppSelect>
                      </label>
                    )}
                    <small>
                      独立模式将稳定设定和历史放在本轮资料之前。Claude
                      断点可能产生写入费用，1
                      小时通常更贵。其他接口由服务商控制缓存。
                    </small>
                  </>
                )}
                {key ? (
                  <>
                    <label>
                      计价模型 · 元 / 百万 Token
                      <AppSelect
                        value={key}
                        onChange={(e) => priceFor(e.target.value)}
                      >
                        {options}
                      </AppSelect>
                    </label>
                    <div className="cachePrices">
                      {(Object.keys(priceLabels) as (keyof Price)[]).map(
                        (k) => (
                          <label key={k}>
                            {priceLabels[k]}
                            <input
                              type="number"
                              inputMode="decimal"
                              min="0"
                              step="any"
                              placeholder="未设置"
                              value={prices[k] ?? ""}
                              onChange={(e) => change(k, e.target.value)}
                            />
                          </label>
                        ),
                      )}
                    </div>
                    <small>
                      按当前单价与全价输入比较，扣除写入差价。未区分时长的写入按
                      5 分钟栏计价。只算上报命中数据的回复，不含额外存储费。
                    </small>
                  </>
                ) : (
                  <small>添加模型后可填写单价。</small>
                )}
              </details>
            </>
          )}
          <div className="modCard">
            <div className="modBetween">
              <strong>{page === 1 ? "请求留档" : "最近回复"}</strong>
              {page === 1 ? (
                <small>最近 100 次 · 北京时间</small>
              ) : (
                <button
                  onClick={(e) => {
                    show(1);
                    e.currentTarget.closest("section")?.scrollTo(0, 0);
                  }}
                >
                  查看全部 ›
                </button>
              )}
            </div>
            {recent.length === 0 && <small>所选范围内暂无记录</small>}
            {recent.slice(0, page === 1 ? 100 : 3).map((r, i) => (
              <details
                key={r.trace?.id ?? r.time + "-" + i}
                className="cacheRow"
              >
                <summary>
                  <span>
                    {r.name} · {r.model}
                  </span>
                  <b>
                    {r.trace && r.trace.status !== "成功"
                      ? "未完成"
                      : rate(r.read, r.input)}
                  </b>
                  <small>
                    {new Date(r.time + 8 * 3600000)
                      .toISOString()
                      .slice(5, 16)
                      .replace("T", " ")}
                    　{r.task} · 读取 {number(r.read)}
                  </small>
                </summary>
                <small>
                  输入 {number(r.input)}　输出 {number(r.output)}　写入{" "}
                  {number(r.write)}　普通输入 {number(r.ordinary)}
                </small>
                {(r.five != null || r.hour != null) && (
                  <small>
                    5 分钟 {number(r.five)}　1 小时 {number(r.hour)}
                  </small>
                )}
                <ReceiptInfo
                  row={r}
                  rows={db.meter.recent}
                  cost={estimateCost(r, pool.prices?.[meterKey(r)])}
                />
              </details>
            ))}
          </div>
          <small>
            命中率按缓存读取量除以对应的输入总量计算。各项仅累加接口上报的数值，缺失显示为「—」。演示、连接测试和未返回响应的请求不计入。统计保存在本机，不含对话原文。
          </small>
        </>
      )}
    </>
  );
}
