// Suggerimenti casuali con anteprima. I titoli arrivano da _includes/suggest.html;
// copertine, trame ed estratti audio si cercano al clic su servizi pubblici senza chiave:
// film: Wikipedia; serie: TVmaze, poi Wikipedia; musica: iTunes, poi MusicBrainz.
(() => {
    const section = document.getElementById('suggest');
    const card = document.getElementById('suggestion');
    // L'ultimo elemento è un null messo dal template per chiudere la lista
    const items = JSON.parse(document.getElementById('suggestData').textContent).filter(Boolean);
    let last = null;
    let pending = null;

    async function getJSON(url, signal) {
        const response = await fetch(url, { signal });
        if (!response.ok) throw new Error(`${response.status} ${url}`);
        return response.json();
    }

    const imdbId = item => item.url.match(/tt\d+/)[0];

    async function fromWikipedia(item, signal) {
        const query = `SELECT ?a WHERE { ?i wdt:P345 "${imdbId(item)}". ?a schema:about ?i; schema:isPartOf <https://en.wikipedia.org/> }`;
        const found = await getJSON(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(query)}`, signal);
        const article = found.results.bindings[0]?.a.value;
        if (!article) return null;
        const name = article.split('/wiki/')[1].replaceAll('/', '%2F');
        const page = await getJSON(`https://en.wikipedia.org/api/rest_v1/page/summary/${name}`, signal);
        return { image: page.thumbnail?.source, text: page.extract, source: 'Wikipedia', link: article };
    }

    async function fromTVmaze(item, signal) {
        const show = await getJSON(`https://api.tvmaze.com/lookup/shows?imdb=${imdbId(item)}`, signal);
        const text = new DOMParser().parseFromString(show.summary ?? '', 'text/html').body.textContent;
        return { image: show.image?.medium, text, source: 'TVmaze', link: show.url };
    }

    // RYM scrive i nomi non latini come "寺田創一 [Soichi Terada]": si cerca la forma latina.
    // Di "Lato A / Lato B" (o "Artista 1 / Artista 2") si cerca solo il primo.
    function searchable(name) {
        return name.split(' / ')[0].replace(/([^[\]&]+?)\s*\[([^\]]+)\]/g,
            (_, main, bracket) => (/\p{Script=Latin}/u.test(main) ? main : ` ${bracket}`)).trim();
    }

    const normalize = name => name.normalize('NFKD').toLowerCase()
        .replace(/\s*[([].*?[)\]]/g, '').replace(/ - (ep|single)$/, '').replace(/ ep$/, '')
        .replace(/&/g, ' and ').replace(/['’‘\p{M}]/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ')
        .trim().replace(/^the /, '');

    // Uguali, oppure uno è l'inizio dell'altro a parole intere ("Veteran: Director's Cut")
    function sameTitle(a, b) {
        [a, b] = [normalize(a), normalize(b)];
        return a && b && (`${a} `.startsWith(`${b} `) || `${b} `.startsWith(`${a} `));
    }

    function sameArtist(a, b) {
        [a, b] = [` ${normalize(a)} `, ` ${normalize(b)} `];
        return a.trim() && b.trim() && (a.includes(b) || b.includes(a));
    }

    async function fromITunes(country, item, signal) {
        const [title, artist] = [searchable(item.title), searchable(item.by)];
        const params = new URLSearchParams({
            term: `${artist} ${title}`, media: 'music', limit: 10, country,
            entity: item.kind === 'album' ? 'album' : 'song',
        });
        const { results } = await getJSON(`https://itunes.apple.com/search?${params}`, signal);
        const match = results.find(r => sameArtist(r.artistName, artist)
            && sameTitle(r.trackName ?? r.collectionName, title));
        return match && {
            image: match.artworkUrl100?.replace('100x100', '300x300'), audio: match.previewUrl,
            source: 'Apple Music', link: match.trackViewUrl ?? match.collectionViewUrl,
        };
    }

    async function fromMusicBrainz(item, signal) {
        const [title, artist] = [searchable(item.title), searchable(item.by)];
        const quote = text => `"${text.replace(/["\\]/g, ' ')}"`;
        const params = new URLSearchParams({
            query: `releasegroup:${quote(title)} AND artist:${quote(artist)}`, limit: 5, fmt: 'json',
        });
        const found = await getJSON(`https://musicbrainz.org/ws/2/release-group?${params}`, signal);
        const match = found['release-groups'].find(r => sameTitle(r.title, title));
        return match && {
            image: `https://coverartarchive.org/release-group/${match.id}/front-250`,
            source: 'MusicBrainz', link: `https://musicbrainz.org/release-group/${match.id}`,
        };
    }

    // Lo store italiano ha dischi che in quello americano mancano
    const music = [fromITunes.bind(null, 'US'), fromITunes.bind(null, 'IT'), fromMusicBrainz];
    const sources = {
        film: [fromWikipedia],
        series: [fromTVmaze, fromWikipedia],
        album: music,
        song: music,
    };

    function loadImage(src, signal) {
        return new Promise(resolve => {
            const image = new Image();
            image.alt = '';
            image.crossOrigin = 'anonymous'; // niente cookie da terzi (Wikimedia ne imposta uno)
            image.referrerPolicy = 'no-referrer';
            image.onload = () => resolve(image);
            image.onerror = () => resolve(null);
            signal.addEventListener('abort', () => resolve(null));
            image.src = src.replace(/^http:/, 'https:');
        });
    }

    // Prima fonte con un'immagine; altrimenti la prima con almeno testo o audio
    async function findPreview(item, signal) {
        let partial = null;
        for (const source of sources[item.kind]) {
            try {
                const preview = await source(item, signal);
                if (!preview) continue;
                preview.picture = preview.image ? await loadImage(preview.image, signal) : null;
                if (preview.picture) return { ...preview, text: preview.text || partial?.text };
                if (preview.text || preview.audio) partial ??= preview;
            } catch (error) {
                if (signal.aborted) throw error;
            }
        }
        return partial;
    }

    function element(tag, props = {}, ...children) {
        const node = Object.assign(document.createElement(tag), props);
        node.append(...children);
        return node;
    }

    function shorten(text, max = 280) {
        text = text.trim();
        return text.length <= max ? text : `${text.slice(0, text.lastIndexOf(' ', max))}…`;
    }

    async function show(item) {
        pending?.abort();
        const request = pending = new AbortController();
        const timeout = setTimeout(() => request.abort(), 12000);

        const cover = element('div', { className: 'cover loading' });
        const body = element('div', {},
            element('h3', {}, element('a', { href: item.url, textContent: item.title })),
            element('p', { className: 'quiet', textContent: `${item.by}, ${item.rating}` }));
        card.className = '';
        card.hidden = false;
        card.replaceChildren(cover, body);

        const preview = await findPreview(item, request.signal).catch(() => null);
        clearTimeout(timeout);
        if (pending !== request) return; // nel frattempo è stato chiesto un altro titolo

        cover.classList.remove('loading');
        if (preview?.picture) cover.append(preview.picture);
        else card.className = 'plain';
        if (!preview) return;
        if (preview.text) body.append(element('p', { textContent: shorten(preview.text) }));
        if (preview.audio) {
            const audio = element('audio', { controls: true, preload: 'none', src: preview.audio });
            audio.setAttribute('aria-label', `Preview of ${item.title}`);
            body.append(audio);
        }
        body.append(element('p', { className: 'quiet' }, 'Preview from ',
            element('a', { href: preview.link, textContent: preview.source })));
    }

    section.querySelectorAll('button').forEach(button => {
        const pool = items.filter(item => item.kind === button.dataset.kind);
        button.hidden = pool.length === 0;
        button.addEventListener('click', () => {
            // Evita di riproporre subito lo stesso titolo, se ce ne sono altri
            const others = pool.filter(item => item !== last);
            const choices = others.length ? others : pool;
            last = choices[Math.floor(Math.random() * choices.length)];
            show(last);
        });
    });
    section.hidden = items.length === 0;
})();
