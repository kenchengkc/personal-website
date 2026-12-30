import { useId } from "react";

const surface = "#eaf1f4";
const depth = "#b6c9d4";
const signal = "#09816d";

function Databases() {
  const disk = useId();
  return <>
    <defs>
      <g id={disk}>
        <path d="M-29 0v9a29 11 0 0 0 58 0v-9Z" fill={depth} />
        <path d="M18 9v8M19.4 8.25v8M20.8 7.5v8M22.2 6.75v8M23.6 6v8M25 5.25v8M26.4 4.5v8M27.8 3.75v8"
          opacity=".57" strokeWidth=".7" />
        <ellipse rx="29" ry="11" fill={surface} />
        <circle cx="-15" cy="13" r="1.6" fill={signal} stroke="none" />
        <circle cx="-10" cy="14" r="1.2" fill={signal} stroke="none" />
      </g>
    </defs>
    <path d="M5 87 38 104 77 83 110 100 175 66 198 78M48 32 83 13 107 25M89 106 111 117 195 73" opacity=".45" />
    <path d="M8 72 39 88 105 53 135 69 187 42M60 81 96 100 139 77" stroke={signal} strokeWidth="1.8" />
    <g fill={signal} stroke="none">
      <circle cx="8" cy="72" r="3" />
      <circle cx="187" cy="42" r="3" />
      <circle cx="96" cy="100" r="2" />
      <circle cx="79" cy="68" r="2.5" />
    </g>
    {[[52, 55, 3], [149, 74, 5]].map(([x, y, layers]) => (
      <g key={x} transform={`translate(${x} ${y})`}>
        {Array.from({ length: layers }, (_, i) => <use key={i} href={`#${disk}`} y={-14 * i} />)}
        <ellipse cy={-14 * (layers - 1)} rx="20" ry="7" strokeWidth=".7" opacity=".65" />
      </g>
    ))}
    <path d="M65 63 88 75 114 61 120 64" stroke={signal} strokeWidth="1.6" />
    <circle cx="88" cy="75" r="3" fill={signal} stroke="none" />
  </>;
}

function Processor() {
  return <>
    {Array.from({ length: 8 }, (_, i) => (
      <path key={i} opacity=".55"
        d={`M${55 + 7 * i} ${63 + 3.5 * i}l-27 14-13 -6M${119 + 7 * i} ${60 - 3.5 * i}l21 -11 9 5`} />
    ))}
    {[24, 14, 4].map(y => (
      <g key={y} transform={`translate(0 ${y})`}>
        <path d="M29 50v6l72 36 72-36v-6" fill={depth} />
        <path d="M29 50 101 14 173 50 101 86Z" fill={surface} />
      </g>
    ))}
    <g strokeWidth=".65">
      {Array.from({ length: 64 }, (_, i) => {
        const row = Math.floor(i / 8);
        const column = i % 8;
        const active = (row + column) % 3 === 0;
        return <path key={i} fill={active ? signal : depth} stroke={active ? signal : undefined}
          d={`M${101 + (row - column) * 6.6} ${30 + (row + column) * 3.3}l5 2.5-5 2.5-5-2.5Z`} />;
      })}
    </g>
    <circle cx="21" cy="80" r="2" fill={signal} stroke="none" />
    <circle cx="181" cy="43" r="2" fill={signal} stroke="none" />
  </>;
}

function Candlesticks() {
  return <>
    <path d="M10 98H196M10 84H196M10 70H196M10 56H196M10 42H196M10 28H196" opacity=".23" strokeWidth=".75" />
    {[82, 71, 78, 65, 53, 63, 49, 46, 51, 39, 47, 32, 22, 29].map((y, i) => (
      <g key={i} transform={`translate(${14 + 13.5 * i} ${y})`}>
        <path d={`M0 ${91 - y}V0`} opacity=".4" strokeDasharray="2 3" />
        <path d="M0 -8V8" stroke={signal} />
        <path d="M0 -4V3" stroke={signal} strokeWidth="4.5" />
      </g>
    ))}
    <path d="M8 89 Q35 57 56 76 T105 62 T151 58 T198 31" strokeWidth="1.6" />
  </>;
}

function Retrieval() {
  return <>
    {[0, 1, 2, 3, 4].map(i => (
      <g key={i} transform={`translate(0 ${i * 21})`}>
        <rect x="12" y="11" width="55" height="13" rx="3" fill={surface} />
        <path d="M20 17.5h24" stroke={depth} strokeWidth="3" />
        <circle cx="58" cy="17.5" r="2.5" stroke="none" fill={i === 0 ? "#be6122" : signal} />
        {i > 0 && <path d="M67 17.5C104 17.5 100 -3.5 137 -3.5" stroke={signal} strokeWidth="1.6" />}
        <rect x="137" y="11" width="55" height="13" rx="3" fill={i === 4 ? depth : surface} />
        <path d="M145 17.5h30" stroke={i === 4 ? surface : depth} strokeWidth="3" />
      </g>
    ))}
    <path d="M67 17.5H99" stroke="#be6122" strokeDasharray="3 4" />
    <circle cx="103" cy="17.5" r="7" fill={surface} stroke="#be6122" />
    <path d="M103 13v5l3 1" stroke="#be6122" />
  </>;
}

export function StudyIllustration({ slug }: { slug: "revision-index" | "mlflow" | "aster" | "quantiv" }) {
  const grid = useId();
  return <svg aria-hidden="true" viewBox="0 0 204 122" width="100%" fill="none" stroke="#345971"
    strokeWidth="1.15" strokeLinejoin="round" strokeLinecap="round">
    <defs>
      <pattern id={grid} width="8" height="8" patternUnits="userSpaceOnUse">
        <circle cx="4" cy="4" r=".78" fill="#345971" opacity=".28" stroke="none" />
      </pattern>
    </defs>
    <rect width="204" height="122" fill={`url(#${grid})`} stroke="none" />
    {slug === "revision-index" ? <Retrieval /> : slug === "mlflow" ? <Databases /> : slug === "aster" ? <Processor /> : <Candlesticks />}
  </svg>;
}
