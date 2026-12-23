/* SVG illustrations. */
(function (root) {
  'use strict';

  const crown = (light, mid, dark) => `<svg viewBox="0 0 60 48" aria-hidden="true"><path d="M5 12 17 26 30 5l13 21 12-14-6 31H11z" fill="${mid}" stroke="${dark}" stroke-width="2" stroke-linejoin="round"/><path d="M10 20 18 31 30 12v31H12z" fill="${light}" opacity=".75"/><path d="M11 37h38l-1 7H12z" fill="${dark}"/><g fill="${light}" stroke="${dark}" stroke-width="1.5"><circle cx="5" cy="11" r="4"/><circle cx="30" cy="5" r="4"/><circle cx="55" cy="11" r="4"/></g></svg>`;
  const CROWNS = [crown('#fff0a3', '#f2b91d', '#9a6405'), crown('#ffffff', '#b9c0cd', '#646c7c'), crown('#ffd0ac', '#c9733f', '#6f3413')];

  const binoculars = (x, y) => `<g transform="translate(${x} ${y})"><rect x="-25" y="-11" width="22" height="25" rx="6" fill="#17181c"/><rect x="3" y="-11" width="22" height="25" rx="6" fill="#17181c"/><rect x="-6" y="-6" width="12" height="10" fill="#2b2d34"/><circle cx="-14" cy="3" r="8" fill="#46536b"/><circle cx="14" cy="3" r="8" fill="#46536b"/><path d="M-19 0a6 6 0 0 1 6-4M9 0a6 6 0 0 1 6-4" stroke="#c9d6ee" stroke-width="2" fill="none"/></g>`;
  // A row of onlookers: cat in a suit, dog explorer, shiba, monkey with a camera.
  const CROWD = `<svg class="crowd back-art" viewBox="0 0 400 190" aria-hidden="true">
<g transform="translate(62 88)"><path d="M-62 110q0-58 34-64h56q36 6 36 64z" fill="#8d8069"/><path d="M-15 46 0 78 15 46z" fill="#eee"/><path d="M-5 50h10l3 34-8 9-8-9z" fill="#7a2130"/><path d="M-28 46-6 100-34 110zM28 46 6 100l28 10z" fill="#75684f"/><path d="M-36-32-28-66-8-44H8l20-22 8 34q8 24-5 44-12 16-31 16t-31-16q-13-20-5-44z" fill="#25262c"/><path d="M-28-56-24-38-14-44zM28-56 24-38 14-44z" fill="#5b4049"/><ellipse cx="-15" cy="-14" rx="9" ry="11" fill="#d8e36a"/><ellipse cx="15" cy="-14" rx="9" ry="11" fill="#d8e36a"/><ellipse cx="-14" cy="-14" rx="4" ry="9" fill="#0b0b0d"/><ellipse cx="14" cy="-14" rx="4" ry="9" fill="#0b0b0d"/><path d="M-4 1h8l-4 5z" fill="#c97b87"/><ellipse cy="15" rx="7" ry="8" fill="#6d2836"/></g>
<g transform="translate(168 78)"><path d="M-54 120q0-68 32-74h44q34 6 34 74z" fill="#5a6240"/><path d="M-18 46 0 70 18 46z" fill="#3d432a"/><path d="M-34-14q-18 4-16 38 2 14 13 8zM34-14q18 4 16 38-2 14-13 8z" fill="#7a4c28"/><ellipse cy="6" rx="36" ry="40" fill="#b98350"/><ellipse cy="24" rx="19" ry="17" fill="#ecd9bd"/><ellipse cy="16" rx="8" ry="6" fill="#201713"/><path d="M-10 29q10 9 20 0" stroke="#3a261a" stroke-width="3" fill="none"/><ellipse cy="-26" rx="54" ry="11" fill="#c4a467"/><path d="M-31-28q2-30 31-30t31 30z" fill="#d9bb7e"/><path d="M-31-29q31 9 62 0v-7q-31 8-62 0z" fill="#6d4a2a"/>${binoculars(0, -5)}<path d="M-54 74q4-54 24-68l10 12q-8 20-6 56zM54 74Q50 20 30 6L20 18q8 20 6 56z" fill="#6d764f"/></g>
<g transform="translate(244 128)"><path d="M-44 70q2-40 26-44h36q24 4 26 44z" fill="#2c3350"/><path d="M-12 26 0 46 12 26z" fill="#fff"/><path d="M-4 30h8l3 22-7 8-7-8z" fill="#fe2c55"/><path d="M-34-20-30-50-10-34h20l20-16 4 30q8 20-4 36-12 14-30 14t-30-14q-12-16-4-36z" fill="#dd9a52"/><path d="M-32 4q10-12 20-4l12-14 12 14q10-8 20 4-6 26-32 26T-32 4z" fill="#fbeedb"/><circle cx="-14" cy="-10" r="4.500" fill="#1d1410"/><circle cx="14" cy="-10" r="4.500" fill="#1d1410"/><ellipse cy="1" rx="6" ry="4.500" fill="#1d1410"/><path d="M-9 9q9 8 18 0" stroke="#1d1410" stroke-width="2.500" fill="none"/></g>
<g transform="translate(332 92)"><path d="M-58 110q0-60 34-66h50q34 6 34 66z" fill="#8a3143"/><path d="M-58 90h118M-56 68h114M-22 46v64M22 46v64" stroke="#c4596c" stroke-width="5" opacity=".5"/><path d="M-40-10q-14-3-14 11t15 12zM40-10q14-3 14 11T39 13z" fill="#c98e68"/><path d="M-42 4q-8-54 42-56 50 2 42 56-8 40-42 40T-42 4z" fill="#7b5234"/><path d="M-29-4q0-24 17-22 9 0 12 7 3-7 12-7 17-2 17 22 6 42-29 42T-29-4z" fill="#dfae86"/><ellipse cy="26" rx="11" ry="9" fill="#5a1f26"/><g transform="translate(0 -6)"><rect x="-27" y="-13" width="54" height="29" rx="6" fill="#24262d"/><rect x="-9" y="-19" width="18" height="8" fill="#24262d"/><circle r="12" cy="2" fill="#0f1014"/><circle r="8" cy="2" fill="#475a80"/><circle r="3" cx="-3" cy="-1" fill="#dbe6ff"/></g><path d="M-58 80q2-60 26-86l12 10q-12 26-10 76zM60 80Q58 20 34-6L22 4q12 26 10 76z" fill="#9c3b4e"/></g>
<linearGradient id="fade" x2="0" y2="1"><stop offset=".25" stop-color="#0a0a0b" stop-opacity="0"/><stop offset=".85" stop-color="#0a0a0b"/></linearGradient><rect width="400" height="190" fill="url(#fade)"/></svg>`;

  const rosette = (x, y, r) => `<g transform="translate(${x} ${y})">${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M0 0q${r * 0.42} ${-r * 0.5} 0 ${-r}q${-r * 0.42} ${r * 0.5} 0 ${r}" fill="url(#leaf)" stroke="#6b4204" stroke-width="1.200" transform="rotate(${a})"/>`).join('')}<circle r="${r * 0.3}" fill="url(#leaf)" stroke="#6b4204" stroke-width="1.200"/></g>`;
  const side = (rotate) => `<g transform="rotate(${rotate} 150 150)"><path d="M0 0h300l-36 36H36z" fill="url(#gold)"/><path d="M14 13h272M26 28h248" stroke="#6b4204" stroke-width="1.500" stroke-dasharray="5 3"/>${[78, 98, 118, 182, 202, 222].map((x) => `<path d="M${x - 9} 20q9-15 18 0-9 8-18 0z" fill="url(#leaf)" stroke="#6b4204" stroke-width=".8"/>`).join('')}${rosette(150, 16, 19)}</g>`;
  // Golden frame around a beach at dusk with a cat looking at the sea.
  const FRAME = `<svg viewBox="-8 -8 316 316" aria-hidden="true"><defs><linearGradient id="gold" x2="0" y2="1"><stop stop-color="#7d5108"/><stop offset=".2" stop-color="#ffe98f"/><stop offset=".42" stop-color="#c98b14"/><stop offset=".65" stop-color="#ffdf6b"/><stop offset=".85" stop-color="#a26c0c"/><stop offset="1" stop-color="#4c2f03"/></linearGradient><radialGradient id="leaf" cx=".35" cy=".3"><stop stop-color="#fff6bd"/><stop offset=".5" stop-color="#e5a922"/><stop offset="1" stop-color="#8a590a"/></radialGradient><linearGradient id="dusk" x2="0" y2="1"><stop stop-color="#5b4a63"/><stop offset=".7" stop-color="#f08a4b"/><stop offset="1" stop-color="#ffd58a"/></linearGradient><linearGradient id="sea" x2="0" y2="1"><stop stop-color="#e79a66"/><stop offset=".35" stop-color="#7d6a70"/><stop offset="1" stop-color="#4a4048"/></linearGradient></defs>
<rect x="34" y="34" width="232" height="100" fill="url(#dusk)"/><circle cx="150" cy="122" r="17" fill="#fff3cf"/><rect x="34" y="128" width="232" height="140" fill="url(#sea)"/><path d="M142 134h16M136 143h28M143 152h15M132 161h34M140 171h20" stroke="#ffe7b8" stroke-width="3.500" stroke-linecap="round"/><path d="M34 190q60-14 116 0t116-4v80H34z" fill="#6b5552"/><path d="M34 191q60-14 116 0t116-4" stroke="#f3ddc8" stroke-width="4" fill="none" opacity=".8"/>
<ellipse cx="152" cy="252" rx="42" ry="7" fill="#2b2126" opacity=".6"/><path d="M182 246q30 2 28-22-1-9-7-7-4 2-1 8 2 12-20 8z" fill="#c9773c"/><path d="M122 250q-4-38 12-52h34q18 14 14 52z" fill="#d98a4a"/><path d="M137 250q-2-30 15-32 17 2 15 32z" fill="#fbf0e2"/><path d="M122 178l3-24 16 11h22l16-11 3 24q3 32-30 32t-30-32z" fill="#d98a4a"/><path d="M138 192q3-10 14-22 11 12 14 22-2 15-14 15t-14-15z" fill="#fbf0e2"/><path d="M146 156v9m6-10v10m6-9v9" stroke="#8f4a1c" stroke-width="3"/><circle cx="137" cy="181" r="4.500" fill="#1f1512"/><circle cx="167" cy="181" r="4.500" fill="#1f1512"/><path d="M149 190h6l-3 4z" fill="#d0606d"/><circle cx="220" cy="246" r="9" fill="#e2543f"/>
${[0, 90, 180, 270].map(side).join('')}${[[18, 18], [282, 18], [18, 282], [282, 282]].map(([x, y]) => rosette(x, y, 27)).join('')}</svg>`;

  // Flowers scattered on a ring, blues at the top left turning to magenta and lime.
  function bouquet() {
    let seed = 7;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const palette = [['#8fc4ff', '#2d5fd0'], ['#6d8cff', '#2430a8'], ['#e59cf4', '#a02bc4'], ['#ff9fd6', '#c42a86'], ['#9be7ee', '#2491b4'], ['#dcec7a', '#7f9a22']];
    const defs = palette.map(([a, b], i) => `<radialGradient id="p${i}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="24"><stop stop-color="${b}"/><stop offset=".35" stop-color="${b}"/><stop offset="1" stop-color="${a}"/></radialGradient><g id="f${i}" stroke="${b}" stroke-width=".7">${[0, 72, 144, 216, 288].map((r) => `<path d="M0 0C-15-7-11-25 0-23 11-25 15-7 0 0z" fill="url(#p${i})" transform="rotate(${r})"/>`).join('')}<circle r="4" fill="#ffe27a" stroke="none"/></g>`).join('');
    const parts = [];
    for (let i = 0; i < 30; i++) {
      const a = random() * Math.PI * 2, r = 122 + random() * 28;
      parts.push(`<path d="M0 0q9-22 0-46-9 24 0 46" fill="${i % 3 ? '#2f7f62' : '#7f9a3a'}" transform="translate(${200 + Math.cos(a) * r} ${200 + Math.sin(a) * r * 0.86}) rotate(${(a * 180) / Math.PI + 90 + random() * 50 - 25})"/>`);
    }
    for (let i = 0; i < 74; i++) {
      const a = i * 2.39996, r = 60 + ((i * 7) % 74) * 1.05 + random() * 10;
      const x = 200 + Math.cos(a) * r * 1.08, y = 200 + Math.sin(a) * r * 0.9;
      const kind = random() < 0.25 ? 4 : x > 230 && y > 190 ? (random() < 0.6 ? 5 : 4) : x < 150 && y > 160 ? 2 + (i % 2) : y < 140 && x > 170 && x < 270 ? 2 : i % 2;
      parts.push(`<use href="#f${kind}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${Math.floor(random() * 72)}) scale(${(0.8 + random() * 0.75).toFixed(2)})"/>`);
    }
    return `<svg viewBox="0 0 400 400" aria-hidden="true"><defs>${defs}</defs>${parts.join('')}</svg>`;
  }

  const SKY = [
    '<path d="M16 3a9.500 9.500 0 1 0 5.500 14A8 8 0 0 1 16 3z"/>',
    '<path d="m12 2 3 6.500 7 .8-5.200 4.800 1.400 7L12 17.600 5.800 21l1.400-7L2 9.300l7-.8z"/>',
    '<path d="M12 1q1.500 9.500 11 11-9.500 1.500-11 11Q10.500 13.500 1 12q9.500-1.500 11-11z"/>',
  ];
  const sky = () => `<div class="sky back-art">${Array.from({ length: 13 }, (_, i) => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style="left:${(i * 37) % 95}%;top:0;width:${7 + ((i * 5) % 9)}cqw;animation-duration:${11 + ((i * 7) % 9)}s;animation-delay:${-((i * 4.3) % 15)}s">${SKY[i % 3]}</svg>`).join('')}</div>`;

  // The same drawings as images, ready to paint on share cards.
  const picture = (svg, width, height) => {
    const image = new Image();
    image.src = `data:image/svg+xml,${encodeURIComponent(svg.replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" `))}`;
    return image;
  };
  const PICTURES = { crowd: picture(CROWD, 1080, 513), frame: picture(FRAME, 700, 700), bouquet: picture(bouquet(), 1000, 1000) };

  root.WrappedArt = { CROWNS, CROWD, FRAME, PICTURES, bouquet, sky };
})(window);
