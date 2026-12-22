// Przyciemnienie kątów i styków (okluzja otoczenia) liczone z głębi obrazu, do zrzutu z wielu klatek.
// Same dane i kod shaderów, bez DOM i Three.js (tests/occlusion.test.mjs).

export const OCCLUSION = { samples: 16, radius: 0.6, strength: 0.75 };

/** Kierunki próbek w półkuli nad powierzchnią (z w górę), gęściej blisko punktu. Każda klatka (seed) ma inne, więc średnia jest gładka. */
export function hemisphereKernel(count, seed = 0) {
    const shift = (seed * 0.754877666) % 1, out = [];
    for (let i = 0; i < count; i++) {
        const u = ((i + 0.5) / count + shift * 0.37) % 1, angle = (i * 0.618034 + shift) % 1 * Math.PI * 2;
        const r = Math.sqrt(u), z = Math.sqrt(1 - u), t = (i + 1) / count, length = 0.1 + 0.9 * t * t;
        out.push([r * Math.cos(angle) * length, r * Math.sin(angle) * length, z * length]);
    }
    return out;
}

export const OCCLUSION_VERTEX = `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export const OCCLUSION_FRAGMENT = `
#define SAMPLES ${OCCLUSION.samples}
varying vec2 vUv;
uniform sampler2D tDepth;
uniform mat4 projection;
uniform mat4 unprojection;
uniform vec2 texel;
uniform vec3 kernel[SAMPLES];
uniform float seed;
uniform float radius;
uniform float strength;

vec3 viewAt(vec2 uv) {
    vec4 p = unprojection * vec4(vec3(uv, texture2D(tDepth, uv).x) * 2.0 - 1.0, 1.0);
    return p.xyz / p.w;
}
// Z dwóch sąsiadów bierze bliższego w głębi, żeby krawędzie brył nie psuły normalnej
vec3 nearer(vec3 a, vec3 b) { return abs(a.z) < abs(b.z) ? a : b; }

void main() {
    if (texture2D(tDepth, vUv).x >= 1.0) { gl_FragColor = vec4(1.0); return; } // niebo
    vec3 p = viewAt(vUv);
    vec3 dx = nearer(viewAt(vUv + vec2(texel.x, 0.0)) - p, p - viewAt(vUv - vec2(texel.x, 0.0)));
    vec3 dy = nearer(viewAt(vUv + vec2(0.0, texel.y)) - p, p - viewAt(vUv - vec2(0.0, texel.y)));
    vec3 n = normalize(cross(dx, dy));
    float turn = fract(sin(dot(gl_FragCoord.xy + seed * 17.0, vec2(12.9898, 78.233))) * 43758.5453) * 6.2831853;
    vec3 side = normalize(abs(n.y) < 0.9 ? cross(n, vec3(0.0, 1.0, 0.0)) : cross(n, vec3(1.0, 0.0, 0.0))), other = cross(n, side);
    vec3 t = side * cos(turn) + other * sin(turn), b = cross(n, t);
    float bias = 0.008 + 0.0015 * abs(p.z), hidden = 0.0;
    for (int i = 0; i < SAMPLES; i++) {
        vec3 s = p + n * bias + (t * kernel[i].x + b * kernel[i].y + n * kernel[i].z) * radius;
        vec4 clip = projection * vec4(s, 1.0);
        vec2 at = clip.xy / clip.w * 0.5 + 0.5;
        if (clip.w <= 0.0 || at.x < 0.0 || at.x > 1.0 || at.y < 0.0 || at.y > 1.0) continue;
        float z = viewAt(at).z;
        if (z > s.z + bias) hidden += smoothstep(0.0, 1.0, radius / max(0.0001, abs(p.z - z)));
    }
    gl_FragColor = vec4(vec3(1.0 - strength * hidden / float(SAMPLES)), 1.0);
}`;
