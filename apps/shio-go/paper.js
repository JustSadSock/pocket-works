// Bind a texture to a flexible grid, with the spine fixed and the free
// corner leading. Outside a turn the original accessible page is live.
const pi = Math.PI;
const clamp = (x) => Math.min(1, Math.max(0, x));
const nx = 64,
  ny = 28;

// Use the measured typesetting of this leaf, including the player's
// current choice. No screenshots, remote assets or serialized HTML.
export function printLeaf(page, side) {
  const w = page.offsetWidth,
    h = page.offsetHeight;
  const image = document.createElement('canvas');
  const dpi = Math.min(2, 1600 / Math.max(w, h));
  image.width = Math.round(w * dpi);
  image.height = Math.round(h * dpi);
  const ctx = image.getContext('2d');
  ctx.scale(image.width / w, image.height / h);
  const paper = ctx.createLinearGradient(0, 0, 0, h);
  paper.addColorStop(0, '#fcf3d9');
  paper.addColorStop(1, '#e9d9b9');
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, w, h);
  const binding = ctx.createLinearGradient(side < 0 ? w : 0, 0, side < 0 ? 0 : w, 0);
  for (const [x, a] of [
    [0, 0.43],
    [0.065, 0.11],
    [0.18, 0],
    [0.84, 0],
    [1, 0.11],
  ])
    binding.addColorStop(x, 'rgba(73,40,12,' + a + ')');
  ctx.fillStyle = binding;
  ctx.fillRect(0, 0, w, h);
  function measure(el) {
    let x = 0,
      y = 0;
    for (let node = el; node && node !== page; node = node.offsetParent) {
      x += node.offsetLeft;
      y += node.offsetTop;
    }
    return [x, y, el.offsetWidth, el.offsetHeight];
  }
  function label(el, text, box = measure(el)) {
    const [x, y, width, height] = box;
    const cs = getComputedStyle(el);
    ctx.fillStyle = cs.color;
    ctx.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const metrics = ctx.measureText(text);
    const shift = (metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2;
    ctx.fillText(
      text,
      x + width / 2,
      y + height / 2 + (Number.isFinite(shift) ? shift : parseFloat(cs.fontSize) * 0.32),
      width,
    );
  }
  if (page.classList.contains('blankLeaf')) label(page, page.textContent, [0, 0, w, h]);
  for (const el of page.querySelectorAll('time,h3,strong,.studyPrint span,small')) label(el, el.textContent);
  const board = page.querySelector('canvas');
  if (board) {
    ctx.save();
    ctx.shadowColor = '#42231348';
    ctx.shadowOffsetY = 3;
    ctx.shadowBlur = 4;
    ctx.drawImage(board, ...measure(board));
    ctx.restore();
  }
  const select = page.querySelector('select');
  if (select) {
    const parent = select.parentElement;
    const [x, y, , height] = measure(parent);
    const box = measure(select);
    label(parent, parent.firstChild.textContent.trim(), [x, y, box[0] - x - 8, height]);
    ctx.fillStyle = '#cfa66733';
    ctx.fillRect(...box);
    const [left, top, width, rows] = box;
    const text = select.selectedOptions[0].text;
    const cs = getComputedStyle(select);
    ctx.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
    label(select, text, [left + 6, top, ctx.measureText(text).width, rows - 1]);
    const xTip = left + width - 11,
      yTip = top + rows / 2;
    ctx.beginPath();
    ctx.strokeStyle = cs.color;
    ctx.lineWidth = 1.5;
    ctx.moveTo(xTip - 4, yTip - 2);
    ctx.lineTo(xTip, yTip + 2);
    ctx.lineTo(xTip + 4, yTip - 2);
    ctx.stroke();
  }
  const action = page.querySelector('.studyEntry');
  if (action) {
    const box = measure(action);
    ctx.fillStyle = '#334c40';
    ctx.fillRect(...box);
    label(action, action.textContent, box);
  }
  return image;
}

function surface(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) return;
  const program = gl.createProgram();
  function shader(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, '#version 300 es\n' + src);
    gl.compileShader(s);
    gl.attachShader(program, s);
    gl.deleteShader(s);
  }
  shader(
    gl.VERTEX_SHADER,
    `
    layout(location=0) in vec3 point;
    layout(location=1) in vec2 uv;
    out vec3 xyz;
    out vec2 ink;
    void main(){
      xyz=point;
      ink=uv;
      gl_Position=vec4(2.*point.x-1.,1.-2.*point.y,-point.z*0.8,1.);
    }`,
  );
  shader(
    gl.FRAGMENT_SHADER,
    `
    precision highp float;
    uniform sampler2D recto;
    uniform sampler2D verso;
    uniform float hand;
    uniform bool narrow;
    in vec3 xyz;
    in vec2 ink;
    out vec4 pixel;
    void main(){
      bool front = gl_FrontFacing == (hand > 0.);
      float u = hand > 0. ? ink.x : 1.-ink.x;
      vec2 uv = vec2(front ? u : 1.-u,ink.y);
      vec3 a=texture(recto,uv).rgb;
      vec3 b=texture(verso,uv).rgb;
      vec3 base = front ? a : (narrow ? mix(vec3(.952,.902,.777),b,.08) : b);
      vec3 n=normalize(cross(dFdx(xyz),dFdy(xyz)));
      if(n.z<0.) n=-n;
      float lambert=dot(n,normalize(vec3(.44,.22,.95)));
      float bounce=smoothstep(.0,.14,xyz.z);
      float light=mix(1.,.77+.28*lambert,bounce);
      // A cut edge reflects light. The sewn edge stays in the shade.
      float lip = min(1.-ink.x,min(ink.y,1.-ink.y));
      // Fade the rim below pixel scale instead of sparkling edge on.
      float coverage = min(1.,.003/max(fwidth(lip),.0001));
      vec3 edge=mix(base*light,vec3(1.09,1.03,.93),coverage*(1.-smoothstep(.0,.003,lip)));
      float binding = 1.-smoothstep(.0,.026,ink.x);
      pixel=vec4(edge*(1.-.11*binding*bounce),1.);
    }`,
  );
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  const indices = [];
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const k = j * (nx + 1) + i,
        m = k + nx + 1;
      indices.push(k, m, k + 1, k + 1, m, m + 1);
    }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.enableVertexAttribArray(0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
  const textures = ['recto', 'verso'].map((key, i) => {
    gl.uniform1i(gl.getUniformLocation(program, key), i);
    gl.activeTexture(gl.TEXTURE0 + i);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const param of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, param, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    return tex;
  });
  const sign = gl.getUniformLocation(program, 'hand');
  const single = gl.getUniformLocation(program, 'narrow');
  gl.enable(gl.DEPTH_TEST);
  return {
    setup(front, back, dir, count) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform1f(sign, dir);
      gl.uniform1i(single, count === 1);
      [front, back || front].forEach((image, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, textures[i]);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        gl.generateMipmap(gl.TEXTURE_2D);
      });
    },
    draw(data) {
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
    },
    lost: () => gl.isContextLost(),
    close: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
  };
}

// Integrate the tangent along the sheet. The length of a row stays fixed,
// even when the lower corner has already lifted clear of the next page.
export function bindPaper(spread) {
  const canvas = document.createElement('canvas');
  canvas.className = 'curl';
  const mesh = new Float32Array((nx + 1) * (ny + 1) * 5);
  let gpu, active;
  function reset() {
    active?.remove();
    active = null;
  }
  function turn(previous, front, back, count, dir, corner, onRest) {
    const narrow = count === 1;
    // The gutter is a separate strip of binding, not part of either
    // leaf. Measure in local pixels before the table's perspective.
    const width = spread.clientWidth,
      gap = narrow ? 0 : parseFloat(getComputedStyle(spread).columnGap) || 0,
      w = (width - gap) / count,
      h = spread.clientHeight;
    const frame = document.createElement('div');
    frame.className = 'leafMotion';
    frame.setAttribute('aria-hidden', 'true');
    frame.inert = true;
    // Leave the original type and board in place until the turning face
    // covers them. The opposite page remains seated until the fold lands.
    const outgoing = previous[dir > 0 ? count - 1 : 0];
    for (const [index, still] of previous.entries()) {
      if (!narrow) still.classList.add(index === 0 ? 'folioLeft' : 'folioRight');
      still.style.cssText =
        'position:absolute;top:0;left:' +
        (index === 0 ? 0 : w + gap) +
        'px;width:' +
        w +
        'px;height:' +
        h +
        'px;min-height:0;box-sizing:border-box';
      for (const el of still.querySelectorAll('[data-do],[data-side]')) {
        delete el.dataset.do;
        delete el.dataset.side;
      }
      frame.append(still);
    }
    const shade = document.createElement('div');
    shade.className = 'paperShade';
    frame.append(shade);
    const overhang = Math.ceil(w * (narrow ? 0.14 : 0.36));
    const scale = Math.min(2, Math.max(1.8, devicePixelRatio), 1850 / Math.max(width, h + overhang));
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round((h + overhang) * scale);
    canvas.style.cssText = 'width:100%;height:' + (h + overhang) + 'px;top:-' + overhang + 'px';
    gpu ??= surface(canvas);
    const hardware = gpu && !gpu.lost();
    const leaf = hardware ? canvas : front;
    if (!hardware) {
      // Some WebViews refuse a second context. Keep a paper hinge and the
      // underlying live page usable without blanking a moving leaf.
      leaf.className = 'curl';
      leaf.style.cssText =
        'width:' +
        w +
        'px;height:' +
        h +
        'px;top:0;left:' +
        (dir > 0 && !narrow ? w + gap : 0) +
        'px;transform-origin:' +
        (dir > 0 || narrow ? 'left' : 'right') +
        ' center';
    }
    const hand = narrow ? 1 : dir;
    if (hardware) gpu.setup(front, back, hand, count);
    frame.append(leaf);
    spread.append(frame);
    let value = 0,
      raf = 0;
    function draw(p) {
      value = clamp(p);
      const t = narrow && dir < 0 ? 1 - value : value;
      // Blend only at the flat endpoints, before any appreciable rotation.
      // A cancelled drag follows the same handoff in the opposite direction.
      const take = clamp(value / 0.016);
      const land = clamp((1 - value) / 0.016);
      const comingBack = narrow && dir < 0;
      outgoing.style.opacity = comingBack ? 1 : 1 - clamp((value - 0.016) / 0.009);
      frame.style.opacity = land;
      leaf.style.opacity = comingBack ? 1 : take;
      const arc = Math.sin(pi * t);
      const hinge = gap * 0.5 * Math.cos(pi * t);
      if (!hardware) {
        const face = !narrow && t > 0.5 ? back : front;
        if (face !== frame.lastElementChild) {
          face.className = 'curl';
          face.style.cssText = leaf.style.cssText;
          frame.lastElementChild.replaceWith(face);
        }
        const reverse = face !== front;
        face.style.left = (narrow || dir < 0 !== reverse ? 0 : w + gap) + 'px';
        face.style.transformOrigin = (narrow || dir > 0 !== reverse ? 'left' : 'right') + ' center';
        const angle = narrow ? -90 * t : hand * (reverse ? 180 * (1 - t) : -180 * t);
        face.style.transform = 'rotateY(' + angle + 'deg)';
        shade.style.background = 'rgba(65,39,15,' + 0.14 * arc + ')';
        return;
      }
      let k = 0,
        cx = 0,
        high = 0,
        top = 0,
        end = 0;
      for (let j = 0; j <= ny; j++) {
        const v = j / ny;
        const twist = (v - 0.5) * corner;
        let x = 0,
          lift = 0;
        const sweep = 1.02 - 1.28 * t;
        const radius = 0.074 + 0.028 * arc;
        for (let i = 0; i <= nx; i++) {
          const u = i / nx;
          if (i) {
            const s = u - 0.5 / nx;
            // Every row has the same tangent at the stitched edge.
            // Carry the corner lead out to the free edge instead of
            // twisting the two ends of the spine in opposing directions.
            const lead = s * s * (3 - 2 * s);
            const a = narrow
              ? pi * clamp((s - sweep + 0.18 * lead * twist * arc) / (pi * radius))
              : pi * t + arc * (0.71 * (s - 0.5) + 0.086 * Math.sin(pi * s) + 0.222 * twist * lead);
            x += Math.cos(a) / nx;
            lift += Math.sin(a) / nx;
          }
          const height = Math.max(0, lift);
          const depth = 1 / (1 - height * 0.072);
          const px = narrow ? x : 0.5 + (hand * (hinge + w * x * depth)) / width;
          const y = h * (0.5 + (v - 0.5) * depth) - w * height * (narrow ? 0.46 : 0.245);
          mesh[k++] = px;
          mesh[k++] = (overhang + y) / (h + overhang);
          mesh[k++] = height;
          mesh[k++] = u;
          mesh[k++] = v;
          if (j === ny / 2) {
            if (!narrow || x > cx) cx = narrow ? x : px;
            high = Math.max(high, height);
          }
          if (i === nx && j === 0) top = px;
          if (i === nx && j === ny) end = px;
        }
      }
      gpu.draw(mesh);
      // Shadow on the exposed page, softening as the paper gains height.
      const centre = (narrow ? cx : cx * 0.74 + 0.13) + Math.min(0.12, high * 0.18);
      const radius = (narrow ? 0.17 : 0.24) + high * 0.17;
      const density = Math.min(1, arc * 3) * 0.45;
      shade.style.background =
        'linear-gradient(' +
        (90 + (Math.atan(((top - end) * width) / h) * 180) / pi) +
        'deg,transparent ' +
        (centre - radius) * 100 +
        '%, rgba(64,34,8,' +
        density +
        ') ' +
        centre * 100 +
        '%, transparent ' +
        (centre + radius) * 100 +
        '%)';
    }
    function settle(to, done) {
      const start = performance.now(),
        from = value;
      const duration = (narrow ? 610 : 760) * Math.sqrt(Math.abs(to - from));
      cancelAnimationFrame(raf);
      function step() {
        if (!frame.isConnected) return;
        const u = duration ? clamp((performance.now() - start) / duration) : 1;
        if (u === 1) {
          reset();
          if (to) onRest();
          done?.();
          return;
        }
        const s = u * u * (3 - 2 * u);
        draw(from + (to - from) * s);
        raf = requestAnimationFrame(step);
      }
      step();
    }
    active = {
      draw,
      settle,
      remove() {
        cancelAnimationFrame(raf);
        frame.remove();
      },
    };
    draw(0);
    return active;
  }
  return {
    turn,
    reset,
    close() {
      reset();
      gpu?.close();
      gpu = null;
    },
  };
}
