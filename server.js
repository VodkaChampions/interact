const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const port = process.env.PORT || 5000;

app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', '*');
  next();
});

app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

const ITEMS_FILE = path.join(__dirname, 'data', 'tunnel_items.json');
const LEADERSHIP_FILE = path.join(__dirname, 'data', 'leadership.json');
const PROJECTS_FILE = path.join(__dirname, 'data', 'projects.json');
const GALLERY_FILE = path.join(__dirname, 'data', 'gallery.json');
const GALLERY_DIR = path.join(__dirname, 'static', 'gallery');
const GALLERY_IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif']);
const GALLERY_MIME_TO_EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/avif': '.avif'
};

function readJsonFile(filePath, fallback) {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
  } catch (err) {
    console.error(`Error reading ${path.basename(filePath)}:`, err);
  }
  return fallback;
}

function getTunnelItems() {
  return readJsonFile(ITEMS_FILE, []);
}

function getLeadershipData() {
  return readJsonFile(LEADERSHIP_FILE, {
    term: 'Executive Board',
    intro: 'Student leaders guiding weekly assemblies and service initiatives at BDU STEM Center.',
    members: []
  });
}

function getProjectsGalleryData() {
  return readJsonFile(PROJECTS_FILE, { projects: [] });
}

function humanizeFilename(filename) {
  return path.basename(filename, path.extname(filename))
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase()) || 'Club Photograph';
}

function getGalleryManifest() {
  return readJsonFile(GALLERY_FILE, { items: [] });
}

function saveGalleryManifest(items) {
  try {
    fs.writeFileSync(GALLERY_FILE, JSON.stringify({
      _howToUpdate: 'Drop image files into static/gallery/ or upload directly from /gallery. Optional metadata (title, caption, category) is stored below.',
      items
    }, null, 2), 'utf8');
    return true;
  } catch (err) {
    console.error('Error saving gallery manifest:', err);
    return false;
  }
}

function getGalleryItems() {
  fs.mkdirSync(GALLERY_DIR, { recursive: true });
  const manifest = getGalleryManifest();
  const configured = Array.isArray(manifest.items) ? manifest.items : [];
  const seenSrcs = new Set();
  const resolved = [];

  for (const entry of configured) {
    const src = typeof entry.src === 'string' ? entry.src.trim() : '';
    if (!src.startsWith('/static/')) continue;
    const diskPath = path.resolve(__dirname, src.replace(/^\//, ''));
    const staticRoot = path.resolve(__dirname, 'static') + path.sep;
    if (!diskPath.startsWith(staticRoot) || !fs.existsSync(diskPath)) continue;
    seenSrcs.add(src);
    resolved.push({
      id: entry.id || `gal-${resolved.length + 1}`,
      src,
      title: (entry.title || '').trim(),
      caption: (entry.caption || '').trim(),
      category: (entry.category || 'events').trim().toLowerCase(),
      categoryLabel: (entry.categoryLabel || entry.category || 'Events').trim(),
      addedAt: entry.addedAt || ''
    });
  }

  let diskFiles = [];
  try {
    diskFiles = fs.readdirSync(GALLERY_DIR)
      .filter((name) => GALLERY_IMAGE_EXTS.has(path.extname(name).toLowerCase()))
      .map((name) => {
        const full = path.join(GALLERY_DIR, name);
        const stat = fs.statSync(full);
        return { name, mtimeMs: stat.mtimeMs };
      })
      .sort((a, b) => b.mtimeMs - a.mtimeMs);
  } catch (err) {
    console.error('Error scanning gallery directory:', err);
  }

  for (const file of diskFiles) {
    const src = `/static/gallery/${file.name}`;
    if (seenSrcs.has(src)) continue;
    resolved.push({
      id: `disk-${file.name}`,
      src,
      title: humanizeFilename(file.name),
      caption: '',
      category: 'events',
      categoryLabel: 'Events',
      addedAt: new Date(file.mtimeMs).toISOString()
    });
  }

  return resolved;
}

function saveTunnelItems(items) {
  try {
    fs.writeFileSync(ITEMS_FILE, JSON.stringify(items, null, 2), 'utf8');
    return true;
  } catch (err) {
    console.error('Error saving tunnel items:', err);
    return false;
  }
}

const clubData = {
  name: 'Interact Club of BDU STEM Center',
  shortName: 'Interact BDU STEM',
  location: 'Bahir Dar, Ethiopia',
  motto: 'Service Above Self',
  sponsor: 'Rotary Club of Bahir Dar',
  about: {
    statement: 'High school students at the Bahir Dar University STEM Center turning shared purpose into quiet, lasting change.',
    story: 'Guided by the Rotary Club of Bahir Dar, students in Grades 9–12 gather weekly to listen locally and act together.',
    mission: 'Empower young leaders to serve Bahir Dar with empathy and initiative.',
    vision: 'A thoughtful youth generation shaping positive change across Ethiopia.',
    pillars: [
      {
        num: '01',
        label: 'Youth Leadership',
        meta: 'Grades 9–12 · BDU STEM Center',
        detail: 'Student-led assemblies where ideas become shared community action.'
      },
      {
        num: '02',
        label: 'Rotary Mentorship',
        meta: 'Rotary Family · Bahir Dar',
        detail: 'Backed by local Rotarians linking student initiative to a global family.'
      },
      {
        num: '03',
        label: 'Service Above Self',
        meta: 'Bahir Dar, Ethiopia',
        detail: 'Every effort begins by showing up for our neighbors and our lake.'
      }
    ],
    metrics: [
      { val: '0', label: 'Active High School Members' },
      { val: '0', label: 'Community Service Projects' },
      { val: '0', label: 'Youth Leadership Initiatives' },
      { val: '0', label: 'Global Rotary Family' }
    ]
  },
  projects: [
    { num: '', tag: '', title: '', desc: '', tech: [], impact: '' },
    { num: '', tag: '', title: '', desc: '', tech: [], impact: '' },
    { num: '', tag: '', title: '', desc: '', tech: [], impact: '' },
    { num: '', tag: '', title: '', desc: '', tech: [], impact: '' }
  ],
  focusTracks: [
    {
      num: '01',
      tag: 'Service',
      title: 'Community Service',
      desc: 'Organize meaningful initiatives that address community needs.',
      ctaDetail: 'Students identify neighborhood priorities around Bahir Dar and organize service efforts together with members of the Rotary Club of Bahir Dar.'
    },
    {
      num: '02',
      tag: 'Leadership',
      title: 'Leadership Development',
      desc: 'Help students develop confidence, teamwork, communication, and decision-making skills.',
      ctaDetail: 'Through Saturday assemblies and student-led planning circles, members practice communication, teamwork, confidence, and thoughtful decision-making.'
    },
    {
      num: '03',
      tag: 'Global',
      title: 'International Connections',
      desc: 'Build friendships and collaborate with Interactors beyond our local community.',
      ctaDetail: 'Connected with Interact clubs beyond Bahir Dar, members build friendships, share perspectives, and collaborate across communities.'
    },
    {
      num: '04',
      tag: 'Fellowship',
      title: 'Club Activities & Fellowship',
      desc: 'Create engaging experiences, interactive games, events, and opportunities for members to connect and have fun.',
      ctaDetail: 'Alongside service initiatives, club gatherings feature interactive games, events, and shared experiences where members connect and have fun.'
    }
  ],
  contact: {
    email: '..',
    phone: '..',
    location: 'BDU STEM Center, Main Campus, Bahir Dar, Ethiopia',
    telegram: 'https://t.me/+YSKvxKItXoJkZTM8',
    instagram: 'https://www.instagram.com/interact_bdu?bqrl=MTJjdHh5dnY4YzNvMA==',
    meetingTime: 'Saturdays, 9:00–11:30 AM',
    meetingRoom: 'BDU STEM Center'
  }
};

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use('/static', express.static(path.join(__dirname, 'static')));

app.get('/', (req, res) => {
  res.render('index', {
    club: clubData,
    currentPage: 'home'
  });
});

app.get('/projects', (req, res) => {
  const galleryData = getProjectsGalleryData();
  res.render('projects', {
    club: clubData,
    projects: galleryData.projects || [],
    currentPage: 'projects'
  });
});

app.get('/team', (req, res) => {
  res.render('team', {
    club: clubData,
    leadership: getLeadershipData(),
    currentPage: 'team'
  });
});

app.get('/team-preview', (req, res) => {
  res.render('team', {
    club: clubData,
    leadership: getLeadershipData(),
    currentPage: 'team'
  });
});

app.get('/gallery', (req, res) => {
  res.render('gallery', {
    club: clubData,
    galleryItems: getGalleryItems(),
    currentPage: 'gallery'
  });
});

app.get('/api/gallery', (req, res) => {
  res.json({ success: true, items: getGalleryItems() });
});

app.post('/api/gallery', (req, res) => {
  fs.mkdirSync(GALLERY_DIR, { recursive: true });
  const rawList = Array.isArray(req.body?.files)
    ? req.body.files
    : (req.body?.dataUrl ? [req.body] : []);

  if (!rawList.length) {
    return res.status(400).json({ success: false, error: 'Select at least one image file.' });
  }

  if (rawList.length > 20) {
    return res.status(400).json({ success: false, error: 'Upload up to 20 photos at a time.' });
  }

  const manifest = getGalleryManifest();
  const existingItems = Array.isArray(manifest.items) ? manifest.items : [];
  const added = [];
  const galleryPrefix = path.resolve(GALLERY_DIR) + path.sep;
  const maxBytes = 12 * 1024 * 1024;
  const categoryLabels = {
    events: 'Events',
    service: 'Community Service',
    fellowship: 'Fellowship',
    campus: 'Campus'
  };

  for (let i = 0; i < rawList.length; i += 1) {
    const entry = rawList[i] || {};
    const dataUrl = typeof entry.dataUrl === 'string' ? entry.dataUrl.trim() : '';
    const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp|avif));base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      return res.status(400).json({ success: false, error: 'Only JPEG, PNG, WebP, or AVIF images are supported.' });
    }

    const mime = match[1];
    const ext = GALLERY_MIME_TO_EXT[mime];
    const buf = Buffer.from(match[2], 'base64');
    if (!buf.length || buf.length > maxBytes) {
      return res.status(400).json({ success: false, error: 'Each photograph must be under 12 MB.' });
    }

    const baseRaw = path.basename(String(entry.filename || 'photo'), path.extname(String(entry.filename || '')));
    const safeSlug = baseRaw.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'photo';
    const uniqueName = `${safeSlug}-${Date.now()}-${i}${ext}`;
    const destPath = path.resolve(GALLERY_DIR, uniqueName);
    if (!destPath.startsWith(galleryPrefix)) {
      return res.status(400).json({ success: false, error: 'Invalid filename.' });
    }

    fs.writeFileSync(destPath, buf);

    const rawCat = String(entry.category || 'events').toLowerCase().trim();
    const catId = categoryLabels[rawCat] ? rawCat : 'events';
    const item = {
      id: `gal-${Date.now()}-${i}`,
      src: `/static/gallery/${uniqueName}`,
      title: String(entry.title || '').trim(),
      caption: String(entry.caption || '').trim(),
      category: catId,
      categoryLabel: categoryLabels[catId],
      addedAt: new Date().toISOString()
    };
    existingItems.unshift(item);
    added.push(item);
  }

  saveGalleryManifest(existingItems);
  res.json({ success: true, added, total: getGalleryItems().length });
});

app.get('/api/tunnel-items', (req, res) => {
  res.json({ success: true, items: getTunnelItems() });
});

app.post('/api/tunnel-items', (req, res) => {
  const { type, title, kicker, sub, desc, badge } = req.body;
  if (!title || !desc) {
    return res.status(400).json({ success: false, error: 'Title and description are required' });
  }

  const items = getTunnelItems();
  const existingIndices = new Set(items.map(it => it.pIdx));
  let candidateIdx = 300;
  for (let cand = 40; cand < 400; cand += 25) {
    if (!existingIndices.has(cand)) {
      candidateIdx = cand;
      break;
    }
  }

  const isLeft = items.length % 2 === 1;
  const newItem = {
    id: 'item-' + Date.now(),
    type: type || 'moment',
    badge: badge || (type === 'project' ? '💡 Project' : '📸 Moment'),
    kicker: kicker || (type === 'project' ? 'New Initiative' : 'Club Memory'),
    title: title.trim(),
    sub: sub ? sub.trim() : '',
    desc: desc.trim(),
    pIdx: candidateIdx,
    side: isLeft ? 'left' : 'right'
  };

  items.push(newItem);
  saveTunnelItems(items);
  res.json({ success: true, item: newItem });
});

app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});
