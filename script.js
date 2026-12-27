// Sfondo generativo: ogni formula dà un intero per cella, disegnata se > 4.
const patterns = [
    { label: '(x ^ y) % 9', f: (x, y) => (x ^ y) % 9 },
    { label: '((x - 128) * 64) % (y - 128)', f: (x, y) => ((x - 128) * 64) % ((y - 128) || 1) },
    { label: '(x | y) % 17', f: (x, y) => (x | y) % 17 },
    { label: '(x * 64) % y', f: (x, y) => (x * 64) % (y || 1) },
    { label: '(x * y) & 24', f: (x, y) => (x * y) & 24 },
];

const scale = 4;
const canvas = document.getElementById('bgCanvas');
const ctx = canvas.getContext('2d');
const formula = document.getElementById('bgFormula');
const darkMode = window.matchMedia('(prefers-color-scheme: dark)');
const random = n => Math.floor(Math.random() * n);

let current = random(patterns.length);
let offsetX = random(1000);
let offsetY = random(1000);

function draw() {
    // Impostare le dimensioni azzera anche il canvas
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--pattern');
    const { label, f } = patterns[current];
    for (let x = 0; x < canvas.width; x += scale) {
        for (let y = 0; y < canvas.height; y += scale) {
            if (f(x + offsetX, y + offsetY) > 4) ctx.fillRect(x, y, scale, scale);
        }
    }
    formula.textContent = label;
}

document.getElementById('bgNext').addEventListener('click', () => {
    // Sempre una formula diversa da quella attuale
    current = (current + 1 + random(patterns.length - 1)) % patterns.length;
    offsetX = random(1000);
    offsetY = random(1000);
    draw();
});

window.addEventListener('resize', () => requestAnimationFrame(draw));
darkMode.addEventListener('change', draw);
document.getElementById('bgInfo').hidden = false;
draw();

// Suggerimenti casuali (solo nelle pagine che includono suggest.html)
const suggest = document.getElementById('suggest');
if (suggest) {
    // L'ultimo elemento è un null messo dal template per chiudere la lista
    const items = JSON.parse(document.getElementById('suggestData').textContent).filter(Boolean);
    const output = document.getElementById('suggestion');
    let last = null;

    suggest.querySelectorAll('button').forEach(button => {
        const pool = items.filter(item => item.kind === button.dataset.kind);
        button.hidden = pool.length === 0;
        button.addEventListener('click', () => {
            // Evita di riproporre subito lo stesso titolo, se ce ne sono altri
            const others = pool.filter(item => item !== last);
            const choices = others.length ? others : pool;
            last = choices[random(choices.length)];

            const title = document.createElement(last.url ? 'a' : 'strong');
            title.textContent = last.title;
            if (last.url) title.href = last.url;
            const details = document.createElement('span');
            details.className = 'quiet';
            details.textContent = ` ${[last.by, last.rating].filter(Boolean).join(', ')}`;
            output.replaceChildren(title, details);
        });
    });
    suggest.hidden = items.length === 0;
}
