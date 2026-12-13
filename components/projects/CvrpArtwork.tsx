"use client";

import { Warehouse } from "lucide-react";
import { useState, type CSSProperties } from "react";
import { cvrpCandidates, cvrpCapacity, cvrpNodes, cvrpOverloaded, cvrpRoutes, type CvrpRoute } from "@/data/cvrp-demo";
import { AnimatedArtwork } from "./AnimatedArtwork";

const customers = cvrpNodes.slice(1);
const demand = customers.reduce((total, node) => total + node.demand, 0);
const depot = cvrpNodes[0];
const routeColors: Record<string, string> = { a: "#b54619", b: "#2556a1", c: "#08735d" };

const steps = [
  { label: "Overload", caption: "A shorter route overloads van A by two parcels." },
  { label: "Generate", caption: "Each route fits a van, but some visit the same stops." },
  { label: "Select", caption: "Moving the marked stop to C gives the shortest feasible plan." },
  { label: "Dispatch", caption: "Three vans deliver all 22 parcels with one visit per stop." },
] as const;

function pathFor(route: CvrpRoute) {
  return route.stops.map((id, index) => `${index ? "L" : "M"}${cvrpNodes[id].x} ${cvrpNodes[id].y}`).join(" ");
}

// Travel at one speed on all three routes. The map and delivery
// counters use the same arrival times at each stop.
const tripMs = 5300;
const msPerUnit = tripMs / Math.max(...cvrpRoutes.map(route => route.distance));
const arrivals = new Map<number, number>();
for (const route of cvrpRoutes) {
  let distance = 0;
  route.stops.slice(1, -1).forEach((id, i) => {
    const from = cvrpNodes[route.stops[i]];
    const to = cvrpNodes[id];
    distance += Math.hypot(to.x - from.x, to.y - from.y);
    arrivals.set(id, distance * msPerUnit);
  });
}

const generateAt = 4200;
const routeMs = 940;
const selectAt = generateAt + cvrpCandidates.length * routeMs;
const dispatchAt = selectAt + 3900;
const timeline = [
  { stage: 0, at: 0 },
  ...cvrpCandidates.map((_, i) => ({ stage: 1, at: generateAt + i * routeMs })),
  { stage: 2, at: selectAt },
  { stage: 3, at: dispatchAt },
  { stage: 3, at: dispatchAt + tripMs + 250 },
];

function Loads({ route }: { route: CvrpRoute }) {
  const parcels = route.stops.slice(1, -1).flatMap(id => Array<number>(cvrpNodes[id].demand).fill(id)).reverse();
  return <div className="cvrp-manifest" data-route-load={route.load} data-route-capacity={cvrpCapacity}
    style={{ "--route-color": routeColors[route.id] } as CSSProperties}>
    <div className="cvrp-count">
      <span>Van {route.id.toUpperCase()}</span>
      <span>{route.load}<span> / {cvrpCapacity}</span></span>
    </div>
    <div className="cvrp-slots" aria-hidden="true">
      {Array.from({ length: cvrpCapacity }, (_, index) => <i key={index}>
        {index < parcels.length && <span style={{ animationDelay: `${arrivals.get(parcels[index])}ms` }} />}
      </i>)}
    </div>
  </div>;
}

export function CvrpArtwork() {
  const [choice, setChoice] = useState<number | null>(null);
  return <AnimatedArtwork label="Capacitated vehicle routing on an illustrative delivery network" steps={steps} timeline={timeline} onReplay={() => setChoice(null)}>
    {(stage, frame, pause, _select, motion) => {
      const exploring = stage === 1;
      const candidate = !motion.running && choice !== null ? choice : frame - 1;
      const plan = stage === 0 ? cvrpOverloaded : cvrpRoutes;
      return <div className="cvrp-scene" data-phase={stage} data-finished={frame === timeline.length - 1}>
        <div className="cvrp-summary">
          <span>Example · {customers.length} stops · {demand} parcels</span>
          <span>{cvrpCapacity} per van</span>
        </div>
        <svg className="cvrp-map" viewBox="0 0 610 355" role="img" aria-label={`Numbers at stops show parcel demand. ${steps[stage].caption}`}>
          <g fill="none" strokeLinejoin="round" strokeLinecap="round">
            {exploring && cvrpCandidates.map(route => <path key={route.id} className="cvrp-candidate" d={pathFor(route)} />)}
            {exploring && <path className="cvrp-highlight" d={pathFor(cvrpCandidates[candidate])} />}
            {plan.map(route => <path key={route.id} className="cvrp-route" data-route-id={route.id}
              d={pathFor(route)} pathLength="100" stroke={routeColors[route.id]} />)}
          </g>
          {customers.map(node => {
            const route = plan.find(r => r.stops.includes(node.id))!;
            return <g key={node.id} className="cvrp-stop" data-customer-id={node.id} transform={`translate(${node.x} ${node.y})`}
              data-included={exploring && cvrpCandidates[candidate].stops.includes(node.id)}
              style={{ "--route-color": routeColors[route.id], "--arrival": `${arrivals.get(node.id)}ms` } as CSSProperties}>
              <title>{`Stop ${node.id} · ${node.demand} parcel${node.demand === 1 ? "" : "s"}`}</title>
              {node.id === 9 && <circle className="cvrp-transfer" r="31" />}
              <circle className="cvrp-node" r="22" />
              <text textAnchor="middle" dy=".35em">{node.demand}</text>
              <path className="cvrp-delivered" d="M-10 0l7 7L11 -7" fill="none" stroke="white" strokeWidth="4" />
            </g>;
          })}
          <g data-depot="" transform={`translate(${depot.x} ${depot.y})`}>
            <title>Depot</title>
            <circle r="31" fill="#20272b" />
            <Warehouse x="-19" y="-20" width="38" height="38" color="white" strokeWidth="1.6" />
          </g>
          {cvrpRoutes.map(route => <g key={route.id} className="cvrp-vehicle"
            style={{ offsetPath: `path("${pathFor(route)}")`, animationDuration: `${route.distance * msPerUnit}ms` }}>
            <path d="M-14 -9H7L15 -4V5L7 10H-14Z" fill={routeColors[route.id]} stroke="white" strokeWidth="3" />
            <path d="M6 -5V6" stroke="white" strokeWidth="3" />
          </g>)}
        </svg>
        {exploring ?
          <label className="cvrp-picker">
            <span>Route {candidate + 1} / {cvrpCandidates.length}</span>
            <input type="range" aria-label="Candidate route" min={1} max={cvrpCandidates.length}
              value={candidate + 1} onFocus={pause} onChange={event => { pause(); setChoice(event.target.valueAsNumber - 1); }} />
            <span>{cvrpCandidates[candidate].load} parcels</span>
          </label>
          : <div className="cvrp-fleet" aria-label="Route loads">
            {plan.map(route => <Loads key={route.id} route={route} />)}
          </div>}
      </div>;
    }}
  </AnimatedArtwork>;
}
