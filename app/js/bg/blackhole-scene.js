/* ================================================================
   「宇宙黑洞」WebGL 场景

    Schwarzschild 几何单位（事件视界半径 = 1）下的实时光线追踪：
   - 光线以二阶积分沿弯曲轨迹传播，事件视界捕获形成黑色阴影
   - 多次穿过吸积盘时前到后合成，形成远侧盘面的上下透镜像
   - 盘面差分旋转、湍流丝缕、多普勒增亮与引力红移
   - 背景星野使用最终逃逸方向采样，因此同样被引力弯折
   - HDR 双Pass Bloom、色调映射、暗角与细颗粒

   物理与视觉参考（未复制第三方着色器代码）：
   NASA/GSFC Jeremy Schnittman, Black Hole Accretion Disk Visualization
   https://svs.gsfc.nasa.gov/13326/
   Riccardo Antonelli, Raytracing a Black Hole
   https://rantonels.github.io/starless/
   ================================================================ */

import * as THREE from 'three';

const FULLSCREEN_VERTEX = /* glsl */`
    varying vec2 vUv;

    void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
    }
`;

const RAYMARCH_FRAGMENT = /* glsl */`
    precision highp float;

    varying vec2 vUv;
    uniform float uTime;
    uniform float uAspect;
    uniform float uViewScale;
    uniform vec2 uCenter;

    const float PI = 3.141592653589793;
    const float TAU = 6.283185307179586;
    // 光学薄的内流延伸到 ISCO 内，提供环绕阴影的高阶盘像。
    const float DISK_INNER = 2.05;
    const float DISK_OUTER = 8.4;

    float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
    }

    float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
    }

    float noise3(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);

        return mix(
            mix(
                mix(hash31(i), hash31(i + vec3(1, 0, 0)), f.x),
                mix(hash31(i + vec3(0, 1, 0)), hash31(i + vec3(1, 1, 0)), f.x),
                f.y
            ),
            mix(
                mix(hash31(i + vec3(0, 0, 1)), hash31(i + vec3(1, 0, 1)), f.x),
                mix(hash31(i + vec3(0, 1, 1)), hash31(i + vec3(1, 1, 1)), f.x),
                f.y
            ),
            f.z
        );
    }

    vec2 skyUv(vec3 direction) {
        return vec2(
            atan(direction.z, direction.x) / TAU + 0.5,
            asin(clamp(direction.y, -1.0, 1.0)) / PI + 0.5
        );
    }

    vec3 starLayer(vec3 direction, vec2 grid, float threshold, float brightness) {
        vec2 p = skyUv(direction) * grid;
        vec2 id = floor(p);
        vec2 cell = fract(p) - 0.5;
        float seed = hash21(id);
        vec2 offset = vec2(hash21(id + 17.13), hash21(id + 61.71)) - 0.5;
        float distanceToStar = length(cell - offset * 0.72);
        float core = smoothstep(0.095, 0.0, distanceToStar);
        float exists = step(threshold, seed);
        float temperature = hash21(id + 3.91);
        vec3 tint = mix(vec3(1.0, 0.79, 0.58), vec3(0.68, 0.80, 1.0), temperature);
        return tint * core * exists * brightness * (0.45 + seed);
    }

    vec3 sampleSky(vec3 direction) {
        direction = normalize(direction);

        // 低亮度、略带冷色的银河带；不抢夺吸积盘的视觉重心。
        float galacticLatitude = direction.y + direction.x * 0.24 - direction.z * 0.12;
        float band = exp(-galacticLatitude * galacticLatitude * 18.0);
        float dust = noise3(direction * 4.2) * 0.65 + noise3(direction * 9.0) * 0.35;
        vec3 color = vec3(0.0014, 0.0018, 0.0030);
        color += vec3(0.012, 0.015, 0.022) * band * dust;
        color += vec3(0.005, 0.004, 0.006) * pow(dust, 3.0) * band;

        color += starLayer(direction, vec2(760.0, 380.0), 0.978, 0.70);
        color += starLayer(direction, vec2(260.0, 130.0), 0.988, 1.75);
        return color;
    }

    vec4 sampleDisk(vec3 hit, float lensWeight) {
        float radius = length(hit.xz);
        float radial = smoothstep(DISK_INNER, DISK_INNER + 0.30, radius)
            * (1.0 - smoothstep(DISK_OUTER - 1.65, DISK_OUTER, radius));
        if (radial <= 0.001) return vec4(0.0);

        float angle = atan(hit.z, hit.x);
        // 内盘角速度更快，湍流随半径发生剪切，而不是整体旋转一张贴图。
        float orbitalPhase = angle - uTime * 2.25 * pow(radius, -1.5);
        vec2 flow = vec2(cos(orbitalPhase), sin(orbitalPhase));
        float broad = noise3(vec3(flow * 2.15, radius * 1.45));
        float fine = noise3(vec3(flow * 5.4 + broad * 1.35, radius * 4.1 - uTime * 0.055));
        float turbulence = broad * 0.62 + fine * 0.38;
        float filaments = smoothstep(0.18, 0.82, turbulence);
        float darkLanes = smoothstep(0.08, 0.42, abs(broad - 0.46));
        float density = radial * (0.38 + 0.78 * filaments) * (0.82 + 0.18 * darkLanes);

        float temperature = pow(clamp((radius - DISK_INNER) / (DISK_OUTER - DISK_INNER), 0.0, 1.0), 0.58);
        vec3 hot = vec3(1.42, 1.12, 0.76);
        vec3 warm = vec3(1.05, 0.39, 0.095);
        vec3 ember = vec3(0.34, 0.060, 0.018);
        vec3 emission = mix(hot, warm, smoothstep(0.0, 0.58, temperature));
        emission = mix(emission, ember, smoothstep(0.48, 1.0, temperature));

        // 盘内物质朝观察者运动的一侧更亮、更偏白；远侧更暗、更偏红。
        vec3 tangent = normalize(vec3(hit.z, 0.0, -hit.x));
        vec3 toObserver = normalize(vec3(0.0, 2.35, 16.0) - hit);
        float approach = dot(tangent, toObserver);
        float beta = min(0.60, sqrt(1.0 / max(radius, 2.0)));
        float doppler = clamp(1.0 / max(0.32, 1.0 - beta * approach), 0.42, 2.55);
        float beaming = clamp(pow(doppler, 2.35), 0.18, 4.1);
        float gravitationalShift = sqrt(max(0.12, 1.0 - 1.0 / radius));
        float shift = clamp(doppler * gravitationalShift, 0.40, 1.65);
        emission = mix(emission * vec3(1.15, 0.72, 0.48), emission * vec3(0.88, 0.97, 1.12), smoothstep(0.65, 1.45, shift));

        // 直达主盘保留完整径向层次；强偏折盘像收窄发射区，避免粗环带。
        float directEnergy = pow(DISK_INNER / radius, 1.90);
        float lensedEnergy = exp((DISK_INNER - radius) * 1.25)
            * (DISK_INNER / radius) * 1.52;
        float energy = (0.32 + 1.85 * filaments) * mix(directEnergy, lensedEnergy, lensWeight);
        energy *= beaming * gravitationalShift * 0.56;
        float alpha = clamp(density * 0.92, 0.0, 0.96);
        return vec4(emission * energy, alpha);
    }

    vec3 gravityAcceleration(vec3 position, float angularMomentumSquared) {
        float radiusSquared = dot(position, position);
        float radiusFifth = radiusSquared * radiusSquared * sqrt(radiusSquared);
        return -1.5 * angularMomentumSquared * position / max(radiusFifth, 0.0001);
    }

    void main() {
        vec2 screen = (vUv - uCenter) * 2.0;
        screen.x *= uAspect;
        screen *= uViewScale;

        vec3 cameraPosition = vec3(0.0, 2.35, 16.0);
        vec3 forward = normalize(-cameraPosition);
        vec3 right = normalize(cross(forward, vec3(0.0, 1.0, 0.0)));
        vec3 up = cross(right, forward);
        vec3 direction = normalize(forward * 2.35 + right * screen.x + up * screen.y);
        vec3 initialDirection = direction;
        vec3 position = cameraPosition;

        float impactParameter = length(cross(cameraPosition, direction));
        float angularMomentumSquared = dot(cross(position, direction), cross(position, direction));
        vec3 color = vec3(0.0);
        float transmission = 1.0;
        int diskCrossings = 0;
        bool captured = false;
        bool escaped = false;

        // 近光子球的光线会多次绕转；普通像素仍会提前逃逸或被盘面吸收。
        for (int i = 0; i < 160; i++) {
            float radius = length(position);
            if (radius < 1.0) {
                captured = true;
                break;
            }

            float stepLength = clamp(radius * 0.048, 0.026, 0.40);
            vec3 acceleration = gravityAcceleration(position, angularMomentumSquared);
            vec3 nextPosition = position + direction * stepLength + acceleration * (0.5 * stepLength * stepLength);
            vec3 nextAcceleration = gravityAcceleration(nextPosition, angularMomentumSquared);
            direction += (acceleration + nextAcceleration) * (0.5 * stepLength);

            // 每次跨越 y=0 平面都可能产生一个直接或高阶吸积盘像。
            if (position.y * nextPosition.y < 0.0 && transmission > 0.015) {
                float crossing = position.y / (position.y - nextPosition.y);
                vec3 hit = mix(position, nextPosition, clamp(crossing, 0.0, 1.0));
                float bending = 1.0 - clamp(dot(normalize(direction), initialDirection), 0.0, 1.0);
                float lensWeight = smoothstep(0.035, 0.30, bending);
                vec4 disk = sampleDisk(hit, lensWeight);
                if (diskCrossings > 0) {
                    // 高阶盘像更薄、更暗，避免重复环带堆成粗壮的橙色圆筒。
                    disk.rgb *= 0.42;
                    disk.a *= 0.68;
                }
                color += transmission * disk.rgb * disk.a;
                transmission *= 1.0 - disk.a;
                diskCrossings += 1;
            }

            position = nextPosition;
            radius = length(position);
            if (radius > 20.0 && dot(position, direction) > 0.0) {
                escaped = true;
                break;
            }
            if (transmission < 0.012) break;
        }

        if (!captured && (escaped || length(position) > 2.0)) {
            color += transmission * sampleSky(direction);
        }

        // 极细的光子环只补足数值积分的次像素能量，不替代盘面的透镜像。
        float photonRing = exp(-abs(impactParameter - 2.598) * 30.0);
        color += vec3(0.74, 0.38, 0.15) * photonRing * 0.055 * transmission;

        // 避免数字暗部出现绝对纯黑，同时保持事件视界没有可见表面。
        color = max(color, vec3(0.00012, 0.00015, 0.00022));
        gl_FragColor = vec4(color, 1.0);
    }
`;

const BLUR_FRAGMENT = /* glsl */`
    precision highp float;

    varying vec2 vUv;
    uniform sampler2D tInput;
    uniform vec2 uDirection;
    uniform float uExtract;

    vec3 sampleLight(vec2 uv) {
        vec3 color = texture2D(tInput, uv).rgb;
        if (uExtract > 0.5) {
            float peak = max(max(color.r, color.g), color.b);
            float contribution = clamp((peak - 0.82) / max(peak, 0.0001), 0.0, 1.0);
            color *= contribution;
        }
        return color;
    }

    void main() {
        vec3 color = sampleLight(vUv) * 0.227027;
        color += sampleLight(vUv + uDirection * 1.384615) * 0.316216;
        color += sampleLight(vUv - uDirection * 1.384615) * 0.316216;
        color += sampleLight(vUv + uDirection * 3.230769) * 0.070270;
        color += sampleLight(vUv - uDirection * 3.230769) * 0.070270;
        gl_FragColor = vec4(color, 1.0);
    }
`;

const COMPOSITE_FRAGMENT = /* glsl */`
    precision highp float;

    varying vec2 vUv;
    uniform sampler2D tScene;
    uniform sampler2D tBloom;
    uniform vec2 uResolution;
    uniform float uTime;

    float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
    }

    void main() {
        vec3 scene = texture2D(tScene, vUv).rgb;
        vec3 bloom = texture2D(tBloom, vUv).rgb;
        vec3 color = scene + bloom * 0.36;

        // 曝光与胶片色调映射，保留白-hot 内盘附近的层次。
        color = vec3(1.0) - exp(-color * 0.92);
        color = pow(max(color, vec3(0.0)), vec3(1.0 / 2.2));

        vec2 vignettePosition = (vUv - 0.5) * vec2(1.0, 0.86);
        float vignette = 1.0 - 0.30 * smoothstep(0.24, 0.74, length(vignettePosition));
        color *= vignette;

        float grain = hash21(vUv * uResolution + floor(uTime * 24.0)) - 0.5;
        color += grain * 0.007;
        gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
    }
`;

export class BlackHoleScene {
    constructor(canvas, { onReady, onError }) {
        this.canvas = canvas;
        this.onReady = onReady;
        this.onError = onError;
        this.active = false;
        this.ready = false;
        this.failed = false;
        this.width = 1;
        this.height = 1;
        this.qualityScale = window.innerWidth < 720 ? 0.76 : 0.88;
        this.frameCount = 0;
        this.fps = 0;
        this.fpsStart = 0;
        this.fpsFrames = 0;
        this.lastRenderTime = 0;
        this.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

        try {
            this.renderer = new THREE.WebGLRenderer({
                canvas,
                antialias: false,
                alpha: false,
                depth: false,
                stencil: false,
                powerPreference: 'high-performance',
            });
            this.renderer.setPixelRatio(1);
            this.renderer.toneMapping = THREE.NoToneMapping;
            this.renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
                const message = gl.getProgramInfoLog(program)
                    || gl.getShaderInfoLog(vertex)
                    || gl.getShaderInfoLog(fragment)
                    || '着色器编译失败';
                this.fail(new Error(message));
            };
        } catch (error) {
            this.fail(error);
            return;
        }

        this.camera = new THREE.Camera();
        this.geometry = new THREE.BufferGeometry();
        this.geometry.setAttribute('position', new THREE.Float32BufferAttribute([
            -1, -1, 0,
            3, -1, 0,
            -1, 3, 0,
        ], 3));
        this.geometry.setAttribute('uv', new THREE.Float32BufferAttribute([
            0, 0,
            2, 0,
            0, 2,
        ], 2));

        const targetOptions = {
            type: this.renderer.capabilities.isWebGL2 && this.renderer.extensions.has('EXT_color_buffer_float')
                ? THREE.HalfFloatType
                : THREE.UnsignedByteType,
            format: THREE.RGBAFormat,
            minFilter: THREE.LinearFilter,
            magFilter: THREE.LinearFilter,
            depthBuffer: false,
            stencilBuffer: false,
        };
        this.sceneTarget = new THREE.WebGLRenderTarget(1, 1, targetOptions);
        this.bloomA = new THREE.WebGLRenderTarget(1, 1, targetOptions);
        this.bloomB = new THREE.WebGLRenderTarget(1, 1, targetOptions);

        this.raymarchMaterial = new THREE.ShaderMaterial({
            vertexShader: FULLSCREEN_VERTEX,
            fragmentShader: RAYMARCH_FRAGMENT,
            uniforms: {
                uTime: { value: 0 },
                uAspect: { value: 1 },
                uViewScale: { value: 1 },
                uCenter: { value: new THREE.Vector2(0.5, 0.71) },
            },
            depthTest: false,
            depthWrite: false,
        });
        this.blurMaterial = new THREE.ShaderMaterial({
            vertexShader: FULLSCREEN_VERTEX,
            fragmentShader: BLUR_FRAGMENT,
            uniforms: {
                tInput: { value: null },
                uDirection: { value: new THREE.Vector2() },
                uExtract: { value: 0 },
            },
            depthTest: false,
            depthWrite: false,
        });
        this.compositeMaterial = new THREE.ShaderMaterial({
            vertexShader: FULLSCREEN_VERTEX,
            fragmentShader: COMPOSITE_FRAGMENT,
            uniforms: {
                tScene: { value: this.sceneTarget.texture },
                tBloom: { value: this.bloomB.texture },
                uResolution: { value: new THREE.Vector2(1, 1) },
                uTime: { value: 0 },
            },
            depthTest: false,
            depthWrite: false,
        });

        this.quad = new THREE.Mesh(this.geometry, this.raymarchMaterial);
        this.quad.frustumCulled = false;
        this.scene = new THREE.Scene();
        this.scene.add(this.quad);

        canvas.addEventListener('webglcontextlost', (event) => {
            event.preventDefault();
            this.fail(new Error('WebGL 上下文丢失'));
        });
    }

    fail(error) {
        if (this.failed) return;
        this.failed = true;
        this.onError?.(error);
    }

    setActive(active) {
        this.active = active;
        if (active) this.ready = false;
        this.fpsStart = 0;
        this.fpsFrames = 0;
    }

    resize(width, height) {
        if (this.failed || !this.renderer) return;
        this.width = Math.max(1, width);
        this.height = Math.max(1, height);

        const aspect = this.width / this.height;
        const portrait = aspect < 0.82;
        const viewScale = portrait ? 2.05 : aspect < 1.15 ? 1.45 : 1.18;
        const centerY = portrait ? 0.72 : 0.71;
        this.raymarchMaterial.uniforms.uAspect.value = aspect;
        this.raymarchMaterial.uniforms.uViewScale.value = viewScale;
        this.raymarchMaterial.uniforms.uCenter.value.set(0.5, centerY);

        const pixelBudget = 1000000;
        const requestedPixels = this.width * this.height * this.qualityScale * this.qualityScale;
        const budgetScale = Math.min(1, Math.sqrt(pixelBudget / Math.max(1, requestedPixels)));
        const scale = Math.max(0.42, this.qualityScale * budgetScale);
        this.renderWidth = Math.max(1, Math.round(this.width * scale));
        this.renderHeight = Math.max(1, Math.round(this.height * scale));
        this.effectiveScale = scale;

        this.renderer.setSize(this.renderWidth, this.renderHeight, false);
        this.sceneTarget.setSize(this.renderWidth, this.renderHeight);
        const bloomWidth = Math.max(1, Math.round(this.renderWidth / 4));
        const bloomHeight = Math.max(1, Math.round(this.renderHeight / 4));
        this.bloomA.setSize(bloomWidth, bloomHeight);
        this.bloomB.setSize(bloomWidth, bloomHeight);
        this.compositeMaterial.uniforms.uResolution.value.set(this.renderWidth, this.renderHeight);
        this.ready = false;
    }

    measureFPS(time) {
        if (!this.fpsStart) this.fpsStart = time;
        this.fpsFrames += 1;
        const elapsed = time - this.fpsStart;
        if (elapsed < 1000) return;

        // 锁帧是用户选择，只观测帧率，不据此改变渲染清晰度。
        this.fps = this.fpsFrames * 1000 / elapsed;
        this.fpsFrames = 0;
        this.fpsStart = time;
    }

    precompile() {
        // 空闲预热：逐个挂载三套材质触发着色器编译，
        // 避免首次渲染时 3 个复杂程序同步编译造成长任务卡顿。
        if (this.failed || !this.renderer) return;
        try {
            for (const material of [this.raymarchMaterial, this.blurMaterial, this.compositeMaterial]) {
                this.quad.material = material;
                this.renderer.compile(this.scene, this.camera);
            }
            this.quad.material = this.raymarchMaterial;
        } catch (error) {
            this.fail(error);
        }
    }

    render(timeMs) {
        if (!this.active || this.failed || document.hidden) return;
        if (this.reduceMotion.matches && this.ready) return;

        const time = this.reduceMotion.matches ? 9.0 : timeMs * 0.001;
        this.raymarchMaterial.uniforms.uTime.value = time;
        this.compositeMaterial.uniforms.uTime.value = time;

        // 1) HDR 光线追踪。
        this.quad.material = this.raymarchMaterial;
        this.renderer.setRenderTarget(this.sceneTarget);
        this.renderer.render(this.scene, this.camera);

        // 2) 四分之一分辨率的亮度提取 + 横向模糊。
        this.quad.material = this.blurMaterial;
        this.blurMaterial.uniforms.tInput.value = this.sceneTarget.texture;
        this.blurMaterial.uniforms.uExtract.value = 1;
        this.blurMaterial.uniforms.uDirection.value.set(1 / this.bloomA.width, 0);
        this.renderer.setRenderTarget(this.bloomA);
        this.renderer.render(this.scene, this.camera);

        // 3) 纵向模糊。
        this.blurMaterial.uniforms.tInput.value = this.bloomA.texture;
        this.blurMaterial.uniforms.uExtract.value = 0;
        this.blurMaterial.uniforms.uDirection.value.set(0, 1 / this.bloomB.height);
        this.renderer.setRenderTarget(this.bloomB);
        this.renderer.render(this.scene, this.camera);

        // 4) Bloom 合成、色调映射、暗角和颗粒。
        this.quad.material = this.compositeMaterial;
        this.renderer.setRenderTarget(null);
        this.renderer.render(this.scene, this.camera);

        this.frameCount += 1;
        if (!this.ready) {
            this.ready = true;
            this.onReady?.();
        }
        if (!this.reduceMotion.matches) this.measureFPS(timeMs);
    }

    getDebugInfo() {
        return {
            frames: this.frameCount,
            fps: Math.round(this.fps),
            resolution: [this.renderWidth || 0, this.renderHeight || 0],
            scale: Number((this.effectiveScale || 0).toFixed(2)),
            reducedMotion: this.reduceMotion.matches,
        };
    }
}
