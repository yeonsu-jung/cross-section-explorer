let manifest = null;
let data = null;
let currentSliceIndex = 0;
let charts = {};

const elements = {
    canvas: document.getElementById('cross-section-canvas'),
    slider: document.getElementById('z-slider'),
    zValue: document.getElementById('z-value'),
    rodCount: document.getElementById('rod-count'),
    orderParam: document.getElementById('order-param'),
    nSelect: document.getElementById('n-select'),
    arSelect: document.getElementById('ar-select'),
    miniChart: document.getElementById('s-mini-chart')
};

const ctx = elements.canvas.getContext('2d');
const miniCtx = elements.miniChart.getContext('2d');
let miniChartData = [];

async function init() {
    try {
        const response = await fetch('data/manifest.json');
        manifest = await response.json();

        setupSelectors();
        // Load first available by default
        loadConfig(manifest[0].n, manifest[0].ar);
    } catch (err) {
        console.error("Error loading manifest:", err);
    }
}

function setupSelectors() {
    const ns = [...new Set(manifest.map(m => m.n))].sort((a, b) => a - b);

    elements.nSelect.innerHTML = ns.map(n => `<option value="${n}">N = ${n}</option>`).join('');

    elements.nSelect.addEventListener('change', () => {
        updateAROptions(parseInt(elements.nSelect.value));
        const firstAR = elements.arSelect.value;
        loadConfig(parseInt(elements.nSelect.value), parseInt(firstAR));
    });

    elements.arSelect.addEventListener('change', () => {
        loadConfig(parseInt(elements.nSelect.value), parseInt(elements.arSelect.value));
    });

    updateAROptions(ns[0]);
}

function updateAROptions(n) {
    const ars = manifest.filter(m => m.n === n).map(m => m.ar).sort((a, b) => a - b);
    elements.arSelect.innerHTML = ars.map(ar => `<option value="${ar}">AR = ${ar}</option>`).join('');
}

async function loadConfig(n, ar) {
    const config = manifest.find(m => m.n === n && m.ar === ar);
    if (!config) return;

    try {
        const response = await fetch(`data/${config.dataFile}`);
        data = await response.json();
        setupSlider();
        if (Object.keys(charts).length === 0) {
            setupCharts();
        }
        updateMiniChart();
        update(0);
    } catch (err) {
        console.error("Error loading config:", err);
    }
}

function setupSlider() {
    elements.slider.max = data.slices.length - 1;
    elements.slider.addEventListener('input', (e) => {
        update(parseInt(e.target.value));
    });
}

function update(index) {
    currentSliceIndex = index;
    const slice = data.slices[index];

    // Update textual info
    elements.zValue.textContent = slice.z.toFixed(4);
    elements.rodCount.textContent = slice.intersections.length;
    elements.orderParam.textContent = slice.stats.order_param.toFixed(4);

    renderCanvas(slice);
    updateCharts(slice.stats);
    renderMiniChart();
}

function updateMiniChart() {
    miniChartData = data.slices.map(s => s.stats.order_param);
    const rect = elements.miniChart.getBoundingClientRect();
    elements.miniChart.width = rect.width * 2;
    elements.miniChart.height = rect.height * 2;
}

function renderMiniChart() {
    const w = elements.miniChart.width;
    const h = elements.miniChart.height;
    const sw = w / 2;
    const sh = h / 2;

    miniCtx.save();
    miniCtx.setTransform(1, 0, 0, 1, 0, 0);
    miniCtx.clearRect(0, 0, w, h);
    miniCtx.scale(2, 2);

    if (miniChartData.length < 2) {
        miniCtx.restore();
        return;
    }

    const maxS = Math.max(...miniChartData, 0.1);
    const minS = Math.min(...miniChartData, 0);
    const range = (maxS - minS) || 1;

    // Draw path
    miniCtx.beginPath();
    miniCtx.strokeStyle = 'rgba(192, 132, 252, 0.8)';
    miniCtx.lineWidth = 1.5;
    miniCtx.lineJoin = 'round';

    miniChartData.forEach((s, i) => {
        const x = (i / (miniChartData.length - 1)) * sw;
        const y = sh - ((s - minS) / range) * sh * 0.7 - sh * 0.15;
        if (i === 0) miniCtx.moveTo(x, y);
        else miniCtx.lineTo(x, y);
    });
    miniCtx.stroke();

    // Draw indicator
    const curS = miniChartData[currentSliceIndex];
    const ix = (currentSliceIndex / (miniChartData.length - 1)) * sw;
    const iy = sh - ((curS - minS) / range) * sh * 0.7 - sh * 0.15;

    miniCtx.beginPath();
    miniCtx.fillStyle = '#fff';
    miniCtx.shadowBlur = 4;
    miniCtx.shadowColor = '#fff';
    miniCtx.arc(ix, iy, 3, 0, Math.PI * 2);
    miniCtx.fill();
    miniCtx.restore();
}

function renderCanvas(slice) {
    // Resize canvas to container
    const rect = elements.canvas.parentElement.getBoundingClientRect();
    elements.canvas.width = rect.width * 2;
    elements.canvas.height = rect.height * 2;
    ctx.scale(2, 2);

    ctx.clearRect(0, 0, rect.width, rect.height);

    // Calculate mapping: rods are around 0,0, world coords etc.
    // Let's find global bounds or just use a fixed scale
    const scale = Math.min(rect.width, rect.height) * 0.8;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    slice.intersections.forEach(inter => {
        ctx.save();
        ctx.translate(centerX + inter.center[0] * scale, centerY - inter.center[1] * scale); // Invert Y for screen
        ctx.rotate(-inter.angle_rad); // Canvas rotates clockwise, math is counter-clockwise

        ctx.beginPath();
        ctx.ellipse(0, 0, (inter.major / 2) * scale, (inter.minor / 2) * scale, 0, 0, 2 * Math.PI);

        if (inter.type === 'ellipse') {
            ctx.fillStyle = 'rgba(129, 140, 248, 0.4)';
            ctx.strokeStyle = 'rgba(129, 140, 248, 0.8)';
        } else {
            ctx.fillStyle = 'rgba(239, 68, 68, 0.4)';
            ctx.strokeStyle = 'rgba(239, 68, 68, 0.8)';
        }

        ctx.fill();
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
    });
}

function setupCharts() {
    const chartConfigs = [
        { id: 'major-chart', label: 'Major Axis', key: 'majors', color: '#818cf8' },
        { id: 'ecc-chart', label: 'Eccentricity', key: 'eccentricities', color: '#f87171' },
        { id: 'ar-chart', label: 'Aspect Ratio', key: 'ars', color: '#4ade80' },
        { id: 'angle-chart', label: 'Angle', key: 'angles', color: '#c084fc' }
    ];

    chartConfigs.forEach(conf => {
        const ctx = document.getElementById(conf.id).getContext('2d');
        charts[conf.id] = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: [],
                datasets: [{
                    label: conf.label,
                    data: [],
                    backgroundColor: conf.color,
                    borderRadius: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    x: {
                        grid: { display: false },
                        ticks: {
                            display: true,
                            color: 'rgba(255,255,255,0.5)',
                            font: { size: 9 },
                            maxRotation: 45,
                            autoSkip: true,
                            maxTicksLimit: 5
                        }
                    },
                    y: { grid: { color: 'rgba(255,255,255,0.05)' }, beginAtZero: true }
                }
            }
        });
    });
}

function updateCharts(stats) {
    const chartConfigs = [
        { id: 'major-chart', key: 'majors', globalKey: 'major' },
        { id: 'ecc-chart', key: 'eccentricities', globalKey: 'eccentricity' },
        { id: 'ar-chart', key: 'ars', globalKey: 'aspect_ratio' },
        { id: 'angle-chart', key: 'angles', globalKey: 'angle' }
    ];

    chartConfigs.forEach(conf => {
        const values = stats[conf.key];
        const bounds = data.metadata.global_bounds ? data.metadata.global_bounds[conf.globalKey] : null;
        const bins = createHistogram(values, 50, bounds);

        charts[conf.id].data.labels = bins.labels;
        charts[conf.id].data.datasets[0].data = bins.counts;
        charts[conf.id].update('none');
    });
}

function createHistogram(values, numBins, bounds = null) {
    if (values.length === 0) return { labels: [], counts: [] };

    let min = bounds ? bounds[0] : Math.min(...values);
    let max = bounds ? bounds[1] : Math.max(...values);

    // Handle edge case where all values are the same
    if (Math.abs(max - min) < 1e-9) {
        min -= 0.1 * Math.abs(min || 1.0);
        max += 0.1 * Math.abs(max || 1.0);
    }

    const binSize = (max - min) / numBins;
    const counts = new Array(numBins).fill(0);

    values.forEach(v => {
        let bin = Math.floor((v - min) / binSize);
        if (bin >= numBins) bin = numBins - 1;
        if (bin < 0) bin = 0;
        counts[bin]++;
    });

    const labels = Array.from({ length: numBins }, (_, i) => (min + i * binSize).toFixed(3));
    return { labels, counts };
}

window.addEventListener('resize', () => {
    if (data) update(currentSliceIndex);
});

init();
