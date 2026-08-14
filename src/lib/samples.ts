/**
 * Procedurally drawn sample portraits, so the demo ships with no external
 * assets and no likeness rights to worry about. They are deliberately soft:
 * the pipeline reads gradients, not outlines, so a blurred render is a far
 * better stand-in for a photograph than crisp vector art would be.
 */
export function makeSample(seed: number): HTMLCanvasElement {
  const S = 520;
  const tmp = document.createElement('canvas');
  tmp.width = tmp.height = S;
  const g = tmp.getContext('2d')!;

  let s = seed * 9301 + 49297;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  const jitter = (a: number) => 1 + (rnd() - 0.5) * a;

  const skin = ['#e9cbab', '#d6a67e', '#b07f57', '#8a5a3b', '#f2d8bd'][seed % 5];
  const shade = ['#c9a480', '#b3835c', '#8e6039', '#66412a', '#d6b393'][seed % 5];
  const hair = ['#3b2b21', '#171310', '#6b4a2f', '#9c7440', '#2a2a2c'][(seed + 2) % 5];
  const cloth = ['#5c6b74', '#77675a', '#3d4854', '#6b5d6e', '#4a594a'][seed % 5];

  const bgGrad = g.createRadialGradient(S * 0.5, S * 0.4, S * 0.1, S * 0.5, S * 0.5, S * 0.8);
  bgGrad.addColorStop(0, '#efece6');
  bgGrad.addColorStop(1, '#e4e0d8');
  g.fillStyle = bgGrad;
  g.fillRect(0, 0, S, S);

  const cx = S * 0.5;
  const headY = S * 0.44;
  const rx = S * 0.158 * jitter(0.1);
  const ry = S * 0.205 * jitter(0.08);

  g.fillStyle = cloth;
  g.beginPath();
  g.moveTo(S * 0.03, S);
  g.bezierCurveTo(S * 0.16, S * 0.8, S * 0.34, S * 0.74, cx, S * 0.735);
  g.bezierCurveTo(S * 0.66, S * 0.74, S * 0.84, S * 0.8, S * 0.97, S);
  g.closePath();
  g.fill();

  g.fillStyle = shade;
  g.beginPath(); g.ellipse(cx, headY + ry * 0.94, rx * 0.52, ry * 0.42, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = skin;
  g.beginPath(); g.ellipse(cx, headY + ry * 0.86, rx * 0.46, ry * 0.4, 0, 0, Math.PI * 2); g.fill();

  g.fillStyle = shade;
  g.beginPath(); g.ellipse(cx - rx * 0.98, headY + ry * 0.06, rx * 0.15, ry * 0.2, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(cx + rx * 0.98, headY + ry * 0.06, rx * 0.15, ry * 0.2, 0, 0, Math.PI * 2); g.fill();

  // head: an egg, narrower at the jaw
  g.fillStyle = skin;
  g.beginPath();
  g.moveTo(cx, headY - ry);
  g.bezierCurveTo(cx + rx * 1.02, headY - ry * 0.92, cx + rx * 1.02, headY + ry * 0.18, cx + rx * 0.8, headY + ry * 0.62);
  g.bezierCurveTo(cx + rx * 0.58, headY + ry, cx - rx * 0.58, headY + ry, cx - rx * 0.8, headY + ry * 0.62);
  g.bezierCurveTo(cx - rx * 1.02, headY + ry * 0.18, cx - rx * 1.02, headY - ry * 0.92, cx, headY - ry);
  g.closePath();
  g.fill();

  // cheek and temple modelling, which is what the edge detector actually reads
  const mod = g.createLinearGradient(cx - rx, headY - ry, cx + rx, headY + ry);
  mod.addColorStop(0, 'rgba(255,255,255,.16)');
  mod.addColorStop(0.55, 'rgba(0,0,0,0)');
  mod.addColorStop(1, 'rgba(0,0,0,.20)');
  g.save();
  g.beginPath(); g.ellipse(cx, headY, rx, ry, 0, 0, Math.PI * 2); g.clip();
  g.fillStyle = mod; g.fillRect(0, 0, S, S);
  g.restore();

  // hair: a cap that hugs the skull instead of ballooning behind it
  g.fillStyle = hair;
  g.beginPath();
  g.moveTo(cx - rx * 1.06, headY + ry * 0.1);
  g.bezierCurveTo(cx - rx * 1.12, headY - ry * 0.72, cx - rx * 0.62, headY - ry * 1.22, cx, headY - ry * 1.18);
  g.bezierCurveTo(cx + rx * 0.62, headY - ry * 1.22, cx + rx * 1.12, headY - ry * 0.72, cx + rx * 1.06, headY + ry * 0.1);
  g.bezierCurveTo(cx + rx * 0.98, headY - ry * 0.3, cx + rx * 0.7, headY - ry * 0.5, cx + rx * 0.2, headY - ry * 0.46);
  g.bezierCurveTo(cx - rx * 0.4, headY - ry * 0.42, cx - rx * 0.9, headY - ry * 0.28, cx - rx * 1.06, headY + ry * 0.1);
  g.closePath();
  g.fill();

  g.strokeStyle = 'rgba(255,255,255,.16)';
  g.lineWidth = S * 0.008;
  g.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const t = -0.7 + i * 0.35;
    g.beginPath();
    g.moveTo(cx + rx * t * 0.9, headY - ry * 1.1);
    g.quadraticCurveTo(cx + rx * t * 1.1, headY - ry * 0.85, cx + rx * t * 1.15, headY - ry * 0.52);
    g.stroke();
  }

  g.strokeStyle = hair;
  g.lineWidth = S * 0.016;
  g.beginPath();
  g.moveTo(cx - rx * 0.62, headY - ry * 0.3);
  g.quadraticCurveTo(cx - rx * 0.34, headY - ry * 0.44, cx - rx * 0.12, headY - ry * 0.3);
  g.stroke();
  g.beginPath();
  g.moveTo(cx + rx * 0.12, headY - ry * 0.3);
  g.quadraticCurveTo(cx + rx * 0.34, headY - ry * 0.44, cx + rx * 0.62, headY - ry * 0.3);
  g.stroke();

  const eyeY = headY - ry * 0.08;
  const eyeDx = rx * 0.4;
  const ew = rx * 0.26;
  const eh = ry * 0.085;
  [-1, 1].forEach((sgn) => {
    g.fillStyle = '#f6f2ee';
    g.beginPath(); g.ellipse(cx + sgn * eyeDx, eyeY, ew, eh, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = ['#4a3a2a', '#2f4a5a', '#3b5236', '#241d18'][seed % 4];
    g.beginPath(); g.arc(cx + sgn * eyeDx, eyeY, eh * 0.86, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#15100c';
    g.beginPath(); g.arc(cx + sgn * eyeDx, eyeY, eh * 0.4, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(40,28,20,.8)';
    g.lineWidth = S * 0.007;
    g.beginPath();
    g.moveTo(cx + sgn * eyeDx - ew, eyeY - eh * 0.2);
    g.quadraticCurveTo(cx + sgn * eyeDx, eyeY - eh * 1.5, cx + sgn * eyeDx + ew, eyeY - eh * 0.2);
    g.stroke();
  });

  g.strokeStyle = 'rgba(95,62,42,.5)';
  g.lineWidth = S * 0.01;
  g.beginPath();
  g.moveTo(cx - rx * 0.04, headY - ry * 0.02);
  g.quadraticCurveTo(cx - rx * 0.16, headY + ry * 0.26, cx - rx * 0.02, headY + ry * 0.3);
  g.stroke();
  g.beginPath();
  g.moveTo(cx - rx * 0.16, headY + ry * 0.3);
  g.quadraticCurveTo(cx, headY + ry * 0.37, cx + rx * 0.16, headY + ry * 0.3);
  g.stroke();

  g.strokeStyle = 'rgba(120,58,52,.8)';
  g.lineWidth = S * 0.013;
  g.beginPath();
  g.moveTo(cx - rx * 0.3, headY + ry * 0.56);
  g.quadraticCurveTo(cx, headY + ry * 0.68, cx + rx * 0.3, headY + ry * 0.56);
  g.stroke();
  g.strokeStyle = 'rgba(160,110,95,.35)';
  g.lineWidth = S * 0.01;
  g.beginPath();
  g.moveTo(cx - rx * 0.26, headY + ry * 0.5);
  g.quadraticCurveTo(cx, headY + ry * 0.44, cx + rx * 0.26, headY + ry * 0.5);
  g.stroke();

  // blur once so every boundary becomes a gradient, the way a lens would
  const out = document.createElement('canvas');
  out.width = out.height = S;
  const og = out.getContext('2d')!;
  og.filter = 'blur(1.6px)';
  og.drawImage(tmp, 0, 0);
  og.filter = 'none';
  return out;
}
