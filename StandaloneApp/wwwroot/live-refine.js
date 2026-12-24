/**
 * Wygładzanie obrazu, gdy nic się nie rusza: kolejne klatki z kamerą przesuniętą o ułamek piksela i słońcem
 * w obrębie jego tarczy, przyciemnione w kątach, uśredniane na karcie. Daje gładkie krawędzie i miękkie cienie.
 * THREE, renderer i scena przychodzą z app.js.
 */

export const REFINE_FRAMES = 24;

const halton = (n, base) => { let f = 1, r = 0; for (; n > 0; n = Math.floor(n / base)) { f /= base; r += f * (n % base); } return r; };

export function createLiveRefine(THREE, renderer, scene, sun, occlusionPass) {
    const stage = new THREE.Scene(), flat = new THREE.Camera();
    const material = new THREE.ShaderMaterial({
        uniforms: { map: { value: null }, weight: { value: 1 } },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: 'uniform sampler2D map; uniform float weight; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(map, vUv).rgb, weight); }',
        transparent: true, depthTest: false, depthWrite: false, toneMapped: false
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    stage.add(quad);
    const size = new THREE.Vector2(), corner = new THREE.Vector2(), sunAt = new THREE.Vector3();
    let frame = null, sum = null, occlusion = null, count = 0, width = 0, height = 0;

    function release() {
        frame?.dispose();
        sum?.dispose();
        occlusion?.dispose();
        frame = sum = occlusion = null;
    }

    function prepare() {
        renderer.getDrawingBufferSize(size);
        if (size.x === width && size.y === height && frame) return;
        release();
        count = 0;
        [width, height] = [size.x, size.y];
        frame = new THREE.FramebufferTexture(width, height, THREE.RGBAFormat);
        sum = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, depthBuffer: false });
        occlusion = occlusionPass(width, height, true);
    }

    /** Miesza teksturę z tym, co jest w celu, z wagą weight. */
    function draw(map, weight, target) {
        material.uniforms.map.value = map;
        material.uniforms.weight.value = weight;
        const autoClear = renderer.autoClear;
        renderer.autoClear = false;
        renderer.setRenderTarget(target);
        renderer.render(stage, flat);
        renderer.setRenderTarget(null);
        renderer.autoClear = autoClear;
    }

    return {
        get isDone() { return count >= REFINE_FRAMES; },

        /** Coś się zmieniło: zaczyna od nowa i przywraca cień od właściwego położenia słońca. */
        reset() {
            if (count > 1) renderer.shadowMap.needsUpdate = true;
            count = 0;
        },

        step(camera) {
            prepare();
            if (count > 0) {
                sunAt.copy(sun.position);
                const reach = sunAt.distanceTo(sun.target.position) * 0.012, angle = count * 2.399963, radius = reach * Math.sqrt((count + 0.5) / REFINE_FRAMES);
                sun.position.set(sunAt.x + Math.cos(angle) * radius, sunAt.y, sunAt.z + Math.sin(angle) * radius);
                renderer.shadowMap.needsUpdate = true;
                camera.setViewOffset(width, height, halton(count, 2) - 0.5, halton(count, 3) - 0.5, width, height);
            }
            renderer.render(scene, camera);
            if (count > 0) {
                occlusion.render(camera, count);
                camera.clearViewOffset();
                sun.position.copy(sunAt);
            }
            renderer.copyFramebufferToTexture(corner, frame);
            draw(frame, 1 / (count + 1), sum);
            draw(sum.texture, 1, null);
            count++;
        }
    };
}
