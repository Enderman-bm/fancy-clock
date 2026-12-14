/* ================================================================
   luonnotar/viewer.js —— 月灵 · 努昂诺塔 三维场景
   参考 Kimi_努昂诺塔 项目的模型处理方式：
   GLB 原模型 + RoomEnvironment 环境光 + 冷月主光 + 蓝紫补光，
   只保留月灵本体与环绕光环，悬浮呼吸动画由 three.js 驱动。
   ================================================================ */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const BASE_Y = 3.15;
const MODEL_HEIGHT = 5.15;

function makeGlowTexture() {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, 'rgba(255,255,255,0.9)');
    gradient.addColorStop(0.22, 'rgba(205,225,255,0.42)');
    gradient.addColorStop(0.56, 'rgba(140,175,255,0.12)');
    gradient.addColorStop(1, 'rgba(120,155,240,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

function fail(stage, message) {
    stage.classList.add('is-failed');
    const hint = stage.querySelector('.luonnotar-poster-hint');
    if (hint) hint.textContent = message;
}

export function createViewer({ stage, mount }) {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let renderer;

    try {
        renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance',
        });
    } catch (error) {
        fail(stage, '月光暂时隐匿');
        throw error;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.85;
    renderer.domElement.setAttribute('aria-hidden', 'true');
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 90);
    camera.position.set(0, 3.6, 12.5);

    // 与参考项目一致的室内环境贴图，让月白的 PBR 材质有柔和反射
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const environment = pmrem.fromScene(room, 0.04);
    scene.environment = environment.texture;
    scene.environmentIntensity = 0.56;
    room.dispose?.();
    pmrem.dispose();

    scene.add(new THREE.HemisphereLight(0xcddfff, 0x141d33, 1.2));

    const keyLight = new THREE.DirectionalLight(0xfff1cd, 1.85);
    keyLight.position.set(-4.5, 9, 7);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x8ab4ff, 1.25);
    fillLight.position.set(6, 5, -3);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x9fe8e4, 0.72);
    rimLight.position.set(-7, 2.4, -5);
    scene.add(rimLight);

    const bounceLight = new THREE.DirectionalLight(0x5c7bd6, 0.48);
    bounceLight.position.set(0, -4, 4);
    scene.add(bounceLight);

    // ---- 月灵背后的柔光 ----
    const glowTexture = makeGlowTexture();
    const aura = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture,
        color: 0x9fc0ff,
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
    }));
    aura.position.set(0, BASE_Y, -2.4);
    aura.scale.set(9.5, 9.5, 1);
    scene.add(aura);

    // ---- 月灵脚下的月环（贴近地面的魔法阵，不干扰时钟）----
    const ringGroup = new THREE.Group();
    ringGroup.position.y = 0.48;
    scene.add(ringGroup);
    const rings = [];
    [
        { radius: 1.42, tilt: 1.44, color: 0xcfe0ff, opacity: 0.2, speed: 0.16, phase: 0 },
        { radius: 1.94, tilt: 1.5, color: 0xf2dfae, opacity: 0.1, speed: -0.1, phase: 1.7 },
    ].forEach((config, index) => {
        const geometry = new THREE.TorusGeometry(config.radius, 0.007 + index * 0.002, 6, 160);
        const material = new THREE.MeshBasicMaterial({
            color: config.color,
            transparent: true,
            opacity: config.opacity,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.rotation.x = config.tilt;
        ringGroup.add(mesh);
        rings.push({ mesh, config });
    });

    let modelRoot = null;
    let modelReady = false;
    let active = false;
    let elapsed = 0;
    let resizeTimer = 0;
    const clock = new THREE.Clock();

    function fitCamera() {
        if (!modelRoot) return;
        const box = new THREE.Box3().setFromObject(modelRoot);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const vFov = THREE.MathUtils.degToRad(camera.fov);
        const margin = 0.46;
        const fitHeight = (size.y * 0.5 + margin) / Math.tan(vFov * 0.5);
        const fitWidth = (size.x * 0.5 + margin) / (Math.tan(vFov * 0.5) * Math.max(camera.aspect, 0.3));
        const distance = Math.max(fitHeight, fitWidth) * 1.03;
        const sideOffset = window.innerWidth > 980 ? 0.7 : 0;
        camera.position.set(0, center.y + 0.38, distance);
        camera.lookAt(sideOffset, center.y + 0.1, 0);
        camera.updateProjectionMatrix();
    }

    function resize() {
        const width = Math.max(1, mount.clientWidth || stage.clientWidth || window.innerWidth);
        const height = Math.max(1, mount.clientHeight || stage.clientHeight || window.innerHeight);
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        fitCamera();
        if (active) renderer.render(scene, camera);
    }

    function sample(t) {
        if (modelRoot) {
            const bob = reduceMotion ? 0 : Math.sin(t * 0.85) * 0.1;
            modelRoot.position.y = BASE_Y + bob;
            modelRoot.rotation.z = reduceMotion ? 0 : Math.sin(t * 0.62) * 0.011;
            modelRoot.rotation.y = reduceMotion ? 0 : Math.sin(t * 0.4) * 0.035;
        }

        rings.forEach(({ mesh, config }) => {
            mesh.rotation.x = config.tilt + Math.sin(t * 0.42 + config.phase) * 0.022;
            mesh.rotation.z = Math.sin(t * 0.3 + config.phase) * 0.028;
            mesh.material.opacity = config.opacity * (0.72 + 0.28 * Math.sin(t * 0.8 + config.phase));
        });

        aura.material.opacity = 0.18 + (reduceMotion ? 0 : 0.05 * Math.sin(t * 0.7));
    }

    function loop() {
        const dt = Math.min(clock.getDelta(), 0.1);
        if (!reduceMotion) elapsed += dt;
        sample(elapsed);
        renderer.render(scene, camera);
    }

    function updateLoop() {
        if (active && modelReady && !document.hidden) {
            clock.getDelta();
            renderer.setAnimationLoop(loop);
        } else {
            renderer.setAnimationLoop(null);
        }
    }

    const loader = new GLTFLoader();
    loader.load('./assets/luonnotar.glb', (gltf) => {
        const wrapper = new THREE.Group();
        const model = gltf.scene;

        // 参考项目的朝向修正与按包围盒等比缩放
        model.rotation.y = -Math.PI / 2;
        model.updateMatrixWorld(true);
        const bounds = new THREE.Box3().setFromObject(model);
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        const scale = MODEL_HEIGHT / Math.max(size.y, 0.0001);
        model.scale.setScalar(scale);
        model.position.copy(center).multiplyScalar(-scale);

        model.traverse((child) => {
            if (!child.isMesh) return;
            child.frustumCulled = false;
            const materials = Array.isArray(child.material) ? child.material : [child.material];
            materials.forEach((material) => {
                if (!material) return;
                if ('envMapIntensity' in material) material.envMapIntensity = 0.7;
                if ('roughness' in material) {
                    material.roughness = Math.max(material.roughness ?? 0.5, 0.46);
                }
            });
        });

        wrapper.add(model);
        wrapper.position.y = BASE_Y;
        scene.add(wrapper);
        modelRoot = wrapper;
        modelReady = true;

        resize();
        sample(elapsed);
        stage.classList.add('is-ready');
        updateLoop();
    }, undefined, (error) => {
        console.warn('[努昂诺塔] 模型加载失败：', error);
        fail(stage, '月光暂时隐匿');
    });

    const observer = new ResizeObserver(() => {
        clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(resize, 60);
    });
    observer.observe(mount);

    document.addEventListener('visibilitychange', updateLoop);

    resize();

    return {
        setActive(next) {
            active = Boolean(next);
            updateLoop();
            if (active && modelReady) {
                sample(elapsed);
                renderer.render(scene, camera);
            }
        },
        resize,
        getState: () => ({
            active,
            modelReady,
            elapsed: Number(elapsed.toFixed(2)),
            canvas: [renderer.domElement.width, renderer.domElement.height],
            contextLost: renderer.getContext().isContextLost(),
        }),
    };
}
