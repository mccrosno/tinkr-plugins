// Infernal v3: the WebGL2 renderer. It turns the height grid into one static mesh, draws the sky
// behind it, and draws sprites as upright billboards, all with the same pixel textures as v0.2.
//
// Doors are the one part of the world that moves, so they're rebuilt each frame in a small buffer of
// their own; the mesh treats their cells as open.
//
// World coordinates: x east, y south, z up, one unit per cell. That system is left-handed, so the view
// matrix maps it straight onto the camera's right, up and forward axes, and face culling stays off
// (every face is seen from one side only anyway, so drawing both sides costs nothing visible).

import { isDoorCell, T } from './world.js'
import { SKY_W, SKY_H } from '../art.js'

const MAX_LIGHTS = 16
const MAX_SPRITES = 512
const FLOATS_PER_VERTEX = 7 // x, y, z, u, v, layer, light
const FLASH = 20 // a light value that means: draw this sprite white, it was just hit
const Y_FACE_SHADE = 0.82 // faces seen along the y axis are a little darker, as in v0.2
const NEAR = 0.04
const FAR = 120
const V_FOV = (64 * Math.PI) / 180
const MAX_H_FOV = (110 * Math.PI) / 180
const MOUNTAIN_TOP = '0.70' // how high the mountain picture reaches, in radians (40 degrees)

// One program draws both the world and the sprites; uWrap tiles world textures and leaves sprite
// coordinates alone. Sprites are alpha-tested, so they write depth like walls and need no sorting.
const WORLD_VS = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aUV;
layout(location = 2) in float aLight;
uniform mat4 uViewProj;
out vec3 vUV;
out float vLight;
out vec3 vWorld;
void main() {
  vUV = aUV;
  vLight = aLight;
  vWorld = aPos;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}`

const WORLD_FS = `#version 300 es
precision highp float;
precision highp sampler2DArray;
uniform sampler2DArray uTex;
uniform bool uWrap;
uniform vec3 uEye;
uniform vec3 uFog;
uniform float uFogDensity;
uniform int uLightCount;
uniform vec4 uLightPos[${MAX_LIGHTS}]; // xyz and radius
uniform vec3 uLightColor[${MAX_LIGHTS}]; // color times intensity
in vec3 vUV;
in float vLight;
in vec3 vWorld;
out vec4 outColor;
void main() {
  vec2 uv = uWrap ? fract(vUV.xy) : vUV.xy;
  vec4 tex = texture(uTex, vec3(uv, vUV.z));
  if (tex.a < 0.5) discard;
  if (vLight > 10.0) {
    outColor = vec4(mix(tex.rgb, vec3(1.0), 0.75), 1.0);
    return;
  }
  vec3 light = vec3(vLight);
  for (int i = 0; i < ${MAX_LIGHTS}; i++) {
    if (i >= uLightCount) break;
    float f = max(0.0, 1.0 - distance(uLightPos[i].xyz, vWorld) / uLightPos[i].w);
    light += uLightColor[i] * f * f;
  }
  vec3 color = tex.rgb * light;
  float fog = 1.0 - exp(-distance(vWorld, uEye) * uFogDensity);
  outColor = vec4(mix(color, uFog, fog), 1.0);
}`

// The sky is a full-screen triangle. Each pixel works out its view direction and builds the sky in
// three layers: a color gradient by height, clouds on a flat ceiling far overhead, and mountains
// around the horizon. Only the mountains are wrapped around by compass angle, because anything
// wrapped that way squeezes to a point straight up.
const SKY_VS = `#version 300 es
layout(location = 0) in vec2 aPos;
out vec2 vNdc;
void main() {
  vNdc = aPos;
  gl_Position = vec4(aPos, 1.0, 1.0);
}`

const SKY_FS = `#version 300 es
precision highp float;
uniform sampler2D uSkyline;
uniform sampler2D uClouds;
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec3 uForward;
uniform vec2 uTan;
in vec2 vNdc;
out vec4 outColor;
void main() {
  vec3 d = normalize(uForward + uRight * vNdc.x * uTan.x + uUp * vNdc.y * uTan.y);
  float el = asin(clamp(d.z, -1.0, 1.0));

  // Orange at the horizon to dark red overhead.
  float t = 1.0 - clamp(el / 0.9, 0.0, 1.0);
  vec3 color = vec3(70.0 + 185.0 * t, 8.0 + 95.0 * t * t, 14.0 + 14.0 * t) / 255.0;

  // Where this ray meets the cloud ceiling. The 0.25 keeps the horizon from stretching to infinity.
  vec2 p = d.xy / (max(d.z, 0.0) + 0.25);
  // Two sizes of the same noise, so its repeat doesn't show. Stretched into streaks.
  float n = texture(uClouds, p * vec2(0.22, 0.55)).r * 0.65
          + texture(uClouds, p * vec2(0.61, 1.30) + vec2(0.37, 0.11)).r * 0.35;
  float cloud = clamp((n - 0.5) * 3.0, 0.0, 1.0) * smoothstep(0.02, 0.2, el);
  cloud = floor(cloud * 8.0 + 0.5) / 8.0; // bands, to match the pixel art
  color += vec3(60.0, 30.0, 10.0) / 255.0 * cloud;

  // The mountain picture covers the horizon (its bottom row) up to MOUNTAIN_TOP radians.
  if (el < ${MOUNTAIN_TOP}) {
    float u = atan(d.y, d.x) / 6.2831853 * 2.0; // wraps twice around, as in v0.2
    vec4 m = texture(uSkyline, vec2(u, 1.0 - max(el, 0.0) / ${MOUNTAIN_TOP}));
    if (m.a > 0.5) color = m.rgb;
  }
  outColor = vec4(color, 1.0);
}`

/**
 * @param {HTMLCanvasElement} canvas
 * @param {ReturnType<import('./world.js').parseWorld>} world
 * @param {{ textures: any, sprites: Record<string, { s: number, d: Uint32Array }>,
 *   secretVariant?: (pixels: Uint32Array, seed: number) => Uint32Array }} art
 * secretVariant makes the cracked wall that hints at a secret door.
 */
export function createRenderer(canvas, world, art) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: true, powerPreference: 'default' })
  if (!gl) throw new Error('WebGL2 is not available')

  const wallCount = art.textures.walls.length
  const floorCount = art.textures.floors.length
  const layer = {
    wall: (t) => t,
    floor: (t) => wallCount + t,
    ceil: (t) => wallCount + floorCount + t,
    secret: (t) => wallCount + floorCount + art.textures.ceils.length + t,
  }
  const variants = art.textures.walls.map((t, i) => (art.secretVariant ? art.secretVariant(t, i + 1) : t))
  const spriteAtlas = buildSpriteAtlas(art.sprites)
  let meshData, hasSky, doors, doorVerts
  prepare()

  // Everything allocated once and reused each frame.
  const spriteVerts = new Float32Array(MAX_SPRITES * 6 * FLOATS_PER_VERTEX)
  const lightPos = new Float32Array(MAX_LIGHTS * 4)
  const lightColor = new Float32Array(MAX_LIGHTS * 3)
  const view = new Float32Array(16)
  const proj = new Float32Array(16)
  const viewProj = new Float32Array(16)

  let res = null // every GPU resource, so a lost context can rebuild them all
  let width = canvas.width || 1
  let height = canvas.height || 1

  const renderer = {
    lost: false,
    stats: { vertices: meshData.length / FLOATS_PER_VERTEX, drawCalls: 0 },
    setWorld,
    resize,
    render,
    dispose,
  }

  const onLost = (e) => {
    e.preventDefault()
    renderer.lost = true
    res = null
  }
  const onRestored = () => {
    init()
    renderer.lost = false
  }
  canvas.addEventListener('webglcontextlost', onLost)
  canvas.addEventListener('webglcontextrestored', onRestored)
  init()

  function prepare() {
    meshData = buildWorldMesh(world, layer)
    hasSky = world.outdoor.some((o) => o)
    doors = []
    for (let i = 0; i < world.n; i++) if (isDoorCell(world, i)) doors.push(i)
    doorVerts = new Float32Array(Math.max(1, doors.length) * 5 * 6 * FLOATS_PER_VERTEX)
  }

  /** Changes to another level, keeping the textures. */
  function setWorld(next) {
    world = next
    prepare()
    renderer.stats.vertices = meshData.length / FLOATS_PER_VERTEX
    if (!res || gl.isContextLost()) return // a restored context builds from the new level
    gl.bindBuffer(gl.ARRAY_BUFFER, res.buffers[0])
    gl.bufferData(gl.ARRAY_BUFFER, meshData, gl.STATIC_DRAW)
    gl.bindBuffer(gl.ARRAY_BUFFER, res.buffers[3])
    gl.bufferData(gl.ARRAY_BUFFER, doorVerts.byteLength, gl.DYNAMIC_DRAW)
  }

  function init() {
    const worldProg = program(gl, WORLD_VS, WORLD_FS)
    const skyProg = program(gl, SKY_VS, SKY_FS)

    // The static world mesh.
    const worldVao = gl.createVertexArray()
    gl.bindVertexArray(worldVao)
    const worldBuf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, worldBuf)
    gl.bufferData(gl.ARRAY_BUFFER, meshData, gl.STATIC_DRAW)
    vertexLayout(gl)

    // The sprite buffer, refilled each frame.
    const spriteVao = gl.createVertexArray()
    gl.bindVertexArray(spriteVao)
    const spriteBuf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, spriteBuf)
    gl.bufferData(gl.ARRAY_BUFFER, spriteVerts.byteLength, gl.DYNAMIC_DRAW)
    vertexLayout(gl)

    // One triangle that covers the screen, for the sky.
    const skyVao = gl.createVertexArray()
    gl.bindVertexArray(skyVao)
    const skyBuf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, skyBuf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    // The doors, refilled each frame.
    const doorVao = gl.createVertexArray()
    gl.bindVertexArray(doorVao)
    const doorBuf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, doorBuf)
    gl.bufferData(gl.ARRAY_BUFFER, doorVerts.byteLength, gl.DYNAMIC_DRAW)
    vertexLayout(gl)
    gl.bindVertexArray(null)

    const worldTex = textureArray(gl, 64, [...art.textures.walls, ...art.textures.floors, ...art.textures.ceils, ...variants])
    const spriteTex = textureArray(gl, spriteAtlas.size, spriteAtlas.layers)
    const skylineTex = texture2D(gl, SKY_W, SKY_H, art.textures.skyline, gl.NEAREST, gl.REPEAT, gl.CLAMP_TO_EDGE)
    const cloudTex = texture2D(gl, 64, 64, art.textures.clouds, gl.LINEAR, gl.REPEAT, gl.REPEAT)

    const u = (prog, names) => Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(prog, n)]))
    res = {
      worldProg,
      skyProg,
      worldVao,
      spriteVao,
      skyVao,
      doorVao,
      buffers: [worldBuf, spriteBuf, skyBuf, doorBuf],
      worldTex,
      spriteTex,
      skylineTex,
      cloudTex,
      wu: u(worldProg, ['uViewProj', 'uTex', 'uWrap', 'uEye', 'uFog', 'uFogDensity', 'uLightCount', 'uLightPos', 'uLightColor']),
      su: u(skyProg, ['uSkyline', 'uClouds', 'uRight', 'uUp', 'uForward', 'uTan']),
    }
    gl.disable(gl.CULL_FACE)
    gl.depthFunc(gl.LEQUAL)
  }

  function resize(w, h) {
    width = Math.max(1, w | 0)
    height = Math.max(1, h | 0)
    canvas.width = width
    canvas.height = height
  }

  /** The baked light of the cell at (x, y), for sprites. */
  function lightAt(x, y) {
    const cx = Math.floor(x)
    const cy = Math.floor(y)
    if (cx < 0 || cy < 0 || cx >= world.mw || cy >= world.mh) return 0.3
    return world.light[cy * world.mw + cx]
  }

  function render(v, scene) {
    if (renderer.lost || !res || gl.isContextLost()) return
    const sprites = (scene && scene.sprites) || []
    const lights = (scene && scene.lights) || []
    gl.viewport(0, 0, width, height)

    // Camera axes. Facing yaw, "right" is (-sin, cos) in this left-handed map, as in v0.2's camera plane.
    const cy = Math.cos(v.yaw)
    const sy = Math.sin(v.yaw)
    const cp = Math.cos(v.pitch)
    const sp = Math.sin(v.pitch)
    const f = [cy * cp, sy * cp, sp]
    const r = [-sy, cy, 0]
    const up = [-cy * sp, -sy * sp, cp]
    const eye = [v.x, v.y, v.z]

    // Field of view: 64 degrees tall, narrowed if that would make it wider than 110 degrees.
    const aspect = width / height
    let tanY = Math.tan(V_FOV / 2)
    if (2 * Math.atan(tanY * aspect) > MAX_H_FOV) tanY = Math.tan(MAX_H_FOV / 2) / aspect
    const tanX = tanY * aspect
    lookAt(view, eye, r, up, f)
    perspective(proj, tanY, aspect)
    multiply(viewProj, proj, view)

    const fog = world.fog
    gl.clearColor(fog[0], fog[1], fog[2], 1)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    let calls = 0

    if (hasSky) {
      gl.disable(gl.DEPTH_TEST)
      gl.depthMask(false)
      gl.useProgram(res.skyProg)
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D, res.cloudTex)
      gl.uniform1i(res.su.uClouds, 1)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, res.skylineTex)
      gl.uniform1i(res.su.uSkyline, 0)
      gl.uniform3fv(res.su.uRight, r)
      gl.uniform3fv(res.su.uUp, up)
      gl.uniform3fv(res.su.uForward, f)
      gl.uniform2f(res.su.uTan, tanX, tanY)
      gl.bindVertexArray(res.skyVao)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      calls++
    }

    gl.enable(gl.DEPTH_TEST)
    gl.depthMask(true)
    gl.useProgram(res.worldProg)
    const wu = res.wu
    gl.uniformMatrix4fv(wu.uViewProj, false, viewProj)
    gl.uniform3fv(wu.uEye, eye)
    gl.uniform3f(wu.uFog, fog[0], fog[1], fog[2])
    gl.uniform1f(wu.uFogDensity, world.fogDensity)
    const nLights = Math.min(MAX_LIGHTS, lights.length)
    for (let i = 0; i < nLights; i++) {
      const l = lights[i]
      lightPos[i * 4] = l.x
      lightPos[i * 4 + 1] = l.y
      lightPos[i * 4 + 2] = l.z
      lightPos[i * 4 + 3] = Math.max(0.01, l.radius)
      const k = l.intensity ?? 1
      lightColor[i * 3] = l.color[0] * k
      lightColor[i * 3 + 1] = l.color[1] * k
      lightColor[i * 3 + 2] = l.color[2] * k
    }
    gl.uniform1i(wu.uLightCount, nLights)
    gl.uniform4fv(wu.uLightPos, lightPos)
    gl.uniform3fv(wu.uLightColor, lightColor)
    gl.uniform1i(wu.uTex, 0)
    gl.activeTexture(gl.TEXTURE0)

    gl.bindTexture(gl.TEXTURE_2D_ARRAY, res.worldTex)
    gl.uniform1i(wu.uWrap, 1)
    gl.bindVertexArray(res.worldVao)
    gl.drawArrays(gl.TRIANGLES, 0, meshData.length / FLOATS_PER_VERTEX)
    calls++

    const doorFloats = buildDoorMesh(world, layer, doors, doorVerts)
    if (doorFloats > 0) {
      gl.bindVertexArray(res.doorVao)
      gl.bindBuffer(gl.ARRAY_BUFFER, res.buffers[3])
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, doorVerts, 0, doorFloats)
      gl.drawArrays(gl.TRIANGLES, 0, doorFloats / FLOATS_PER_VERTEX)
      calls++
    }

    // Sprites: upright quads turned to face the camera around z.
    let k = 0
    const count = Math.min(MAX_SPRITES, sprites.length)
    for (let i = 0; i < count; i++) {
      const s = sprites[i]
      const info = spriteAtlas.index[s.name]
      if (!info) continue
      const h = s.scale
      const hx = r[0] * h * 0.5
      const hy = r[1] * h * 0.5
      const light = s.flash ? FLASH : s.bright ? 1.15 : lightAt(s.x, s.y)
      const x0 = s.x - hx
      const y0 = s.y - hy
      const x1 = s.x + hx
      const y1 = s.y + hy
      const z0 = s.z
      const z1 = s.z + h
      k = vert(spriteVerts, k, x0, y0, z0, info.u0, info.v1, info.layer, light)
      k = vert(spriteVerts, k, x1, y1, z0, info.u1, info.v1, info.layer, light)
      k = vert(spriteVerts, k, x1, y1, z1, info.u1, info.v0, info.layer, light)
      k = vert(spriteVerts, k, x0, y0, z0, info.u0, info.v1, info.layer, light)
      k = vert(spriteVerts, k, x1, y1, z1, info.u1, info.v0, info.layer, light)
      k = vert(spriteVerts, k, x0, y0, z1, info.u0, info.v0, info.layer, light)
    }
    if (k > 0) {
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, res.spriteTex)
      gl.uniform1i(wu.uWrap, 0)
      gl.bindVertexArray(res.spriteVao)
      gl.bindBuffer(gl.ARRAY_BUFFER, res.buffers[1])
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, spriteVerts, 0, k)
      gl.drawArrays(gl.TRIANGLES, 0, k / FLOATS_PER_VERTEX)
      calls++
    }
    gl.bindVertexArray(null)
    renderer.stats.drawCalls = calls
  }

  function dispose() {
    canvas.removeEventListener('webglcontextlost', onLost)
    canvas.removeEventListener('webglcontextrestored', onRestored)
    if (res && !gl.isContextLost()) {
      for (const b of res.buffers) gl.deleteBuffer(b)
      gl.deleteVertexArray(res.worldVao)
      gl.deleteVertexArray(res.spriteVao)
      gl.deleteVertexArray(res.skyVao)
      gl.deleteVertexArray(res.doorVao)
      gl.deleteTexture(res.worldTex)
      gl.deleteTexture(res.spriteTex)
      gl.deleteTexture(res.skylineTex)
      gl.deleteTexture(res.cloudTex)
      gl.deleteProgram(res.worldProg)
      gl.deleteProgram(res.skyProg)
    }
    res = null
    renderer.lost = true
  }

  return renderer
}

// ---------------------------------------------------------------------------
// The world mesh

function vert(out, k, x, y, z, u, v, layerIndex, light) {
  out[k] = x
  out[k + 1] = y
  out[k + 2] = z
  out[k + 3] = u
  out[k + 4] = v
  out[k + 5] = layerIndex
  out[k + 6] = light
  return k + FLOATS_PER_VERTEX
}

// The four directions to a neighbor, with the edge of the cell they share. The edge runs from p0 to p1
// so that, seen from inside the cell, the texture reads left to right (u grows toward the viewer's right).
const SIDES = [
  { dx: 1, dy: 0, p0: [1, 0], p1: [1, 1], u: (x, y) => [y, y + 1], shade: 1 }, // east
  { dx: -1, dy: 0, p0: [0, 1], p1: [0, 0], u: (x, y) => [-(y + 1), -y], shade: 1 }, // west
  { dx: 0, dy: 1, p0: [1, 1], p1: [0, 1], u: (x, y) => [-(x + 1), -x], shade: Y_FACE_SHADE }, // south
  { dx: 0, dy: -1, p0: [0, 0], p1: [1, 0], u: (x, y) => [x, x + 1], shade: Y_FACE_SHADE }, // north
]

// Walls and the exit switch never move; every other cell, doors included, is open space in the mesh.
const isSolid = (world, i) => world.tile[i] === T.WALL || world.tile[i] === T.EXIT

// The plain wall texture beside a cell, for the wall above a door or an exit switch.
function wallBeside(world, i) {
  const { mw, n } = world
  const j = [i - 1, i + 1, i - mw, i + mw].find((k) => k >= 0 && k < n && world.tile[k] === T.WALL)
  return j === undefined ? world.stepTex : world.tex[j]
}

// The texture of wall cell j as seen from open cell i: the room's own wall material if it has one,
// unless j is a free-standing wall or block, which looks the same from everywhere.
function faceTex(world, j, i) {
  if (world.sideTex && world.sideTex[i] >= 0 && world.tile[j] === T.WALL && !world.fixedWall[j]) return world.sideTex[i]
  return world.tex[j]
}

// A vertical face on one side of cell (x, y), from z0 to z1. v is -z unless a mapping is given, so
// each whole unit of height is one repeat with the texture's top row at the top.
function wallQuad(push, x, y, side, z0, z1, l, light, v = (z) => -z) {
  if (z1 - z0 < 1e-4) return
  const ax = x + side.p0[0]
  const ay = y + side.p0[1]
  const bx = x + side.p1[0]
  const by = y + side.p1[1]
  const [u0, u1] = side.u(x, y)
  push(ax, ay, z0, u0, v(z0), l, light)
  push(bx, by, z0, u1, v(z0), l, light)
  push(bx, by, z1, u1, v(z1), l, light)
  push(ax, ay, z0, u0, v(z0), l, light)
  push(bx, by, z1, u1, v(z1), l, light)
  push(ax, ay, z1, u0, v(z1), l, light)
}

function flatQuad(push, x, y, z, l, light) {
  // Texture v follows y, so it reads the same way up as v0.2's floor casting.
  push(x, y, z, x, y, l, light)
  push(x + 1, y, z, x + 1, y, l, light)
  push(x + 1, y + 1, z, x + 1, y + 1, l, light)
  push(x, y, z, x, y, l, light)
  push(x + 1, y + 1, z, x + 1, y + 1, l, light)
  push(x, y + 1, z, x, y + 1, l, light)
}

function buildWorldMesh(world, layer) {
  const { mw, mh } = world
  const out = []
  const push = (x, y, z, u, v, l, light) => out.push(x, y, z, u, v, l, light)
  const open = (x, y) => x >= 0 && y >= 0 && x < mw && y < mh && !isSolid(world, y * mw + x)
  // Outdoor cells have no ceiling: the space above them counts as reaching up to skyWallTop.
  const ceilOf = (i) => (world.outdoor[i] ? world.skyWallTop : world.ceilH[i])

  for (let y = 0; y < mh; y++) {
    for (let x = 0; x < mw; x++) {
      if (!open(x, y)) continue
      const i = y * mw + x
      const light = world.light[i]
      const floorZ = world.floorH[i]
      const ceilZ = ceilOf(i)
      flatQuad(push, x, y, floorZ, layer.floor(world.floorTex[i]), light)
      if (!world.outdoor[i]) {
        const lamp = world.lampCell[i]
        flatQuad(push, x, y, world.ceilH[i], layer.ceil(world.ceilTex[i]), lamp ? Math.max(1.1, light) : light)
      }
      for (const side of SIDES) {
        const nx = x + side.dx
        const ny = y + side.dy
        const lit = light * side.shade
        const wall = (z0, z1, tex) => wallQuad(push, x, y, side, z0, z1, layer.wall(tex), lit)
        if (!open(nx, ny)) {
          // A solid wall: from this cell's floor to its ceiling, in the wall's own texture.
          const inMap = nx >= 0 && ny >= 0 && nx < mw && ny < mh
          const j = ny * mw + nx
          if (inMap && world.tile[j] === T.EXIT) {
            // The switch is one cell tall; plain wall carries on above it.
            const top = Math.min(floorZ + 1, ceilZ)
            wall(floorZ, top, world.tex[j])
            wall(top, ceilZ, wallBeside(world, j))
          } else wall(floorZ, ceilZ, inMap ? faceTex(world, j, i) : 0)
          continue
        }
        // An open neighbor: each face is drawn from the side that can see it, so only once.
        const j = ny * mw + nx
        // A riser takes the step texture of the higher cell, so a wooden crate looks wooden.
        const tex = isDoorCell(world, j) ? (world.sideTex && world.sideTex[i] >= 0 ? world.sideTex[i] : wallBeside(world, j)) : world.stepOf ? world.stepOf[j] : world.stepTex
        if (world.floorH[j] > floorZ) wall(floorZ, Math.min(world.floorH[j], ceilZ), tex)
        const nCeil = ceilOf(j)
        if (nCeil < ceilZ) wall(Math.max(nCeil, floorZ), ceilZ, tex)
      }
    }
  }
  return new Float32Array(out)
}

/** The door slabs as they are now, written into out. Returns the number of floats used. */
function buildDoorMesh(world, layer, doors, out) {
  const { mw, mh } = world
  let k = 0
  const push = (x, y, z, u, v, l, light) => (k = vert(out, k, x, y, z, u, v, l, light))
  for (const i of doors) {
    const open = world.door[i]
    if (open >= 0.999) continue
    const x = i % mw
    const y = (i / mw) | 0
    const floor = world.floorH[i]
    const height = (world.outdoor[i] ? world.skyWallTop : world.ceilH[i]) - floor
    const bottom = floor + open * height
    // A secret door is cracked; a closet that only a trigger opens looks like plain wall.
    const hinted = world.tile[i] === T.SECRET && !world.tagDefs?.[world.tags?.[i]]?.closet
    // A door's picture is stretched to the doorway. A secret door matches the wall around it. Both
    // move up with the slab.
    const v = world.tile[i] === T.SECRET ? (z) => -(z - open * height) : (z) => 1 - (z - bottom) / height
    for (const side of SIDES) {
      // The face as seen from the cell on this side of the door.
      const nx = x + side.dx
      const ny = y + side.dy
      const j = ny * mw + nx
      if (nx < 0 || ny < 0 || nx >= mw || ny >= mh || isSolid(world, j) || isDoorCell(world, j)) continue
      // A secret door looks like the wall on the side you're looking from.
      const own = world.tile[i] === T.SECRET && world.sideTex && world.sideTex[j] >= 0 ? world.sideTex[j] : world.tex[i]
      const l = hinted ? layer.secret(own) : layer.wall(own)
      const back = SIDES.find((o) => o.dx === -side.dx && o.dy === -side.dy)
      wallQuad(push, nx, ny, back, bottom, floor + height, l, world.light[j] * back.shade, v)
    }
    if (open > 0.001) flatQuad(push, x, y, bottom, hinted ? layer.secret(world.tex[i]) : layer.wall(world.tex[i]), world.light[i] * 0.6)
  }
  return k
}

// ---------------------------------------------------------------------------
// Sprites: every image goes into one square texture array layer, feet at the bottom center, and
// keeps its own size, so each sprite's rectangle within its layer is recorded.

function buildSpriteAtlas(sprites) {
  const names = Object.keys(sprites)
  const size = names.reduce((m, n) => Math.max(m, sprites[n].s), 1)
  const layers = []
  const index = {}
  names.forEach((name, li) => {
    const { s, d } = sprites[name]
    const px = new Uint32Array(size * size)
    const ox = (size - s) >> 1
    const oy = size - s
    for (let y = 0; y < s; y++) px.set(d.subarray(y * s, y * s + s), (oy + y) * size + ox)
    layers.push(px)
    // Half a texel inside the edges, so nearest sampling never picks up the neighboring padding.
    const e = 0.5 / size
    index[name] = { layer: li, u0: ox / size + e, u1: (ox + s) / size - e, v0: oy / size + e, v1: 1 - e }
  })
  return { size, layers, index }
}

// ---------------------------------------------------------------------------
// GL helpers

const bytes = (u32) => new Uint8Array(u32.buffer, u32.byteOffset, u32.byteLength)

function textureArray(gl, size, layers) {
  const tex = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
  gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, size, size, layers.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
  layers.forEach((px, i) => {
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, bytes(px))
  })
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  return tex
}

function texture2D(gl, w, h, pixels, filter, wrapS, wrapT) {
  const tex = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes(pixels))
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapS)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapT)
  return tex
}

function vertexLayout(gl) {
  const stride = FLOATS_PER_VERTEX * 4
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0)
  gl.enableVertexAttribArray(1)
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12)
  gl.enableVertexAttribArray(2)
  gl.vertexAttribPointer(2, 1, gl.FLOAT, false, stride, 24)
}

function shader(gl, type, src) {
  const s = gl.createShader(type)
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) {
    const log = gl.getShaderInfoLog(s)
    gl.deleteShader(s)
    throw new Error(`Infernal: a ${type === gl.VERTEX_SHADER ? 'vertex' : 'fragment'} shader failed to compile: ${log}`)
  }
  return s
}

function program(gl, vs, fs) {
  const p = gl.createProgram()
  const v = shader(gl, gl.VERTEX_SHADER, vs)
  const f = shader(gl, gl.FRAGMENT_SHADER, fs)
  gl.attachShader(p, v)
  gl.attachShader(p, f)
  gl.linkProgram(p)
  gl.deleteShader(v)
  gl.deleteShader(f)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) {
    throw new Error(`Infernal: a shader program failed to link: ${gl.getProgramInfoLog(p)}`)
  }
  return p
}

// Column-major 4x4 matrices.

function lookAt(m, e, r, u, f) {
  m[0] = r[0]
  m[4] = r[1]
  m[8] = r[2]
  m[12] = -(r[0] * e[0] + r[1] * e[1] + r[2] * e[2])
  m[1] = u[0]
  m[5] = u[1]
  m[9] = u[2]
  m[13] = -(u[0] * e[0] + u[1] * e[1] + u[2] * e[2])
  m[2] = -f[0]
  m[6] = -f[1]
  m[10] = -f[2]
  m[14] = f[0] * e[0] + f[1] * e[1] + f[2] * e[2]
  m[3] = 0
  m[7] = 0
  m[11] = 0
  m[15] = 1
}

function perspective(m, tanY, aspect) {
  m.fill(0)
  m[0] = 1 / (tanY * aspect)
  m[5] = 1 / tanY
  m[10] = (FAR + NEAR) / (NEAR - FAR)
  m[11] = -1
  m[14] = (2 * FAR * NEAR) / (NEAR - FAR)
}

function multiply(out, a, b) {
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]
    }
  }
}
