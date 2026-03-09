"use client";

import React, { useEffect, useMemo, useState } from "react";
import { SsdSim, Block } from "./ssdSim";

type Wear = "low" | "medium" | "high" | "dead";

type Config = {
  rows: number;
  cols: number;
  maxCycles: number;
  targetWrites: number;
};

function wearToColorClass(wear: Wear): string {
  switch (wear) {
    case "low":
      return "bg-green-500 text-white";
    case "medium":
      return "bg-yellow-400 text-black";
    case "high":
      return "bg-red-500 text-white";
    case "dead":
      return "bg-purple-700 text-white";
    default:
      return "bg-gray-200";
  }
}

function BlockCell({ block, wear }: { block: Block; wear: Wear }) {
  const baseClasses =
    "w-16 h-16 flex flex-col items-center justify-center rounded-lg text-xs font-mono border border-gray-300";
  const colorClasses = wearToColorClass(wear);

  if (block.dead) {
    return (
      <div className={`${baseClasses} ${colorClasses}`}>
        <span>DEAD</span>
        <span>({block.cycles})</span>
      </div>
    );
  }

  if (block.valid) {
    return (
      <div className={`${baseClasses} ${colorClasses}`}>
        <span>{block.data}</span>
        <span>({block.cycles})</span>
      </div>
    );
  }

  return <div className={`${baseClasses} bg-gray-100`} />;
}

function StatRow({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="flex justify-between">
      <span className="text-slate-300">{label}</span>
      <span className="font-mono">{value}</span>
    </div>
  );
}

export default function SsdVisualizer() {
  // 🔧 User-configurable parameters
  const [config, setConfig] = useState<Config>({
    rows: 4,
    cols: 4,
    maxCycles: 100,
    targetWrites: 1000,
  });

  const [sim, setSim] = useState(() => new SsdSim(4, 4, 100));
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(50); // writes per second
  const [iteration, setIteration] = useState(0);
  const [version, setVersion] = useState(0); // force re-render when sim mutates

  // Whenever rows/cols/maxCycles change → reset simulation
  useEffect(() => {
    const newSim = new SsdSim(config.rows, config.cols, config.maxCycles);
    setSim(newSim);
    setIteration(0);
    setRunning(false);
    setVersion((v) => v + 1);
  }, [config.rows, config.cols, config.maxCycles]);

  // Simulation loop
  useEffect(() => {
    if (!running) return;

    const intervalMs = 1000 / speed;
    const id = setInterval(() => {
      sim.writeOneRandom();
      setIteration((prev) => {
        const next = prev + 1;
        if (next >= config.targetWrites) {
          // stop automatically when target writes reached
          setRunning(false);
        }
        return next;
      });
      setVersion((v) => v + 1);
    }, intervalMs);

    return () => clearInterval(id);
  }, [running, speed, sim, config.targetWrites]);

  const stats = useMemo(
    () => sim.getStats(config.targetWrites),
    [sim, version, config.targetWrites]
  );

  const handleReset = () => {
    setRunning(false);
    setIteration(0);
    setSim(new SsdSim(config.rows, config.cols, config.maxCycles));
    setVersion((v) => v + 1);
  };

  const handleStep = () => {
    sim.writeOneRandom();
    setIteration((prev) => prev + 1);
    setVersion((v) => v + 1);
  };

  const updateConfigField =
    (field: keyof Config) => (e: React.ChangeEvent<HTMLInputElement>) => {
      let value = Number(e.target.value);
      if (Number.isNaN(value) || value <= 0) value = 1;
      setConfig((prev) => ({ ...prev, [field]: value }));
    };

  return (
    <div className="min-h-screen w-full flex flex-col items-center bg-slate-950 text-slate-100 p-6 gap-6">
      <div className="max-w-6xl w-full space-y-6">
        <header className="space-y-2">
          <h1 className="text-3xl font-bold">SSD Wear Leveling Visualization</h1>
          <p className="text-sm text-slate-300">
            Compare{" "}
            <span className="font-semibold">Random Wear Leveling</span> vs{" "}
            <span className="font-semibold">Sequential (Worst Case)</span> with
            custom SSD parameters.
          </p>
        </header>

        {/* ⚙️ Simulation settings */}
        <section className="bg-slate-900/60 border border-slate-700 rounded-2xl p-4 flex flex-col gap-4">
          <h2 className="text-md font-semibold">Simulation Settings</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
            <div className="flex flex-col gap-1">
              <label className="text-slate-300">Rows</label>
              <input
                type="number"
                min={1}
                value={config.rows}
                onChange={updateConfigField("rows")}
                className="bg-slate-800 border border-slate-600 rounded-lg px-2 py-1 text-xs"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-slate-300">Columns</label>
              <input
                type="number"
                min={1}
                value={config.cols}
                onChange={updateConfigField("cols")}
                className="bg-slate-800 border border-slate-600 rounded-lg px-2 py-1 text-xs"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-slate-300">Max cycles per block</label>
              <input
                type="number"
                min={1}
                value={config.maxCycles}
                onChange={updateConfigField("maxCycles")}
                className="bg-slate-800 border border-slate-600 rounded-lg px-2 py-1 text-xs"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-slate-300">Target writes</label>
              <input
                type="number"
                min={1}
                value={config.targetWrites}
                onChange={updateConfigField("targetWrites")}
                className="bg-slate-800 border border-slate-600 rounded-lg px-2 py-1 text-xs"
              />
            </div>
          </div>

          <p className="text-[11px] text-slate-400">
            Changing rows/columns/max cycles will reset the simulation. Target writes
            controls when auto-stop happens & what is used for lifetime stats.
          </p>
        </section>

        {/* ▶️ Controls */}
        <section className="flex flex-wrap items-center gap-4 bg-slate-900/60 border border-slate-700 rounded-2xl p-4">
          <button
            onClick={() => setRunning((r) => !r)}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-sm font-semibold"
          >
            {running ? "Pause" : "Start"}
          </button>
          <button
            onClick={handleStep}
            className="px-4 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-sm font-semibold"
          >
            Step
          </button>
          <button
            onClick={handleReset}
            className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-sm font-semibold"
          >
            Reset
          </button>

          <div className="flex items-center gap-2 ml-auto">
            <span className="text-xs text-slate-300">Speed</span>
            <input
              type="range"
              min={1}
              max={300}
              value={speed}
              onChange={(e) => setSpeed(parseInt(e.target.value) || 1)}
            />
            <span className="text-xs text-slate-300">{speed} writes/s</span>
          </div>

          <div className="text-xs text-slate-400 w-full md:w-auto">
            Writes performed:{" "}
            <span className="font-mono text-slate-100">{stats.writes}</span> /{" "}
            <span className="font-mono text-slate-100">{config.targetWrites}</span>
          </div>
        </section>

        {/* 🧱 Grids */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Wear-leveled */}
          <div className="bg-slate-900/60 border border-slate-700 rounded-2xl p-4 space-y-3">
            <h2 className="text-lg font-semibold">
              Random Selection + Wear Leveling
            </h2>
            <div
              className="grid gap-2"
              style={{
                gridTemplateColumns: `repeat(${config.cols}, minmax(0, 1fr))`,
              }}
            >
              {sim.blocks.map((rowArr, i) =>
                rowArr.map((block, j) => (
                  <BlockCell
                    key={`opt-${i}-${j}`}
                    block={block}
                    wear={sim.getWearLevel(block)}
                  />
                ))
              )}
            </div>
          </div>

          {/* Sequential */}
          <div className="bg-slate-900/60 border border-slate-700 rounded-2xl p-4 space-y-3">
            <h2 className="text-lg font-semibold">Sequential (Worst Case)</h2>
            <div
              className="grid gap-2"
              style={{
                gridTemplateColumns: `repeat(${config.cols}, minmax(0, 1fr))`,
              }}
            >
              {sim.basic.map((rowArr, i) =>
                rowArr.map((block, j) => (
                  <BlockCell
                    key={`basic-${i}-${j}`}
                    block={block}
                    wear={sim.getWearLevel(block)}
                  />
                ))
              )}
            </div>
          </div>
        </section>

        {/* Legend + Stats */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Legend */}
          <div className="bg-slate-900/60 border border-slate-700 rounded-2xl p-4 space-y-3">
            <h3 className="text-md font-semibold">Wear Levels</h3>
            <div className="flex flex-col gap-2 text-xs">
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded bg-green-500" /> Low wear (&lt; 30% cycles)
              </div>
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded bg-yellow-400" /> Medium wear (30–60%)
              </div>
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded bg-red-500" /> High wear (&gt; 60%)
              </div>
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded bg-purple-700" /> Dead block
              </div>
            </div>
            <p className="text-xs text-slate-400 mt-2">
              Grid size:{" "}
              <span className="font-mono">
                {config.rows} × {config.cols}
              </span>
            </p>
          </div>

          {/* Optimized stats */}
          <div className="bg-slate-900/60 border border-slate-700 rounded-2xl p-4 space-y-2 text-xs">
            <h3 className="text-md font-semibold">Random + Wear Leveling</h3>
            <StatRow label="Max cycles" value={stats.maxOpt} />
            <StatRow label="Min cycles" value={stats.minOpt} />
            <StatRow label="Avg cycles" value={stats.avgOpt.toFixed(2)} />
            <StatRow label="Std dev" value={stats.stdOpt.toFixed(2)} />
            <StatRow label="Wear range" value={stats.maxWearDiffOpt} />
            <StatRow label="Dead blocks" value={stats.deadBlocksOpt} />
          </div>

          {/* Sequential stats */}
          <div className="bg-slate-900/60 border border-slate-700 rounded-2xl p-4 space-y-2 text-xs">
            <h3 className="text-md font-semibold">Sequential (Worst Case)</h3>
            <StatRow label="Max cycles" value={stats.maxBasic} />
            <StatRow label="Min cycles" value={stats.minBasic} />
            <StatRow label="Avg cycles" value={stats.avgBasic.toFixed(2)} />
            <StatRow label="Std dev" value={stats.stdBasic.toFixed(2)} />
            <StatRow label="Wear range" value={stats.maxWearDiffBasic} />
            <StatRow label="Dead blocks" value={stats.deadBlocksBasic} />
            <div className="mt-2 text-[11px] text-emerald-300">
              Lifetime gain ≈{" "}
              <span className="font-semibold">
                {stats.lifetimeMultiplier.toFixed(2)}×
              </span>{" "}
              vs sequential.
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
