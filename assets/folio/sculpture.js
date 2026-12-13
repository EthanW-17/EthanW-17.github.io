// A frame is a set of closed space curves. Both backends consume the same
// projected vertices, so controls, morphs and PNGs work without WebGL too.
const TAU = 2 * Math.PI;
const { sin, cos } = Math;

function center(t, time, form) {
  const phase = time * .32;
  const radius = 2.45 + .42 * sin(3*t + phase);
  switch (form) {
    case 1: return [1.46*sin(t) + 2*sin(2*t), 1.46*cos(t) - 2*cos(2*t), -1.48*sin(3*t)];
    case 2: return [2*cos(t)*cos(3*t), 2*sin(t)*cos(3*t), 2*sin(3*t)];
    case 3: return [3.25*cos(t), 1.35*sin(2*t + phase), 1.8*sin(t)];
    default: return [radius*cos(t), radius*sin(t), 1.7*sin(2*t + phase)];
  }
}

function rotate(x, y, z, ax, ay, az) {
  const j = cos(ax)*y - sin(ax)*z;
  const k = sin(ax)*y + cos(ax)*z;
  const i = cos(ay)*x + sin(ay)*k;
  return [i*cos(az) - j*sin(az), i*sin(az) + j*cos(az), k*cos(ay) - x*sin(ay)];
}

// Sweep a rippled cross-section along the tangent of each curve. Keep the
// frame continuous through the poles of the third shape.
function frame(t, time, form, angles) {
  const [x,y,z] = center(t, time, form);
  const [a,b,c] = center(t + .001, time, form);
  const dx = a-x, dy = b-y, dz = c-z;
  const len = Math.hypot(dx,dy);
  const nx = dy/len, ny = -dx/len;
  const tilt = Math.atan2(dz,len);
  const twist = (form === 1 ? t : 2*t) + time*.19;
  const size = [1.34 + .32*cos(2*t + time*.45), .74 + .21*cos(3*t + time*.45),
    1.12 + .28*sin(6*t + time*.5), .95 + .3*cos(4*t + time*.6)][form];
  const origin = rotate(x,y,z,...angles);
  const normal = rotate(nx,ny,0,...angles);
  const binormal = rotate(-ny*sin(tilt),nx*sin(tilt),cos(tilt),...angles);
  const u = [], v = [];
  for (let k = 0; k < 3; k++) {
    u[k] = size * (normal[k]*cos(twist) + binormal[k]*sin(twist));
    v[k] = size * (binormal[k]*cos(twist) - normal[k]*sin(twist));
  }
  return [...origin, ...u, ...v];
}

function makePalette(index) {
  return Array.from({length: 256}, (_,i) => {
    const t = i/255;
    if (index === 1) return [32 + 105*t, 134 + 110*t, 255 - 82*t];
    if (index === 2) return [255, 50 + 162*t, 32 + 132*(1-t)**2];
    return [43 + 158*t, 68 + 100*(1-t)**3, 255 - 57*t**8];
  });
}

function strand(v) {
  return {
    u: cos(TAU*v), v: sin(TAU*v), a: cos(3*TAU*v), b: sin(3*TAU*v),
    light: Math.max(.035, .56 + .4*sin(53*v) + .25*sin(172*v))
  };
}

const STRIDE = 6; // x, y (CSS pixels from center), rgb, point diameter

export class LightSculpture {
  constructor(canvas) {
    this.canvas = canvas;
    this.backend = createBackend(canvas);
    this.palette = makePalette(0);
    this.compact = false;
    this.dust = Array.from({length: 4800}, () => ({
      ...strand(Math.random()), t: Math.random(), speed: .008 + Math.random()*.027,
      scatter: Math.random() ** 3, glow: Math.random() ** 3,
      size: .5 + 1.3 * Math.random() ** 4
    }));
    this.previousForm = 0;
    this.form = 0;
    this.mode = 'hybrid';
    this.turb = .65;
    this.spread = 1;
    this.angles = [-.56,.09,.12];
  }

  reconnect() {
    this.backend = createBackend(this.canvas);
  }

  resize(width, height) {
    if (!width || !height) return;
    this.width = width;
    this.height = height;
    const mobile = width < 560;
    const gpu = this.backend.gpu;
    this.ratio = Math.min(window.devicePixelRatio || 1, gpu ? 1.75 : 1.25);
    this.canvas.width = Math.round(width*this.ratio);
    this.canvas.height = Math.round(height*this.ratio);
    this.scale = Math.min(width/11.1, height/10.4);
    this.steps = gpu ? (this.compact ? 160 : mobile ? 224 : 320) : 176;
    this.count = gpu ? (mobile ? 200 : 344) : (mobile ? 86 : 138);
    if (this.compact) this.count = Math.ceil(this.count*.6);
    this.particles = mobile || !gpu || this.compact ? 2000 : this.dust.length;
    this.strands = Array.from({length:this.count}, (_,i) => strand((i+.5)/this.count));
    this.lines = new Float32Array(STRIDE * this.count * (this.steps + 1));
    this.points = new Float32Array(STRIDE * this.particles);
    this.backend.resize(this);
  }

  select(form) {
    this.previousForm = this.form;
    this.form = form;
  }

  setPalette(index) {
    this.palette = makePalette(index);
  }

  draw(time, morph, pulse, burst) {
    if (!this.scale) return;
    const {steps, count, angles, turb, scale, mode, lines, points} = this;
    const frames = [];
    const huePhase = .65*sin(time*.21);
    for (let j = 0; j < steps; j++) {
      const t = TAU * j / steps;
      const basis = frame(t,time,this.form,angles);
      if (morph < 1) {
        const back = frame(t,time,this.previousForm,angles);
        for (let k = 0; k < 9; k++) basis[k] = back[k] + (basis[k]-back[k])*morph;
      }
      const wave = .29 * turb/.65;
      const phase = 3*t + time*.35;
      const flow = 2*t - time*.4;
      const ripple = pulse * (.13 + .11*cos(t*5 - pulse*9));
      frames.push([...basis, wave*sin(phase), wave*cos(phase), sin(flow), cos(flow), 1+ripple]);
    }
    frames.push(frames[0]);

    const sparse = mode === 'wire';
    const cloud = mode === 'points';
    const spacing = sparse ? 6 : 1;
    const scaleLight = 2.45 * scale / count * (this.backend.gpu ? this.ratio : 1);
    const exposure = scaleLight * (mode === 'solid' ? 1.55 : sparse ? 1.8 : 1) * (1-burst*.97);
    let offset = 0;
    if (!cloud) {
      for (let i = 0; i < count; i += spacing) {
        const thread = this.strands[i];
        const lift = 1 + burst * (1.5 + thread.a);
        for (let j = 0; j <= steps; j++) {
          this.project(lines,offset,frames[j],thread,lift,exposure,huePhase,0);
          offset += STRIDE;
        }
      }
    }

    let dustOffset = 0;
    if (mode === 'hybrid' || cloud || burst > 0) {
      for (let i = 0; i < this.particles; i++) {
        const d = this.dust[i];
        const f = (d.t + time*d.speed) % 1 * steps;
        const base = Math.floor(f);
        // Interpolate to avoid snapping dust to the longitudinal grid.
        const local = frames[base], next = frames[base+1];
        const basis = this.dustFrame ??= new Float32Array(14);
        for (let k = 0; k < 14; k++) basis[k] = local[k] + (next[k]-local[k])*(f-base);
        const lift = this.spread * (.97 + 1.15*d.scatter) + burst*(2 + 4*d.glow);
        const glow = (.16 + .92*d.glow) * (cloud ? 1.45 : 1) * (1+burst);
        this.project(points,dustOffset,basis,d,lift,glow,huePhase,d.size*(cloud ? 1.38 : 1));
        dustOffset += STRIDE;
      }
    }
    this.backend.paint(this, offset/STRIDE, dustOffset/STRIDE);
  }

  project(out, i, r, s, lift, gain, huePhase, diameter) {
    const radius = (1 + r[9]*s.a + r[10]*s.b)*lift;
    const u = radius*s.u, v = radius*s.v;
    const x = (r[0] + r[3]*u + r[6]*v)*r[13];
    const y = (r[1] + r[4]*u + r[7]*v)*r[13];
    const z = (r[2] + r[5]*u + r[8]*v)*r[13];
    const perspective = 14 / Math.max(5,14-z);
    const hue = Math.floor(127.5 + 127.5*sin(.39*x+.38*y-.2*z + huePhase));
    const tint = this.palette[hue];
    const flow = .93 + .7*(s.a*r[11] + s.b*r[12]);
    const intensity = diameter ? gain : gain*s.light*Math.max(.06,.68+.177*z)*flow;
    out[i] = x*this.scale*perspective;
    out[i+1] = -y*this.scale*perspective;
    out[i+2] = tint[0]*intensity;
    out[i+3] = tint[1]*intensity;
    out[i+4] = tint[2]*intensity;
    out[i+5] = diameter*perspective;
  }
}

function createBackend(canvas) {
  const gl = canvas.getContext('webgl', { alpha:false, depth:false, antialias:true });
  if (!gl) return canvasBackend(canvas.getContext('2d'));

  const program = gl.createProgram();
  function attach(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER, `
    attribute vec2 xy;
    attribute vec3 rgb;
    attribute float diameter;
    uniform vec3 viewport;
    varying lowp vec3 light;
    void main() {
      gl_Position = vec4(xy * viewport.xy, 0., 1.);
      gl_PointSize = max(1., diameter * viewport.z);
      light = rgb / 255.;
    }
  `);
  attach(gl.FRAGMENT_SHADER, `
    precision mediump float;
    varying lowp vec3 light;
    uniform bool dust;
    void main() {
      float a = 1.;
      if (dust) a = 1. - smoothstep(.25,.5,length(gl_PointCoord - .5));
      gl_FragColor = vec4(light*a,1.);
    }
  `);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  function attribute(name, size, start) {
    const index = gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index,size,gl.FLOAT,false,STRIDE*4,start*4);
  }
  attribute('xy',2,0);
  attribute('rgb',3,2);
  attribute('diameter',1,5);
  const viewport = gl.getUniformLocation(program, 'viewport');
  const dust = gl.getUniformLocation(program, 'dust');
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE,gl.ONE);
  return {
    gpu: true,
    resize({width,height,ratio}) {
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.uniform3f(viewport,2/width,-2/height,ratio);
    },
    paint({lines, points, steps}, lineCount, pointCount) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (lineCount) {
        gl.uniform1i(dust,0);
        gl.bufferData(gl.ARRAY_BUFFER,lines,gl.DYNAMIC_DRAW);
        for (let start = 0; start < lineCount; start += steps+1) {
          gl.drawArrays(gl.LINE_STRIP,start,steps+1);
        }
      }
      if (pointCount) {
        gl.uniform1i(dust,1);
        gl.bufferData(gl.ARRAY_BUFFER,points,gl.DYNAMIC_DRAW);
        gl.drawArrays(gl.POINTS,0,pointCount);
      }
    }
  };
}

// Group short spans into strokes so even a software-only renderer can rotate
// the complete object without drawing every segment as a separate path.
function canvasBackend(ctx) {
  const rgb = (array,i) => 'rgb(' + Math.round(array[i+2]) + ',' + Math.round(array[i+3]) + ',' + Math.round(array[i+4]) + ')';
  return {
    gpu: false,
    resize({ratio,width,height}) {
      ctx.setTransform(ratio,0,0,ratio,width*ratio/2,height*ratio/2);
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineWidth = 1;
    },
    paint({width,height,lines,points,steps}, lineCount,pointCount) {
      ctx.clearRect(-width/2,-height/2,width,height);
      for (let start = 0; start < lineCount; start += steps+1) {
        for (let j = 0; j < steps; j += 11) {
          const first = (start+j)*STRIDE;
          ctx.strokeStyle = rgb(lines,first+5*STRIDE);
          ctx.beginPath();
          ctx.moveTo(lines[first],lines[first+1]);
          for (let k=first+STRIDE; k<=first+11*STRIDE; k+=STRIDE) ctx.lineTo(lines[k],lines[k+1]);
          ctx.stroke();
        }
      }
      for (let i=0; i<pointCount*STRIDE; i+=STRIDE) {
        ctx.fillStyle = rgb(points,i);
        const size = points[i+5];
        ctx.fillRect(points[i],points[i+1],size,size);
      }
    }
  };
}
