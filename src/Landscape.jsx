// Fixed seed keeps the pine silhouettes stable across rerenders.
function forest(start, end, ground, height, color, step) {
  let seed = 127
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const trees = []
  for (let x = start; x < end; x += step * (0.5 + rand())) {
    const size = height * (0.32 + 0.78 * rand())
    trees.push(
      <use
        key={x}
        href="#pine"
        transform={`translate(${x} ${ground(x)}) scale(${size * 0.008} ${size * 0.01})`}
      />,
    )
  }
  return <g fill={color}>{trees}</g>
}
export function Landscape() {
  return (
    <svg
      className="scenery"
      viewBox="0 0 680 240"
      preserveAspectRatio="xMaxYMax slice"
      aria-hidden="true"
    >
      <defs>
        <path
          id="pine"
          d="M-1 0V-10L-27-8L-19-15L-25-14L-13-28L-22-25L-12-40L-18-38L-10-49L-15-47L-7-65L-11-62L-5-76L-7-74L0-100L7-74L5-75L12-59L7-62L15-46L10-47L20-34L12-37L23-21L15-24L27-9L2-12V0Z"
        />
        <linearGradient id="distance">
          <stop stopColor="#edf8f5" />
          <stop offset=".48" stopColor="#edf8f5" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="sky" x2="0.9" y2="0.6">
          <stop stopColor="#edf8f5" />
          <stop offset="1" stopColor="#d2eee9" />
        </linearGradient>
        <linearGradient id="slope" x2=".8" y2="1">
          <stop stopColor="#aadfd0" />
          <stop offset="1" stopColor="#4aab96" />
        </linearGradient>
        <filter id="paper">
          <feTurbulence type="fractalNoise" baseFrequency=".67" numOctaves="3" stitchTiles="stitch" />
        </filter>
      </defs>
      <path fill="url(#sky)" d="M0 0H680V240H0Z" />
      <circle cx="545" cy="85" r="44" fill="#ffdc96" />
      <g fill="#fff" opacity=".8">
        <path d="M105 87Q126 84 139 83Q148 66 165 71Q180 42 204 62Q211 67 213 73Q230 67 238 80L272 87Z" />
        <path d="M530 69Q560 67 578 63Q583 52 598 53Q621 18 645 53Q660 47 672 62L699 69Z" />
        <path d="M276 50Q298 48 304 43Q316 26 328 43L359 50Z" />
      </g>
      <g fill="none" stroke="#367a74" strokeWidth="1.7" strokeLinecap="round">
        <path d="M315 77q7 -2 12 4q2 -7 10 -8M345 62q5 -2 9 2q2 -5 7 -6M354 88q5 -2 8 2q1 -5 7 -6" />
      </g>
      <path
        fill="#bedfdc"
        d="M0 168L76 85L118 115L144 97L180 119L216 101L243 125L268 106L289 114L309 105L342 138L394 118L431 119L459 91L509 115L543 94L558 99L603 73L629 90L650 79L680 97V240H0Z"
      />
      <path
        fill="#9ccfc8"
        d="M0 155L80 108L152 149L232 116L284 146L301 143L363 175L459 130L541 135L594 106L617 113L670 82L690 96V240H0Z"
      />
      <path
        fill="#7bbcba"
        d="M0 188L60 128L112 164L154 148L171 158L219 144L290 176L434 165L490 148L540 153L602 120L635 133L680 103V240H0Z"
      />
      <g stroke="#225e55" strokeWidth="2.8" strokeLinecap="round">
        <path d="M453 71V22" />
      </g>
      <path fill="#078475" d="M454 23C466 17 477 35 494 24L489 36L496 43C477 54 469 36 454 43Z" />
      <path
        fill="url(#slope)"
        d="M65 240L189 203L267 166L322 150L351 127L383 112L416 85L451 66L461 70L481 88L499 94L517 112L558 137L573 154L627 172L676 190V240Z"
      />
      <path
        fill="#439e91"
        d="M451 66L461 70L481 88L499 94L517 112L558 137L573 154L627 172L676 190V240H499L466 191L475 177L447 157L451 147L431 135L459 109L441 102L459 88Z"
      />
      <path
        fill="#31887e"
        opacity=".7"
        d="M456 69L518 131L554 146L536 144L590 189L627 177L573 154L558 137L517 112L499 94L481 88L461 70Z"
      />
      <path
        fill="#e1f3de"
        d="M451 66L416 85L383 112L351 127L321 151L378 122L394 116L411 99L427 93L439 78Z"
      />
      <path
        fill="#fff4d7"
        d="M451 67C396 99 479 90 421 110C365 128 438 129 419 138C398 148 292 147 332 169C367 190 459 180 385 202L257 240H370L410 220C522 168 377 179 348 165C325 154 422 155 431 139C441 125 379 127 425 112C485 91 405 97 451 67Z"
      />
      {forest(58, 282, (x) => 157 + (x - 58) * 0.28, 30, '#529f94', 5)}
      <path fill="#529f94" d="M0 170L54 150Q141 165 222 199L334 240H0Z" />
      {forest(500, 686, (x) => 213 - (x - 500) * 0.41, 38, '#2d857d', 5)}
      <path fill="#2d857d" d="M381 240Q520 205 680 132V240Z" />
      {forest(425, 695, (x) => 249 - (x - 425) * 0.31, 46, '#1c7068', 7)}
      <path fill="#1c7068" d="M379 240Q509 221 680 161V240Z" />
      {forest(96, 248, (x) => 192 + (x - 96) * 0.35, 54, '#378879', 9)}
      <path fill="#378879" d="M0 172Q163 186 270 240H0Z" />
      <g fill="#125850">
        <path d="M446 240Q596 198 680 194V240Z" />
        {[
          [547, 223, 60],
          [578, 220, 84],
          [599, 210, 56],
          [616, 217, 116],
          [641, 220, 89],
          [668, 208, 139],
          [510, 239, 48],
          [481, 242, 25],
        ].map(([x, y, s]) => (
          <use key={x} href="#pine" transform={`translate(${x} ${y}) scale(${s * 0.008} ${s * 0.01})`} />
        ))}
      </g>
      <path fill="#385d54" filter="url(#paper)" opacity=".10" d="M0 0H680V240H0Z" />
      <path fill="url(#distance)" d="M0 0H680V240H0Z" />
    </svg>
  )
}
