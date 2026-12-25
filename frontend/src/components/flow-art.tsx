export function FlowArt() {
  return (
    <svg className="flow" aria-hidden="true" viewBox="0 0 520 210" fill="none">
      <defs>
        <pattern id="grid" width="48" height="24" patternUnits="userSpaceOnUse">
          <path
            d="M0 12 24 0 48 12 24 24Z"
            stroke="#a5b4fc"
            strokeOpacity=".14"
            strokeWidth=".7"
          />
        </pattern>
        <linearGradient id="surface" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#c4b5fd" />
          <stop offset=".53" stopColor="#8075ff" />
          <stop offset="1" stopColor="#4f46e5" />
        </linearGradient>
        <linearGradient id="edge">
          <stop stopColor="#4338ca" />
          <stop offset=".49" stopColor="#8b81ff" />
          <stop offset=".54" stopColor="#6366f1" />
          <stop offset="1" stopColor="#312e81" />
        </linearGradient>
        <radialGradient id="aura">
          <stop stopColor="#6557ff" stopOpacity=".7" />
          <stop offset="1" stopColor="#6557ff" stopOpacity="0" />
        </radialGradient>
        <g id="layer" stroke="#b6b4ff" strokeWidth="1">
          <path
            d="M-80 0v11q0 4 6 7l65 32q9 5 18 0l65-32q6-3 6-7V0"
            fill="url(#edge)"
          />
          <path
            d="M-74 -6 -10 -38Q0 -43 10 -38L74 -6Q86 0 74 6L10 38Q0 43 -10 38L-74 6Q-86 0 -74 -6Z"
            fill="url(#surface)"
          />
        </g>
      </defs>
      <path fill="url(#grid)" d="M0 0h520v210H0z" />
      <ellipse cx="300" cy="105" rx="200" ry="145" fill="url(#aura)" />
      <g stroke="#9695ff" strokeWidth="1.4" strokeLinejoin="round">
        <path d="m298 121-120-60h-66L-14-2M298 121l123-61h46l68-34M298 121l136 68h96M298 121l-136 68H43" />
        <path
          strokeDasharray="4 5"
          d="M210 102h-83L12 160M380 102h75l82 41M296 132v86M296 40V-5"
        />
      </g>
      {[
        [112, 61],
        [202, 73],
        [422, 60],
        [453, 102],
        [162, 189],
        [434, 189],
        [127, 102],
        [296, 23],
      ].map(([x, y]) => (
        <g key={x}>
          <circle cx={x} cy={y} r="7" fill="#9794ff" opacity=".24" />
          <circle cx={x} cy={y} r="3" fill="#e0e7ff" />
        </g>
      ))}
      <g transform="translate(298 75)">
        <use href="#layer" y="49" opacity=".68" />
        <use href="#layer" y="25" opacity=".88" />
        <use href="#layer" />
        <path
          stroke="white"
          strokeWidth="7"
          strokeLinecap="round"
          d="M-23 -1l13 7M-12 -8 3 0M-2 -15 23 -2"
        />
      </g>
    </svg>
  );
}
