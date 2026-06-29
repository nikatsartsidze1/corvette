// ===== Header scroll effect =====
const mainHeader = document.getElementById('main-header');
window.addEventListener('scroll', () => {
    if (window.scrollY > 80) {
        mainHeader.classList.add('scrolled');
    } else {
        mainHeader.classList.remove('scrolled');
    }
});

// ===== Burger menu =====
const burgerIcon = document.getElementById('burger-icon');
const navMenu = document.getElementById('nav-menu');

burgerIcon.addEventListener('click', () => {
    navMenu.classList.toggle('nav-active');
});

const cookieBanner = document.getElementById('cookie-banner');
const acceptCookies = document.getElementById('accept-cookies');

if (!localStorage.getItem('cookiesAccepted')) {
    cookieBanner.classList.remove('hidden');
}

acceptCookies.addEventListener('click', () => {
    localStorage.setItem('cookiesAccepted', 'true');
    cookieBanner.classList.add('hidden');
});

async function getWeather() {
    const weatherData = document.getElementById('weather-data');
    try {
        const response = await fetch('https://api.open-meteo.com/v1/forecast?latitude=41.69&longitude=44.83&current_weather=true');
        const data = await response.json();
        weatherData.innerHTML = `<p>Local Track Temp: ${data.current_weather.temperature}°C</p>`;
    } catch (error) {
        weatherData.innerHTML = `<p>Track data currently unavailable</p>`;
    }
}
getWeather();

const form = document.getElementById('booking-form');
const togglePassword = document.getElementById('toggle-password');
const passwordInput = document.getElementById('password');
const formMessage = document.getElementById('form-message');

togglePassword.addEventListener('click', () => {
    const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
    passwordInput.setAttribute('type', type);
});

form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('name').value;
    const email = document.getElementById('email').value;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (name.trim() === '' || !emailRegex.test(email) || passwordInput.value.trim() === '') {
        formMessage.textContent = 'Please complete all fields with a valid email.';
        formMessage.style.color = '#ff4d4d';
    } else {
        formMessage.textContent = 'Test drive booked successfully.';
        formMessage.style.color = '#f5f5f5';
        form.reset();
    }
});

// ===== Scroll Reveal Animation for C2 Stingray =====
const c2Image = document.querySelector('.c2-container img');
if (c2Image) {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('reveal-active');
            } else {
                entry.target.classList.remove('reveal-active');
            }
        });
    }, { threshold: 0.15 });

    observer.observe(c2Image);
}

const canvas = document.getElementById('corvette-3d-canvas');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });

renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;

// === Procedural studio HDRI environment for PBR reflections ===
const pmremGenerator = new THREE.PMREMGenerator(renderer);
pmremGenerator.compileEquirectangularShader();

const envScene = new THREE.Scene();

// Sky dome: warm-to-cool gradient (simulates studio cyclorama)
const skyGeo = new THREE.SphereGeometry(50, 64, 32);
const skyColors = [];
const skyPos = skyGeo.getAttribute('position');
for (let i = 0; i < skyPos.count; i++) {
    const y = skyPos.getY(i);
    const t = (y / 50 + 1) / 2; // 0=bottom, 1=top
    // Dark floor → warm mid → cool sky
    const r = 0.08 + t * 0.25;
    const g = 0.08 + t * 0.28;
    const b = 0.10 + t * 0.35;
    skyColors.push(r, g, b);
}
skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(skyColors, 3));
envScene.add(new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({
    vertexColors: true, side: THREE.BackSide
})));

// Studio softbox panels (white rectangles at specific positions)
const softboxMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });

// Key light panel (top-right)
const key = new THREE.Mesh(new THREE.PlaneGeometry(15, 8), softboxMat);
key.position.set(20, 25, 10);
key.lookAt(0, 0, 0);
envScene.add(key);

// Fill panel (left)
const fill = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), softboxMat);
fill.position.set(-25, 15, -5);
fill.lookAt(0, 0, 0);
envScene.add(fill);

// Rim/back panel
const rim = new THREE.Mesh(new THREE.PlaneGeometry(20, 8), softboxMat);
rim.position.set(0, 20, -30);
rim.lookAt(0, 0, 0);
envScene.add(rim);

// Top panel
const topPanel = new THREE.Mesh(new THREE.PlaneGeometry(30, 15), softboxMat);
topPanel.position.set(0, 40, 0);
topPanel.lookAt(0, 0, 0);
envScene.add(topPanel);

// Ground reflection (subtle warm)
const groundRefl = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.MeshBasicMaterial({ color: 0x222222, side: THREE.DoubleSide })
);
groundRefl.position.set(0, -10, 0);
groundRefl.rotation.x = -Math.PI / 2;
envScene.add(groundRefl);

const envMap = pmremGenerator.fromScene(envScene, 0.04).texture;
scene.environment = envMap;
pmremGenerator.dispose();

// === Balanced scene lighting ===
const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
scene.add(ambientLight);

// Key light (warm white, from top-right-front)
const keyLight = new THREE.DirectionalLight(0xffeedd, 2.5);
keyLight.position.set(8, 12, 10);
scene.add(keyLight);

// Fill light (cool, from left)
const fillLight = new THREE.DirectionalLight(0xccddff, 1.2);
fillLight.position.set(-8, 5, -3);
scene.add(fillLight);

// Rim light (behind, for edge highlights)
const rimLight = new THREE.DirectionalLight(0xffffff, 1.5);
rimLight.position.set(0, 6, -12);
scene.add(rimLight);

// === Load model ===
let carModel;
const loader = new THREE.GLTFLoader();
loader.setPath('3dmodels/');

loader.load('corvette_c2_stingray.glb', function(gltf) {
    carModel = gltf.scene;

    // Debug: log all mesh and material info
    console.log('=== Model Structure ===');
    carModel.traverse(function(child) {
        if (child.isMesh) {
            const m = child.material;
            console.log(
                'Mesh:', child.name,
                '| Mat:', m.name,
                '| Color:', m.color ? '#' + m.color.getHexString() : '-',
                '| Metal:', m.metalness,
                '| Rough:', m.roughness,
                '| Map:', m.map ? 'yes' : 'no',
                '| Transparent:', m.transparent,
                '| Opacity:', m.opacity
            );
        }
    });

    // Fix materials
    carModel.traverse(function(child) {
        if (child.isMesh && child.material) {
            const mat = child.material;
            const id = ((mat.name || '') + ' ' + (child.name || '')).toLowerCase();
            const isGlass = id.includes('glass') || id.includes('window') || id.includes('windshield');

            // --- Fix transparency (X-ray issue) ---
            if (!isGlass) {
                mat.transparent = false;
                mat.opacity = 1.0;
                mat.depthWrite = true;
                mat.alphaTest = 0;
            } else {
                mat.transparent = true;
                mat.opacity = 0.35;
                mat.depthWrite = true;
                mat.side = THREE.DoubleSide;
                mat.envMapIntensity = 3.0;
            }

            // --- Environment map for PBR reflections ---
            mat.envMap = envMap;
            if (!isGlass) {
                mat.envMapIntensity = 1.5;
            }

            mat.needsUpdate = true;
        }
    });

    // Calculate bounding box and size
    const box = new THREE.Box3().setFromObject(carModel);
    const size = box.getSize(new THREE.Vector3());

    // Normalize model size to 24 units
    const maxDim = Math.max(size.x, size.y, size.z);
    const scale = 24 / maxDim;
    carModel.scale.set(scale, scale, scale);

    // Center at origin
    const boxScaled = new THREE.Box3().setFromObject(carModel);
    const center = boxScaled.getCenter(new THREE.Vector3());
    carModel.position.x -= center.x;
    carModel.position.y -= center.y + 1.0;
    carModel.position.z -= center.z;

    scene.add(carModel);
}, undefined, function(error) {
    console.error('Error loading 3D model:', error);
});

// === Camera position ===
camera.position.set(0, 3, 18);
camera.lookAt(0, 0, 0);

// === OrbitControls for interactive 360° rotation ===
const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.rotateSpeed = 0.8;
controls.enableZoom = true;
controls.minDistance = 8;
controls.maxDistance = 30;
controls.enablePan = false;
controls.target.set(0, 0, 0);

// Auto-rotation
controls.autoRotate = true;
controls.autoRotateSpeed = 1.5; // gentle continuous spin

controls.update();

// === Animation loop ===
function animate() {
    requestAnimationFrame(animate);
    controls.update(); // required for damping & auto-rotate
    renderer.render(scene, camera);
}
animate();

if (window.location.protocol === 'file:') {
    alert("გთხოვთ საიტი გაუშვათ ლოკალური სერვერით (მაგ. Live Server), წინააღმდეგ შემთხვევაში 3D მოდელი არ ჩაიტვირთება უსაფრთხოების წესების გამო.");
}

// === Responsive resize ===
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});